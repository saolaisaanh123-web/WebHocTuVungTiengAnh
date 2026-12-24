import { useMemo, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, Volume2, XCircle } from "lucide-react";
import {
  buildCollocationExercises,
  buildCollocationResult,
  gradeCollocationAnswer,
  type CollocationQuestion,
} from "./collocation-practice";
import type { Result, State } from "./core";
import { studyAnswerInputProps } from "./study-input";

type Props = {
  state: State;
  onSave: (result: Result, scheduleIfWrong: boolean) => Promise<void>;
  speak: (text: string) => void;
};

export default function CollocationPractice({ state, onSave, speak }: Props) {
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    submitted: string;
    queuedForReview: boolean;
  } | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [saving, setSaving] = useState(false);
  const startedAt = useRef<number>(Date.now());

  const questions = useMemo(
    () => buildCollocationExercises(state, 10, round),
    [state, round],
  );

  const current: CollocationQuestion | undefined = questions[index];

  const submitAnswer = async (value: string) => {
    if (!current || feedback || saving) return;
    const trimmed = value.trim();
    if (!trimmed) return;
    const correct = gradeCollocationAnswer(current, trimmed);
    const result = buildCollocationResult(
      current,
      trimmed,
      correct,
      Date.now() - startedAt.current,
    );
    setSaving(true);
    try {
      await onSave(result, !correct);
      setFeedback({
        correct,
        submitted: trimmed,
        queuedForReview: !correct,
      });
      setScore((prev) => ({
        right: prev.right + (correct ? 1 : 0),
        total: prev.total + 1,
      }));
    } finally {
      setSaving(false);
    }
  };

  const nextQuestion = () => {
    setFeedback(null);
    setTyped("");
    startedAt.current = Date.now();
    if (index + 1 < questions.length) {
      setIndex(index + 1);
    } else {
      setRound((r) => r + 1);
      setIndex(0);
      setScore({ right: 0, total: 0 });
    }
  };

  return (
    <section className="panel" aria-label="Luyện cụm từ Collocation">
      <h3>Luyện cụm từ (Collocation)</h3>
      <p>
        Điền hoặc chọn từ đúng vào cụm từ tự nhiên (tận dụng cụm từ đã phủ từ UD
        English-EWT &amp; Google Web 1T). Trả lời sai sẽ giải thích và tự đưa từ
        vào danh sách ôn tập.
      </p>
      {!open ? (
        <button
          type="button"
          className="primary"
          disabled={questions.length === 0}
          onClick={() => {
            setOpen(true);
            setIndex(0);
            setFeedback(null);
            setTyped("");
            setScore({ right: 0, total: 0 });
            startedAt.current = Date.now();
          }}
        >
          {questions.length > 0
            ? `Bắt đầu luyện cụm từ (${questions.length} câu)`
            : "Chưa có từ đủ điều kiện có cụm từ"}
        </button>
      ) : !current ? (
        <p className="muted">
          Không còn câu hỏi phù hợp trong bộ lọc hiện tại.
        </p>
      ) : (
        <div className="collocation-drill">
          <div
            className="row"
            style={{
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span className="muted">
              Câu {index + 1}/{questions.length} · Đúng {score.right}/
              {score.total}
            </span>
            <button
              type="button"
              className="ghost"
              onClick={() => setOpen(false)}
            >
              Đóng bài luyện
            </button>
          </div>

          <p className="meaning" style={{ marginTop: 10 }}>
            <strong>Nghĩa từ cần điền:</strong> {current.word.meaning_vi}
            {current.word.part_of_speech && (
              <span className="muted"> ({current.word.part_of_speech})</span>
            )}
          </p>

          <p
            lang="en"
            style={{
              fontSize: "1.2rem",
              fontWeight: 600,
              padding: "12px 14px",
              borderRadius: 10,
              background: "var(--surface-soft, #f4f7ef)",
              margin: "10px 0",
            }}
          >
            {feedback ? current.phrase : current.prompt}
          </p>

          {!feedback && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitAnswer(typed);
                }}
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  marginBottom: 10,
                }}
              >
                <input
                  type="text"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder="Gõ từ cần điền hoặc bấm chọn bên dưới…"
                  aria-label="Nhập từ điền vào cụm collocation"
                  style={{ flex: "1 1 200px", minHeight: 42 }}
                  {...studyAnswerInputProps}
                />
                <button
                  type="submit"
                  className="primary"
                  disabled={!typed.trim() || saving}
                >
                  Kiểm tra
                </button>
              </form>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                  gap: 8,
                }}
                role="group"
                aria-label="Gợi ý chọn nhanh"
              >
                {current.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className="secondary"
                    style={{ minHeight: 44 }}
                    disabled={saving}
                    onClick={() => void submitAnswer(opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </>
          )}

          {feedback && (
            <div
              role="status"
              style={{
                marginTop: 12,
                padding: 12,
                borderRadius: 10,
                border: `1px solid ${feedback.correct ? "#27644c" : "#b42318"}`,
              }}
            >
              <p
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  margin: 0,
                }}
              >
                {feedback.correct ? (
                  <>
                    <CheckCircle2
                      size={18}
                      color="#27644c"
                      aria-hidden="true"
                    />
                    <strong>Chính xác!</strong> Cụm tự nhiên:{" "}
                    <span lang="en">{current.phrase}</span>
                  </>
                ) : (
                  <>
                    <XCircle size={18} color="#b42318" aria-hidden="true" />
                    <strong>Chưa đúng.</strong> Bạn chọn{" "}
                    <span lang="en">“{feedback.submitted}”</span>, đáp án đúng
                    là <strong lang="en">{current.answer}</strong> trong cụm{" "}
                    <strong lang="en">{current.phrase}</strong>.
                  </>
                )}
              </p>
              {feedback.queuedForReview && (
                <p className="muted" style={{ marginTop: 6 }}>
                  Đã tự động đưa từ này vào danh sách ôn tập (+1 ngày).
                </p>
              )}
              {current.word.example_en && (
                <p style={{ marginTop: 8 }}>
                  <span lang="en">{current.word.example_en}</span>
                  {current.word.example_vi && (
                    <>
                      <br />
                      <span className="muted">{current.word.example_vi}</span>
                    </>
                  )}
                </p>
              )}
              <p className="muted" style={{ fontSize: "0.85rem" }}>
                Nguồn cụm từ: {current.sourceNote}.
              </p>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  marginTop: 8,
                }}
              >
                <button
                  type="button"
                  className="secondary"
                  onClick={() => speak(current.phrase)}
                >
                  <Volume2 size={16} aria-hidden="true" /> Nghe cụm từ
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={nextQuestion}
                >
                  {index + 1 < questions.length ? (
                    "Câu tiếp theo"
                  ) : (
                    <>
                      <RefreshCw size={15} aria-hidden="true" /> Bộ câu mới
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
