import { RefObject, useEffect, useState } from "react";

type CameraState = {
  error: string | null;
  isLoading: boolean;
  isReady: boolean;
};

const rearCameraConstraints: MediaStreamConstraints = {
  video: {
    facingMode: { ideal: "environment" },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  },
  audio: false,
};

function messageFromError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return "カメラの使用が許可されていません。Safariの権限設定を確認してください。";
    }

    if (error.name === "NotFoundError") {
      return "利用できるカメラが見つかりませんでした。";
    }

    if (error.name === "NotReadableError") {
      return "カメラを開始できませんでした。他のアプリが使用している可能性があります。";
    }
  }

  return "カメラを開始できませんでした。HTTPSまたはlocalhostで開いているか確認してください。";
}

export function useRearCamera(videoRef: RefObject<HTMLVideoElement | null>): CameraState {
  const [state, setState] = useState<CameraState>({
    error: null,
    isLoading: true,
    isReady: false,
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let isMounted = true;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState({
          error: "このブラウザではカメラ機能を利用できません。",
          isLoading: false,
          isReady: false,
        });
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia(rearCameraConstraints);

        if (!isMounted || !videoRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        setState({
          error: null,
          isLoading: false,
          isReady: true,
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setState({
          error: messageFromError(error),
          isLoading: false,
          isReady: false,
        });
      }
    }

    startCamera();

    return () => {
      isMounted = false;
      stream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [videoRef]);

  return state;
}
