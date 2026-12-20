import { ArrowRight, Check, Volume2 } from "lucide-react";
import { assessmentMismatchFeedback, diffAnswerCharacters } from "./assessment";
import {
  canPractice,
  cloze,
  skills,
  type Entry,
  type PendingAssessment,
  type Session,
  type State,
  type StudyTask,
  type Word,
} from "./core";
import { ImeTextarea } from "./ImeInput";
import { formatPartOfSpeech, partOfSpeechCaption } from "./part-of-speech";
import type { WritingAttempt } from "./practice-data";
import type { pronunciationPrompt } from "./pronunciation";
import type { sessionProgress } from "./session-guidance";
import {
  shouldSubmitStudyAnswerOnKeyDown,
  studyAnswerInputProps,
} from "./study-input";
import UsageNotes from "./UsageNotes";
import WritingFeedback from "./WritingFeedback";

type Props = {
  state: State;
  session: Session;
  task: StudyTask;
  taskKey: string;
  w: Word;
  entry: Entry;
  exercise: Word;
  sessionGuide: ReturnType<typeof sessionProgress> | undefined;
  wordPronunciation: ReturnType<typeof pronunciationPrompt> | undefined;
  pausePending: boolean;
  busy: boolean;
  studyPending: boolean;
  audioPlaying: boolean;
  audioPlayed: boolean;
  answer: string;
  hint: boolean;
  revealed: boolean;
  feedback: string | undefined;
  pendingAssessment: PendingAssessment | undefined;
  displayWord: (w: Word) => string;
  onPause: () => void;
  onSpeak: (text: string, url?: string, track?: boolean) => void;
  onSkipListening: () => void;
  onUpdateDraft: (
    answer: string,
    revealed?: boolean,
    hint?: boolean,
    persist?: boolean,
  ) => void;
  onSaveWriting: (attempt: WritingAttempt) => Promise<void>;
  onOpenGrammar: (articleId: string) => void;
  onSubmit: (
    selfCorrect?: boolean,
    selfHard?: boolean,
    ungraded?: string,
    confirmPending?: boolean,
  ) => void;
  onReveal: () => void;
  onExposeForms: (id: string, forms: string[]) => void;
  onNext: () => void;
  onReport: (note: string) => void;
};

export default function StudySessionView({
  state,
  session,
  task,
  taskKey,
  w,
  entry,
  exercise,
  sessionGuide,
  wordPronunciation,
  pausePending,
  busy,
  studyPending,
  audioPlaying,
  audioPlayed,
  answer,
  hint,
  revealed,
  feedback,
  pendingAssessment,
  displayWord,
  onPause,
  onSpeak,
  onSkipListening,
  onUpdateDraft,
  onSaveWriting,
  onOpenGrammar,
  onSubmit,
  onReveal,
  onExposeForms,
  onNext,
  onReport,
}: Props) {
  return (
    <>
      <div className="study-top">
        <button disabled={pausePending || busy} onClick={onPause}>
          {pausePending ? "Đang lưu phiên…" : "← Lưu & tạm dừng"}
        </button>
        <span>
          {session.scheduled ? "Ôn theo lịch" : "Luyện tự do"} ·{" "}
          {session.index + 1}/{session.queue.length}
        </span>
      </div>
      <progress
        value={session.index}
        max={session.queue.length}
        aria-label="Tiến độ toàn phiên, gồm lượt sửa sai"
      />
      {sessionGuide && (
        <section className="session-goal" aria-label="Mục tiêu phiên học">
          <div>
            <strong>
              {sessionGuide.words} từ · {sessionGuide.originalTasks} lượt ban
              đầu
            </strong>
            <span>
              Còn {sessionGuide.remaining} lượt ban đầu ·{" "}
              {sessionGuide.pendingRetries} lượt sửa sai đang chờ
            </span>
          </div>
          {session.goal && (
            <p>
              {session.goal.due} lượt đến hạn · {session.goal.continuing} lượt
              kỹ năng cần tiếp tục · {session.goal.fresh} lượt từ mới
            </p>
          )}
          <p>
            Lượt sửa sai được ghi riêng; trả lời lại ngay trong phiên chưa chứng
            minh nhớ lâu.
          </p>
        </section>
      )}
      <section className="study panel" aria-busy={studyPending}>
        {sessionGuide?.isRetry && (
          <div className="session-retry" role="note">
            <strong>Thử lại từ cần củng cố</strong>
            <span>
              Bạn đã xem đáp án ở lượt trước. Hãy tự trả lời lại; kết quả này
              được tách khỏi lần kiểm tra đầu.
            </span>
          </div>
        )}
        <span className="eyebrow">{skills[task.skill]}</span>
        <h2>
          {[2, 3].includes(task.skill)
            ? "Lắng nghe và thử nhớ lại"
            : task.skill === 0 || task.skill === 5
              ? displayWord(w)
              : task.skill === 4
                ? "Điền từ đang học vào ngữ cảnh"
                : w.meaning_vi}
        </h2>
        <p
          className="part-of-speech"
          aria-label={partOfSpeechCaption(w.part_of_speech)}
        >
          {[1, 2, 3, 4].includes(task.skill)
            ? cloze({
                ...w,
                example_en: formatPartOfSpeech(w.part_of_speech),
              })
            : formatPartOfSpeech(w.part_of_speech)}
        </p>
        {task.skill === 1 && (
          <div className="recall-cues">
            {w.definition_en && (
              <p lang="en">{cloze({ ...w, example_en: w.definition_en })}</p>
            )}
            <p className="fineprint">
              Đây là bài nhớ từ mục tiêu. Xem từ loại và giải nghĩa để phân biệt
              các từ có cùng nghĩa tiếng Việt.
            </p>
          </div>
        )}
        {task.skill === 3 && canPractice(w, 4) && (
          <>
            <p className="context" lang="en">
              {cloze(w)}
            </p>
            <p>Nghe cả câu rồi gõ từ hoặc cụm từ còn thiếu.</p>
          </>
        )}
        {[2, 3].includes(task.skill) && (
          <>
            <button
              className="audio-big"
              onClick={() =>
                task.skill === 3 && canPractice(w, 4)
                  ? onSpeak(w.example_en, w.audio_example, true)
                  : onSpeak(
                      wordPronunciation!.text,
                      wordPronunciation!.url,
                      true,
                    )
              }
            >
              <Volume2 size={28} />{" "}
              {task.skill === 3 && canPractice(w, 4)
                ? "Nghe câu"
                : wordPronunciation?.usesContext
                  ? "Nghe từ trong câu"
                  : "Nghe từ"}
            </button>
            <p className="fineprint" aria-live="polite">
              {audioPlaying
                ? "Đang phát — hãy nghe hết âm thanh."
                : audioPlayed
                  ? "Đã phát xong âm thanh cho lượt này."
                  : "Chưa phát xong âm thanh; chưa thể ghi nhận kết quả nghe."}
            </p>
            <p className="fineprint">
              {(
                task.skill === 3 && canPractice(w, 4)
                  ? w.audio_example
                  : wordPronunciation?.url
              )
                ? "Âm thanh khai báo; có thể dùng giọng tổng hợp dự phòng."
                : "Giọng tổng hợp của trình duyệt"}
              {wordPronunciation?.usesContext && task.skill === 2
                ? ". Dùng câu ví dụ để hỗ trợ phân biệt từ loại; giọng tổng hợp vẫn có thể nhấn sai trọng âm."
                : ""}
            </p>
            <button
              className="text-button"
              disabled={studyPending}
              onClick={onSkipListening}
            >
              Không nghe được? Bỏ qua lượt này
            </button>
          </>
        )}
        {task.skill === 4 && exercise.example_en && (
          <>
            <p className="recall-cues">Nghĩa mục tiêu: {w.meaning_vi}</p>
            <p className="context" lang="en">
              {cloze(exercise)}
            </p>
            <p className="fineprint">
              {task.context
                ? "Ngữ cảnh thứ hai · cùng nghĩa đang học."
                : "Ngữ cảnh gốc · cùng nghĩa đang học."}{" "}
              Điền từ mục tiêu; kết quả là luyện truy hồi trong câu, chưa xác
              nhận khả năng tự dùng từ linh hoạt.
            </p>
          </>
        )}
        {task.skill === 5 && (
          <p>
            Viết một câu sử dụng từ này. Kiểm tra cấu trúc tại máy không xác
            nhận toàn bộ nghĩa hoặc độ tự nhiên; lưu câu vẫn giữ lịch sử như
            trước.
          </p>
        )}
        {task.skill === 5 && (
          <WritingFeedback
            key={taskKey}
            state={state}
            wordId={w.id}
            initialText={answer}
            onTextChange={(value) => onUpdateDraft(value)}
            onCompositionDraft={(value) =>
              onUpdateDraft(value, revealed, hint, false)
            }
            disabled={!!feedback || studyPending}
            onSave={onSaveWriting}
            onOpenGrammar={onOpenGrammar}
          />
        )}
        {![0, 2, 5].includes(task.skill) && (
          <ImeTextarea
            key={taskKey}
            {...studyAnswerInputProps}
            aria-label="Câu trả lời"
            placeholder="Gõ câu trả lời…"
            value={answer}
            disabled={!!feedback || !!pendingAssessment || studyPending}
            onKeyDown={(e) => {
              const canSubmit =
                !feedback &&
                !pendingAssessment &&
                !studyPending &&
                !!answer.trim() &&
                (task.skill !== 3 || audioPlayed);
              if (shouldSubmitStudyAnswerOnKeyDown(e, { canSubmit })) {
                e.preventDefault();
                onSubmit();
              }
            }}
            onValueChange={(value) => onUpdateDraft(value)}
            onCompositionDraft={(value) =>
              onUpdateDraft(value, revealed, hint, false)
            }
          />
        )}{" "}
        {!feedback && !revealed && (
          <div className="study-actions">
            {![0, 2].includes(task.skill) && (
              <button
                className="primary"
                disabled={
                  !answer.trim() ||
                  studyPending ||
                  ([2, 3].includes(task.skill) && !audioPlayed)
                }
                onClick={() => onSubmit()}
              >
                {" "}
                {task.skill === 5 ? "Lưu câu" : "Kiểm tra"} <Check size={18} />
              </button>
            )}
            <button
              disabled={
                studyPending || ([2, 3].includes(task.skill) && !audioPlayed)
              }
              onClick={onReveal}
            >
              Mở đáp án{" "}
              {[0, 2].includes(task.skill) ? "để tự đánh giá" : "(có gợi ý)"}
            </button>
          </div>
        )}
        {revealed && (
          <div className="answer">
            <h3>
              {displayWord(w)}{" "}
              <button
                className="icon"
                aria-label={
                  wordPronunciation?.usesContext
                    ? "Nghe từ trong câu"
                    : "Nghe từ"
                }
                onClick={() =>
                  onSpeak(wordPronunciation!.text, wordPronunciation!.url)
                }
              >
                <Volume2 size={19} />
              </button>
            </h3>
            <p
              className="part-of-speech"
              aria-label={partOfSpeechCaption(w.part_of_speech)}
            >
              {formatPartOfSpeech(w.part_of_speech)}
            </p>
            <p>{w.meaning_vi}</p>
            {displayWord(w) !== w.word && (
              <p>
                Cách viết trong nguồn: <span lang="en">{w.word}</span>. Cả hai
                cách viết đều được chấp nhận.
              </p>
            )}
            {w.spelling_variants && (
              <p>
                Biến thể chính tả được chấp nhận:{" "}
                {w.spelling_variants.split("|").join(", ")}.
              </p>
            )}
            {exercise.example_en && <p lang="en">{exercise.example_en}</p>}
            <small lang="vi">{exercise.example_vi}</small>
            <UsageNotes
              word={w}
              originalReviewed={entry?.origin === "default"}
              speak={onSpeak}
              onExposeWrittenForms={onExposeForms}
              compact
            />
            {!feedback &&
              !pendingAssessment &&
              ([0, 2].includes(task.skill) ? (
                <div className="study-actions">
                  <button
                    disabled={
                      studyPending || (task.skill === 2 && !audioPlayed)
                    }
                    onClick={() => {
                      onSubmit(false, false);
                    }}
                  >
                    Quên
                  </button>
                  <button
                    disabled={
                      studyPending || (task.skill === 2 && !audioPlayed)
                    }
                    onClick={() => {
                      onSubmit(true, true);
                    }}
                  >
                    Nhớ khó
                  </button>
                  <button
                    className="primary"
                    disabled={
                      studyPending || (task.skill === 2 && !audioPlayed)
                    }
                    onClick={() => {
                      onSubmit(true, false);
                    }}
                  >
                    Nhớ rõ
                  </button>
                </div>
              ) : (
                <button
                  className="primary"
                  disabled={
                    studyPending ||
                    !answer.trim() ||
                    ([2, 3].includes(task.skill) && !audioPlayed)
                  }
                  onClick={() => onSubmit()}
                >
                  Lưu lượt có hỗ trợ
                </button>
              ))}
          </div>
        )}
        {pendingAssessment && !feedback && (
          <div
            className="notice"
            role="status"
            aria-label="Đối chiếu đáp án trước khi chấm"
          >
            <strong>Chưa khớp đáp án — chưa ghi kết quả</strong>
            {answer.trim() && (
              <p className="answer-diff" aria-label="Đối chiếu từng ký tự">
                <span>Đối chiếu chính tả: </span>
                <span lang="en">
                  {diffAnswerCharacters(answer, displayWord(w)).map(
                    (seg, idx) =>
                      seg.kind === "extra" ? (
                        <del key={idx}>{seg.text}</del>
                      ) : seg.kind === "missing" ? (
                        <ins key={idx}>{seg.text}</ins>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      ),
                  )}
                </span>
              </p>
            )}
            <p>{assessmentMismatchFeedback(task.skill)}</p>
            <p>
              Lịch ôn chưa thay đổi. Câu trả lời ban đầu được giữ nguyên; xem
              đáp án không tự tạo kết quả đúng.
            </p>
            <div className="study-actions">
              <button
                className="primary"
                disabled={studyPending}
                onClick={() => onSubmit(false, undefined, undefined, true)}
              >
                Tính sai và ôn lại
              </button>
              <button
                disabled={studyPending}
                onClick={() =>
                  onSubmit(
                    undefined,
                    undefined,
                    "Bạn chọn lưu không chấm sau khi đối chiếu đáp án. Chưa đủ căn cứ kết luận câu trả lời sai; lượt này không tính đúng/sai, không thay đổi lịch ôn và không xác nhận đã nhớ.",
                    true,
                  )
                }
              >
                Đề chưa rõ — lưu không chấm
              </button>
            </div>
          </div>
        )}
        {feedback && (
          <div className="notice success">
            {feedback}
            <button
              className="primary"
              disabled={studyPending}
              onClick={onNext}
            >
              Tiếp tục <ArrowRight size={17} />
            </button>
          </div>
        )}
        {!feedback && [1, 3, 4].includes(task.skill) && (
          <button
            className="text-button"
            disabled={studyPending}
            onClick={() => {
              const reason = prompt(
                "Vì sao câu hỏi chưa rõ? (Có thể để trống.) Lượt này sẽ được lưu chưa chấm, không tính đúng/sai và không thay đổi lịch ôn.",
              );
              if (reason === null) return;
              const explanation =
                "Bạn đã chọn bỏ qua chấm vì câu hỏi có thể có đáp án khác. " +
                "Lượt này không tính đúng/sai, không xác nhận đã nhớ và không thay đổi lịch ôn." +
                (reason.trim() ? ` Ghi chú của bạn: ${reason.trim()}` : "");
              onSubmit(undefined, undefined, explanation);
            }}
          >
            Bỏ qua chấm câu này
          </button>
        )}
        <button
          className="text-button report"
          disabled={studyPending}
          onClick={() => {
            const note = prompt("Mô tả điểm chưa rõ trong câu hỏi:");
            if (note) onReport(note);
          }}
        >
          Báo câu hỏi chưa rõ
        </button>
      </section>
    </>
  );
}
