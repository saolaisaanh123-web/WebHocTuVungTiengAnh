import {
  lazy,
  Suspense,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import { ArrowRight } from "lucide-react";
import AudioCheck from "./AudioCheck";
import { dialogues, listeningDialogues } from "./conversations";
import { record, skills, type State } from "./core";
import type {
  LearningMode,
  recommendWords,
  selectionModes,
} from "./recommendations";

const LazyMeaningPractice = lazy(() => import("./MeaningPractice"));
const LazyCollocationPractice = lazy(() => import("./CollocationPractice"));
const LazyConversationPractice = lazy(() => import("./ConversationPractice"));

type ConversationAttempt = NonNullable<State["conversations"]>[number];
type PracticeRecommendation = ReturnType<typeof recommendWords>[number];

type Props = {
  state: State;
  current: MutableRefObject<State>;
  conversationOpen: boolean;
  setConversationOpen: Dispatch<SetStateAction<boolean>>;
  conversationTargetIds: string[];
  setConversationTargetIds: (ids: string[]) => void;
  learningMode: LearningMode;
  selectionModesList: typeof selectionModes;
  changeLearningMode: (mode: LearningMode) => void;
  practice: number;
  setPractice: (skill: number) => void;
  practiceFilterSummary: string;
  searchPending: boolean;
  practiceEligibleCount: number;
  filteredCount: number;
  practiceRecommendations: readonly PracticeRecommendation[];
  commit: (
    next: State,
    options?: { replace?: boolean },
    base?: State,
  ) => Promise<State>;
  speak: (text: string) => void;
  saveConversation: (attempt: ConversationAttempt) => Promise<void>;
  exposeIds: (ids: string[]) => void;
  resetFilters: () => void;
  setPage: (page: string) => void;
  start: (
    scheduled?: boolean,
    only?: string | string[],
    skillOverride?: number,
  ) => void;
};

export default function PracticeHubView({
  state,
  current,
  conversationOpen,
  setConversationOpen,
  conversationTargetIds,
  setConversationTargetIds,
  learningMode,
  selectionModesList,
  changeLearningMode,
  practice,
  setPractice,
  practiceFilterSummary,
  searchPending,
  practiceEligibleCount,
  filteredCount,
  practiceRecommendations,
  commit,
  speak,
  saveConversation,
  exposeIds,
  resetFilters,
  setPage,
  start,
}: Props) {
  return (
    <>
      <div className="eyebrow">CHỦ ĐỘNG NHỚ LẠI</div>
      <h1 tabIndex={-1}>Luyện một chút, nhớ lâu hơn.</h1>
      <p>Luyện tự do có lưu bằng chứng nhưng không thay đổi lịch ôn.</p>
      <AudioCheck voice={state.voice} rate={state.rate} />
      <Suspense
        fallback={
          <p className="muted" role="status">
            Đang tải bài phân biệt nghĩa…
          </p>
        }
      >
        <LazyMeaningPractice
          state={state}
          onSave={async (result) => {
            const nextState = record(current.current, result, false);
            if (!nextState.history.some((answer) => answer.id === result.id))
              throw Error(
                "Mục từ không còn đủ điều kiện. Kết quả chưa được lưu.",
              );
            await commit(nextState);
          }}
          speak={speak}
        />
      </Suspense>
      <Suspense
        fallback={
          <p className="muted" role="status">
            Đang tải bài luyện cụm từ…
          </p>
        }
      >
        <LazyCollocationPractice
          state={state}
          onSave={async (result, scheduleIfWrong) => {
            const nextState = record(current.current, result, scheduleIfWrong);
            if (!nextState.history.some((answer) => answer.id === result.id))
              throw Error(
                "Mục từ không còn đủ điều kiện. Kết quả chưa được lưu.",
              );
            await commit(nextState);
          }}
          speak={speak}
        />
      </Suspense>
      <section className="panel">
        <h3>Hội thoại thực tế</h3>
        <p>
          {dialogues.length} đoạn hội thoại, gồm {listeningDialogues.length} bài
          nghe mới B1–C1. Nghe trước khi mở lời thoại, trả lời câu hỏi và xem
          nghĩa trong ngữ cảnh. Nội dung biên soạn sẵn; âm thanh dùng giọng đọc
          của thiết bị, ưu tiên Anh–Mỹ. Đọc hoặc nghe không tự tạo bằng chứng
          thành thạo.
        </p>
        <button
          className="primary"
          onClick={() => {
            setConversationTargetIds([]);
            setConversationOpen((value) => !value);
          }}
        >
          {conversationOpen ? "Thu gọn hội thoại" : "Mở luyện hội thoại"}
        </button>
      </section>
      {conversationOpen && (
        <Suspense
          fallback={
            <p className="muted" role="status">
              Đang tải hội thoại thực tế…
            </p>
          }
        >
          <LazyConversationPractice
            state={state}
            targetIds={conversationTargetIds}
            onSave={saveConversation}
            onExpose={exposeIds}
            onClose={() => setConversationOpen(false)}
          />
        </Suspense>
      )}
      <label className="setting-row">
        Cách chọn từ luyện
        <select
          aria-label="Chế độ luyện từ"
          value={learningMode}
          onChange={(e) => changeLearningMode(e.target.value as LearningMode)}
        >
          {selectionModesList.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <div className="practice-grid">
        {skills.map((s, i) => (
          <button
            key={s}
            className={"practice-card " + (practice === i ? "chosen" : "")}
            onClick={() => setPractice(i)}
          >
            <span className="step-number green">0{i + 1}</span>
            <h3>{s}</h3>
            <p>
              {
                [
                  "Nhìn từ → tự nhớ nghĩa, rồi mở đáp án.",
                  "Nhìn nghĩa → gõ từ tiếng Anh.",
                  "Nghe từ → tự nhớ nghĩa.",
                  "Nghe câu → gõ từ còn thiếu trong ngữ cảnh.",
                  "Điền từ còn thiếu trong câu.",
                  "Viết câu, kiểm tra cấu trúc đã hỗ trợ và lưu bản sửa.",
                ][i]
              }
            </p>
            <span>
              {[0, 2].includes(i)
                ? "Tự đánh giá"
                : i === 5
                  ? "Phản hồi cấu trúc tại máy"
                  : "Chấm theo đáp án khai báo"}
            </span>
          </button>
        ))}
      </div>
      <p>
        Phạm vi hiện tại: {practiceFilterSummary}{" "}
        <button onClick={resetFilters}>Xóa mọi bộ lọc</button>{" "}
        <button onClick={() => setPage("library")}>
          Chọn bộ lọc trong Kho từ
        </button>
      </p>
      <button
        className="primary"
        disabled={searchPending || !practiceRecommendations.length}
        onClick={() => start(false)}
      >
        Bắt đầu luyện · {practiceRecommendations.length} mục{" "}
        <ArrowRight size={18} />
      </button>
      <p className="fineprint">
        {practiceEligibleCount.toLocaleString("vi-VN")} mục đủ điều kiện cho
        dạng bài đang chọn trong {filteredCount.toLocaleString("vi-VN")} mục
        khớp bộ lọc. Ưu tiên theo chế độ đang chọn; mỗi phiên tối đa 20 mục. Bài
        nghe cần âm thanh hoạt động trên thiết bị.
      </p>
      {practiceRecommendations[0] ? (
        <p className="fineprint">
          <strong>Lý do ưu tiên lượt đầu:</strong>{" "}
          {practiceRecommendations[0].reason}
        </p>
      ) : (
        <p>
          Chưa có mục phù hợp với chế độ này. Bạn có thể đổi chế độ hoặc xóa bộ
          lọc.
        </p>
      )}
    </>
  );
}
