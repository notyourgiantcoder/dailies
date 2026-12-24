import {
  Camera,
  Check,
  Download,
  History,
  Link2,
  Mic,
  Monitor,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { CSSProperties } from "react";
import { SlackMark } from "@/components/share/brands";
import { Dashboard, Face, Mock, Pointer, TitleBar } from "./mocks";

/*
 * The little demos beside each tab. Each is 24em × 16em, where an em is a twenty-fourth of
 * the card it sits in, and each runs on a loop of CSS animation.
 */

function Mini({ name, children }: { name: string; children: React.ReactNode }) {
  return <div className={`fx-mini is-${name}`}>{children}</div>;
}

const i = (index: number) => ({ "--i": index }) as CSSProperties;

/* Record */

export function MiniLink() {
  return (
    <Mini name="link">
      <div className="fx-mini-rec">
        <i />
        0:14
      </div>
      <div className="fx-mini-linkbox">
        <Link2 />
        <span>blimp/v/q4-review</span>
        <b>
          <Check />
        </b>
      </div>
      <div className="fx-mini-upload">
        <span>
          <i />
        </span>
        <small>
          Uploading as you talk<em>· ready when you stop</em>
        </small>
      </div>
    </Mini>
  );
}

export function MiniRescue() {
  return (
    <Mini name="rescue">
      <div className="fx-mini-dialog">
        <span className="fx-mini-dialog-icon">
          <History />
        </span>
        <b>Your last take is safe</b>
        <small>Recording from 14:02 · 3:18</small>
        <div>
          <span>Delete</span>
          <span className="is-main">Finish upload</span>
        </div>
      </div>
    </Mini>
  );
}

export function MiniSources() {
  const rows = [
    { icon: Monitor, name: "Entire screen" },
    { icon: Camera, name: "Camera" },
    { icon: Mic, name: "Microphone" },
    { icon: Volume2, name: "Computer sound" },
  ];
  return (
    <Mini name="sources">
      <div className="fx-mini-sources">
        {rows.map(({ icon: Icon, name }, index) => (
          <div key={name} style={i(index)}>
            <Icon />
            <span>{name}</span>
            <b />
          </div>
        ))}
      </div>
      <Face who="maya" className="fx-mini-sources-face" />
    </Mini>
  );
}

/* Studio */

export function MiniBackdrops() {
  return (
    <Mini name="backdrops">
      <div className="fx-mini-backdrop">
        <div className="fx-mini-window">
          <TitleBar />
          <Mock>
            <Dashboard />
          </Mock>
        </div>
      </div>
      <div className="fx-mini-swatches">
        {[0, 1, 2, 3, 4].map((index) => (
          <i key={index} style={i(index)} />
        ))}
      </div>
    </Mini>
  );
}

export function MiniZoom() {
  return (
    <Mini name="zoom">
      <div className="fx-mini-zoom">
        <Mock>
          <Dashboard />
        </Mock>
      </div>
      <div className="fx-mini-zoomtrack">
        <span />
        <b>Zoom 2×</b>
      </div>
    </Mini>
  );
}

export function MiniLayouts() {
  return (
    <Mini name="layouts">
      <div className="fx-mini-layout">
        <div className="fx-mini-layout-screen">
          <Mock>
            <Dashboard />
          </Mock>
        </div>
        <Face who="maya" className="fx-mini-layout-face" />
      </div>
      <div className="fx-mini-layout-names">
        <span>Both</span>
        <span>Split</span>
        <span>Camera</span>
      </div>
    </Mini>
  );
}

/* Script */

export function MiniSilences() {
  const bars = Array.from({ length: 26 }, (_, index) => {
    const isQuiet = [6, 7, 8, 16, 17].includes(index);
    return { isQuiet, h: isQuiet ? 0.08 : 0.3 + Math.abs(Math.sin(index * 2.1)) * 0.7 };
  });
  return (
    <Mini name="silences">
      <div className="fx-mini-wave">
        {bars.map(({ isQuiet, h }, index) => (
          <i
            key={index}
            data-quiet={isQuiet || undefined}
            style={{ "--h": Math.round(h * 100) / 100 } as CSSProperties}
          />
        ))}
      </div>
      <div className="fx-mini-chip">
        <Sparkles /> 3 pauses and 4 ums taken out
      </div>
    </Mini>
  );
}

export function MiniSubtitles() {
  return (
    <Mini name="subtitles">
      <Face who="theo" className="fx-mini-subs-face" />
      <div className="fx-mini-subs">
        {["clean", "boxed", "highlight", "bold"].map((style) => (
          <span key={style} className={`is-${style}`}>
            <b>November</b> <b>is</b> <b>where</b> <b>it</b> <b>jumped</b>
          </span>
        ))}
      </div>
    </Mini>
  );
}

export function MiniNotes() {
  return (
    <Mini name="notes">
      <div className="fx-mini-notes">
        <small>
          <Sparkles /> AI notes
        </small>
        <b>Q4 revenue: November&apos;s jump</b>
        <p>
          <span />
          <span />
          <span className="is-short" />
        </p>
        <ol>
          <li>
            <em>0:00</em> The new revenue view
          </li>
          <li>
            <em>0:42</em> Where November jumped
          </li>
          <li>
            <em>1:55</em> Deals to watch
          </li>
        </ol>
      </div>
    </Mini>
  );
}

/* Screenshot */

export function MiniBlur() {
  return (
    <Mini name="blur">
      <div className="fx-mini-chat">
        <div className="fx-mini-bubble">Can someone cover my share?</div>
        <div className="fx-mini-bubble is-me">
          Sure, use my card
          <span className="fx-mini-blurred">4921 8830 0187 3303</span>
        </div>
        <div className="fx-mini-bubble">Legend. Call me on</div>
      </div>
    </Mini>
  );
}

export function MiniSteps() {
  return (
    <Mini name="steps">
      <div className="fx-mini-settings">
        <TitleBar title="Settings" />
        <div className="fx-mini-settings-body">
          <span />
          <span className="is-on" />
          <span />
          <span className="is-toggle" />
        </div>
      </div>
      {[1, 2, 3].map((step) => (
        <b key={step} className={`fx-mini-step is-${step}`} style={i(step)}>
          {step}
        </b>
      ))}
    </Mini>
  );
}

export function MiniFrame() {
  return (
    <Mini name="frame">
      <div className="fx-mini-frame">
        <div className="fx-mini-window">
          <TitleBar />
          <Mock>
            <Dashboard />
          </Mock>
        </div>
      </div>
    </Mini>
  );
}

/* Share */

export function MiniSlack() {
  return (
    <Mini name="slack">
      <div className="fx-mini-slack">
        <div className="fx-mini-slack-head">
          <SlackMark className="size-[1.1em]" /> # design-review
        </div>
        <div className="fx-mini-slack-msg">
          <span className="fx-mini-avatar">M</span>
          <div>
            <b>Maya Chen</b>
            <a>getblimp.vercel.app/v/q4-review</a>
            <div className="fx-mini-unfurl">
              <div>
                <Mock>
                  <Dashboard />
                </Mock>
                <span className="fx-share-play" />
              </div>
              <small>Q4 revenue walkthrough · 2:41</small>
            </div>
          </div>
        </div>
      </div>
    </Mini>
  );
}

export function MiniComments() {
  return (
    <Mini name="comments">
      <div className="fx-mini-player">
        <Mock>
          <Dashboard />
        </Mock>
        <div className="fx-mini-comment">
          <span className="fx-mini-avatar is-b">L</span>
          <div>
            <b>
              Leo <em>at 0:42</em>
            </b>
            Is this before refunds?
          </div>
        </div>
        <div className="fx-mini-scrub">
          <span />
          <i style={{ left: "26%" }} />
          <i className="is-b" style={{ left: "58%" }} />
          <i style={{ left: "81%" }} />
        </div>
      </div>
      <div className="fx-mini-reactions">
        <span>👍 4</span>
        <span>🔥 2</span>
        <span>👀 1</span>
      </div>
    </Mini>
  );
}

export function MiniExport() {
  return (
    <Mini name="export">
      <div className="fx-mini-export">
        {[
          { name: "q4-review.mp4", size: "1080p · 38 MB", tone: "mp4" },
          { name: "q4-review.gif", size: "6 s loop · 4 MB", tone: "gif" },
        ].map((file, index) => (
          <div key={file.name} style={i(index)}>
            <span className={`fx-mini-file is-${file.tone}`}>{file.tone.toUpperCase()}</span>
            <p>
              <b>{file.name}</b>
              <small>{file.size}</small>
            </p>
            <Download />
          </div>
        ))}
      </div>
      <Pointer className="fx-mini-export-pointer" />
    </Mini>
  );
}
