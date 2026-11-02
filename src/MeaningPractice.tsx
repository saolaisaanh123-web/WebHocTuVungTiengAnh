import { useMemo, useRef, useState } from "react";
import { contentKey, type Result, type State } from "./core";
import {
  availableMeaningQuestions,
  makeMeaningResult,
  matchesMeaningQuestion,
  reviewedMeaningQuestion,
  type MeaningQuestion,
} from "./meaning-practice";
import { formatPartOfSpeech } from "./part-of-speech";
import "./meaning-practice.css";

type Draft = {
  question: MeaningQuestion;
  version: string;
  session: string;
  started: number;
};
const key = "jeongyeon.meaning-draft.v1";
function restore(): Draft | undefined {
  try {
    const d = JSON.parse(localStorage.getItem(key) || "null") as Draft | null;
    if (
      d &&
      typeof d.version === "string" &&
      typeof d.session === "string" &&
      Number.isFinite(d.started) &&
      d.started >= 0 &&
      reviewedMeaningQuestion(d.question)
    )
      return d;
  } catch {
    /* An unavailable browser store does not block practice. */
  }
}
export default function MeaningPractice({
  state,
  onSave,
  speak,
}: {
  state: State;
  onSave: (result: Result) => Promise<void>;
  speak: (text: string) => void;
}) {
  const questions = useMemo(() => availableMeaningQuestions(state), [state]);
  const skipped = useRef(new Set<string>());
  const [draft, setDraft] = useState<Draft | undefined>(restore);
  const [selected, setSelected] = useState("");
  const [saved, setSaved] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const q = draft?.question;
  const word = q && state.entries[q.wordId]?.word;
  const existing =
    draft &&
    state.history.find(
      (r) =>
        r.session === draft.session && r.meaningCheck?.questionId === q?.id,
    );
  const result = saved || existing;
  const valid =
    !!draft &&
    !!q &&
    !!word &&
    !state.entries[q.wordId].archived &&
    matchesMeaningQuestion(q, word) &&
    contentKey(word, 0) === draft.version;
  function start() {
    if (q) skipped.current.add(q.id);
    const next =
      questions.find(
        (item) => item.id !== q?.id && !skipped.current.has(item.id),
      ) ||
      questions.find((item) => item.id !== q?.id) ||
      questions[0];
    if (!next) return;
    const value = {
      question: structuredClone(next),
      version: contentKey(state.entries[next.wordId].word, 0),
      session: crypto.randomUUID(),
      started: Date.now(),
    };
    setDraft(value);
    setSelected("");
    setSaved(undefined);
    setError("");
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      setError(
        "Trình duyệt không lưu được câu đang làm; kết quả sau khi gửi vẫn được lưu cùng tiến độ.",
      );
    }
  }
  async function submit() {
    if (!draft || !selected || busy || result) return;
    setBusy(true);
    setError("");
    try {
      const answer = makeMeaningResult(
        state,
        draft.question,
        selected,
        draft.version,
        draft.session,
        draft.started,
      );
      await onSave(answer);
      setSaved(answer);
      try {
        // A different tab may have started its next question while this
        // IndexedDB save was pending. Only clear this particular draft.
        const stored = JSON.parse(localStorage.getItem(key) || "null");
        if (
          stored?.session === draft.session &&
          stored?.question?.id === draft.question.id
        )
          localStorage.removeItem(key);
      } catch {
        /* Existing result ID/session prevents a duplicate grade after reload. */
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Chưa lưu được kết quả. Hãy thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="panel meaning-practice"
      aria-labelledby="meaning-practice-title"
    >
      <h3 id="meaning-practice-title">Phân biệt nghĩa trong câu</h3>
      <p>
        Chọn nghĩa phù hợp với tình huống trong câu. Đây là nhận biết nghĩa bằng
        trắc nghiệm; kết quả được lưu riêng trong lịch sử, không đổi lịch ôn và
        không chứng nhận khả năng tự dùng từ.
      </p>
      {!draft && (
        <>
          <p className="fineprint">
            {questions.length} câu đã rà nội dung. Ưu tiên từ yếu hoặc đã học;
            nếu chưa có lịch sử, bạn có thể thử các câu có sẵn.
          </p>
          <button onClick={start} disabled={!questions.length}>
            Luyện phân biệt nghĩa
          </button>
        </>
      )}
      {q && (
        <>
          <p className="fineprint">
            <span lang="en">{q.headword}</span> ·{" "}
            {formatPartOfSpeech(q.partOfSpeech)}
          </p>
          <p className="meaning-sentence" lang="en">
            {q.en}
          </p>
          <p>
            Trong câu này, <strong lang="en">{q.headword}</strong> có nghĩa nào?
          </p>
          {!valid && !result && (
            <p role="alert">
              Mục từ đã thay đổi hoặc được lưu trữ. Câu đang làm được giữ
              nguyên; hãy chọn câu khác. Lượt này chưa được chấm.
            </p>
          )}
          <fieldset disabled={busy || !!result || !valid}>
            <legend>Chọn một nghĩa</legend>
            {q.options.map((o) => (
              <label key={o.id}>
                <input
                  type="radio"
                  name="meaning-option"
                  value={o.id}
                  checked={
                    (result?.meaningCheck?.selectedOptionId || selected) ===
                    o.id
                  }
                  onChange={() => setSelected(o.id)}
                />
                {o.text}
              </label>
            ))}
          </fieldset>
          {!result && (
            <button
              className="primary"
              disabled={!valid || !selected || busy}
              onClick={() => void submit()}
            >
              {busy ? "Đang lưu…" : "Kiểm tra nghĩa"}
            </button>
          )}
          {result && (
            <div className="meaning-feedback" role="status">
              <strong>
                {result.correct
                  ? "Đúng với ngữ cảnh này."
                  : "Chưa đúng với ngữ cảnh này."}
              </strong>
              <p>{q.explanation}</p>
              <p>
                <span lang="en">{q.en}</span>
                <br />
                {q.vi}
              </p>
              <p>
                Đáp án:{" "}
                {q.options.find((o) => o.id === q.correctOptionId)?.text}
              </p>
              <button onClick={() => speak(q.en)}>
                Nghe câu sau khi trả lời
              </button>
              <p className="fineprint">
                Đã lưu nhận biết nghĩa. Trả lời lại sớm chưa phải bằng chứng nhớ
                lâu.
              </p>
            </div>
          )}
          <button onClick={start} disabled={busy || !questions.length}>
            {result ? "Câu tiếp theo" : "Đổi câu (không chấm)"}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
