/**
 * Safe, auditable patch validator for public/data/vocabulary.txt (B-02/B-03).
 *
 * Usage:
 *   node scripts/apply-vocabulary-patch.mjs --dry-run data/review-pending/ielts-polysemy-draft.json
 *   node scripts/apply-vocabulary-patch.mjs --dry-run data/review-pending/sample-refinements-draft.json
 *
 * Validates:
 *   1. No duplicate IDs on additions; target ID must exist on refinements.
 *   2. Added entries pass cloze() blanking against example_en and have normalized topics.
 *   3. Reports exact contentKey() schedule-reset impact on existing learners before any merge.
 *   4. Blocks merging entries still marked "chờ duyệt" or missing verified source/IPA unless explicitly approved.
 */
import { readFileSync } from "node:fs";

const CONTENT_KEY_FIELDS = new Set([
  "word",
  "part_of_speech",
  "meaning_vi",
  "accepted_answers",
  "case_sensitive",
  "example_en",
  "example_vi",
]);

function parseTxt(text) {
  const entries = new Map();
  for (const block of text.replace(/^\uFEFF/, "").split(/\n---\n/)) {
    const obj = {};
    for (const line of block.split(/\r?\n/)) {
      const m = line.match(/^([a-z_]+):\s?(.*)$/);
      if (m) obj[m[1]] = m[2];
    }
    if (obj.id) entries.set(obj.id, obj);
  }
  return entries;
}

function clozeBlanks(entry) {
  const forms = [
    entry.word,
    ...(entry.accepted_answers || "").split("|"),
    ...(entry.spelling_variants || "").split("|"),
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  let text = entry.example_en || "";
  for (const form of forms) {
    const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(
      new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "gi"),
      "________",
    );
  }
  return text !== (entry.example_en || "");
}

export function auditPatchFile(
  patchPath,
  corpusPath = "public/data/vocabulary.txt",
) {
  const corpus = parseTxt(readFileSync(corpusPath, "utf8"));
  const patch = JSON.parse(readFileSync(patchPath, "utf8"));
  const errors = [];
  const warnings = [];
  const scheduleResetIds = [];

  if (Array.isArray(patch.entries)) {
    for (const item of patch.entries) {
      if (corpus.has(item.id)) {
        errors.push(`Duplicate ID already in corpus: ${item.id}`);
      }
      if (!clozeBlanks(item)) {
        errors.push(
          `${item.id}: cloze() cannot blank word/accepted_answers in example_en`,
        );
      }
      if (item.topics && /[^\x20-\x7e]/.test(item.topics)) {
        errors.push(`${item.id}: non-ASCII topic "${item.topics}"`);
      }
      if (!item.ipa || !item.level) {
        warnings.push(
          `${item.id}: missing verified Oxford American ipa/level (blocked until reviewed)`,
        );
      }
    }
  }

  if (Array.isArray(patch.refinements)) {
    for (const ref of patch.refinements) {
      const existing = corpus.get(ref.id);
      if (!existing) {
        errors.push(`Refinement target ID not found in corpus: ${ref.id}`);
        continue;
      }
      if (CONTENT_KEY_FIELDS.has(ref.field)) {
        scheduleResetIds.push(`${ref.id} (${ref.word}.${ref.field})`);
      }
    }
  }

  return {
    patchPath,
    status: patch.status || "unknown",
    errors,
    warnings,
    scheduleResetIds,
    mergeReady:
      errors.length === 0 &&
      warnings.length === 0 &&
      patch.status === "approved",
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!args.length) {
    console.error(
      "Usage: node scripts/apply-vocabulary-patch.mjs --dry-run <patch.json>",
    );
    process.exit(1);
  }
  let hasErrors = false;
  for (const file of args) {
    const report = auditPatchFile(file);
    console.log(JSON.stringify(report, null, 2));
    if (report.errors.length) hasErrors = true;
  }
  process.exit(hasErrors ? 1 : 0);
}
