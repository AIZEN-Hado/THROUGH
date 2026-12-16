"use client";

import { useEffect, useRef, useState } from "react";

export function CameraCheck() {
  const video = useRef<HTMLVideoElement>(null);
  const active = useRef<MediaStream | null>(null);
  const requestId = useRef(0);
  const [status, setStatus] = useState<"off" | "waiting" | "on" | "denied">(
    "off",
  );

  function stop() {
    requestId.current += 1;
    active.current?.getTracks().forEach((track) => track.stop());
    active.current = null;
    if (video.current) video.current.srcObject = null;
  }

  useEffect(() => stop, []);

  async function start() {
    const id = ++requestId.current;
    setStatus("waiting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      if (id !== requestId.current || !video.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      active.current = stream;
      video.current.srcObject = stream;
      setStatus("on");
    } catch {
      if (id === requestId.current) setStatus("denied");
    }
  }

  return (
    <section className="surface tight" aria-labelledby="camera-title">
      <h2 id="camera-title">Optional camera check</h2>
      <p className="note">
        The preview stays on this device. It is never recorded or used in the
        review.
      </p>
      <video
        className="camera-preview"
        ref={video}
        autoPlay
        muted
        playsInline
        hidden={status !== "on"}
        aria-label="Local camera preview"
      />
      {status === "on" || status === "waiting" ? (
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            stop();
            setStatus("off");
          }}
        >
          Stop camera check
        </button>
      ) : (
        <button type="button" className="button secondary" onClick={start}>
          Check camera
        </button>
      )}
      <p aria-live="polite">
        {status === "denied"
          ? "Camera unavailable. You can continue with it off."
          : status === "waiting"
            ? "Waiting for camera permission."
            : ""}
      </p>
    </section>
  );
}
