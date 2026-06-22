import { RefObject, useEffect, useRef, useState } from "react";

export type AlignmentState = "none" | "poor" | "almost" | "good";

type AlignmentGuide = {
  state: AlignmentState;
  message: string;
};

type EdgeFeatures = {
  mask: Uint8Array;
  count: number;
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  };
};

const SAMPLE_WIDTH = 96;
const SAMPLE_HEIGHT = 72;

const messages: Record<AlignmentState, string> = {
  none: "前回画像を保存または選択してください",
  poor: "前回の姿に近づけてください",
  almost: "だいたい合っています",
  good: "このまま撮影できます",
};

export function useAlignmentGuide(
  videoRef: RefObject<HTMLVideoElement | null>,
  previousImageUrl: string | null,
): AlignmentGuide {
  const previousImageRef = useRef<HTMLImageElement | null>(null);
  const previousCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [state, setState] = useState<AlignmentState>("none");

  useEffect(() => {
    if (!previousImageUrl) {
      previousImageRef.current = null;
      setState("none");
      return;
    }

    let isMounted = true;
    const image = new Image();
    image.onload = () => {
      if (isMounted) {
        previousImageRef.current = image;
        setState("poor");
      }
    };
    image.onerror = () => {
      if (isMounted) {
        previousImageRef.current = null;
        setState("none");
      }
    };
    image.src = previousImageUrl;

    return () => {
      isMounted = false;
    };
  }, [previousImageUrl]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const video = videoRef.current;
      const previousImage = previousImageRef.current;

      if (!previousImageUrl || !previousImage || !video || !video.videoWidth || !video.videoHeight) {
        return;
      }

      const nextState = qualitativeState(
        compareCoarseSimilarity(
          previousImage,
          video,
          getCanvas(previousCanvasRef),
          getCanvas(currentCanvasRef),
        ),
      );
      setState((currentState) => (currentState === nextState ? currentState : nextState));
    }, 700);

    return () => window.clearInterval(intervalId);
  }, [previousImageUrl, videoRef]);

  return {
    state,
    message: messages[state],
  };
}

function getCanvas(canvasRef: RefObject<HTMLCanvasElement | null>): HTMLCanvasElement {
  if (!canvasRef.current) {
    canvasRef.current = document.createElement("canvas");
    canvasRef.current.width = SAMPLE_WIDTH;
    canvasRef.current.height = SAMPLE_HEIGHT;
  }

  return canvasRef.current;
}

function compareCoarseSimilarity(
  previousImage: HTMLImageElement,
  video: HTMLVideoElement,
  previousCanvas: HTMLCanvasElement,
  currentCanvas: HTMLCanvasElement,
): number {
  const previousFeatures = extractEdgeFeatures(drawToSample(previousCanvas, previousImage));
  const currentFeatures = extractEdgeFeatures(drawToSample(currentCanvas, video));

  if (!previousFeatures || !currentFeatures) {
    return 0;
  }

  const center = centerSimilarity(previousFeatures, currentFeatures);
  const size = sizeSimilarity(previousFeatures, currentFeatures);
  const overlap = maskOverlap(previousFeatures.mask, currentFeatures.mask);
  return center * 0.4 + size * 0.3 + overlap * 0.3;
}

function drawToSample(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
): ImageData {
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  context.clearRect(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
  context.drawImage(source, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
  return context.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
}

function extractEdgeFeatures(imageData: ImageData): EdgeFeatures | null {
  const luminance = new Uint8Array(SAMPLE_WIDTH * SAMPLE_HEIGHT);
  const mask = new Uint8Array(SAMPLE_WIDTH * SAMPLE_HEIGHT);

  for (let index = 0; index < luminance.length; index += 1) {
    const pixelIndex = index * 4;
    luminance[index] =
      imageData.data[pixelIndex] * 0.299 +
      imageData.data[pixelIndex + 1] * 0.587 +
      imageData.data[pixelIndex + 2] * 0.114;
  }

  let count = 0;
  let minX = SAMPLE_WIDTH;
  let minY = SAMPLE_HEIGHT;
  let maxX = 0;
  let maxY = 0;

  for (let y = 1; y < SAMPLE_HEIGHT; y += 1) {
    for (let x = 1; x < SAMPLE_WIDTH; x += 1) {
      const index = y * SAMPLE_WIDTH + x;
      const gradient =
        Math.abs(luminance[index] - luminance[index - 1]) +
        Math.abs(luminance[index] - luminance[index - SAMPLE_WIDTH]);

      if (gradient < 34) {
        continue;
      }

      mask[index] = 1;
      count += 1;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (count < 16) {
    return null;
  }

  return {
    mask,
    count,
    bounds: { minX, minY, maxX, maxY },
  };
}

function centerSimilarity(previous: EdgeFeatures, current: EdgeFeatures): number {
  const previousCenter = centerOf(previous);
  const currentCenter = centerOf(current);
  const dx = (previousCenter.x - currentCenter.x) / SAMPLE_WIDTH;
  const dy = (previousCenter.y - currentCenter.y) / SAMPLE_HEIGHT;
  const distance = Math.sqrt(dx * dx + dy * dy);

  return clamp01(1 - distance / 0.45);
}

function sizeSimilarity(previous: EdgeFeatures, current: EdgeFeatures): number {
  const previousWidth = previous.bounds.maxX - previous.bounds.minX + 1;
  const previousHeight = previous.bounds.maxY - previous.bounds.minY + 1;
  const currentWidth = current.bounds.maxX - current.bounds.minX + 1;
  const currentHeight = current.bounds.maxY - current.bounds.minY + 1;
  const widthSimilarity = ratioSimilarity(previousWidth, currentWidth);
  const heightSimilarity = ratioSimilarity(previousHeight, currentHeight);

  return (widthSimilarity + heightSimilarity) / 2;
}

function maskOverlap(previousMask: Uint8Array, currentMask: Uint8Array): number {
  let intersection = 0;
  let union = 0;

  for (let index = 0; index < previousMask.length; index += 1) {
    if (previousMask[index] || currentMask[index]) {
      union += 1;
    }

    if (previousMask[index] && currentMask[index]) {
      intersection += 1;
    }
  }

  return union ? intersection / union : 0;
}

function centerOf(features: EdgeFeatures): { x: number; y: number } {
  return {
    x: (features.bounds.minX + features.bounds.maxX) / 2,
    y: (features.bounds.minY + features.bounds.maxY) / 2,
  };
}

function ratioSimilarity(a: number, b: number): number {
  return Math.min(a, b) / Math.max(a, b);
}

function qualitativeState(score: number): AlignmentState {
  if (score >= 0.68) {
    return "good";
  }

  if (score >= 0.43) {
    return "almost";
  }

  return "poor";
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
