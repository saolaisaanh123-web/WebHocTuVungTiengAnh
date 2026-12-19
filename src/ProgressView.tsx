import type { Dispatch, SetStateAction } from "react";
import type { analyzeLearning } from "./analytics";
import {
  canPractice,
  contentKey,
  skills,
  strength,
  type Entry,
  type State,
  type Word,
} from "./core";
import type { LearningEvidence } from "./evidence";
import { LearningInsights } from "./LearningInsights";
import WritingFeedback from "./WritingFeedback";
import WritingWordPicker from "./WritingWordPicker";

type LearningReport = ReturnType<typeof analyzeLearning>;
type WritingAttempt = NonNullable<State["writing"]>[number];

type WritingReviewState = {
  wordId: string;
  text?: string;
  parentId?: string;
};

type Props = {
  state: State;
  active: readonly Entry[];
  now: number;
  range: number;
  setRange: (value: number) => void;
  focus: string;
  setFocus: (value: string) => void;
  focusOptions: readonly (readonly [string, string])[];
  evidenceLimit: number;
  setEvidenceLimit: Dispatch<SetStateAction<number>>;
  history: State["history"];
  evidenceHistory: State["history"];
  tested: State["history"];
  delayed: State["history"];
  evidenceList: readonly Entry[];
  learningEvidence: LearningEvidence;
  learningReport: LearningReport;
  reviewWordId: string | undefined;
  writingReview: WritingReviewState | undefined;
  setWritingReview: (value: WritingReviewState | undefined) => void;
  dueCount: number;
  laterTodayCount: number;
  forecast: readonly number[];
  ratio: (items: State["history"]) => string;
  displayWord: (word?: Word) => string;
  openDetail: (wordId: string) => void;
  openGrammar: (articleId: string) => void;
  openWritingReview: () => void;
  openConversation: (targetIds?: string[]) => void;
  start: (
    scheduled: boolean,
    only?: string | string[],
    skillOverride?: number,
  ) => void;
  saveWriting: (attempt: WritingAttempt) => Promise<void>;
};

export default function ProgressView({
  state,
  active,
  now,
  range,
  setRange,
  focus,
  setFocus,
  focusOptions,
  evidenceLimit,
  setEvidenceLimit,
  history,
  evidenceHistory,
  tested,
  delayed,
  evidenceList,
  learningEvidence,
  learningReport,
  reviewWordId,
  writingReview,
  setWritingReview,
  dueCount,
  laterTodayCount,
  forecast,
  ratio,
  displayWord,
  openDetail,
  openGrammar,
  openWritingReview,
  openConversation,
  start,
  saveWriting,
}: Props) {
  return (
    <>
      <div className="page-title">
        <div>
          <div className="eyebrow">TIẾN BỘ CÓ BẰNG CHỨNG</div>
          <h1 tabIndex={-1}>Bạn thực sự nhớ được gì?</h1>
          <p>
            Số từ không quy đổi thành band IELTS. Mỗi kỹ năng có bằng chứng
            riêng.
          </p>
        </div>
        <select
          aria-label="Khoảng thời gian"
          value={range}
          onChange={(e) => setRange(Number(e.target.value))}
        >
          <option value={7}>7 ngày</option>
          <option value={30}>30 ngày</option>
          <option value={0}>Toàn bộ</option>
        </select>
      </div>
      <LearningInsights
        state={state}
        onPractice={(skill, ids) => {
          start(false, ids, skill);
        }}
        onWritingReview={openWritingReview}
        onConversation={openConversation}
        onReviewDue={() => {
          start(true);
        }}
      />
      <div className="stats">
        <div className="stat">
          <span>
            Đã tiếp xúc
            <strong>
              {new Set(history.map((h) => h.wordId)).size}
              <small>mục nghĩa</small>
            </strong>
            <em>
              {
                new Set(history.map((h) => state.entries[h.wordId]?.word.word))
                  .size
              }{" "}
              từ/cụm từ riêng
            </em>
          </span>
        </div>
        <div className="stat">
          <span>
            Đúng lần đầu, không gợi ý
            <strong className="metric">{ratio(tested)}</strong>
            <em>Chỉ kết quả chấm bằng quy tắc</em>
          </span>
        </div>
        <div className="stat">
          <span>
            Nhớ qua các ngày
            <strong className="metric">{ratio(delayed)}</strong>
            <em>Cách mọi tiếp xúc đã ghi nhận ít nhất 24 giờ</em>
          </span>
        </div>
      </div>
      <section className="panel">
        <h3>Bức tranh từng kỹ năng</h3>
        {skills.map((s, i) => {
          const h = tested.filter((r) => r.skill === i);
          return (
            <div className="skill-row" key={s}>
              <span>{s}</span>
              <span>{ratio(h)}</span>
              <small>
                {
                  evidenceHistory.filter(
                    (r) => r.skill === i && r.method === "self",
                  ).length
                }{" "}
                tự đánh giá ·{" "}
                {
                  evidenceHistory.filter(
                    (r) => r.skill === i && r.method === "ungraded",
                  ).length
                }{" "}
                chưa chấm
              </small>
            </div>
          );
        })}
        <p className="fineprint">
          Tự chọn “Nhớ rõ” khác với gõ đúng chưa xem đáp án. Đúng sau khi vừa
          học là ghi nhớ tức thời.
        </p>
      </section>
      <section className="panel">
        <h3>Nên tập trung vào đâu?</h3>
        <select
          aria-label="Nhóm bằng chứng"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
        >
          {focusOptions.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {evidenceList.slice(0, evidenceLimit).map((e) => (
          <div className="weak-row" key={e.word.id}>
            <button
              className="text-button"
              onClick={() => openDetail(e.word.id)}
            >
              {displayWord(e.word)}
            </button>
            <span>
              {e.goal === "recognition"
                ? "Mục tiêu nhận biết"
                : "Mục tiêu chủ động"}
            </span>
            <span>
              {skills
                .map(
                  (s, i) =>
                    `${s}: ${strength(state, e.word.id, i, learningEvidence)}`,
                )
                .join(" · ")}
            </span>
            <button
              onClick={() =>
                start(
                  false,
                  e.word.id,
                  focus === "listening"
                    ? 2
                    : focus === "writing"
                      ? 1
                      : (learningReport.words.find(
                          (item) => item.id === e.word.id,
                        )?.weakSkills[0] ?? 1),
                )
              }
            >
              Luyện ngay
            </button>
          </div>
        ))}
        {evidenceList.length > evidenceLimit && (
          <button onClick={() => setEvidenceLimit((n) => n + 100)}>
            Xem thêm · {Math.min(evidenceLimit, evidenceList.length)}/
            {evidenceList.length} mục
          </button>
        )}
        {!evidenceList.length && (
          <div className="empty-state">
            Chưa đủ dữ liệu để kết luận. Bắt đầu một phiên học để lưu bằng chứng
            đầu tiên.
          </div>
        )}
      </section>
      <section className="panel">
        <h3>Câu của bạn để tự rà lại</h3>
        <div id="writing-review">
          <WritingWordPicker
            entries={active}
            value={reviewWordId || ""}
            voice={state.voice}
            onChange={(wordId) => setWritingReview({ wordId })}
          />
          {reviewWordId &&
            state.entries[reviewWordId] &&
            !state.entries[reviewWordId].archived &&
            canPractice(state.entries[reviewWordId].word, 5) && (
              <WritingFeedback
                key={reviewWordId + (writingReview?.parentId || "review")}
                state={state}
                wordId={reviewWordId}
                initialText={writingReview?.text || ""}
                parentId={writingReview?.parentId}
                onSave={saveWriting}
                onOpenGrammar={openGrammar}
              />
            )}
        </div>
        <p className="fineprint">
          Các câu dưới đây do bạn viết, chưa được chấm ngữ pháp hoặc xác nhận
          cách dùng. Đọc lại và đối chiếu với nghĩa, cấu trúc của mục từ.
        </p>
        {history
          .filter(
            (r) => r.skill === 5 && r.method === "ungraded" && r.answer?.trim(),
          )
          .slice(-30)
          .reverse()
          .map((r) => (
            <article key={r.id}>
              <button
                className="text-button"
                onClick={() => openDetail(r.wordId)}
              >
                {displayWord(state.entries[r.wordId]?.word) || r.wordId}
              </button>
              <p>{r.answer}</p>
              <button
                onClick={() => {
                  setWritingReview({
                    wordId: r.wordId,
                    text: r.answer,
                  });
                  requestAnimationFrame(() =>
                    document
                      .getElementById("writing-review")
                      ?.scrollIntoView({ block: "start" }),
                  );
                }}
              >
                Kiểm tra cấu trúc / viết lại
              </button>
              <small>
                {new Date(r.time).toLocaleString("vi-VN")} · Chưa chấm
                {state.entries[r.wordId] &&
                r.contentVersion !==
                  contentKey(state.entries[r.wordId].word, r.skill)
                  ? " · Câu viết theo nghĩa trước đây"
                  : ""}
              </small>
            </article>
          ))}
        {!history.some((r) => r.skill === 5 && r.answer?.trim()) && (
          <p>Chưa có câu đã lưu trong khoảng thời gian này.</p>
        )}
      </section>
      <section className="panel">
        <h3>Lượng ôn sắp tới</h3>
        <p className="fineprint">
          Hôm nay gồm cả những lượt quá hạn chưa ôn. Mỗi lượt chỉ được tính một
          lần.
          {laterTodayCount > 0
            ? ` Hiện có ${dueCount} lượt đến hạn ngay và ${laterTodayCount} lượt đến hạn muộn hơn trong ngày.`
            : ""}
        </p>
        {forecast.map((count, i) => {
          const d = new Date(now);
          d.setDate(d.getDate() + i);
          return (
            <div className="skill-row" key={i}>
              <span>{i === 0 ? "Hôm nay" : d.toLocaleDateString("vi-VN")}</span>
              <b>{count} lượt kỹ năng</b>
            </div>
          );
        })}
      </section>
      <details className="panel">
        <summary>Cách ứng dụng xác định “nhớ khá vững”</summary>
        <p>
          Với từng kỹ năng: ít nhất 3 lần kiểm tra đúng, không gợi ý, lần thử
          đầu ở 3 ngày địa phương khác nhau, chưa xem lại đáp án hoặc luyện cùng
          từ trong ít nhất 24 giờ; ít nhất một lần sau 7 ngày không tiếp xúc với
          từ đã được ghi nhận. Đây là quy tắc của ứng dụng, không phải chuẩn
          chứng nhận ngôn ngữ. Chỉ bằng chứng có kiểm tra điều kiện độc lập của
          bản hiện tại được dùng; lịch sử cũ vẫn được giữ. Tự đánh giá không đủ
          để kết luận kỹ năng vững. Sau lần sai hoặc cần gợi ý, cần có lượt kiểm
          tra đúng độc lập sau ít nhất 24 giờ kể từ lần đó trước khi phục hồi
          trạng thái nhớ vững. Với bài tự viết lại mặt chữ, việc vừa nhìn thấy
          cùng chữ ở nghĩa hoặc từ loại khác cũng làm giảm bằng chứng truy hồi
          độc lập. Ôn trễ không đồng nghĩa với quên.
        </p>
        <p>
          Lịch riêng bắt đầu từ 1–3–7–14–30 ngày; sai quay về 1 ngày. Kỹ năng có
          kiểm tra khách quan và đủ bằng chứng sau khoảng nghỉ dài có thể giãn
          dần 60–90–180 ngày. Tự đánh giá vẫn tối đa 30 ngày. Lượt thử lại cùng
          lần ôn không kéo dài lịch. Mục tự đánh dấu đã biết không có bằng chứng
          kiểm tra.
        </p>
      </details>
    </>
  );
}
