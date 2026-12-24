"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/format";

/*
 * The props the feature demos are built from: a revenue dashboard, a team chat, a face on camera,
 * a pointer, windows and wallpaper. Everything inside a Mock is sized in em, and a Mock's em is a
 * sixty-fourth of its width, so the same scene stays sharp and in proportion at any size.
 */

export function Mock({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`fx-mock ${className}`} style={style}>
      <div className="fx-mock-in">{children}</div>
    </div>
  );
}

/** Plays its animations only while it's on screen, and leaves them still for reduced motion. */
export function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [isInView, setIsInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const watcher = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), {
      rootMargin: "80px",
    });
    watcher.observe(node);
    return () => watcher.disconnect();
  }, []);
  return [ref, isInView] as const;
}

/** A demo that animates only while it's seen. */
export function Play({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const [ref, isInView] = useInView<HTMLDivElement>();
  return (
    <div
      ref={ref}
      data-play={isInView || undefined}
      className={`fx-play ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}

/** A window's title bar, with the three lights. */
export function TitleBar({ title, dark = false }: { title?: string; dark?: boolean }) {
  return (
    <div className={`fx-titlebar ${dark ? "is-dark" : ""}`}>
      <span className="fx-lights">
        <i />
        <i />
        <i />
      </span>
      {title && <span className="fx-titlebar-name">{title}</span>}
    </div>
  );
}

const FACES = {
  maya: { video: "/demo/face-maya.mp4", poster: "/demo/face-maya.jpg" },
  theo: { video: "/demo/face-theo.mp4", poster: "/demo/face-theo.jpg" },
  theoWide: { video: "/demo/face-theo-wide.mp4", poster: "/demo/face-theo-wide.jpg" },
};

/**
 * Someone on camera, looping a few seconds of talking. The clip plays only while it's on
 * screen, and `still` shows just a frame, for faces too small to need moving.
 */
export function Face({
  who = "maya",
  still = false,
  className = "",
  style,
}: {
  who?: keyof typeof FACES;
  still?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const { video, poster } = FACES[who];
  const [ref, isInView] = useInView<HTMLVideoElement>();
  useEffect(() => {
    const clip = ref.current;
    if (!clip) return;
    if (isInView && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      clip.play().catch(() => {});
    } else {
      clip.pause();
    }
  }, [isInView, ref]);
  return (
    <span className={`fx-face ${className}`} style={style}>
      {still ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" loading="lazy" />
      ) : (
        <video ref={ref} src={video} poster={poster} muted loop playsInline preload="none" />
      )}
    </span>
  );
}

/** The pointer, drawn like the system's. */
export function Pointer({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" className={`fx-pointer ${className}`} style={style} aria-hidden>
      <path
        d="M5.5 3.2v15.6l4.1-3.9 2.6 5.9 2.6-1.1-2.6-5.8h5.7z"
        fill="#111"
        stroke="#fff"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const KPIS = [
  { name: "Monthly revenue", value: "$84.2k", change: "+12.4%" },
  { name: "Active customers", value: "1,284", change: "+3.1%" },
  { name: "Net churn", value: "1.9%", change: "-0.4%" },
  { name: "Avg. per account", value: "$65.6", change: "+1.8%" },
];
const DEALS = [
  { name: "Brightline Studio", plan: "Enterprise", amount: "$24,000", status: "Won", tone: "won" },
  { name: "Oakridge Labs", plan: "Growth", amount: "$9,600", status: "In review", tone: "review" },
  {
    name: "Pinecrest Health",
    plan: "Enterprise",
    amount: "$31,200",
    status: "Proposal",
    tone: "draft",
  },
];

/** A revenue dashboard, the kind of screen people walk others through. 64em × 40em. */
export function Dashboard({ chartRef }: { chartRef?: string }) {
  return (
    <div className="fx-dash">
      <aside className="fx-dash-side">
        <div className="fx-dash-brand">
          <i />
          Ledgerly
        </div>
        {["Home", "Revenue", "Customers", "Invoices", "Reports"].map((item) => (
          <div key={item} className={`fx-dash-nav ${item === "Revenue" ? "is-on" : ""}`}>
            <span />
            {item}
          </div>
        ))}
      </aside>
      <div className="fx-dash-main">
        <div className="fx-dash-head">
          <b>Revenue</b>
          <span>Last 6 months</span>
        </div>
        <div className="fx-dash-kpis">
          {KPIS.map((kpi) => (
            <div key={kpi.name} className="fx-dash-kpi">
              <small>{kpi.name}</small>
              <b>{kpi.value}</b>
              <em className={kpi.change.startsWith("-") ? "is-down" : ""}>{kpi.change}</em>
            </div>
          ))}
        </div>
        <div className="fx-dash-chart" data-ref={chartRef}>
          <div className="fx-dash-chart-head">
            <small>Monthly recurring revenue</small>
            <b>$84,210</b>
          </div>
          <svg viewBox="0 0 300 80" preserveAspectRatio="none">
            <defs>
              <linearGradient id="fx-area" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#4f9a0a" stopOpacity="0.28" />
                <stop offset="1" stopColor="#4f9a0a" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 62C20 60 34 56 50 57S82 50 100 48 130 46 150 40 182 38 200 30 232 28 250 22 282 14 300 10V80H0Z"
              fill="url(#fx-area)"
            />
            <path
              d="M0 62C20 60 34 56 50 57S82 50 100 48 130 46 150 40 182 38 200 30 232 28 250 22 282 14 300 10"
              fill="none"
              stroke="#4f9a0a"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="fx-dash-months">
            {["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((month) => (
              <span key={month}>{month}</span>
            ))}
          </div>
        </div>
        <div className="fx-dash-table">
          {DEALS.map((deal) => (
            <div key={deal.name} className="fx-dash-row">
              <span className={`fx-dash-logo is-${deal.tone}`} />
              <b>{deal.name}</b>
              <span>{deal.plan}</span>
              <span>{deal.amount}</span>
              <em className={`is-${deal.tone}`}>{deal.status}</em>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** A desktop picture: a green valley, or mountains above the cloud. */
export function Wallpaper({ picture = "meadow" }: { picture?: "meadow" | "peaks" }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/demo/wall-${picture}.webp`}
      alt=""
      loading="lazy"
      decoding="async"
      className="fx-wallpaper"
    />
  );
}

/** A recording's running time, which counts up while it's on screen. */
export function Clock({ from = 161, isRunning = true }: { from?: number; isRunning?: boolean }) {
  const [ref, isInView] = useInView<HTMLSpanElement>();
  const [seconds, setSeconds] = useState(from);
  useEffect(() => {
    if (!isInView || !isRunning) return;
    const timer = setInterval(() => setSeconds((current) => current + 1), 1000);
    return () => clearInterval(timer);
  }, [isInView, isRunning]);
  return (
    <span ref={ref} className="tabular-nums">
      {formatTime(seconds * 1000)}
    </span>
  );
}

/** A team chat window's messages. */
export function ChatLine({
  name,
  time,
  tone = "a",
  children,
}: {
  name: string;
  time: string;
  tone?: "a" | "b" | "c";
  children: ReactNode;
}) {
  return (
    <div className="fx-chat-line">
      <span className={`fx-chat-avatar is-${tone}`}>{name[0]}</span>
      <div>
        <div className="fx-chat-meta">
          <b>{name}</b>
          <span>{time}</span>
        </div>
        <div className="fx-chat-text">{children}</div>
      </div>
    </div>
  );
}
