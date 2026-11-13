import { memo, useId, useMemo, useState } from "react";
import type { Entry } from "./core";
import { ImeInput } from "./ImeInput";
import {
  matchingWritingWords,
  writingWordOptions,
  writingWordPage,
} from "./writing-word-picker";
import "./writing-word-picker.css";

type WritingWordPickerProps = {
  entries: readonly Entry[];
  value: string;
  voice: string;
  onChange: (id: string) => void;
};

export default memo(function WritingWordPicker({
  entries,
  value,
  voice,
  onChange,
}: WritingWordPickerProps) {
  const [query, setQuery] = useState("");
  const [pagination, setPagination] = useState({ query: "", page: 1 });
  const id = useId();
  const options = useMemo(
    () => writingWordOptions(entries, voice),
    [entries, voice],
  );
  const matches = useMemo(
    () => matchingWritingWords(options, query),
    [options, query],
  );
  const selected = useMemo(
    () => options.find((option) => option.id === value),
    [options, value],
  );
  const { page, pages, start, visible, pinned } = writingWordPage(
    matches,
    pagination.query === query ? pagination.page : 1,
    selected,
  );
  return (
    <div className="writing-word-picker">
      <label htmlFor={`${id}-search`}>Tìm từ để luyện viết</label>
      <ImeInput
        id={`${id}-search`}
        type="search"
        value={query}
        onValueChange={setQuery}
        placeholder="Từ tiếng Anh, nghĩa hoặc từ loại"
        aria-describedby={`${id}-count`}
      />
      <label htmlFor={`${id}-word`}>Từ để luyện viết</label>
      <select
        id={`${id}-word`}
        value={selected?.id || ""}
        disabled={!options.length}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={`${id}-count ${id}-selected`}
      >
        {!selected && (
          <option value="" disabled>
            Chọn từ và nghĩa cần luyện
          </option>
        )}
        {pinned && (
          <optgroup label="Đang chọn · ngoài kết quả trên trang này">
            <option value={pinned.id}>{pinned.label}</option>
          </optgroup>
        )}
        {visible.length > 0 && (
          <optgroup label="Kết quả trên trang này">
            {visible.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      <p className="fineprint" id={`${id}-selected`}>
        {selected ? (
          <>
            Đang luyện: <strong>{selected.label}</strong>.
          </>
        ) : (
          "Chọn đúng từ loại và nghĩa trước khi viết."
        )}
      </p>
      <p className="fineprint" id={`${id}-count`} role="status">
        {matches.length
          ? `Hiển thị ${start + 1}–${start + visible.length}/${matches.length.toLocaleString("vi-VN")} kết quả; tổng ${options.length.toLocaleString("vi-VN")} mục có thể luyện.`
          : "Không tìm thấy từ phù hợp. Hãy thử đầu từ tiếng Anh, nghĩa tiếng Việt hoặc từ loại."}{" "}
        Tìm kiếm hoặc chuyển trang không đổi từ đang luyện.
      </p>
      {pages > 1 && (
        <div
          className="writing-picker-pages"
          role="group"
          aria-label="Trang từ để luyện viết"
        >
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPagination({ query, page: page - 1 })}
          >
            Trang trước
          </button>
          <span>
            Trang {page}/{pages}
          </span>
          <button
            type="button"
            disabled={page === pages}
            onClick={() => setPagination({ query, page: page + 1 })}
          >
            Trang sau
          </button>
        </div>
      )}
    </div>
  );
});
