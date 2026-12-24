import { Download } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Airship, Mark } from "@/components/ui/mark";
import { REPO_URL } from "@/lib/project";
import { DotWordmark, Snowfall } from "./footer-canvas";
import { GitHubMark } from "./desktop-section";
import { SECTIONS } from "./sections";

/** Who made Blimp: the owner of its GitHub repository. */
const MAKER = new URL(REPO_URL).pathname.split("/")[1];
const MAKER_URL = `https://github.com/${MAKER}`;

const COLUMNS = [
  { title: "Product", links: SECTIONS },
  {
    title: "Use Blimp",
    links: [
      { href: "#desktop", label: "Download" },
      { href: "/record", label: "Record" },
      { href: "/library", label: "Library" },
      { href: "/sign-in", label: "Sign in" },
    ],
  },
  {
    title: "Open source",
    links: [
      { href: REPO_URL, label: "GitHub" },
      { href: "#desktop", label: "Set up with your agent" },
      { href: `${REPO_URL}/issues/new`, label: "Report a problem" },
    ],
  },
];

/**
 * The end of the page: the light fades into dusk over rolling hills, an airship drifts by with
 * its light blinking, snow falls, and night comes down on the links and a big dotted name.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer relative isolate overflow-hidden">
      <Snowfall />
      <div aria-hidden="true" className="dusk relative">
        <Airship className="dusk-ship" lightClassName="dusk-ship-light" />
        <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" className="dusk-hills">
          <defs>
            <linearGradient id="hill-far" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d3d6dc" />
              <stop offset="0.45" stopColor="#8a8f9b" />
              <stop offset="1" stopColor="#3a3d46" />
            </linearGradient>
            <linearGradient id="hill-left" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e9ebee" />
              <stop offset="0.2" stopColor="#9da2ad" />
              <stop offset="0.6" stopColor="#4a4e58" />
              <stop offset="1" stopColor="#1d1f24" />
            </linearGradient>
            <linearGradient id="hill-mid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.1" stopColor="#e4e7ec" />
              <stop offset="0.28" stopColor="#9aa0ac" />
              <stop offset="0.55" stopColor="#424651" />
              <stop offset="1" stopColor="#14151a" />
            </linearGradient>
            {/* Light from the left: the far side of each dune falls into shade. */}
            <linearGradient id="hill-shade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
              <stop offset="0.5" stopColor="#000" stopOpacity="0" />
              <stop offset="0.72" stopColor="#0b0c10" stopOpacity="0.38" />
              <stop offset="1" stopColor="#0b0c10" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id="hill-near" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2c2f37" />
              <stop offset="0.5" stopColor="#121317" />
              <stop offset="1" stopColor="#0c0d10" />
            </linearGradient>
            <linearGradient id="crest-mid" gradientUnits="userSpaceOnUse" x1="380" x2="1200">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.55" stopColor="#fff" stopOpacity="0.9" />
              <stop offset="0.72" stopColor="#fff" stopOpacity="0.5" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="crest-left" gradientUnits="userSpaceOnUse" x1="0" x2="700">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.45" stopColor="#fff" stopOpacity="0.6" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <filter id="hill-soft" x="-5%" y="-20%" width="110%" height="140%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
            <filter id="hill-glow" x="-10%" y="-60%" width="120%" height="220%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>
          <g className="hill hill-far">
            <path
              d="M0 236C170 196 330 204 480 222S760 172 960 156 1270 196 1440 186V420H0Z"
              fill="url(#hill-far)"
              opacity="0.7"
              filter="url(#hill-soft)"
            />
          </g>
          <g className="hill hill-left">
            <path
              d="M0 292C110 262 230 236 350 240S560 280 700 314V420H0Z"
              fill="url(#hill-left)"
            />
            <path
              d="M0 292C110 262 230 236 350 240S560 280 700 314V420H0Z"
              fill="url(#hill-shade)"
            />
            <path
              d="M0 292C110 262 230 236 350 240S560 280 700 314"
              fill="none"
              stroke="url(#crest-left)"
              strokeWidth="3"
              strokeLinecap="round"
              filter="url(#hill-glow)"
            />
          </g>
          <g className="hill hill-mid">
            <path
              d="M0 396C150 388 280 356 380 340S640 276 760 214 880 142 950 140 1090 180 1200 232 1380 268 1440 270V420H0Z"
              fill="url(#hill-mid)"
            />
            <path
              d="M0 396C150 388 280 356 380 340S640 276 760 214 880 142 950 140 1090 180 1200 232 1380 268 1440 270V420H0Z"
              fill="url(#hill-shade)"
            />
            <path
              d="M380 340S640 276 760 214 880 142 950 140 1090 180 1200 232"
              fill="none"
              stroke="url(#crest-mid)"
              strokeWidth="4"
              strokeLinecap="round"
              filter="url(#hill-glow)"
            />
          </g>
          <g className="hill hill-near">
            <path
              d="M0 362C240 330 420 384 640 352S1040 362 1240 340 1400 336 1440 338V420H0Z"
              fill="url(#hill-near)"
            />
          </g>
        </svg>
      </div>

      <div className="night relative">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 pt-6 pb-10 sm:px-10 lg:grid-cols-[1.35fr_2fr]">
          <div className="flex flex-col gap-6">
            <Link href="/" className="flex w-fit items-center gap-3 rounded-lg">
              <Mark className="size-9" />
              <span className="text-[1.375rem] font-semibold tracking-[-0.01em]">Blimp</span>
            </Link>
            <p className="text-lg text-white/65">Blimp for every take.</p>
            <div className="flex items-center gap-4">
              <a href={MAKER_URL} className="flex items-center gap-3 rounded-full">
                {/* The maker's own GitHub picture, kept as GitHub serves it. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${MAKER_URL}.png?size=96`}
                  alt=""
                  width={44}
                  height={44}
                  className="size-11 rounded-full bg-white/10 ring-2 ring-white/10"
                />
                <span className="flex flex-col leading-tight">
                  <span className="text-[0.6875rem] font-semibold tracking-[0.08em] text-white/45 uppercase">
                    Made by
                  </span>
                  <span className="font-semibold">@{MAKER}</span>
                </span>
              </a>
              <span aria-hidden="true" className="h-8 w-px bg-white/15" />
              <a
                href={MAKER_URL}
                aria-label={`${MAKER} on GitHub`}
                className="grid size-9 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                <GitHubMark className="size-5" />
              </a>
            </div>
            <div className="flex flex-wrap gap-3">
              <Badge
                href={REPO_URL}
                icon={<GitHubMark className="size-5" />}
                label="Open source on"
              >
                GitHub
              </Badge>
              <Badge href="#desktop" icon={<Download className="size-5" />} label="Desktop app for">
                Windows, Mac, Linux
              </Badge>
            </div>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3">
            {COLUMNS.map(({ title, links }) => (
              <div key={title}>
                <h2 className="text-sm font-semibold">{title}</h2>
                <ul className="mt-4 flex flex-col gap-3">
                  {links.map(({ href, label }) => (
                    <li key={label}>
                      <a
                        href={href}
                        className="rounded text-white/60 transition-colors hover:text-white"
                      >
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-x-8 gap-y-2 border-t border-white/10 px-6 pt-6 text-sm text-white/40 sm:px-10">
          <p>© {new Date().getFullYear()} Blimp. Free to use, made for learning.</p>
          <p>Your videos stay in your own storage.</p>
        </div>
        <DotWordmark text="Blimp" />
      </div>
    </footer>
  );
}

/** A small dark badge: a label over a name, like the ones app sites show. */
function Badge({
  href,
  icon,
  label,
  children,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className="flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-3.5 py-2.5 ring-1 ring-white/10 transition-colors hover:bg-white/10"
    >
      {icon}
      <span className="flex flex-col leading-tight">
        <span className="text-[0.625rem] font-semibold tracking-[0.08em] text-white/45 uppercase">
          {label}
        </span>
        <span className="font-semibold">{children}</span>
      </span>
    </a>
  );
}
