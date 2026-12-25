"use client";

import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  CloudUpload,
  Copy,
  Download,
  Keyboard,
  LoaderCircle,
  MonitorPlay,
  MousePointerClick,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Trash2,
  Video,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { EffectsPicker } from "@/components/editor/panels/effects-panel";
import { Avatar } from "@/components/ui/avatars";
import { Mark } from "@/components/ui/mark";
import { TimeAgo } from "@/components/ui/time-ago";
import { api, sharePath } from "@/lib/api";
import { copyText } from "@/lib/copy";
import type { DesktopBridge, DesktopReport } from "@/lib/desktop";
import { type CameraEffects, NO_EFFECTS } from "@/lib/edit";
import { formatTime } from "@/lib/format";
import { DOWNLOADS, REPO_URL, SITE_URL } from "@/lib/project";
import type { Recording } from "@/lib/recording";
import { isNewer, issueUrl, latestVersion } from "@/lib/version";
import { type BackupSession, findInterruptedSessions } from "@/recorder/backup";
import { cameraConstraints } from "@/recorder/capture";
import { discardSession, rescueSession } from "@/recorder/rescue";
import { hasEffects } from "@/render/camera-effects";
import { coverCrop } from "@/render/geometry";
import { HeaderButton } from "./header-button";
import type { NoticesState } from "./use-notices";

/** A screen that takes over the launcher until you go back. */
export type LauncherPanel =
  "effects" | "uploads" | "notifications" | "updates" | "start" | "about" | "logs";

const TITLES: Record<LauncherPanel, string> = {
  effects: "Camera effects",
  uploads: "Uploads",
  notifications: "Notifications",
  updates: "Updates",
  start: "Quick start",
  about: "About Blimp",
  logs: "Submit logs",
};

export function LauncherPanels({
  panel,
  desktop,
  cameraId,
  effects,
  onEffects,
  notices,
  onBack,
}: {
  panel: LauncherPanel;
  desktop: DesktopBridge;
  cameraId: string | undefined;
  effects: CameraEffects;
  onEffects: (changes: Partial<CameraEffects>) => void;
  notices: NoticesState;
  onBack: () => void;
}) {
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-1 px-3 pb-2">
        <HeaderButton label="Back" onClick={onBack}>
          <ChevronLeft />
        </HeaderButton>
        <h1 className="flex-1 text-sm font-semibold">{TITLES[panel]}</h1>
        {panel === "effects" && hasEffects(effects) && (
          <HeaderButton label="Take all effects off" onClick={() => onEffects(NO_EFFECTS)}>
            <RotateCcw />
          </HeaderButton>
        )}
      </div>
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {panel === "effects" && (
          <EffectsScreen cameraId={cameraId} effects={effects} onEffects={onEffects} />
        )}
        {panel === "uploads" && <UploadsScreen desktop={desktop} />}
        {panel === "notifications" && <NotificationsScreen desktop={desktop} state={notices} />}
        {panel === "updates" && <UpdatesScreen desktop={desktop} />}
        {panel === "start" && <QuickStartScreen desktop={desktop} />}
        {panel === "about" && <AboutScreen desktop={desktop} />}
        {panel === "logs" && <LogsScreen desktop={desktop} />}
      </div>
    </main>
  );
}

/* Effects */

function EffectsScreen({
  cameraId,
  effects,
  onEffects,
}: {
  cameraId: string | undefined;
  effects: CameraEffects;
  onEffects: (changes: Partial<CameraEffects>) => void;
}) {
  const still = useCameraStill(cameraId);
  return (
    <>
      <p className="mb-4 text-sm text-soft">
        Your camera bubble shows them live. Every take starts with them, and you can change them
        later in Studio.
      </p>
      <EffectsPicker
        effects={effects}
        onChange={onEffects}
        still={still}
        note="This changes how the video plays. The original file behind your link still has your room in it."
      />
    </>
  );
}

const STILL_SIDE = 168;

/** One picture from the camera, so each filter shows what it does to you. */
function useCameraStill(cameraId: string | undefined) {
  const [still, setStill] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let isGone = false;
    let stream: MediaStream | null = null;
    const letGo = () => stream?.getTracks().forEach((track) => track.stop());
    void (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ video: cameraConstraints(cameraId) });
      if (isGone) return letGo();
      const video = document.createElement("video");
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      // The first moments of a camera are often dark.
      await new Promise((resolve) => setTimeout(resolve, 400));
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = STILL_SIDE;
      const crop = coverCrop(video.videoWidth / video.videoHeight, 1);
      const [width, height] = [STILL_SIDE / crop.width, STILL_SIDE / crop.height];
      canvas.getContext("2d")?.drawImage(video, -crop.x * width, -crop.y * height, width, height);
      letGo();
      if (!isGone) setStill(canvas);
    })().catch(letGo); // The filters show on a soft stand-in instead.
    return () => {
      isGone = true;
      letGo();
    };
  }, [cameraId]);
  return still;
}

/* Uploads */

const NEWEST = 8;

function UploadsScreen({ desktop }: { desktop: DesktopBridge }) {
  const [waiting, setWaiting] = useState<BackupSession[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Recording[] | null>(null);

  useEffect(() => {
    let isGone = false;
    findInterruptedSessions().then(
      (found) => !isGone && setWaiting(found),
      () => undefined,
    );
    api.listRecordings().then(
      (all) => !isGone && setSaved(all.slice(0, NEWEST)),
      () => !isGone && setError("Your uploads couldn't be loaded. Check your connection."),
    );
    return () => {
      isGone = true;
    };
  }, []);

  const finish = async (session: BackupSession, action: "upload" | "delete") => {
    setBusyId(session.id);
    setError(null);
    try {
      await (action === "upload" ? rescueSession(session) : discardSession(session));
      setWaiting((all) => all.filter(({ id }) => id !== session.id));
      if (action === "upload") setSaved((await api.listRecordings()).slice(0, NEWEST));
    } catch {
      setError("That didn't work. Check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && <Problem>{error}</Problem>}
      {waiting.length > 0 && (
        <section aria-label="Waiting to upload" className="space-y-2">
          <Heading>Waiting to upload</Heading>
          {waiting.map((session) => (
            <div key={session.id} className="card flex items-center gap-2.5 p-2 pl-3">
              <span className="min-w-0 flex-1 !border-0 text-sm">
                <span className="block font-medium">Cut-off recording</span>
                <span className="text-xs text-soft">
                  {formatTime(session.durationMs)}, safe on this computer
                </span>
              </span>
              <HeaderButton
                label="Delete it"
                onClick={() => busyId === null && void finish(session, "delete")}
              >
                <Trash2 />
              </HeaderButton>
              <Small disabled={busyId !== null} onClick={() => void finish(session, "upload")}>
                {busyId === session.id ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <CloudUpload />
                )}
                Upload
              </Small>
            </div>
          ))}
        </section>
      )}
      <section aria-label="Uploaded" className="space-y-2">
        <Heading>Uploaded</Heading>
        {saved === null && !error && <Loading />}
        {saved?.length === 0 && <Empty>Nothing yet. Your recordings show up here.</Empty>}
        {saved && saved.length > 0 && (
          <ul className="card">
            {saved.map(({ id, kind, title, durationMs, createdAt, isPrivate }) => (
              <li key={id}>
                <RowLink onClick={() => desktop.open(sharePath(id))}>
                  <span className="block truncate text-sm font-medium">{title}</span>
                  <span className="text-xs text-soft">
                    {kind === "screenshot" ? "Screenshot" : formatTime(durationMs)}
                    {" · "}
                    <TimeAgo iso={createdAt} />
                    {isPrivate && " · Private"}
                  </span>
                </RowLink>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Small onClick={() => desktop.open("/library")}>Open your library</Small>
    </div>
  );
}

/* Notifications */

function NotificationsScreen({
  desktop,
  state: { notices, seenAt, markSeen },
}: {
  desktop: DesktopBridge;
  state: NoticesState;
}) {
  // What was new when this opened stays marked while it's read.
  const [wasSeenAt] = useState(seenAt);
  const isLoaded = notices !== null;
  useEffect(() => {
    if (isLoaded) markSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when they first show.
  }, [isLoaded]);

  if (!notices) return <Loading />;
  if (notices.comments.length + notices.invites.length === 0) {
    return <Empty>Nothing new. Comments on your videos and team invites show up here.</Empty>;
  }
  return (
    <div className="space-y-3">
      {notices.invites.map(({ teamId, teamName, invitedBy }) => (
        <div key={teamId} className="card flex items-center gap-2.5 p-2.5">
          <Avatar person={invitedBy} size={32} />
          <p className="min-w-0 flex-1 !border-0 text-sm">
            <span className="font-semibold">{invitedBy.name}</span> invited you to{" "}
            <span className="font-semibold">{teamName}</span>
          </p>
          <Small onClick={() => desktop.open("/teams")}>Answer</Small>
        </div>
      ))}
      {notices.comments.length > 0 && (
        <ul className="card">
          {notices.comments.map(({ id, recordingId, title, author, body, createdAt }) => (
            <li key={id}>
              <RowLink onClick={() => desktop.open(sharePath(recordingId))}>
                <span className="flex items-center gap-2 text-sm">
                  <span className="truncate font-semibold">{author}</span>
                  <TimeAgo iso={createdAt} className="shrink-0 text-xs text-soft" />
                  {createdAt > wasSeenAt && (
                    <span className="size-2 shrink-0 rounded-full bg-live" title="New" />
                  )}
                </span>
                <span className="line-clamp-2 text-sm">{body}</span>
                <span className="block truncate text-xs text-soft">on {title}</span>
              </RowLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Updates, about and logs */

function useReport(desktop: DesktopBridge) {
  const [report, setReport] = useState<DesktopReport | null>(null);
  useEffect(() => {
    let isGone = false;
    void desktop.report?.().then((found) => !isGone && setReport(found));
    return () => {
      isGone = true;
    };
  }, [desktop]);
  return report;
}

/** The file for this computer. Which kind of Mac it is can't be told from here. */
const downloadFor = (platform: string) =>
  platform === "win32"
    ? DOWNLOADS.windows
    : platform === "linux"
      ? DOWNLOADS.linux
      : `${REPO_URL}/releases/latest`;

function UpdatesScreen({ desktop }: { desktop: DesktopBridge }) {
  const report = useReport(desktop);
  const [latest, setLatest] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let isGone = false;
    latestVersion().then(
      (version) => !isGone && setLatest(version),
      () => !isGone && setFailed(true),
    );
    return () => {
      isGone = true;
    };
  }, []);

  // Copies too old to say their version are certainly not the newest.
  const isOld = !desktop.report;
  if (!failed && (latest === null || (!isOld && !report))) return <Loading />;
  const hasUpdate = isOld || Boolean(latest && report && isNewer(latest, report.version));
  return (
    <div className="space-y-4 text-center">
      <span className="mx-auto mt-4 grid size-14 place-items-center rounded-2xl bg-accent/10 text-accent-strong [&_svg]:size-6">
        {hasUpdate ? <Download /> : <Check />}
      </span>
      <div>
        <h2 className="text-lg font-semibold">
          {hasUpdate
            ? "There's a newer Blimp"
            : failed
              ? "Couldn't check just now"
              : "You have the newest Blimp"}
        </h2>
        <p className="mx-auto mt-1 max-w-64 text-sm text-soft">
          {isOld
            ? "This copy is missing newer features, like Notes. Download the new one and open it to update."
            : hasUpdate
              ? `You have ${report?.version}, and ${latest} is out. Download it and open it to update.`
              : `You have version ${report?.version}.`}
        </p>
      </div>
      {(hasUpdate || failed) && (
        <button
          type="button"
          onClick={() => window.open(downloadFor(desktop.platform))}
          className="start-button w-full"
        >
          <Download className="size-[1.125rem]" /> Download it
        </button>
      )}
    </div>
  );
}

function AboutScreen({ desktop }: { desktop: DesktopBridge }) {
  const report = useReport(desktop);
  return (
    <div className="space-y-5 text-center">
      <div>
        <Mark className="mx-auto mt-3 size-16" />
        <h2 className="display mt-4 text-2xl">Blimp</h2>
        <p className="mt-2 text-sm text-soft">
          {report ? `Version ${report.version}` : "Your first take is enough."}
        </p>
        <p className="mx-auto mt-3 max-w-64 text-sm text-soft">
          A free, open source screen recorder. Your videos stay in your own storage once you connect
          it.
        </p>
      </div>
      <ul className="card text-left">
        <li>
          <RowLink onClick={() => window.open(REPO_URL)}>
            <span className="text-sm font-medium">The code on GitHub</span>
          </RowLink>
        </li>
        <li>
          <RowLink onClick={() => window.open(SITE_URL)}>
            <span className="text-sm font-medium">The website</span>
          </RowLink>
        </li>
        <li>
          <RowLink onClick={() => window.open(`${REPO_URL}/releases`)}>
            <span className="text-sm font-medium">What&apos;s new in each version</span>
          </RowLink>
        </li>
      </ul>
      <p className="text-xs text-soft">MIT licence</p>
    </div>
  );
}

function LogsScreen({ desktop }: { desktop: DesktopBridge }) {
  const report = useReport(desktop);
  const [copied, setCopied] = useState(false);
  if (desktop.report && !report) return <Loading />;
  const text = report
    ? [
        `Blimp ${report.version}`,
        report.system,
        "",
        ...(report.logs.length ? report.logs : ["Nothing went wrong lately."]),
      ].join("\n")
    : `Blimp before 0.1.9 on ${desktop.platform}. This copy doesn't keep logs.`;
  return (
    <div className="flex h-full flex-col gap-3">
      <p className="text-sm text-soft">
        Something broke? This opens a report on GitHub, with this in it. Reports there are public,
        so read it first. Nothing is sent until you press Submit.
      </p>
      <pre className="scroll-slim card min-h-32 flex-1 overflow-auto p-3 text-[0.6875rem] leading-relaxed whitespace-pre-wrap select-text [overflow-wrap:anywhere]">
        {text}
      </pre>
      <div className="flex gap-2">
        <Small
          onClick={() =>
            void copyText(text).then((isDone) => {
              if (!isDone) return;
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            })
          }
        >
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
        </Small>
        <Small isMain onClick={() => window.open(issueUrl(text))}>
          <ArrowUpRight /> Open a report
        </Small>
      </div>
    </div>
  );
}

/* Quick start */

const STEPS: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <MonitorPlay />,
    title: "Pick what to record",
    text: "Your display, one window, an area you draw, or only your camera.",
  },
  {
    icon: <SlidersHorizontal />,
    title: "Instant or Studio",
    text: "Instant copies a link when you stop. Studio opens the editor.",
  },
  {
    icon: <Video />,
    title: "Get ready",
    text: "Blur your room in Effects. Paste your script in Notes, and only you see it.",
  },
  {
    icon: <MousePointerClick />,
    title: "Record once",
    text: "The controls wait at the edge of your screen. Bring the pointer near to open them.",
  },
  {
    icon: <Share2 />,
    title: "Fix it after you've sent it",
    text: "Cut a line in Studio and the same link shows the new version.",
  },
];

function QuickStartScreen({ desktop }: { desktop: DesktopBridge }) {
  return (
    <ol className="space-y-4">
      {STEPS.map(({ icon, title, text }) => (
        <li key={title} className="flex gap-3">
          <span className="row-icon text-accent-strong">{icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{title}</span>
            <span className="block text-sm text-soft">{text}</span>
          </span>
        </li>
      ))}
      {desktop.platform === "win32" && (
        <li className="flex gap-3">
          <span className="row-icon text-accent-strong">
            <Keyboard />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Win + Shift + click a window</span>
            <span className="block text-sm text-soft">
              Blurs everything else while you record. Do it again to stop.
            </span>
          </span>
        </li>
      )}
    </ol>
  );
}

/* Pieces the screens share */

const Heading = ({ children }: { children: ReactNode }) => (
  <h2 className="text-xs font-semibold text-soft">{children}</h2>
);

const Loading = () => (
  <LoaderCircle aria-label="Loading" className="mx-auto my-10 size-5 animate-spin text-soft" />
);

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="card px-5 py-8 text-center text-sm text-soft">{children}</p>
);

const Problem = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-xl bg-live/15 px-3 py-2 text-sm font-medium text-[#c4283a]">
    {children}
  </p>
);

function RowLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-hover"
    >
      <span className="min-w-0 flex-1">{children}</span>
      <ArrowUpRight className="size-4 shrink-0 text-soft" />
    </button>
  );
}

function Small({
  isMain = false,
  disabled,
  onClick,
  children,
}: {
  isMain?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-[background-color,filter] disabled:opacity-45 [&_svg]:size-4 ${
        isMain
          ? "flex-1 bg-[#a9e43f] text-[#15161a] hover:brightness-105"
          : "bg-accent/10 text-accent-strong hover:bg-accent/20"
      }`}
    >
      {children}
    </button>
  );
}
