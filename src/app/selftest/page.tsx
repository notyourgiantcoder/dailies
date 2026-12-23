"use client";

import Link from "next/link";
import { useState } from "react";

function drawn(width: number, height: number, color: string, words: string) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const ctx = canvas.getContext("2d")!;
  const start = performance.now();
  setInterval(() => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#6b43e0";
    ctx.fillRect(60, 60, width / 2 + 200 * Math.sin(performance.now() / 600), 90);
    ctx.fillStyle = "#110d1c";
    ctx.font = "600 90px sans-serif";
    ctx.fillText(`${words} ${((performance.now() - start) / 1000).toFixed(1)}`, 60, 300);
  }, 33);
  return canvas;
}

export default function Page() {
  const [isReady, setIsReady] = useState(false);
  const fake = () => {
    navigator.mediaDevices.getDisplayMedia = async () =>
      drawn(1600, 1000, "#fbfbf8", "Launch plan").captureStream(30);
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      const stream = new MediaStream();
      if (wanted?.video)
        stream.addTrack(drawn(1280, 720, "#e9b44c", "Face").captureStream(30).getVideoTracks()[0]);
      if (wanted?.audio) {
        const context = new AudioContext();
        const tone = context.createOscillator();
        const out = context.createMediaStreamDestination();
        tone.connect(out);
        tone.start();
        stream.addTrack(out.stream.getAudioTracks()[0]);
      }
      return stream;
    };
    setIsReady(true);
  };
  return (
    <main style={{ padding: 24 }}>
      <button type="button" onClick={fake}>
        Use a drawn screen
      </button>{" "}
      {isReady && <Link href="/record">Go and record</Link>}
    </main>
  );
}
