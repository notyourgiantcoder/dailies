"use client";

import { Check, Copy, Download, Link2, LoaderCircle } from "lucide-react";
import { type ReactNode, useState } from "react";
import { EditorShell } from "@/components/editor/editor-shell";
import { useEditor } from "@/components/editor/use-editor";
import { backgroundPath, loadPicture, usePicture } from "@/components/player/use-picture";
import { collaboratorsOf, InviteButton } from "@/components/share/share-controls";
import { ShareDialog, useShareDialog } from "@/components/share/share-dialog";
import { Button } from "@/components/ui/button";
import { useFresh } from "@/components/watch/use-fresh";
import { VideoMenu } from "@/components/watch/video-menu";
import { saveFile } from "@/components/ui/save-file";
import { api, imagePath, sharePath } from "@/lib/api";
import type { Edit } from "@/lib/edit";
import type { Recording } from "@/lib/recording";
import { packImage, renderScreenshot } from "@/render/export-image";
import { renderScreenshotPoster } from "@/render/poster";
import { copyText } from "@/lib/copy";

export function ScreenshotEditor({ recording: loaded }: { recording: Recording }) {
  const [recording, setRecording] = useState(loaded);
  const editor = useEditor(recording.id, recording.edit);
  const still = usePicture(imagePath(recording.id, "screen"));
  const [sharedEdit, setSharedEdit] = useState<Edit | null>(
    recording.sharedVersion ? recording.edit : null,
  );
  const { edit } = editor;
  const shareDialog = useShareDialog();
  const { access, setAccess } = useFresh(recording.id);

  if (!still) {
    return (
      <main className="room grid min-h-dvh place-items-center text-ink">
        <LoaderCircle aria-label="Loading" className="size-8 animate-spin text-accent" />
      </main>
    );
  }

  const loadOwnBackground = async () => {
    const own = backgroundPath(recording.id, edit);
    return own ? loadPicture(own) : undefined;
  };
  const flatten = async () => renderScreenshot(edit, still, await loadOwnBackground());
  const toPng = async () => (await flatten()).convertToBlob({ type: "image/png" });

  const copyImage = () =>
    // The picture is handed over as a promise: Safari only allows copying right after a click.
    navigator.clipboard.write([new ClipboardItem({ "image/png": toPng() })]);

  const share = async () => {
    if (sharedEdit !== edit) {
      const canvas = await flatten();
      const { width, height } = canvas;
      const poster = await renderScreenshotPoster(edit, still, await loadOwnBackground());
      await api.saveImage(recording.id, "final", await packImage({ image: canvas, width, height }));
      await api.saveImage(recording.id, "poster", poster);
      setSharedEdit(edit);
    }
    const url = new URL(sharePath(recording.id), location.origin).href;
    if (!(await copyText(url))) throw new Error("The link couldn't be copied. Try once more.");
  };
  const isOutOfDate = sharedEdit !== null && sharedEdit !== edit;

  return (
    <>
      <EditorShell
        recording={recording}
        editor={editor}
        still={still}
        title={
          <VideoMenu
            recording={recording}
            isOwner
            clips={[]}
            onChange={(changes) => setRecording((current) => ({ ...current, ...changes }))}
          />
        }
        actions={
          <>
            <ActionButton icon={<Copy />} label="Copy image" done="Copied" onRun={copyImage} />
            <ActionButton
              icon={<Download />}
              label="Save PNG"
              done="Saved"
              onRun={async () => saveFile(await toPng(), `${recording.title}.png`)}
            />
            <InviteButton
              people={collaboratorsOf(access)}
              onInvite={() => shareDialog.openAt("share", true)}
            />
            <ActionButton
              icon={<Link2 />}
              label={isOutOfDate ? "Update link" : "Share link"}
              done="Link copied"
              onRun={share}
              isMain
            />
          </>
        }
      />
      <ShareDialog
        recording={{ ...recording, edit }}
        open={shareDialog.open}
        onOpenChange={shareDialog.setOpen}
        tab={shareDialog.tab}
        onTab={shareDialog.setTab}
        focusInvite={shareDialog.focusInvite}
        canEdit
        isOwner
        access={access}
        onAccess={setAccess}
        onPrivate={(isPrivate) => setRecording((current) => ({ ...current, isPrivate }))}
      />
    </>
  );
}

/** Runs something slow, then says it worked for a moment. */
function ActionButton({
  icon,
  label,
  done,
  onRun,
  isMain = false,
}: {
  icon: ReactNode;
  label: string;
  done: string;
  onRun: () => Promise<void>;
  isMain?: boolean;
}) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const run = async () => {
    setState("busy");
    try {
      await onRun();
      setState("done");
    } catch (error) {
      console.warn(error);
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2200);
  };
  const text = { idle: label, busy: "Working…", done, failed: "Didn't work" }[state];
  return (
    <Button
      variant={isMain ? "accent" : "outline"}
      disabled={state === "busy"}
      onClick={run}
      aria-live="polite"
      title={text}
    >
      {state === "done" ? (
        <Check />
      ) : state === "busy" ? (
        <LoaderCircle className="animate-spin" />
      ) : (
        icon
      )}
      <span className={isMain ? "" : "max-sm:sr-only"}>{text}</span>
    </Button>
  );
}
