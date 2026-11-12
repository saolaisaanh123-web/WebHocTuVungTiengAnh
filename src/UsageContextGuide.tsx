import type { Word } from "./core";
import { getUsageContextGuide } from "./usage-context-guide";

export default function UsageContextGuide({
  word,
  originalReviewed = false,
}: {
  word: Word;
  originalReviewed?: boolean;
}) {
  const guide = getUsageContextGuide(word, originalReviewed);
  if (!guide) return null;
  return (
    <details className="usage-context-guide" data-word-id={word.id}>
      <summary>Hướng dẫn vận dụng qua hai ngữ cảnh</summary>
      <p className="usage-guide-meaning">
        Giữ đúng nghĩa đang học: <strong>{guide.meaning}</strong>.
      </p>
      <p>
        So sánh phần được tô sáng và những từ đi cùng trong hai câu. Bạn có thể
        thay tình huống khi tự viết, nhưng cần giữ đúng nghĩa của từ.
      </p>
      <div className="usage-guide-situations">
        {guide.situations.map((situation, index) => (
          <article key={situation.id}>
            <h4>Ngữ cảnh {index + 1}</h4>
            {index === 0 && !guide.originalReviewed && (
              <p className="dict-muted">
                Câu của mục từ trên thiết bị; bản sửa cá nhân chưa được tự động
                xác nhận.
              </p>
            )}
            <p lang="en">
              {situation.segments.map((segment, i) =>
                segment.focus ? (
                  <mark key={i}>{segment.text}</mark>
                ) : (
                  <span key={i}>{segment.text}</span>
                ),
              )}
            </p>
            <p>{situation.vi}</p>
          </article>
        ))}
      </div>
      <div className="usage-guide-focus">
        <h4>Cụm cần chú ý khi vận dụng</h4>
        {guide.patterns.map((pattern) => (
          <p key={pattern.form}>
            <strong lang="en">{pattern.form}</strong>
            {" — "}
            {pattern.explanation}
          </p>
        ))}
      </div>
      <div className="usage-context-guide-sources">
        <p className="dict-muted">Tham chiếu của ngữ cảnh bổ sung:</p>
        <ul>
          {guide.sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {source.title}
              </a>
              {" · "}
              {source.checkedAt.slice(0, 10)}
            </li>
          ))}
        </ul>
      </div>
      <p className="dict-muted usage-guide-scope">
        {guide.contextualOnly
          ? "Nghĩa và từ loại có nguồn đối chiếu; ngữ cảnh bổ sung và lời giải thích đã được rà riêng. Hướng dẫn này áp dụng cho các câu minh họa, không suy thành mọi quy tắc giới từ, tính đếm được hay biến tố của từ."
          : "Các mẫu dùng riêng và ngữ cảnh bổ sung được đối chiếu/rà theo đúng nghĩa này; câu của bản nhập cá nhân không được tự động xác nhận. Phạm vi không bao gồm mọi nghĩa của đầu từ."}
      </p>
    </details>
  );
}
