import type { ReactNode } from "react";

/**
 * Small marks for the places a video can be posted. Each is the brand's own colour with a
 * simple sign, drawn at 24 by 24.
 */

function Tile({ color, children }: { color: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0">
      <rect width="24" height="24" rx="6" fill={color} />
      {children}
    </svg>
  );
}

const glyph = (text: string, size = 13) => (
  <text
    x="12"
    y="12.5"
    fill="#fff"
    fontSize={size}
    fontWeight="800"
    fontFamily="system-ui, sans-serif"
    textAnchor="middle"
    dominantBaseline="central"
  >
    {text}
  </text>
);

export function SlackMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <path
        fill="#E01E5A"
        d="M5.04 15.17a2.52 2.52 0 1 1-2.52-2.52h2.52v2.52Zm1.27 0a2.52 2.52 0 0 1 5.04 0v6.31a2.52 2.52 0 1 1-5.04 0v-6.31Z"
      />
      <path
        fill="#36C5F0"
        d="M8.83 5.04a2.52 2.52 0 1 1 2.52-2.52v2.52H8.83Zm0 1.27a2.52 2.52 0 0 1 0 5.04H2.52a2.52 2.52 0 1 1 0-5.04h6.31Z"
      />
      <path
        fill="#2EB67D"
        d="M18.96 8.83a2.52 2.52 0 1 1 2.52 2.52h-2.52V8.83Zm-1.27 0a2.52 2.52 0 0 1-5.04 0V2.52a2.52 2.52 0 1 1 5.04 0v6.31Z"
      />
      <path
        fill="#ECB22E"
        d="M15.17 18.96a2.52 2.52 0 1 1-2.52 2.52v-2.52h2.52Zm0-1.27a2.52 2.52 0 0 1 0-5.04h6.31a2.52 2.52 0 1 1 0 5.04h-6.31Z"
      />
    </svg>
  );
}

export const YouTubeMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0">
    <rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="#FF0000" />
    <path d="M10 8.6v6.8l5.8-3.4z" fill="#fff" />
  </svg>
);

export const XMark = () => (
  <Tile color="#000">
    <path
      d="M6.5 6h3.2l2.6 3.6L15.4 6h1.9l-4.1 4.7L17.7 18h-3.2l-2.9-4-3.4 4H6.3l4.4-5.1z"
      fill="#fff"
    />
  </Tile>
);

export const LinkedInMark = () => <Tile color="#0A66C2">{glyph("in", 12)}</Tile>;
export const FacebookMark = () => <Tile color="#1877F2">{glyph("f", 15)}</Tile>;
export const TeamsMark = () => <Tile color="#5059C9">{glyph("T", 13)}</Tile>;
export const JiraMark = () => (
  <Tile color="#0C66E4">
    <path d="M12 5.5 18.5 12 12 18.5 5.5 12z" fill="none" stroke="#fff" strokeWidth="2.2" />
  </Tile>
);
export const ZohoMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0">
    <rect x="1" y="1" width="10" height="10" rx="2.5" fill="#E42527" />
    <rect x="13" y="1" width="10" height="10" rx="2.5" fill="#089949" />
    <rect x="1" y="13" width="10" height="10" rx="2.5" fill="#226DB4" />
    <rect x="13" y="13" width="10" height="10" rx="2.5" fill="#F9B21D" />
  </svg>
);
export const WhatsAppMark = () => (
  <Tile color="#25D366">
    <path
      d="M12 5.5a6.5 6.5 0 0 0-5.6 9.8L5.5 18.5l3.3-.9A6.5 6.5 0 1 0 12 5.5z"
      fill="none"
      stroke="#fff"
      strokeWidth="1.6"
    />
  </Tile>
);
export const TelegramMark = () => (
  <Tile color="#229ED9">
    <path d="M5.5 11.6 17.8 6.6l-2.1 11-4.2-3.2-2 1.9.3-3.1 5.1-4.6-6.4 3.9z" fill="#fff" />
  </Tile>
);
export const RedditMark = () => (
  <Tile color="#FF4500">
    <ellipse cx="12" cy="13.5" rx="5.5" ry="4" fill="#fff" />
    <circle cx="10" cy="13.2" r="0.9" fill="#FF4500" />
    <circle cx="14" cy="13.2" r="0.9" fill="#FF4500" />
    <circle cx="16" cy="7" r="1.2" fill="#fff" />
  </Tile>
);
export const DiscordMark = () => (
  <Tile color="#5865F2">
    <path
      d="M7 8.5c3-1.6 7-1.6 10 0l1 6.3c-1.2 1-2.4 1.6-3.6 1.9l-.8-1.3c-1.8.4-3.4.4-5.2 0l-.8 1.3c-1.2-.3-2.4-.9-3.6-1.9z"
      fill="#fff"
    />
    <circle cx="10" cy="12.2" r="1" fill="#5865F2" />
    <circle cx="14" cy="12.2" r="1" fill="#5865F2" />
  </Tile>
);
export const NotionMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0">
    <rect
      x="1.5"
      y="1.5"
      width="21"
      height="21"
      rx="5"
      fill="#fff"
      stroke="#111"
      strokeWidth="1.5"
    />
    <text
      x="12"
      y="12.5"
      fill="#111"
      fontSize="13"
      fontWeight="800"
      fontFamily="Georgia, serif"
      textAnchor="middle"
      dominantBaseline="central"
    >
      N
    </text>
  </svg>
);
export const EmailMark = () => (
  <Tile color="#6b43e0">
    <path d="M6 8h12v8H6z" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="m6 8 6 4.6L18 8" fill="none" stroke="#fff" strokeWidth="1.6" />
  </Tile>
);
