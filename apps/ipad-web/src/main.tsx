import { StrictMode, useEffect, useRef, useState } from "react";
import type { ChangeEvent as ReactChangeEvent } from "react";
import { createRoot } from "react-dom/client";
import { useAlignmentGuide } from "./hooks/useAlignmentGuide";
import { useRearCamera } from "./hooks/useRearCamera";
import {
  loadSavedPreviousImage,
  savePreviousImage,
  type SavedPreviousImage,
} from "./lib/savedPreviousImage";
import "./styles.css";

type ObservationSession = {
  note_ja: string;
};

type PreviousImageSource = {
  blob: Blob;
  name: string;
  savedAt?: string;
};

function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { error, isLoading, isReady } = useRearCamera(videoRef);
  const [previousImage, setPreviousImage] = useState<PreviousImageSource | null>(null);
  const [ghostImageUrl, setGhostImageUrl] = useState<string | null>(null);
  const [ghostOpacity, setGhostOpacity] = useState(0.45);
  const [captureUrl, setCaptureUrl] = useState<string | null>(null);
  const [captureBlob, setCaptureBlob] = useState<Blob | null>(null);
  const [compareResult, setCompareResult] = useState<ObservationSession | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const alignmentGuide = useAlignmentGuide(videoRef, ghostImageUrl);

  useEffect(() => {
    let isMounted = true;

    async function restoreSavedPreviousImage() {
      try {
        const savedImage = await loadSavedPreviousImage();

        if (!isMounted || !savedImage) {
          return;
        }

        applyPreviousImage(savedImage);
        setSaveStatus("保存済みの前回画像を読み込みました。");
      } catch {
        if (isMounted) {
          setSaveStatus("保存済みの前回画像を読み込めませんでした。");
        }
      }
    }

    restoreSavedPreviousImage();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (ghostImageUrl) {
        URL.revokeObjectURL(ghostImageUrl);
      }

      if (captureUrl) {
        URL.revokeObjectURL(captureUrl);
      }
    };
  }, [captureUrl, ghostImageUrl]);

  function applyPreviousImage(image: PreviousImageSource | SavedPreviousImage) {
    const nextUrl = URL.createObjectURL(image.blob);
    setPreviousImage({
      blob: image.blob,
      name: image.name,
      savedAt: image.savedAt,
    });
    setCompareResult(null);
    setCompareError(null);
    setGhostImageUrl((currentUrl) => {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }

      return nextUrl;
    });
  }

  function handlePreviousImageChange(event: ReactChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    applyPreviousImage({
      blob: file,
      name: file.name,
    });
    setSaveStatus("選択した画像を前回画像として表示しています。");
  }

  function handleCapture() {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        return;
      }

      const nextUrl = URL.createObjectURL(blob);
      setCaptureBlob(blob);
      setCompareResult(null);
      setCompareError(null);
      setCaptureUrl((currentUrl) => {
        if (currentUrl) {
          URL.revokeObjectURL(currentUrl);
        }

        return nextUrl;
      });
    }, "image/jpeg", 0.92);
  }

  async function handleCompare() {
    if (!previousImage || !captureBlob) {
      return;
    }

    setIsComparing(true);
    setCompareError(null);

    const formData = new FormData();
    formData.append("previous_image", previousImage.blob, previousImage.name);
    formData.append("current_image", captureBlob, "current_capture.jpg");

    try {
      const response = await fetch("/api/compare", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`compare failed: ${response.status}`);
      }

      const result = (await response.json()) as ObservationSession;
      setCompareResult(result);
    } catch {
      setCompareError("比較に失敗しました。バックエンドが起動しているか確認してください。");
    } finally {
      setIsComparing(false);
    }
  }

  async function handleSaveCaptureAsPrevious() {
    if (!captureBlob) {
      return;
    }

    try {
      const savedImage = await savePreviousImage(captureBlob, "saved_previous_capture.jpg");
      applyPreviousImage(savedImage);
      setSaveStatus("現在の撮影画像を前回画像としてiPadに保存しました。");
    } catch {
      setSaveStatus("前回画像を保存できませんでした。Safariのストレージ設定を確認してください。");
    }
  }

  return (
    <main className="app-shell">
      <section className="camera-panel" aria-label="カメラプレビュー">
        <div className="preview-frame" data-ready={isReady}>
          <video ref={videoRef} autoPlay muted playsInline />

          {ghostImageUrl ? (
            <img
              className="ghost-image"
              src={ghostImageUrl}
              alt="前回画像"
              style={{ opacity: ghostOpacity }}
            />
          ) : null}

          {isLoading ? <p className="status-message">カメラを起動しています...</p> : null}
          {error ? <p className="status-message error-message">{error}</p> : null}
          {!isLoading && !error ? (
            <p className="alignment-guide" data-state={alignmentGuide.state}>
              {alignmentGuide.message}
            </p>
          ) : null}
        </div>
      </section>

      <aside className="control-panel">
        <h1>Plant Ghost</h1>
        <label className="field">
          <span>前回画像を選択</span>
          <input type="file" accept="image/*" onChange={handlePreviousImageChange} />
        </label>

        {previousImage ? (
          <p className="previous-image-status">
            前回画像: {previousImage.savedAt ? "保存済み" : "選択中"}
          </p>
        ) : null}

        <label className="field">
          <span>透明度</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={ghostOpacity}
            onChange={(event) => setGhostOpacity(Number(event.target.value))}
          />
        </label>

        <button type="button" onClick={handleCapture} disabled={!isReady}>
          撮影
        </button>

        <button type="button" onClick={handleSaveCaptureAsPrevious} disabled={!captureBlob}>
          現在画像を前回画像として保存
        </button>

        <button
          type="button"
          onClick={handleCompare}
          disabled={!previousImage || !captureBlob || isComparing}
        >
          {isComparing ? "作成中..." : "観察メモを作成"}
        </button>

        {saveStatus ? <p className="save-status">{saveStatus}</p> : null}

        <canvas ref={canvasRef} hidden />

        <section className="capture-panel" aria-label="現在の撮影画像">
          <h2>現在の撮影画像</h2>
          {captureUrl ? (
            <img src={captureUrl} alt="現在の撮影画像" />
          ) : (
            <p>まだ撮影されていません。</p>
          )}
        </section>

        <section className="note-panel" aria-label="比較結果">
          {compareResult ? (
            <>
              <h2>観察メモ</h2>
              <p>{compareResult.note_ja}</p>
            </>
          ) : null}

          {compareError ? <p className="compare-error">{compareError}</p> : null}
        </section>
      </aside>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
