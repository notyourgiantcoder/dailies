"use client";

import { ImageUp } from "lucide-react";
import { Tabs } from "radix-ui";
import { useRef, useState } from "react";
import { backgroundPath, usePicture } from "@/components/player/use-picture";
import { BackgroundSwatch } from "@/components/ui/background-swatch";
import { ColorPopover } from "@/components/ui/color-popover";
import { Button } from "@/components/ui/button";
import { Choices } from "@/components/ui/choices";
import { api } from "@/lib/api";
import { GRADIENTS, WALLPAPER_IDS, wallpaperName } from "@/lib/backdrops";
import type { Background, Edit } from "@/lib/edit";
import { packImage } from "@/render/export-image";
import { ColorPicker, Section, Slider } from "../controls";
import { openImageFile } from "../open-image";
import { WINDOWS } from "../options";
import type { ChangeEdit } from "../use-editor";

const OWN_IMAGE_SIDE = 2560;

const TABS: { type: Background["type"]; label: string }[] = [
  { type: "wallpaper", label: "Wallpaper" },
  { type: "image", label: "Image" },
  { type: "color", label: "Colour" },
  { type: "gradient", label: "Gradient" },
];

const TILE =
  "block w-full overflow-hidden rounded-lg ring-1 ring-black/10 transition-transform hover:scale-[1.04] aria-checked:outline-[2.5px] aria-checked:outline-offset-2 aria-checked:outline-accent aria-checked:outline-solid";

type Props = { recordingId: string; edit: Edit; change: ChangeEdit };

export function BackgroundPanel({ recordingId, edit, change }: Props) {
  const { background, frame } = edit;
  const [tab, setTab] = useState(background.type);
  const setBackground = (next: Background) =>
    change((current) => ({ ...current, background: next }));
  const setFrame = (changes: Partial<Edit["frame"]>) =>
    change((current) => ({ ...current, frame: { ...current.frame, ...changes } }));
  const setBorder = (changes: Partial<Edit["frame"]["border"]>) =>
    setFrame({ border: { ...frame.border, ...changes } });

  return (
    <div className="space-y-5">
      <Section title="Background">
        <Tabs.Root value={tab} onValueChange={(next) => setTab(next as Background["type"])}>
          <Tabs.List
            aria-label="Kind of background"
            className="mb-3 flex gap-0.5 rounded-xl bg-hover p-1"
          >
            {TABS.map(({ type, label }) => (
              <Tabs.Trigger
                key={type}
                value={type}
                className="h-8 flex-auto rounded-lg px-1 text-sm font-medium transition-colors hover:bg-hover data-[state=active]:bg-panel data-[state=active]:text-accent-strong data-[state=active]:shadow-sm"
              >
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <Tabs.Content value="wallpaper">
            <div role="radiogroup" aria-label="Wallpaper" className="grid grid-cols-4 gap-2.5">
              {WALLPAPER_IDS.map((id) => (
                <WallpaperTile
                  key={id}
                  id={id}
                  isPicked={background.type === "wallpaper" && background.id === id}
                  onPick={() => setBackground({ type: "wallpaper", id })}
                />
              ))}
            </div>
          </Tabs.Content>
          <Tabs.Content value="image">
            <OwnImage recordingId={recordingId} edit={edit} onChange={setBackground} />
          </Tabs.Content>
          <Tabs.Content value="color">
            <ColorPicker
              name="Background colour"
              value={background.type === "color" ? background.color : ""}
              onChange={(color) => setBackground({ type: "color", color })}
            />
          </Tabs.Content>
          <Tabs.Content value="gradient">
            <GradientPicker
              value={background.type === "gradient" ? background : null}
              onChange={setBackground}
            />
          </Tabs.Content>
        </Tabs.Root>
        <Slider
          label="Blur"
          value={edit.backgroundBlur}
          onChange={(backgroundBlur) => change((current) => ({ ...current, backgroundBlur }))}
        />
      </Section>

      <Section title="Frame">
        <Slider
          label="Padding"
          max={0.2}
          value={frame.padding}
          onChange={(padding) => setFrame({ padding })}
        />
        <Slider
          label="Corners"
          max={0.06}
          value={frame.radius}
          onChange={(radius) => setFrame({ radius })}
        />
        <Slider label="Shadow" value={frame.shadow} onChange={(shadow) => setFrame({ shadow })} />
        <Slider
          label="Border"
          max={0.012}
          value={frame.border.width}
          onChange={(width) => setBorder({ width })}
        />
        {frame.border.width > 0 && (
          <>
            <Slider
              label="Border opacity"
              value={frame.border.opacity}
              onChange={(opacity) => setBorder({ opacity })}
            />
            <ColorPicker
              name="Border colour"
              value={frame.border.color}
              onChange={(color) => setBorder({ color })}
            />
          </>
        )}
      </Section>

      <Section title="Window">
        <Choices
          name="Window"
          options={WINDOWS}
          value={frame.window}
          onChange={(window) => setFrame({ window })}
        />
        {frame.window === "browser" && (
          <input
            aria-label="Address shown in the browser bar"
            placeholder="yoursite.com"
            maxLength={80}
            value={frame.address}
            onChange={(event) => setFrame({ address: event.target.value })}
            className="field"
          />
        )}
      </Section>
    </div>
  );
}

function WallpaperTile({
  id,
  isPicked,
  onPick,
}: {
  id: (typeof WALLPAPER_IDS)[number];
  isPicked: boolean;
  onPick: () => void;
}) {
  const [background] = useState<Background>({ type: "wallpaper", id });
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isPicked}
      aria-label={wallpaperName(id)}
      title={wallpaperName(id)}
      onClick={onPick}
      className={TILE}
    >
      <BackgroundSwatch background={background} />
    </button>
  );
}

type Gradient = Extract<Background, { type: "gradient" }>;

function GradientPicker({
  value,
  onChange,
}: {
  value: Gradient | null;
  onChange: (next: Gradient) => void;
}) {
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Gradient" className="grid grid-cols-4 gap-2.5">
        {GRADIENTS.map(({ from, to, angle }) => (
          <button
            key={from + to}
            type="button"
            role="radio"
            aria-label={`Gradient from ${from} to ${to}`}
            aria-checked={value?.from === from && value.to === to}
            onClick={() => onChange({ type: "gradient", from, to, angle })}
            style={{ background: `linear-gradient(${angle}deg, ${from}, ${to})` }}
            className={`${TILE} aspect-[16/10]`}
          />
        ))}
      </div>
      {value && (
        <>
          <div className="grid grid-cols-2 gap-2.5 text-sm">
            {(["from", "to"] as const).map((end) => (
              <ColorPopover
                key={end}
                value={value[end]}
                onChange={(color) => onChange({ ...value, [end]: color })}
                label={`Gradient ${end === "from" ? "start" : "end"} colour`}
              >
                <button
                  type="button"
                  className="field flex cursor-pointer items-center justify-between text-left hover:bg-hover"
                >
                  {end === "from" ? "Start" : "End"}
                  <span
                    style={{ background: value[end] }}
                    className="size-7 rounded-md shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]"
                  />
                </button>
              </ColorPopover>
            ))}
          </div>
          <Slider
            label="Angle"
            max={360}
            value={value.angle}
            onChange={(angle) => onChange({ ...value, angle })}
            format={(angle) => `${Math.round(angle)}°`}
          />
        </>
      )}
    </div>
  );
}

function OwnImage({
  recordingId,
  edit,
  onChange,
}: {
  recordingId: string;
  edit: Edit;
  onChange: (next: Background) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  const picture = usePicture(backgroundPath(recordingId, edit));

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setState("sending");
    try {
      const image = await packImage(await openImageFile(file), OWN_IMAGE_SIDE);
      const { version } = await api.saveImage(recordingId, "background", image);
      onChange({ type: "image", version });
      setState("idle");
    } catch {
      setState("failed");
    }
  };

  return (
    <div
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        void upload(event.dataTransfer.files[0]);
      }}
      className="relative grid aspect-[16/8] place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-hover"
    >
      {picture && (
        <BackgroundSwatch
          background={edit.background}
          picture={picture}
          ratio={2}
          className="absolute inset-0"
        />
      )}
      <div className="relative text-center">
        <Button
          variant="outline"
          disabled={state === "sending"}
          onClick={() => picker.current?.click()}
        >
          <ImageUp />
          {state === "sending" ? "Uploading…" : picture ? "Replace" : "Upload an image"}
        </Button>
        {!picture && state !== "failed" && (
          <p className="mt-2 text-sm text-soft">or drop one here</p>
        )}
        {state === "failed" && (
          <p role="alert" className="mt-2 rounded-md bg-panel px-2 text-sm font-medium">
            That didn&apos;t upload. Try a PNG or JPEG.
          </p>
        )}
      </div>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        hidden
        data-testid="background-file"
        onChange={(event) => {
          void upload(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </div>
  );
}
