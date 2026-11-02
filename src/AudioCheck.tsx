import { useEffect, useRef, useState } from "react";
import { selectEnglishVoice } from "./american-english";

/** A user-triggered playback check, never learning evidence or an offline guarantee. */
export default function AudioCheck({
  voice,
  rate,
}: {
  voice: string;
  rate: number;
}) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [message, setMessage] = useState("");
  const [playing, setPlaying] = useState(false);
  const utterance = useRef<SpeechSynthesisUtterance | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const selected = selectEnglishVoice(voices, voice);
  const supported =
    typeof window !== "undefined" && "speechSynthesis" in window;
  useEffect(() => {
    if (!supported) return;
    const update = () => setVoices(speechSynthesis.getVoices());
    update();
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => {
      speechSynthesis.removeEventListener("voiceschanged", update);
      clearTimeout(timer.current);
      if (utterance.current) {
        utterance.current.onend = null;
        utterance.current.onerror = null;
        speechSynthesis.cancel();
      }
    };
  }, [supported]);
  function test() {
    const current =
      supported && selectEnglishVoice(speechSynthesis.getVoices(), voice);
    if (!current) {
      setMessage(
        "Chưa tìm thấy giọng tiếng Anh. Hãy cài giọng English trong cài đặt ngôn ngữ/giọng nói của thiết bị, tải lại trang rồi thử lại. Bạn vẫn có thể luyện đọc và viết.",
      );
      return;
    }
    clearTimeout(timer.current);
    if (utterance.current) {
      utterance.current.onend = null;
      utterance.current.onerror = null;
    }
    speechSynthesis.cancel();
    const sample = new SpeechSynthesisUtterance(
      "Please confirm the time of our appointment.",
    );
    utterance.current = sample;
    sample.voice = current;
    sample.lang = current.lang;
    sample.rate = rate;
    setPlaying(true);
    setMessage("Đang phát câu mẫu…");
    const finish = (ok: boolean) => {
      if (utterance.current !== sample) return;
      clearTimeout(timer.current);
      utterance.current = undefined;
      setPlaying(false);
      setMessage(
        ok
          ? `Thiết bị đã phát xong bằng giọng ${current.name} (${current.lang}). Nếu bạn nghe rõ, có thể bắt đầu bài nghe. Muốn học offline, hãy ngắt mạng và thử lại câu mẫu.`
          : "Không hoàn tất được âm thanh. Kiểm tra âm lượng, giọng English đã cài và thử lại. Lượt kiểm tra này không tạo kết quả học.",
      );
    };
    sample.onend = () => finish(true);
    sample.onerror = () => finish(false);
    timer.current = setTimeout(() => {
      finish(false);
      speechSynthesis.cancel();
    }, 15000);
    try {
      speechSynthesis.speak(sample);
    } catch {
      finish(false);
    }
  }
  return (
    <details className="panel audio-check">
      <summary>Kiểm tra âm thanh trước khi luyện nghe</summary>
      <p>
        {selected
          ? `Giọng hiện có: ${selected.name} (${selected.lang}).`
          : "Chưa thấy giọng tiếng Anh sẵn sàng trên thiết bị."}{" "}
        {selected &&
        selected.lang.replace(/_/g, "-").toLowerCase() !== voice.toLowerCase()
          ? "Giọng này khác vùng bạn chọn; hãy cài giọng English (United States) nếu muốn nghe Anh–Mỹ."
          : ""}
      </p>
      <p className="fineprint">
        Giọng do thiết bị cung cấp. Một số giọng cần Internet; phát xong không
        bảo đảm loa đang bật hoặc phát âm mọi từ chính xác. Lỗi âm thanh không
        được tính là trả lời sai.
      </p>
      <button onClick={test} disabled={playing}>
        {playing ? "Đang phát…" : "Phát câu kiểm tra"}
      </button>
      {message && <p role="status">{message}</p>}
    </details>
  );
}
