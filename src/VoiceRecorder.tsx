import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2 } from "lucide-react";

type Props = {
  label?: string;
};

/**
 * Local-only offline voice recorder using browser MediaRecorder for shadowing
 * and self-listening speaking practice. Audio stays strictly in memory (blob URL)
 * and is never uploaded or persisted.
 */
export default function VoiceRecorder({ label = "Ghi âm đọc theo" }: Props) {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const supported =
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [audioUrl]);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setError("");
    if (!supported) {
      setError("Trình duyệt này chưa hỗ trợ ghi âm cục bộ (MediaRecorder).");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: rec.mimeType || "audio/webm",
        });
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      };
      rec.start();
      setRecording(true);
    } catch {
      setError(
        "Không truy cập được micro. Hãy cấp quyền micro trong trình duyệt để tập đọc to.",
      );
    }
  };

  const clearRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setError("");
  };

  return (
    <div
      className="voice-recorder"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        flexWrap: "wrap",
        marginTop: 6,
      }}
    >
      {!recording ? (
        <button
          type="button"
          className="dict-audio"
          onClick={() => void startRecording()}
          title="Ghi âm giọng đọc của bạn cục bộ để tự nghe lại (không gửi lên máy chủ)"
        >
          <Mic size={16} aria-hidden="true" />
          {audioUrl ? "Ghi lại" : label}
        </button>
      ) : (
        <button
          type="button"
          className="dict-audio"
          onClick={stopRecording}
          aria-live="polite"
        >
          <Square size={15} aria-hidden="true" />
          Dừng ghi âm
        </button>
      )}
      {audioUrl && (
        <>
          <audio
            controls
            src={audioUrl}
            aria-label="Bản ghi âm đọc theo của bạn"
            style={{ height: 34, maxWidth: "100%" }}
          />
          <button
            type="button"
            className="ghost"
            aria-label="Xóa bản ghi âm"
            onClick={clearRecording}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </>
      )}
      {error && (
        <span role="status" className="dict-muted">
          {error}
        </span>
      )}
    </div>
  );
}
