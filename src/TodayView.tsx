import type { RefObject } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Leaf,
  Sparkles,
  Target,
} from "lucide-react";
import type { analyzeLearning } from "./analytics";
import { formatDisplayIpa, type Entry, type State, type Word } from "./core";
import type {
  LearningMode,
  rankNewWords,
  selectionModes,
} from "./recommendations";
import type {
  estimateStudyMinutes,
  planScheduledStudy,
} from "./session-planning";

type LearningReport = ReturnType<typeof analyzeLearning>;
type TodayPlan = ReturnType<typeof planScheduledStudy>;
type EstimatedMinutes = ReturnType<typeof estimateStudyMinutes>;
type RankedRecommendation = ReturnType<typeof rankNewWords>[number];

type Props = {
  state: State;
  activeCount: number;
  readyCount: number;
  fresh: readonly Entry[];
  freshRecommendations: readonly RankedRecommendation[];
  heroWordId: string | undefined;
  heroExposureRef: RefObject<HTMLDivElement | null>;
  resumable: boolean;
  todayPlan: TodayPlan;
  estimatedMinutes: EstimatedMinutes;
  estimatedTasksCount: number;
  dueCount: number;
  dueWords: number;
  overdue: number;
  planned: number;
  studiedTodayCount: number;
  learningMode: LearningMode;
  selectionModesList: typeof selectionModes;
  level: string;
  setLevel: (value: string) => void;
  learningReport: LearningReport;
  summary: string | undefined;
  collectionCounts: ReadonlyMap<string, number>;
  displayWord: (word?: Word) => string;
  setPage: (page: string) => void;
  setCollection: (collection: string) => void;
  resetFilters: () => void;
  changeLearningMode: (mode: LearningMode) => void;
  openWritingReview: () => void;
  openConversation: (targetIds?: string[]) => void;
  start: (
    scheduled?: boolean,
    only?: string | string[],
    skillOverride?: number,
  ) => void;
};

export default function TodayView({
  state,
  activeCount,
  readyCount,
  fresh,
  freshRecommendations,
  heroWordId,
  heroExposureRef,
  resumable,
  todayPlan,
  estimatedMinutes,
  estimatedTasksCount,
  dueCount,
  dueWords,
  overdue,
  planned,
  studiedTodayCount,
  learningMode,
  selectionModesList,
  level,
  setLevel,
  learningReport,
  summary,
  collectionCounts,
  displayWord,
  setPage,
  setCollection,
  resetFilters,
  changeLearningMode,
  openWritingReview,
  openConversation,
  start,
}: Props) {
  return (
    <>
      <div className="greeting">
        <div>
          <div className="eyebrow">MỘT CHÚT MỖI NGÀY, MỘT CHẶNG ĐƯỜNG DÀI</div>
          <h1 tabIndex={-1}>
            Hôm nay, mình học gì? <span className="wave">☀</span>
          </h1>
          <p>Cùng xây nền tảng vững chắc cho hành trình IELTS của bạn.</p>
        </div>
        <span className="date">
          <CalendarDays size={16} />
          {new Date().toLocaleDateString("vi-VN", {
            day: "numeric",
            month: "long",
          })}
        </span>
      </div>
      <section className="hero">
        <div className="hero-copy">
          <span className="pill">
            <span /> KẾ HOẠCH HÔM NAY
          </span>
          <h2>
            Từng từ nhỏ.
            <br />
            Tự tin lớn dần.
          </h2>
          <p>
            Ôn lại điều đã biết, khám phá điều mới.
            <br />
            Một buổi học ngắn cũng là một bước tiến.
          </p>
          <button
            className="primary light"
            onClick={() => (state.session ? setPage("learn") : start())}
          >
            {state.session ? "Tiếp tục phiên học" : "Bắt đầu học"}
            <ArrowRight size={18} />
          </button>
          {state.pausedScheduled && (
            <button className="primary light" onClick={() => start(true)}>
              Tiếp tục phiên ôn theo lịch <ArrowRight size={18} />
            </button>
          )}
          <small>
            Ưu tiên ôn từ cũ trước · Khoảng {estimatedMinutes.min}–
            {estimatedMinutes.max} phút
            {" · "}
            {estimatedTasksCount} lượt
            {resumable ? " còn lại" : " dự kiến"}
            <br />
            Ước tính theo dạng bài, chưa gồm thời gian nghỉ hoặc sửa sai.
          </small>
        </div>
        <div className="hero-art" aria-hidden="true" ref={heroExposureRef}>
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <span className="art-star star-one">✧</span>
          <span className="art-star star-two">✦</span>
          <div className="floating-card back-card">
            <span>mỗi ngày</span>
            <small>mỗi ngày một chút</small>
          </div>
          <div className="floating-card front-card">
            <span className="card-label">YOUR NEXT CHAPTER</span>
            <div className="plant">🌱</div>
            <strong>{displayWord(fresh[0]?.word) || "Sẵn sàng học"}</strong>
            <span className="phonetic">
              {formatDisplayIpa(fresh[0]?.word.ipa) ||
                "một từ mới, một khởi đầu"}
            </span>
            <div className="art-line" />
            <small data-exposure-id={heroWordId}>
              {fresh[0]?.word.meaning_vi || "Thêm từ để bắt đầu"}
            </small>
          </div>
          <div className="art-chip">
            <Check size={14} /> Tiến bộ theo cách của bạn
          </div>
        </div>
      </section>
      {!resumable &&
        (todayPlan.remainingReviews > 0 ||
          todayPlan.remainingContinuing > 0) && (
          <p className="notice" role="status">
            Phiên mới tối đa {todayPlan.taskLimit} lượt ban đầu, khoảng{" "}
            {todayPlan.budgetMinutes} phút theo dạng bài. Còn{" "}
            {todayPlan.remainingReviews} lượt đến hạn và{" "}
            {todayPlan.remainingContinuing} lượt học tiếp cho phiên sau. Các
            lịch này được giữ nguyên; tạm dừng thêm từ mới khi phiên còn đầy
            lượt ôn.
          </p>
        )}
      <div className="stats">
        <div className="stat">
          <span className="stat-icon peach">
            <CalendarDays size={21} />
          </span>
          <span>
            Đến hạn ôn
            <strong>
              {dueWords}
              <small>mục</small>
            </strong>
            <em>
              {overdue ? `${overdue} mục quá hạn` : "Chưa có mục quá hạn"}
            </em>
          </span>
        </div>
        <div className="stat">
          <span className="stat-icon green">
            <Sparkles size={21} />
          </span>
          <span>
            Từ mới hôm nay
            <strong>
              {planned}
              <small>mục</small>
            </strong>
            <em>Mục tiêu {state.daily} từ / ngày</em>
          </span>
        </div>
        <div className="stat">
          <span className="stat-icon purple">
            <BookOpen size={21} />
          </span>
          <span>
            Đã học hôm nay
            <strong>
              {studiedTodayCount}
              <small>mục</small>
            </strong>
            <em>Mỗi lần nhớ lại đều có ý nghĩa</em>
          </span>
        </div>
      </div>
      <div className="panel">
        <label className="setting-row">
          Cách chọn từ cho phiên mới
          <select
            aria-label="Chế độ chọn từ"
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
        <p className="fineprint">
          {
            selectionModesList.find((m) => m.value === learningMode)
              ?.description
          }{" "}
          Lịch ôn đến hạn và phiên đang dở được giữ nguyên.
        </p>
        <label>
          Trình độ của từ mới trong kế hoạch hôm nay{" "}
          <select
            aria-label="Trình độ từ mới hôm nay"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          >
            <option value="">Mọi trình độ, theo chế độ đã chọn</option>
            {["A1", "A2", "B1", "B2", "C1", "C2"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <p className="fineprint">
          {readyCount.toLocaleString("vi-VN")} mục đủ điều kiện luyện ·{" "}
          {(activeCount - readyCount).toLocaleString("vi-VN")} mục còn lại vẫn
          tra cứu được, chưa tự đưa vào bài học. Bộ lọc trình độ chỉ giới hạn từ
          mới; các mục đến hạn vẫn được ôn.
        </p>
        {freshRecommendations[0] && (
          <p className="fineprint" data-testid="recommendation-reason">
            <strong>
              Gợi ý tiếp: {displayWord(freshRecommendations[0].entry.word)}.
            </strong>{" "}
            {freshRecommendations[0].reason}
          </p>
        )}
        {learningMode === "weak" && !fresh.length && (
          <p>
            Chưa có từ yếu chưa ghi danh để giới thiệu.{" "}
            <button onClick={() => setPage("practice")}>
              Đến luyện củng cố
            </button>
            . Lượt đến hạn vẫn được ôn bình thường.
          </p>
        )}
      </div>
      {learningReport.recommendations[0] && (
        <section className="panel">
          <h3>Hôm nay tôi nên tập trung vào đâu?</h3>
          <p>{learningReport.recommendations[0].reason}</p>
          <button
            onClick={() => {
              const r = learningReport.recommendations[0];
              if (r.action === "writing") openWritingReview();
              else if (r.action === "conversation") openConversation(r.ids);
              else start(false, r.ids, r.skill);
            }}
          >
            Luyện ngay
          </button>{" "}
          <button className="text-button" onClick={() => setPage("progress")}>
            Xem phân tích tiến độ
          </button>
          {dueCount > 0 && (
            <p className="fineprint">
              Ưu tiên {dueCount} lượt kỹ năng đến hạn ở nút Bắt đầu học; luyện
              tự do không dời lịch ôn.
            </p>
          )}
        </section>
      )}
      {summary && (
        <section
          className="notice success session-summary"
          aria-label="Kết quả phiên học"
        >
          <h3>Phiên này đã hoàn thành</h3>
          {summary.split("\n").map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </section>
      )}
      {dueCount > 20 && (
        <div className="notice">
          Ưu tiên xử lý lượt ôn trước. Mỗi phiên mới tối đa{" "}
          {todayPlan.taskLimit} lượt; từ mới chỉ được thêm khi còn chỗ và không
          bỏ lại lượt ôn đến hạn.
        </div>
      )}
      <div className="dashboard-grid">
        <section className="panel pathway">
          <div className="section-heading">
            <h3>Một buổi học, bốn bước nhỏ</h3>
            <span className="muted">HỌC ĐỂ NHỚ LÂU</span>
          </div>
          {[
            [
              "01",
              "Ôn lại từ đến hạn",
              "Đánh thức những gì bạn đã học.",
              "peach",
            ],
            [
              "02",
              "Khám phá từ mới",
              "Hiểu từ qua nghĩa và ngữ cảnh.",
              "green",
            ],
            [
              "03",
              "Thử tự nhớ lại",
              "Không nhìn đáp án, thử sức mình.",
              "purple",
            ],
            [
              "04",
              "Đặt câu của riêng bạn",
              "Biến từ mới thành điều bạn muốn nói.",
              "blue",
            ],
          ].map(([n, title, sub, color]) => (
            <div className="path-step" key={n}>
              <span className={"step-number " + color}>{n}</span>
              <div>
                <strong>{title}</strong>
                <p>{sub}</p>
              </div>
              {n !== "04" && <ChevronRight size={16} />}
            </div>
          ))}
        </section>
        <section className="panel insight">
          <div className="section-heading">
            <h3>Hiểu rõ điều mình đã nhớ</h3>
            <span className="mini-leaf">
              <Leaf size={18} />
            </span>
          </div>
          <p>Nhìn hiểu, tự viết và nghe nhận ra là những kỹ năng khác nhau.</p>
          <div className="empty-chart">
            <div className="insight-symbol">
              <Target size={45} strokeWidth={1} />
              <Leaf size={19} />
            </div>
            <span>
              {state.history.length
                ? `${state.history.length} lượt học đã lưu`
                : "Hành trình của bạn bắt đầu từ đây"}
            </span>
            <small>
              {state.history.length
                ? "Xem bằng chứng theo từng kỹ năng."
                : "Học buổi đầu để có dữ liệu tiến độ thực tế."}
            </small>
          </div>
          <button className="text-button" onClick={() => setPage("progress")}>
            Khám phá tiến độ <ArrowRight size={16} />
          </button>
          <small className="fineprint">
            Bằng chứng thật · Không quy đổi thành band IELTS
          </small>
        </section>
      </div>
      <section className="collection-section">
        <div className="section-heading">
          <div>
            <h3>Kho từ, theo cách của bạn</h3>
            <p>Học song song nền tảng và chủ đề bạn quan tâm.</p>
          </div>
          <button className="text-button" onClick={() => setPage("library")}>
            Xem kho từ <ArrowRight size={16} />
          </button>
        </div>
        <div className="collections">
          {[
            [
              "foundation",
              "Aa",
              "Xây nền tảng",
              "Từng bước làm quen với từ thông dụng.",
              "green",
            ],
            [
              "ielts",
              "◎",
              "IELTS theo chủ đề",
              "Kết nối từ vựng với thế giới xung quanh.",
              "peach",
            ],
            [
              "personal",
              "✎",
              "Từ của riêng bạn",
              "Gom những từ bạn gặp trên hành trình.",
              "purple",
            ],
          ].map(([key, icon, title, sub, color]) => (
            <button
              className="collection-card"
              key={key}
              onClick={() => {
                resetFilters();
                setCollection(key);
                setPage("library");
              }}
            >
              <span className={"collection-icon " + color}>{icon}</span>
              <h4>{title}</h4>
              <p>{sub}</p>
              <div>
                {collectionCounts.get(key) || 0} mục từ <ArrowRight size={17} />
              </div>
            </button>
          ))}
        </div>
      </section>
      <div className="bottom-note">
        <Leaf size={15} /> Học để sử dụng, không chỉ để đếm số từ. Mỗi người có
        một nhịp đi riêng.
      </div>
    </>
  );
}
