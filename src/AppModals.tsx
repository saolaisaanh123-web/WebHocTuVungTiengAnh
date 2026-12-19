import type { ChangeEvent, MutableRefObject, ReactNode } from "react";
import { Download, Upload, X } from "lucide-react";
import {
  contentKey,
  diff,
  merge,
  parse,
  read,
  serialize,
  skills,
  validateBackup,
  type Session,
  type State,
  type Word,
} from "./core";
import WordDetail from "./DictionaryEntry";
import {
  exposureEventsForSnapshot,
  mergeExposureEvents,
} from "./exposure-events";
import { ImeTextarea } from "./ImeInput";
import type { getOfflineStatus } from "./offline";
import { mergeBackupSchedules } from "./schedule-state";
import { rebaseState } from "./storage";
import { clearSyncBinding } from "./sync";
import SyncSettings from "./SyncSettings";

export type PendingImport = {
  words: Word[];
  origin: string;
  version?: string;
};

type Props = {
  state: State;
  current: MutableRefObject<State>;
  detail: string | undefined;
  setDetail: (id: string | undefined) => void;
  editor: string | undefined;
  setEditor: (value: string | undefined) => void;
  pending: PendingImport | undefined;
  setPending: (value: PendingImport | undefined) => void;
  setAvailableWords: (words: Word[] | undefined) => void;
  settings: boolean;
  setSettings: (open: boolean) => void;
  backup: State | undefined;
  setBackup: (value: State | undefined) => void;
  replace: boolean;
  setReplace: (value: boolean) => void;
  notice: string;
  setNotice: (message: string) => void;
  offlineStatus: ReturnType<typeof getOfflineStatus>;
  setPage: (page: string) => void;
  displayWord: (word?: Word) => string;
  speak: (text: string) => void;
  exposeForms: (wordId: string, forms: string[]) => void;
  openDetail: (wordId: string) => void;
  onStartWritingFromDetail: (wordId: string) => void;
  commit: (
    next: State,
    options?: { replace?: boolean },
    base?: State,
  ) => Promise<State>;
  notifyError: (error: unknown) => void;
  onFileChange: (
    event: ChangeEvent<HTMLInputElement>,
    json?: boolean,
  ) => Promise<void>;
  flushWritingDrafts: () => Promise<void>;
  clearDraftTimer: () => void;
  persistDraft: (draft?: Session["draft"]) => Promise<void>;
  clearAnswerDraft: () => void;
  downloadFile: (name: string, text: string, type?: string) => void;
};

export default function AppModals({
  state,
  current,
  detail,
  setDetail,
  editor,
  setEditor,
  pending,
  setPending,
  setAvailableWords,
  settings,
  setSettings,
  backup,
  setBackup,
  replace,
  setReplace,
  notice,
  setNotice,
  offlineStatus,
  setPage,
  displayWord,
  speak,
  exposeForms,
  openDetail,
  onStartWritingFromDetail,
  commit,
  notifyError,
  onFileChange,
  flushWritingDrafts,
  clearDraftTimer,
  persistDraft,
  clearAnswerDraft,
  downloadFile,
}: Props) {
  const modal = (content: ReactNode, close: () => void) => (
    <div className="scrim" onClick={close}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={
          backup
            ? "Khôi phục bản sao lưu"
            : pending
              ? "Xem trước cập nhật kho"
              : editor !== undefined
                ? "Biên tập mục từ"
                : settings
                  ? "Cài đặt và sao lưu"
                  : "Chi tiết mục từ"
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-controls">
          <button className="close icon" aria-label="Đóng" onClick={close}>
            <X size={20} />
          </button>
        </div>
        <div className="modal-content" tabIndex={0}>
          {notice && (
            <div className="notice" role="status">
              {notice}
              <button
                className="icon"
                aria-label="Đóng thông báo"
                onClick={() => setNotice("")}
              >
                <X size={15} />
              </button>
            </div>
          )}
          {content}
        </div>
      </section>
    </div>
  );

  return (
    <>
      {detail &&
        state.entries[detail] &&
        modal(
          <WordDetail
            entry={state.entries[detail]}
            state={state}
            speak={speak}
            onExposeWrittenForms={exposeForms}
            onOpenRelated={openDetail}
            onWrite={onStartWritingFromDetail}
            edit={() => {
              setEditor(serialize([state.entries[detail].word]));
              setDetail(undefined);
            }}
            change={(e) =>
              commit({
                ...state,
                entries: { ...state.entries, [detail]: e },
              }).catch(notifyError)
            }
          />,
          () => setDetail(undefined),
        )}
      {editor !== undefined &&
        modal(
          <>
            <h2>Biên tập mục từ</h2>
            <p>
              Giữ nguyên ID để giữ lịch sử. Đổi nghĩa hoặc đáp án sẽ đặt lại
              lịch ôn liên quan; nếu tạo nghĩa riêng, dùng ID mới.
            </p>
            <ImeTextarea
              className="editor"
              aria-label="Nội dung mục từ"
              value={editor}
              onValueChange={setEditor}
            />
            <button
              className="primary"
              onClick={() => {
                try {
                  const words = parse(editor);
                  if (words.length !== 1)
                    throw Error("Chỉ chỉnh sửa một mục mỗi lần.");
                  const word = words[0];
                  const schedules = { ...state.schedules };
                  const old = state.entries[word.id];
                  if (old)
                    skills.forEach((_, skill) => {
                      if (
                        contentKey(old.word, skill) !== contentKey(word, skill)
                      )
                        delete schedules[`${word.id}:${skill}`];
                    });
                  commit({
                    ...state,
                    schedules,
                    entries: {
                      ...state.entries,
                      [word.id]: {
                        ...state.entries[word.id],
                        word,
                        origin: "personal",
                        archived: false,
                        archivedReason: undefined,
                      },
                    },
                  })
                    .then(() => {
                      setEditor(undefined);
                      setNotice(
                        "Đã lưu trên trình duyệt. Xuất .txt để sửa file trong repository.",
                      );
                    })
                    .catch(notifyError);
                } catch (e) {
                  notifyError(e);
                }
              }}
            >
              Lưu trên trình duyệt
            </button>
          </>,
          () => setEditor(undefined),
        )}
      {pending &&
        modal(
          <>
            <h2>Xem trước cập nhật kho</h2>
            <p>
              Nguồn:{" "}
              {pending.origin === "default"
                ? "Kho mặc định trong repository"
                : "File cá nhân"}
            </p>
            <div className="preview-counts">
              {Object.entries(diff(state, pending.words, pending.origin)).map(
                ([key, n]) => (
                  <div key={key}>
                    <strong>{n}</strong>
                    {
                      (
                        {
                          added: "Thêm mới",
                          changed: "Nội dung thay đổi",
                          archived: "Lưu trữ",
                          revived: "Khôi phục từ nguồn",
                        } as Record<string, string>
                      )[key]
                    }
                  </div>
                ),
              )}
            </div>
            <p>
              Không xóa lịch sử. Chỉ lưu trữ mục biến mất khỏi cùng nguồn. File
              cá nhân giữ ưu tiên khi cập nhật mặc định; trùng ID với file cá
              nhân sẽ được bỏ qua.
            </p>
            <div className="preview-list">
              {pending.words.slice(0, 60).map((w) => (
                <p key={w.id}>
                  {displayWord(w)} — {w.meaning_vi}
                </p>
              ))}
            </div>
            {pending.words.length > 60 && (
              <p className="fineprint">
                Xem trước 60/{pending.words.length.toLocaleString("vi-VN")} mục.
                Xác nhận sẽ áp dụng đầy đủ các mục hợp lệ trong file.
              </p>
            )}
            <button
              className="primary"
              onClick={() =>
                commit({
                  ...merge(state, pending.words, pending.origin),
                  sourceVersion:
                    pending.origin === "default"
                      ? pending.version
                      : state.sourceVersion,
                })
                  .then(() => {
                    setPending(undefined);
                    if (pending.origin === "default")
                      setAvailableWords(undefined);
                    setNotice(
                      "Đã cập nhật kho từ, giữ nguyên tiến độ theo ID.",
                    );
                  })
                  .catch(notifyError)
              }
            >
              Xác nhận cập nhật
            </button>
          </>,
          () => setPending(undefined),
        )}
      <div hidden={!settings}>
        {modal(
          <>
            <h2>Góc học của bạn</h2>
            <p className="fineprint" aria-live="polite">
              {import.meta.env.PROD
                ? offlineStatus.message
                : "Bản phát triển lưu dữ liệu tại máy; tải lại ngoại tuyến được bật và kiểm tra trong bản build production."}
            </p>
            <label className="setting-row">
              Từ mới / ngày
              <input
                type="number"
                min={1}
                max={30}
                step={1}
                value={state.daily}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n))
                    commit({
                      ...state,
                      daily: Math.min(30, Math.max(1, Math.round(n))),
                    }).catch(notifyError);
                }}
              />
            </label>
            <label className="setting-row">
              Mức ưu tiên từ mới
              <select
                aria-label="Mức ưu tiên từ mới"
                value={state.learningFloor || "all"}
                onChange={(e) =>
                  commit({
                    ...state,
                    learningFloor: e.target.value as State["learningFloor"],
                  }).catch(notifyError)
                }
              >
                <option value="all">Tất cả trình độ</option>
                <option value="A2">Từ A2 trở lên</option>
                <option value="B1">Từ B1 trở lên</option>
                <option value="B2">Từ B2 trở lên</option>
                <option value="C1">Từ C1 trở lên</option>
              </select>
            </label>
            <fieldset className="study-preferences">
              <legend>Kỹ năng ưu tiên ở phiên mới</legend>
              {skills.map((label, index) => {
                const selected = state.studySkills || [0, 1, 2, 3, 4, 5];
                return (
                  <label key={label}>
                    <input
                      type="checkbox"
                      checked={selected.includes(index)}
                      disabled={
                        selected.length === 1 && selected.includes(index)
                      }
                      onChange={(e) =>
                        commit({
                          ...state,
                          studySkills: e.target.checked
                            ? [...selected, index].sort((a, b) => a - b)
                            : selected.filter((skill) => skill !== index),
                        }).catch(notifyError)
                      }
                    />
                    {label}
                  </label>
                );
              })}
            </fieldset>
            <p className="fineprint">
              Chọn mức phù hợp nếu bạn đã có nền tảng. Mục chưa có CEFR vẫn được
              xét và ghi rõ thiếu dữ liệu. Các lựa chọn áp dụng cho từ mới và kỹ
              năng chưa bắt đầu ở phiên mới; mọi lượt đến hạn vẫn được giữ.
              Phiên đang học và lịch sử không thay đổi.
            </p>
            <label className="setting-row">
              Giọng đọc ưu tiên
              <select
                value={state.voice}
                onChange={(e) =>
                  commit({ ...state, voice: e.target.value }).catch(notifyError)
                }
              >
                <option value="en-US">Anh–Mỹ</option>
                <option value="en-GB">Anh–Anh</option>
              </select>
            </label>
            <p className="fineprint">
              Giọng ưu tiên cũng chọn cách viết Anh–Mỹ đã đối chiếu nếu có. Cài
              đặt đã lưu được giữ nguyên; âm thanh URL và câu ví dụ theo dữ liệu
              của mục từ.
            </p>
            <label className="setting-row">
              Tốc độ đọc
              <select
                value={state.rate}
                onChange={(e) =>
                  commit({ ...state, rate: Number(e.target.value) }).catch(
                    notifyError,
                  )
                }
              >
                <option value={0.65}>Chậm · 0.65×</option>
                <option value={0.85}>Vừa · 0.85×</option>
                <option value={1}>Tự nhiên · 1×</option>
              </select>
            </label>
            <button onClick={() => speak("Ready to learn")}>
              Nghe thử giọng tổng hợp
            </button>
            <hr />
            <h3>Sao lưu dữ liệu</h3>
            <p>
              IndexedDB lưu trên trình duyệt này. Đồng bộ chỉ hoạt động sau khi
              cấu hình và liên kết tài khoản bên dưới. JSON luôn là bản sao dự
              phòng, không chứa thông tin đăng nhập.
            </p>
            <div className="file-actions">
              <button
                onClick={async () => {
                  try {
                    await flushWritingDrafts();
                    clearDraftTimer();
                    await persistDraft();
                    const latest = await read();
                    downloadFile(
                      "jeongyeon-backup.json",
                      JSON.stringify(latest, null, 2),
                      "application/json",
                    );
                  } catch (error) {
                    notifyError(error);
                  }
                }}
              >
                <Download size={16} /> Sao lưu toàn bộ JSON
              </button>
              <label className="button">
                <Upload size={16} /> Khôi phục JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(e) => onFileChange(e, true)}
                />
              </label>
            </div>
            <p className="fineprint">
              JSON chứa kho từ, phiên học, lịch ôn và lịch sử. File .txt chỉ
              chứa nội dung học.
            </p>
            <SyncSettings
              state={state}
              onMerge={async (incoming, expectedBase) => {
                const base = current.current;
                const before = expectedBase || base;
                const next = rebaseState(
                  before,
                  {
                    ...incoming,
                    session: before.session,
                    pausedScheduled: before.pausedScheduled,
                    sourceVersion: before.sourceVersion,
                  },
                  base,
                );
                validateBackup(next);
                await commit(next, undefined, base);
              }}
            />
          </>,
          () => setSettings(false),
        )}
      </div>
      {backup &&
        modal(
          <>
            <h2>Khôi phục bản sao lưu</h2>
            <p>
              {Object.keys(backup.entries).length} mục từ ·{" "}
              {backup.history.length} lượt lịch sử ·{" "}
              {Object.keys(backup.schedules).length} lịch kỹ năng
            </p>
            <label className="setting-row">
              Cách khôi phục
              <select
                value={replace ? "replace" : "merge"}
                onChange={(e) => setReplace(e.target.value === "replace")}
              >
                <option value="merge">Hợp nhất (giữ dữ liệu hiện tại)</option>
                <option value="replace">Thay thế toàn bộ</option>
              </select>
            </label>
            <p>
              {replace
                ? "Cảnh báo: toàn bộ dữ liệu hiện tại sẽ được thay thế. Hãy xuất JSON trước."
                : "Mục trùng ID và lịch ôn dùng bản hiện tại; lịch sử hợp nhất theo ID lượt, không cộng trùng. Phiên hiện tại được giữ."}
            </p>
            <button
              className="primary"
              onClick={async () => {
                try {
                  if (replace && !confirm("Thay thế toàn bộ dữ liệu hiện tại?"))
                    return;
                  await flushWritingDrafts();
                  clearDraftTimer();
                  await persistDraft();
                  const latestState = await read();
                  if (replace) clearSyncBinding();
                  const combined = replace
                    ? backup
                    : {
                        ...latestState,
                        entries: { ...backup.entries, ...latestState.entries },
                        schedules: mergeBackupSchedules(latestState, backup),
                        exposureEvents: mergeExposureEvents(
                          exposureEventsForSnapshot(latestState),
                          exposureEventsForSnapshot(backup),
                        ),
                        writingDrafts: {
                          ...backup.writingDrafts,
                          ...latestState.writingDrafts,
                        },
                        exposures: Object.fromEntries(
                          [
                            ...new Set([
                              ...Object.keys(backup.exposures || {}),
                              ...Object.keys(latestState.exposures || {}),
                            ]),
                          ].map((id) => [
                            id,
                            Math.max(
                              backup.exposures?.[id] || 0,
                              latestState.exposures?.[id] || 0,
                            ),
                          ]),
                        ),
                        history: [
                          ...new Map(
                            [...backup.history, ...latestState.history].map(
                              (h) => [h.id, h],
                            ),
                          ).values(),
                        ].sort((a, b) => a.time - b.time),
                        writing: [
                          ...new Map(
                            [
                              ...(backup.writing || []),
                              ...(latestState.writing || []),
                            ].map((a) => [a.id, a]),
                          ).values(),
                        ].sort((a, b) => a.time - b.time),
                        conversations: [
                          ...new Map(
                            [
                              ...(backup.conversations || []),
                              ...(latestState.conversations || []),
                            ].map((a) => [a.id, a]),
                          ).values(),
                        ].sort((a, b) => a.time - b.time),
                      };
                  await commit(combined, { replace }, latestState);
                  setBackup(undefined);
                  if (replace) {
                    setPage("today");
                    clearAnswerDraft();
                  }
                  setNotice("Đã khôi phục dữ liệu.");
                } catch (error) {
                  notifyError(error);
                }
              }}
            >
              Xác nhận {replace ? "thay thế" : "hợp nhất"}
            </button>
          </>,
          () => setBackup(undefined),
        )}
    </>
  );
}
