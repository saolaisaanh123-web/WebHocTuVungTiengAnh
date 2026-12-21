/**
 * Offline SRS log analyzer & calibration diagnostic for Jeongyeon backups.
 *
 * Reads a local jeongyeon-backup.json file (never sends data over the network),
 * computes retention statistics with 95% Wilson confidence intervals, overdue
 * effects, exponential forgetting curve estimates, and replay comparisons
 * against the current [1, 3, 7, 14, 30]-day interval ladder.
 *
 * Usage (Node 22+, offline, zero extra dependencies):
 *   node --experimental-strip-types scripts/analyze-srs-log.ts jeongyeon-backup.json
 *   node --experimental-strip-types scripts/analyze-srs-log.ts jeongyeon-backup.json --out docs-audit/srs-calibration.md
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const DAY_MS = 86_400_000;
const CURRENT_INTERVALS = [1, 3, 7, 14, 30] as const;
const MIN_REVIEWS_FOR_CALIBRATION = 500;
const MIN_BUCKET_N = 30;

type RawResult = {
  id: string;
  wordId: string;
  time: number;
  skill: number;
  correct: boolean;
  hint: boolean;
  method: "self" | "rule" | "ungraded";
  elapsed: number;
  gap: number;
  first: boolean;
  scheduled?: boolean;
  prevStep?: number;
  scheduledDue?: number;
};

type RawBackup = {
  version?: number;
  history?: RawResult[];
};

type CleanReview = {
  wordId: string;
  skill: number;
  time: number;
  correct: boolean;
  responseMs: number;
  gapDays: number;
  prevStep?: number;
  overdueDays?: number;
};

type RateStats = {
  n: number;
  correct: number;
  rate: number;
  ciLow: number;
  ciHigh: number;
  smallSample: boolean;
};

function wilson95(correct: number, n: number): RateStats {
  if (n === 0) {
    return { n: 0, correct: 0, rate: 0, ciLow: 0, ciHigh: 0, smallSample: true };
  }
  const z = 1.959963984540054;
  const p = correct / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / denom;
  return {
    n,
    correct,
    rate: p,
    ciLow: Math.max(0, center - half),
    ciHigh: Math.min(1, center + half),
    smallSample: n < MIN_BUCKET_N,
  };
}

function fmtPct(v: number): string {
  return `${(v * 100).toFixed(1)}%`;
}

function fmtCi(s: RateStats): string {
  if (s.n === 0) return "—";
  const base = `${fmtPct(s.rate)} [${fmtPct(s.ciLow)}, ${fmtPct(s.ciHigh)}]`;
  return s.smallSample ? `${base} *(mẫu quá nhỏ)*` : base;
}

function fmtDate(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

/**
 * Fits R(t) = exp(-t / S) for a set of (gapDays, correct) observations
 * by maximizing Bernoulli log-likelihood over a log-spaced grid + refinement.
 */
function fitExponentialStability(
  obs: Array<{ t: number; y: number }>,
): { stabilityDays: number; brier: number; logLoss: number } | null {
  const valid = obs.filter((o) => o.t > 0);
  if (valid.length < 5) return null;

  const evalS = (s: number) => {
    let ll = 0;
    let brier = 0;
    for (const o of valid) {
      const p = Math.min(0.9999, Math.max(0.0001, Math.exp(-o.t / s)));
      ll += o.y ? Math.log(p) : Math.log(1 - p);
      brier += (o.y - p) ** 2;
    }
    return { ll, brier: brier / valid.length, logLoss: -ll / valid.length };
  };

  let bestS = 10;
  let best = evalS(bestS);
  // Coarse log-grid from 0.5 days to 1000 days
  for (let i = 0; i <= 400; i++) {
    const s = 0.5 * Math.pow(2000, i / 400);
    const cur = evalS(s);
    if (cur.ll > best.ll) {
      best = cur;
      bestS = s;
    }
  }
  // Fine local refinement around bestS
  const lo = Math.max(0.25, bestS * 0.85);
  const hi = bestS * 1.15;
  for (let i = 0; i <= 200; i++) {
    const s = lo + ((hi - lo) * i) / 200;
    const cur = evalS(s);
    if (cur.ll > best.ll) {
      best = cur;
      bestS = s;
    }
  }

  return { stabilityDays: bestS, brier: best.brier, logLoss: best.logLoss };
}

function intervalForTarget(stabilityDays: number, targetR: number): number {
  return Math.max(1, Math.round(-stabilityDays * Math.log(targetR)));
}

export function analyzeBackup(backup: RawBackup, sourceLabel: string): string {
  const rawHistory = Array.isArray(backup.history) ? backup.history : [];
  const totalRaw = rawHistory.length;

  let excludedUnscheduled = 0;
  let excludedRetry = 0;
  let excludedUngraded = 0;
  let excludedFirstExposure = 0;
  let missingPrevStep = 0;
  let missingScheduledDue = 0;

  const clean: CleanReview[] = [];
  const words = new Set<string>();
  const pairs = new Set<string>();

  for (const r of rawHistory) {
    if (r.scheduled === false) {
      excludedUnscheduled++;
      continue;
    }
    if (!r.first) {
      excludedRetry++;
      continue;
    }
    if (r.method === "ungraded") {
      excludedUngraded++;
      continue;
    }
    if (!Number.isFinite(r.gap) || r.gap <= 0) {
      excludedFirstExposure++;
      continue;
    }
    if (r.prevStep === undefined) missingPrevStep++;
    if (r.scheduledDue === undefined) missingScheduledDue++;

    words.add(r.wordId);
    pairs.add(`${r.wordId}:${r.skill}`);
    clean.push({
      wordId: r.wordId,
      skill: r.skill,
      time: r.time,
      correct: Boolean(r.correct),
      responseMs: Number.isFinite(r.elapsed) ? r.elapsed : 0,
      gapDays: r.gap / DAY_MS,
      prevStep: r.prevStep,
      overdueDays:
        r.scheduledDue !== undefined
          ? (r.time - r.scheduledDue) / DAY_MS
          : undefined,
    });
  }

  const totalExcluded = totalRaw - clean.length;
  const times = clean.map((c) => c.time).sort((a, b) => a - b);
  const dateSpan =
    times.length > 0
      ? `${fmtDate(times[0])} → ${fmtDate(times[times.length - 1])} (${Math.max(1, Math.round((times[times.length - 1] - times[0]) / DAY_MS) + 1)} ngày)`
      : "không có dữ liệu";

  const overall = wilson95(
    clean.filter((c) => c.correct).length,
    clean.length,
  );

  // 2a. Retention by prevStep
  const stepRows: Array<{
    step: number;
    stats: RateStats;
    fit: ReturnType<typeof fitExponentialStability>;
    rec85: number | null;
    rec90: number | null;
  }> = [];

  for (let step = 0; step < CURRENT_INTERVALS.length; step++) {
    const subset = clean.filter((c) => c.prevStep === step);
    const stats = wilson95(
      subset.filter((c) => c.correct).length,
      subset.length,
    );
    const fit = fitExponentialStability(
      subset.map((c) => ({ t: c.gapDays, y: c.correct ? 1 : 0 })),
    );
    stepRows.push({
      step,
      stats,
      fit,
      rec85: fit ? intervalForTarget(fit.stabilityDays, 0.85) : null,
      rec90: fit ? intervalForTarget(fit.stabilityDays, 0.9) : null,
    });
  }

  // 2b. Retention by elapsed gap bucket
  const gapBuckets: Array<{ label: string; match: (d: number) => boolean }> = [
    { label: "≤ 1 ngày", match: (d) => d <= 1.5 },
    { label: "2–3 ngày", match: (d) => d > 1.5 && d <= 3.5 },
    { label: "4–7 ngày", match: (d) => d > 3.5 && d <= 7.5 },
    { label: "8–14 ngày", match: (d) => d > 7.5 && d <= 14.5 },
    { label: "15–30 ngày", match: (d) => d > 14.5 && d <= 30.5 },
    { label: "> 30 ngày", match: (d) => d > 30.5 },
  ];

  // 3. Overdue buckets
  const overdueBuckets: Array<{
    label: string;
    match: (d: number) => boolean;
  }> = [
    { label: "Sớm (< 0 ngày)", match: (d) => d < 0 },
    { label: "Đúng hạn (0–1 ngày)", match: (d) => d >= 0 && d <= 1 },
    { label: "Trễ nhẹ (1–3 ngày)", match: (d) => d > 1 && d <= 3 },
    { label: "Trễ vừa (3–7 ngày)", match: (d) => d > 3 && d <= 7 },
    { label: "Trễ nặng (> 7 ngày)", match: (d) => d > 7 },
  ];
  const withDue = clean.filter((c) => c.overdueDays !== undefined);

  // 4. Overall forgetting curve
  const overallFit = fitExponentialStability(
    clean.map((c) => ({ t: c.gapDays, y: c.correct ? 1 : 0 })),
  );

  // 5. Replay comparison: current [1, 3, 7, 14, 30] vs fitted 87.5% target (midpoint of 85-90%)
  const proposedIntervals = stepRows.map((row, idx) =>
    row.fit && !row.stats.smallSample
      ? intervalForTarget(row.fit.stabilityDays, 0.875)
      : CURRENT_INTERVALS[idx],
  );
  const currentExpectedR = stepRows.map((row, idx) =>
    row.fit ? Math.exp(-CURRENT_INTERVALS[idx] / row.fit.stabilityDays) : null,
  );
  const proposedExpectedR = stepRows.map((row, idx) =>
    row.fit ? Math.exp(-proposedIntervals[idx] / row.fit.stabilityDays) : null,
  );

  const validStepCount = stepRows.filter((r) => !r.stats.smallSample).length;
  const maxIntervalDelta = Math.max(
    ...proposedIntervals.map((d, i) => Math.abs(d - CURRENT_INTERVALS[i])),
  );

  // 6. Verdict
  let verdict: string;
  let verdictDetail: string;
  if (clean.length < MIN_REVIEWS_FOR_CALIBRATION || validStepCount < 3) {
    verdict = "không đủ dữ liệu";
    verdictDetail = `Cần tối thiểu ${MIN_REVIEWS_FOR_CALIBRATION} lượt ôn lặp lại hợp lệ (hiện có ${clean.length}) và ít nhất 3 bậc có ≥ ${MIN_BUCKET_N} mẫu (hiện có ${validStepCount}/5 bậc). **Giữ nguyên mốc [1, 3, 7, 14, 30] và mọi tham số SRS hiện tại.**`;
  } else if (validStepCount < 4 || maxIntervalDelta < 2) {
    verdict = "gợi ý, cần thêm dữ liệu";
    verdictDetail = `Có ${clean.length} lượt ôn và ${validStepCount}/5 bậc đủ mẫu (≥ ${MIN_BUCKET_N}), nhưng chưa đủ độ phủ ở các bậc dài hoặc chênh lệch mốc còn nhỏ (${maxIntervalDelta} ngày). Tiếp tục thu thập log trước khi đổi mốc.`;
  } else {
    verdict = "đủ bằng chứng để đổi";
    verdictDetail = `Có ${clean.length} lượt ôn và ${validStepCount}/5 bậc đủ mẫu với chênh lệch mốc tối đa ${maxIntervalDelta} ngày. Có thể đề xuất patch có feature flag / migration tương thích ngược cho các bậc đủ mẫu.`;
  }

  const lines: string[] = [
    "# Báo cáo hiệu chỉnh SRS từ log học thật",
    "",
    `- **Nguồn cục bộ:** \`${sourceLabel}\` *(chỉ đọc offline, không commit, không gửi ra ngoài)*`,
    `- **Kết luận:** **${verdict}**`,
    `- **Chi tiết:** ${verdictDetail}`,
    "",
    "## 1. Mô tả dữ liệu",
    `- Tổng bản ghi trong \`history\`: **${totalRaw}**`,
    `- Số lượt ôn lặp lại hợp lệ dùng cho hiệu chỉnh: **${clean.length}** (${totalRaw ? fmtPct(clean.length / totalRaw) : "0.0%"})`,
    `- Số từ độc nhất: **${words.size}** | Số cặp \`wordId:skill\`: **${pairs.size}**`,
    `- Khoảng thời gian: **${dateSpan}**`,
    `- Tỷ lệ nhớ tổng thể: **${fmtCi(overall)}**`,
    `- Bản ghi bị loại: **${totalExcluded}** (${totalRaw ? fmtPct(totalExcluded / totalRaw) : "0.0%"})`,
    `  - Luyện tự do (\`scheduled === false\`): ${excludedUnscheduled}`,
    `  - Lần thử lại trong phiên (\`first === false\`): ${excludedRetry}`,
    `  - Không chấm điểm (\`method === "ungraded"\`): ${excludedUngraded}`,
    `  - Lần học đầu chưa có khoảng cách ôn (\`gap <= 0\`): ${excludedFirstExposure}`,
    `- Bản ghi hợp lệ thiếu \`prevStep\` (log cũ trước commit \`4023a04\`): **${missingPrevStep}** | thiếu \`scheduledDue\`: **${missingScheduledDue}**`,
    "",
    "## 2. Tỷ lệ nhớ theo bậc (`prevStep`) và khoảng cách ôn (`gap`)",
    "",
    "### 2.1 Theo `prevStep` (mốc hiện tại: `[1, 3, 7, 14, 30]` ngày)",
    "| Bậc (`prevStep`) | Mốc hiện tại | Số mẫu (n) | Đúng | Tỷ lệ nhớ (Wilson 95% CI) | Stability S (ngày) | Mốc 85% / 90% (ngày) |",
    "|---|---:|---:|---:|---|---:|---|",
  ];

  for (const row of stepRows) {
    const sTxt = row.fit
      ? `${row.fit.stabilityDays.toFixed(1)} (Brier ${row.fit.brier.toFixed(3)})`
      : "—";
    const recTxt =
      row.rec85 !== null && row.rec90 !== null
        ? `${row.rec85}d / ${row.rec90}d`
        : "—";
    lines.push(
      `| Step ${row.step} | ${CURRENT_INTERVALS[row.step]}d | ${row.stats.n} | ${row.stats.correct} | ${fmtCi(row.stats)} | ${sTxt} | ${recTxt} |`,
    );
  }

  lines.push(
    "",
    "### 2.2 Theo khoảng cách thực tế giữa 2 lần ôn (`gap`)",
    "| Khoảng cách (`gap`) | Số mẫu (n) | Đúng | Tỷ lệ nhớ (Wilson 95% CI) |",
    "|---|---:|---:|---|",
  );
  for (const b of gapBuckets) {
    const sub = clean.filter((c) => b.match(c.gapDays));
    const stats = wilson95(sub.filter((c) => c.correct).length, sub.length);
    lines.push(`| ${b.label} | ${stats.n} | ${stats.correct} | ${fmtCi(stats)} |`);
  }

  lines.push(
    "",
    "## 3. Ảnh hưởng của độ trễ (`time - scheduledDue`)",
    `- Số lượt có \`scheduledDue\`: **${withDue.length}/${clean.length}**`,
    "",
    "| Nhóm độ trễ | Số mẫu (n) | Đúng | Tỷ lệ nhớ (Wilson 95% CI) |",
    "|---|---:|---:|---|",
  );
  for (const b of overdueBuckets) {
    const sub = withDue.filter((c) => b.match(c.overdueDays!));
    const stats = wilson95(sub.filter((c) => c.correct).length, sub.length);
    lines.push(`| ${b.label} | ${stats.n} | ${stats.correct} | ${fmtCi(stats)} |`);
  }

  lines.push(
    "",
    "## 4. Ước lượng đường cong quên",
    "- Mô hình: đường cong mũ $R(t) = e^{-t / S}$ (khớp cực đại hợp lý Bernoulli theo `gap` tính bằng ngày).",
  );
  if (overallFit) {
    lines.push(
      `- Toàn bộ tập mẫu: $S = ${overallFit.stabilityDays.toFixed(2)}$ ngày, Brier score = \`${overallFit.brier.toFixed(4)}\`, Log-loss = \`${overallFit.logLoss.toFixed(4)}\`.`,
      `- Khoảng cách tổng quát ứng với retention 85% / 90%: **${intervalForTarget(overallFit.stabilityDays, 0.85)} ngày / ${intervalForTarget(overallFit.stabilityDays, 0.9)} ngày**.`,
    );
  } else {
    lines.push("- Không đủ mẫu (`< 5` lượt hợp lệ) để khớp đường cong quên.");
  }

  lines.push(
    "",
    "## 5. So sánh mốc hiện tại với mốc đề xuất (replay ước lượng)",
    `- Mốc hiện tại: \`[${CURRENT_INTERVALS.join(", ")}]\` ngày`,
    `- Mốc đề xuất (mục tiêu 87,5% cho các bậc đủ ≥ ${MIN_BUCKET_N} mẫu): \`[${proposedIntervals.join(", ")}]\` ngày`,
    "",
    "| Bậc | Mốc hiện tại | Retention dự kiến (hiện tại) | Mốc đề xuất | Retention dự kiến (đề xuất) |",
    "|---|---:|---:|---:|---:|",
  );
  for (let i = 0; i < CURRENT_INTERVALS.length; i++) {
    lines.push(
      `| Step ${i} | ${CURRENT_INTERVALS[i]}d | ${currentExpectedR[i] !== null ? fmtPct(currentExpectedR[i]!) : "—"} | ${proposedIntervals[i]}d | ${proposedExpectedR[i] !== null ? fmtPct(proposedExpectedR[i]!) : "—"} |`,
    );
  }

  lines.push(
    "",
    "## 6. Kết luận",
    `- Mức kết luận: **${verdict}**`,
    `- Khuyến nghị hành động: ${verdictDetail}`,
    "",
    "## 7. Thiên lệch và giới hạn cần lưu ý",
    "- **Dữ liệu 1 người học:** đường cong quên phản ánh trí nhớ, lịch sinh hoạt và nền tảng của riêng 1 người, không suy rộng cho mọi người học.",
    "- **Phân bố độ khó & kỹ năng không đồng đều:** 6 kỹ năng (nhận diện, gõ từ, nghe, điền ngữ cảnh, viết) có độ khó khác nhau; gộp chung theo `prevStep` có thể che khuất khác biệt giữa kỹ năng thụ động và chủ động.",
    "- **Thiên lệch chọn mẫu (selection bias):** người học có xu hướng bỏ qua phiên khi nợ dồn hoặc ôn các từ quen/dễ nhiều hơn, làm tỷ lệ nhớ quan sát được cao hơn thực tế.",
    "- **Mất `prevStep`/`scheduledDue` ở lịch sử cũ:** các lượt ôn ghi trước commit `4023a04` không có hai trường này và không góp mặt trong bảng theo bậc.",
    "",
  );

  return lines.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  let inputPath = "";
  let outPath = "";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out" && args[i + 1]) {
      outPath = args[++i];
    } else if (!args[i].startsWith("--") && !inputPath) {
      inputPath = args[i];
    }
  }

  if (!inputPath) {
    console.error(
      "Cách dùng: node --experimental-strip-types scripts/analyze-srs-log.ts <jeongyeon-backup.json> [--out docs-audit/srs-calibration.md]",
    );
    process.exit(1);
  }

  const absInput = resolve(inputPath);
  const raw = JSON.parse(readFileSync(absInput, "utf8")) as RawBackup;
  const report = analyzeBackup(raw, inputPath);

  if (outPath) {
    writeFileSync(resolve(outPath), report, "utf8");
    console.log(`Đã xuất báo cáo hiệu chỉnh SRS ra: ${outPath}`);
  } else {
    console.log(report);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
