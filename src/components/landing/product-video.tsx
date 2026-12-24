"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Blimp from start to finish: pick a window, record it, let Ask AI and then an agent over MCP
 * edit it, and send the link. It loops quietly, waits while scrolled away, and never starts by
 * itself for people who ask for less motion.
 */
export function ProductVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const wantsPlay = useRef(true);

  useEffect(() => {
    const player = video.current;
    if (!player) return;
    wantsPlay.current = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sight = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && wantsPlay.current) player.play().catch(() => {});
      else player.pause();
    });
    sight.observe(player);
    return () => sight.disconnect();
  }, []);

  const toggle = () => {
    const player = video.current;
    if (!player) return;
    wantsPlay.current = player.paused;
    if (player.paused) player.play().catch(() => {});
    else player.pause();
  };

  return (
    <figure className="mat relative p-1.5 sm:p-2.5">
      <video
        ref={video}
        src="/demo/tour.mp4"
        poster="/demo/tour.jpg"
        muted
        loop
        playsInline
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        aria-label="Blimp from start to finish: a window is picked and recorded, Studio opens with the script written, Ask AI cuts the ums, adds subtitles and zooms in, an agent changes the layout and backdrop over MCP, and someone watches and comments through the link."
        className="block aspect-[16/10] w-full rounded-[1rem] bg-[#f1f5ea] object-cover sm:rounded-[1.1rem]"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={isPlaying ? "Pause the video" : "Play the video"}
        className="absolute right-4 bottom-4 grid size-10 place-items-center rounded-full bg-white/85 text-ink shadow-[0_4px_14px_-4px_rgb(20_22_28/0.35)] ring-1 ring-black/5 backdrop-blur transition-colors hover:bg-white sm:right-6 sm:bottom-6 [&_svg]:size-4"
      >
        {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
    </figure>
  );
}
