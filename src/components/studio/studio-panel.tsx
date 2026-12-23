"use client";

import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { BackdropPicker } from "@/components/ui/backdrop-picker";
import { Button } from "@/components/ui/button";
import { Choices } from "@/components/ui/choices";
import type { Edit, Recording } from "@/lib/recording";
import { LAYOUTS, SHAPES } from "./options";
import type { ChangeEdit } from "./use-editor";

export function StudioPanel({
  recording,
  edit,
  change,
  selectedZoomId,
  onSelectZoom,
}: {
  recording: Recording;
  edit: Edit;
  change: ChangeEdit;
  selectedZoomId: string | null;
  onSelectZoom: (id: string | null) => void;
}) {
  const zoom = edit.zooms.find((z) => z.id === selectedZoomId);
  const hasBoth = Boolean(recording.tracks.screen && recording.tracks.camera);
  const setFrame = (frame: Partial<Edit["frame"]>) =>
    change((current) => ({ ...current, frame: { ...current.frame, ...frame } }));
  const setCamera = (camera: Partial<Edit["camera"]>) =>
    change((current) => ({ ...current, camera: { ...current.camera, ...camera } }));

  return (
    <aside aria-label="Studio" className="space-y-6 mat self-start p-5">
      {zoom && (
        <Section title="Zoom">
          <p className="text-sm text-soft">Click the video to choose what it zooms in on.</p>
          <Slider
            label="Amount"
            min={1.2}
            max={3.5}
            value={zoom.scale}
            onChange={(scale) =>
              change((current) => ({
                ...current,
                zooms: current.zooms.map((z) => (z.id === zoom.id ? { ...z, scale } : z)),
              }))
            }
          />
          <div className="-mx-2 flex justify-between">
            <Button
              onClick={() => {
                change((current) => ({
                  ...current,
                  zooms: current.zooms.filter((z) => z.id !== zoom.id),
                }));
                onSelectZoom(null);
              }}
            >
              <Trash2 /> Delete zoom
            </Button>
            <Button onClick={() => onSelectZoom(null)}>Done</Button>
          </div>
        </Section>
      )}

      <Section title="Backdrop">
        <BackdropPicker
          value={edit.backdrop}
          onChange={(backdrop) => change((current) => ({ ...current, backdrop }))}
          className="-mx-1 justify-between !gap-0 [&_span]:size-6"
        />
      </Section>

      {hasBoth && (
        <Section title="Layout">
          <Choices
            name="Layout"
            options={LAYOUTS}
            value={edit.layout}
            onChange={(layout) => change((current) => ({ ...current, layout }))}
          />
        </Section>
      )}

      {hasBoth && edit.layout === "both" && (
        <Section title="Camera">
          <p className="text-sm text-soft">Drag it on the video to move it.</p>
          <Choices
            name="Camera shape"
            options={SHAPES}
            value={edit.camera.shape}
            onChange={(shape) => setCamera({ shape })}
          />
          <Slider
            label="Size"
            min={0.1}
            max={0.4}
            value={edit.camera.size}
            onChange={(size) => setCamera({ size })}
          />
        </Section>
      )}

      <Section title="Frame">
        <Slider
          label="Space around"
          min={0}
          max={0.12}
          value={edit.frame.padding}
          onChange={(padding) => setFrame({ padding })}
        />
        <Slider
          label="Corners"
          min={0}
          max={0.035}
          value={edit.frame.radius}
          onChange={(radius) => setFrame({ radius })}
        />
        <Slider
          label="Shadow"
          min={0}
          max={1}
          value={edit.frame.shadow}
          onChange={(shadow) => setFrame({ shadow })}
        />
      </Section>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Slider({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const fill = `${((value - min) / (max - min)) * 100}%`;
  return (
    <label className="grid grid-cols-[6.5rem_1fr] items-center text-sm">
      {label}
      <input
        type="range"
        className="range"
        style={{ "--fill": fill } as React.CSSProperties}
        min={min}
        max={max}
        step={(max - min) / 100}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  );
}
