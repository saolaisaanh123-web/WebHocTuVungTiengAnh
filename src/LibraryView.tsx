import { useState, type ChangeEvent, type RefObject } from "react";
import {
  ChevronRight,
  Download,
  Plus,
  Search,
  Upload,
  Volume2,
} from "lucide-react";
import {
  canPractice,
  markEntriesKnown,
  normalizeTopic,
  serialize,
  type Entry,
  type State,
  type Word,
} from "./core";
import { ImeInput } from "./ImeInput";
import { formatPartOfSpeech, partOfSpeechCaption } from "./part-of-speech";

type Props = {
  state: State;
  active: readonly Entry[];
  readyCount: number;
  search: string;
  setSearch: (value: string) => void;
  topic: string;
  setTopic: (value: string) => void;
  collection: string;
  setCollection: (value: string) => void;
  level: string;
  setLevel: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  selectOptions: (field: "topics" | "collections" | "level") => string[];
  collectionLabels: Readonly<Record<string, string>>;
  filterSummary: string;
  resetFilters: () => void;
  filtered: readonly Entry[];
  visibleWords: readonly Entry[];
  studiedIds: ReadonlySet<string>;
  searchPending: boolean;
  currentLibraryPage: number;
  pageCount: number;
  setLibraryPage: (page: number) => void;
  libraryExposureRef: RefObject<HTMLDivElement | null>;
  setEditor: (value: string | undefined) => void;
  displayWord: (word?: Word) => string;
  openDetail: (wordId: string) => void;
  onFileChange: (
    event: ChangeEvent<HTMLInputElement>,
    json?: boolean,
  ) => Promise<void>;
  onRefreshSource: () => void;
  downloadFile: (name: string, text: string, type?: string) => void;
  commit: (
    next: State,
    options?: { replace?: boolean },
    base?: State,
  ) => Promise<State>;
  notifyError: (error: unknown) => void;
};

export default function LibraryView({
  state,
  active,
  readyCount,
  search,
  setSearch,
  topic,
  setTopic,
  collection,
  setCollection,
  level,
  setLevel,
  status,
  setStatus,
  selectOptions,
  collectionLabels,
  filterSummary,
  resetFilters,
  filtered,
  visibleWords,
  studiedIds,
  searchPending,
  currentLibraryPage,
  pageCount,
  setLibraryPage,
  libraryExposureRef,
  setEditor,
  displayWord,
  openDetail,
  onFileChange,
  onRefreshSource,
  downloadFile,
  commit,
  notifyError,
}: Props) {
  const [triageSelected, setTriageSelected] = useState<string[]>([]);
  const [lastMarkedKnown, setLastMarkedKnown] = useState<string[]>([]);
  const triageCandidates = filtered
    .filter((e) => !e.known && !studiedIds.has(e.word.id))
    .slice(0, 20);
  const activeSelected = triageSelected.filter((id) =>
    triageCandidates.some((e) => e.word.id === id),
  );
  return (
    <>
      <div className="page-title">
        <div>
          <div className="eyebrow">KHÔNG GIAN TỪ VỰNG</div>
          <h1 tabIndex={-1}>Kho từ của bạn</h1>
          <p>
            {
              new Set(active.map((e) => e.word.word.normalize("NFC").trim()))
                .size
            }{" "}
            từ/cụm từ ·{" "}
            {active.filter((e) => !!e.word.meaning_vi?.trim()).length} mục có
            nghĩa ·{" "}
            {active.filter((e) => e.word.content_status === "reference").length}{" "}
            mục thiếu nghĩa phù hợp
          </p>
          <p className="fineprint">
            Kho mặc định đối chiếu từ/loại từ/CEFR theo bản lưu PDF Oxford.
            Nghĩa/ngữ liệu từ từ điển mở hoặc biên soạn được ghi riêng theo từng
            mục.{" "}
            <a
              href={import.meta.env.BASE_URL + "data/SOURCES.md"}
              target="_blank"
              rel="noreferrer"
            >
              Nguồn và phạm vi đối chiếu ↗
            </a>
          </p>
        </div>
        <button
          className="primary add-word"
          onClick={() =>
            setEditor(
              "id: \nword: \nmeaning_vi: \nexample_en: \nexample_vi: \ncollections: personal\n",
            )
          }
        >
          <Plus size={18} /> Thêm từ
        </button>
      </div>
      <div className="notice success">
        Oxford 5000:{" "}
        {new Set(
          active
            .filter((e) =>
              (e.word.collections || "")
                .split(",")
                .some((c) => c.startsWith("oxford-")),
            )
            .map((e) => e.word.word),
        ).size.toLocaleString("vi-VN")}{" "}
        đầu từ/cách viết. Nội dung đã rà soát:{" "}
        {active
          .filter(
            (e) =>
              e.word.content_status !== "dictionary" &&
              e.word.content_status !== "reference",
          )
          .length.toLocaleString("vi-VN")}{" "}
        mục. {readyCount.toLocaleString("vi-VN")} mục đủ điều kiện luyện. Mục
        chưa rà chất lượng chỉ để tra cứu, không tự đưa vào học hoặc chấm bài.
      </div>
      <p className="fineprint" data-testid="library-order">
        Thứ tự: A1 → A2 → B1 → B2 → C1 → C2; trong cùng trình độ, từ thông dụng
        hơn đứng trước theo tần suất tiếng Anh tổng hợp wordfreq. Cùng tần suất
        thì xếp A–Z. Mục chưa có CEFR nằm cuối; chưa có tần suất nằm sau các mục
        có dữ liệu trong cùng trình độ. Tần suất gộp cách viết không phân biệt
        hoa/thường, không xác nhận riêng từng nghĩa hoặc từ loại.
      </p>
      <div className="toolbar">
        <label className="search">
          <Search size={18} />
          <ImeInput
            aria-label="Tìm từ và nghĩa"
            aria-describedby="vocabulary-search-help"
            placeholder="Tìm từ, dạng động từ hoặc cách dùng…"
            value={search}
            onValueChange={setSearch}
          />
        </label>
        <select
          aria-label="Chủ đề"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        >
          <option value="">Mọi chủ đề</option>
          {selectOptions("topics").map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Bộ từ"
          value={collection}
          onChange={(e) => setCollection(e.target.value)}
        >
          <option value="">Mọi bộ từ</option>
          {selectOptions("collections").map((t) => (
            <option key={t} value={t}>
              {collectionLabels[t] || t}
            </option>
          ))}
        </select>
        <select
          aria-label="Trình độ"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
        >
          <option value="">Mọi trình độ</option>
          {selectOptions("level")
            .sort()
            .map((t) => (
              <option key={t}>{t}</option>
            ))}
        </select>
        <select
          aria-label="Trạng thái"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Mọi trạng thái</option>
          <option value="new">Chưa học</option>
          <option value="studied">Đã học</option>
          <option value="known">Tự đánh dấu đã biết</option>
          <option value="usage">Có cách dùng và ngữ cảnh bổ sung</option>
        </select>
      </div>
      <p className="fineprint" id="vocabulary-search-help">
        Tra cả dạng động từ và cách dùng đã đối chiếu; hỗ trợ tiếng Việt không
        dấu. Dạng tìm thấy không tự trở thành đáp án cho mọi câu.
      </p>
      <p className="fineprint">
        Phạm vi hiện tại: {filterSummary}{" "}
        <button onClick={resetFilters}>Xóa mọi bộ lọc</button>
      </p>
      <div className="file-actions">
        <label className="button">
          <Upload size={16} /> Nhập .txt
          <input
            type="file"
            accept=".txt,text/plain"
            hidden
            onChange={(e) => onFileChange(e)}
          />
        </label>
        <button
          onClick={() =>
            downloadFile("vocabulary.txt", serialize(active.map((e) => e.word)))
          }
        >
          <Download size={16} /> Tải kho .txt
        </button>
        <button onClick={onRefreshSource}>↻ Cập nhật kho mặc định</button>
        <span>Chỉnh sửa được lưu trên trình duyệt.</span>
      </div>
      <div
        className="word-grid"
        ref={libraryExposureRef}
        data-total-items={filtered.length}
        aria-busy={searchPending}
        tabIndex={-1}
        aria-label="Kết quả Kho từ"
      >
        {visibleWords.map((e) => (
          <button
            className="word-card"
            disabled={searchPending}
            key={e.word.id}
            onClick={() => openDetail(e.word.id)}
          >
            <div>
              <span className="word-topic">
                {normalizeTopic(e.word.topics?.split(",")[0] || "") ||
                  "Cá nhân"}
              </span>
              <Volume2 size={17} />
            </div>
            <h3>{displayWord(e.word)}</h3>
            <span
              className="part-of-speech"
              aria-label={partOfSpeechCaption(e.word.part_of_speech)}
            >
              {formatPartOfSpeech(e.word.part_of_speech)}
            </span>
            <p data-exposure-id={e.word.id}>{e.word.meaning_vi}</p>
            <small>
              {e.word.example_en ||
                "Nguồn chưa có ví dụ; bài điền ngữ cảnh sẽ không được tạo."}
            </small>
            {e.word.content_status === "reference" && (
              <small className="content-status">
                Chưa có nghĩa phù hợp · chỉ tra cứu
              </small>
            )}
            {e.word.content_status === "dictionary" && (
              <small className="content-status">
                {canPractice(e.word, 0)
                  ? "Đã rà để luyện"
                  : "Chỉ tra cứu · chưa rà chất lượng"}
              </small>
            )}
            <footer>
              <span>
                {e.known
                  ? "Tự đánh dấu đã biết"
                  : studiedIds.has(e.word.id)
                    ? "Đang học"
                    : "Chưa học"}
              </span>
              <ChevronRight size={16} />
            </footer>
          </button>
        ))}
      </div>
      {filtered.length > 60 && (
        <div className="library-pagination">
          <button
            disabled={currentLibraryPage === 1}
            onClick={() => setLibraryPage(currentLibraryPage - 1)}
          >
            ← Trang trước
          </button>
          <span>
            Trang {currentLibraryPage}/{pageCount} ·{" "}
            {filtered.length.toLocaleString("vi-VN")} mục
          </span>
          <button
            disabled={currentLibraryPage === pageCount}
            onClick={() => setLibraryPage(currentLibraryPage + 1)}
          >
            Trang sau →
          </button>
        </div>
      )}
      {searchPending && (
        <p role="status">Đang tìm trong kho từ… Bạn có thể tiếp tục nhập.</p>
      )}
      {!searchPending && !filtered.length && (
        <div className="empty-state">
          Không có từ phù hợp. Thử bỏ bộ lọc hoặc thêm từ của bạn.
        </div>
      )}
      {(triageCandidates.length > 0 || lastMarkedKnown.length > 0) && (
        <details className="panel">
          <summary>
            Lọc nhanh trình độ đầu vào — Rà từ đã biết (
            {triageCandidates.length} từ chưa học trong bộ lọc)
          </summary>
          <p className="fineprint">
            Chọn cấp độ nền tảng (A1/A2/B1) để bỏ qua nhanh những từ bạn đã nắm
            chắc khỏi hàng chờ từ mới. Không ảnh hưởng từ đã có lịch sử ôn và có
            thể hoàn tác ngay.
          </p>
          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              marginBottom: 10,
            }}
            role="group"
            aria-label="Lọc nhanh theo bậc CEFR"
          >
            {(["A1", "A2", "B1", "all"] as const).map((lv) => (
              <button
                key={lv}
                type="button"
                className={level === lv ? "primary" : "secondary"}
                onClick={() => setLevel(lv)}
              >
                {lv === "all" ? "Tất cả bậc" : `Bậc ${lv}`}
              </button>
            ))}
            {triageCandidates.length > 0 && (
              <>
                <button
                  type="button"
                  className="ghost"
                  onClick={() =>
                    setTriageSelected(triageCandidates.map((e) => e.word.id))
                  }
                >
                  Chọn cả lô ({triageCandidates.length})
                </button>
                {activeSelected.length > 0 && (
                  <button
                    type="button"
                    className="ghost"
                    onClick={() => setTriageSelected([])}
                  >
                    Bỏ chọn
                  </button>
                )}
              </>
            )}
          </div>
          <div className="study-preferences">
            {triageCandidates.map((e) => {
              const checked = activeSelected.includes(e.word.id);
              return (
                <label key={e.word.id}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) =>
                      setTriageSelected((prev) =>
                        event.target.checked
                          ? [...new Set([...prev, e.word.id])]
                          : prev.filter((id) => id !== e.word.id),
                      )
                    }
                  />
                  <span>
                    <strong lang="en">{displayWord(e.word)}</strong>
                    {e.word.level && (
                      <span className="muted"> [{e.word.level}]</span>
                    )}{" "}
                    — {e.word.meaning_vi}
                  </span>
                </label>
              );
            })}
          </div>
          <div
            style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}
          >
            <button
              type="button"
              className="primary"
              disabled={!activeSelected.length}
              onClick={() => {
                const ids = activeSelected;
                commit(markEntriesKnown(state, ids))
                  .then(() => {
                    setLastMarkedKnown(ids);
                    setTriageSelected([]);
                  })
                  .catch(notifyError);
              }}
            >
              Đánh dấu đã biết ({activeSelected.length} từ)
            </button>
            {lastMarkedKnown.length > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  const nextEntries = { ...state.entries };
                  for (const id of lastMarkedKnown) {
                    if (nextEntries[id]) {
                      nextEntries[id] = { ...nextEntries[id], known: false };
                    }
                  }
                  commit({ ...state, entries: nextEntries })
                    .then(() => setLastMarkedKnown([]))
                    .catch(notifyError);
                }}
              >
                Hoàn tác lô vừa đánh dấu ({lastMarkedKnown.length} từ)
              </button>
            )}
          </div>
        </details>
      )}
      <details className="panel">
        <summary>
          Mục đã lưu trữ (
          {Object.values(state.entries).filter((e) => e.archived).length})
        </summary>
        {Object.values(state.entries)
          .filter((e) => e.archived)
          .map((e) => (
            <p key={e.word.id}>
              {displayWord(e.word)}{" "}
              <button
                onClick={() =>
                  commit({
                    ...state,
                    entries: {
                      ...state.entries,
                      [e.word.id]: {
                        ...e,
                        archived: false,
                        archivedReason: undefined,
                      },
                    },
                  }).catch(notifyError)
                }
              >
                Khôi phục
              </button>
            </p>
          ))}
      </details>
    </>
  );
}
