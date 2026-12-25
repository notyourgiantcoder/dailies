import { ArrowLeft, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Choices } from "@/components/ui/choices";
import { withFollow } from "@/lib/auto-zoom";
import type { Clip, Edit, EffectPart, Mark, Scene, Zoom } from "@/lib/edit";
import type { CursorTrack, Recording } from "@/lib/recording";
import { zoomCentre } from "@/lib/timeline";
import { hidesPicture } from "@/render/marks";
import { ColorPicker, Segments, Slider, Switch } from "../controls";
import { LAYOUTS, markName, SPEEDS } from "../options";
import { removeItem, type Select, type Selection, updateItem } from "../selection";
import type { ChangeEdit } from "../use-editor";
import { EffectPartPicker } from "./effects-panel";

type Props = {
  recording: Recording;
  /** Clips come in ready to show, because an uncut video has none saved. */
  edit: Edit;
  change: ChangeEdit;
  selection: NonNullable<Selection>;
  onSelect: Select;
  isScreenshot: boolean;
  /** Where the pointer went, when it was recorded. */
  cursor: CursorTrack | undefined;
};

/** Settings for whatever is selected on the canvas or the timeline. */
export function ItemPanel(props: Props) {
  const { recording, edit, change, selection, onSelect, isScreenshot, cursor } = props;
  const { list, id } = selection;
  const item = edit[list].find((candidate) => candidate.id === id);
  if (!item) return null;

  const set = (changes: object) =>
    change((current) =>
      updateItem(list === "clips" ? { ...current, clips: edit.clips } : current, list, id, changes),
    );
  const remove = () => {
    change((current) => removeItem({ ...current, clips: edit.clips }, selection));
    onSelect(null);
  };

  const shell = (title: string, body: ReactNode, removeLabel: string, canRemove = true) => (
    <section aria-label={title} className="step-in space-y-4">
      <div className="-mt-1.5 -ml-2 flex items-center gap-1">
        <IconButton label="Back to all settings" onClick={() => onSelect(null)}>
          <ArrowLeft />
        </IconButton>
        <h3 className="font-semibold">{title}</h3>
      </div>
      {body}
      {canRemove && (
        <Button onClick={remove} className="-mx-3">
          <Trash2 /> {removeLabel}
        </Button>
      )}
    </section>
  );

  switch (list) {
    case "clips": {
      const { speed } = item as Clip;
      return shell(
        "Clip",
        <>
          <Segments
            name="Speed"
            options={SPEEDS}
            value={speed}
            onChange={(next) => set({ speed: next })}
          />
          <p className="text-sm text-soft">
            Voices keep their pitch. Drag a clip&apos;s edges to trim it or to bring a cut back.
          </p>
        </>,
        "Cut this clip",
        edit.clips.length > 1,
      );
    }
    case "zooms": {
      const zoom = item as Zoom;
      const isFollowing = Boolean(zoom.path);
      const follow = (isOn: boolean) =>
        cursor && isOn
          ? set(withFollow(zoom, cursor, edit.crop))
          : set({ ...zoomCentre(zoom, (zoom.startMs + zoom.endMs) / 2), path: undefined });
      return shell(
        "Zoom",
        <>
          <Slider
            label="Amount"
            min={1.1}
            max={4.5}
            value={zoom.scale}
            onChange={(next) => set({ scale: next })}
            format={(value) => `${value.toFixed(1)}×`}
          />
          {(cursor || isFollowing) && (
            <Switch label="Follow the cursor" isOn={isFollowing} onChange={follow} />
          )}
          <p className="text-sm text-soft">
            {isFollowing
              ? "Drag the frame on the video to hold it in one place instead."
              : "Drag the frame on the video to choose what fills the screen."}
          </p>
        </>,
        "Delete zoom",
      );
    }
    case "scenes": {
      const { layout } = item as Scene;
      return shell(
        "Scene",
        <>
          <Choices
            name="Scene layout"
            options={LAYOUTS}
            value={layout}
            onChange={(next) => set({ layout: next })}
          />
          <p className="text-sm text-soft">The video changes to this layout, then changes back.</p>
        </>,
        "Delete scene",
      );
    }
    case "effectParts":
      return shell(
        "Effects for this part",
        <EffectPartPicker
          recording={recording}
          effects={(item as EffectPart).effects}
          onChange={(effects) => set({ effects })}
        />,
        "Delete this part's effects",
      );
    case "marks":
      return shell(
        markName((item as Mark).type),
        <MarkSettings key={id} mark={item as Mark} set={set} isScreenshot={isScreenshot} />,
        "Delete",
      );
  }
}

function MarkSettings({
  mark,
  set,
  isScreenshot,
}: {
  mark: Mark;
  set: (changes: Partial<Mark>) => void;
  isScreenshot: boolean;
}) {
  const { type } = mark;
  if (hidesPicture(type) || type === "spotlight") {
    return (
      <>
        <Slider
          label={type === "spotlight" ? "Darkness" : "Strength"}
          value={mark.strength}
          onChange={(strength) => set({ strength })}
        />
        {hidesPicture(type) && (
          <p className="text-sm text-soft">
            {isScreenshot
              ? "People you share with only ever get the finished picture, so this stays hidden."
              : "This covers the video as it plays, but the original file behind your link still shows it. For something truly private, export the video and send that instead."}
          </p>
        )}
      </>
    );
  }
  if (type === "step") {
    return (
      <>
        <label className="grid gap-1.5 text-sm font-medium">
          Number
          <input
            value={mark.text}
            maxLength={3}
            onChange={(event) => set({ text: event.target.value })}
            className="field"
          />
        </label>
        <ColorPicker name="Colour" value={mark.color} onChange={(color) => set({ color })} />
        <p className="text-sm text-soft">Drag the corner to make it bigger or smaller.</p>
      </>
    );
  }
  const canFill = type === "box" || type === "ellipse" || type === "text";
  return (
    <>
      {type === "text" && (
        <textarea
          // Ready to type the moment the text is placed.
          autoFocus
          onFocus={(event) => event.target.select()}
          aria-label="Words"
          rows={2}
          maxLength={280}
          value={mark.text}
          onChange={(event) => set({ text: event.target.value })}
          className="field resize-none !leading-snug"
        />
      )}
      <ColorPicker name="Colour" value={mark.color} onChange={(color) => set({ color })} />
      {type !== "text" && (
        <Slider
          label={type === "highlighter" ? "Width" : "Thickness"}
          value={mark.strength}
          onChange={(strength) => set({ strength })}
        />
      )}
      {canFill && (
        <Switch
          label={type === "text" ? "Colour behind the words" : "Fill"}
          isOn={mark.isFilled}
          onChange={(isFilled) => set({ isFilled })}
        />
      )}
    </>
  );
}
