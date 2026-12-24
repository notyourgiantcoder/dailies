import { Choices } from "@/components/ui/choices";
import type { Edit } from "@/lib/edit";
import { cameraLimits, type Size } from "@/render/geometry";
import { Section, Slider, Switch } from "../controls";
import { SHAPES } from "../options";
import type { ChangeEdit } from "../use-editor";

const MARGIN = 0.03;
const SPOTS = [
  { name: "Top left", x: 0, y: 0 },
  { name: "Top", x: 0.5, y: 0 },
  { name: "Top right", x: 1, y: 0 },
  { name: "Left", x: 0, y: 0.5 },
  { name: "Centre", x: 0.5, y: 0.5 },
  { name: "Right", x: 1, y: 0.5 },
  { name: "Bottom left", x: 0, y: 1 },
  { name: "Bottom", x: 0.5, y: 1 },
  { name: "Bottom right", x: 1, y: 1 },
];

export function CameraPanel({
  edit: { camera, layout },
  change,
  hasScreen,
  stage,
}: {
  edit: Edit;
  change: ChangeEdit;
  hasScreen: boolean;
  stage: Size;
}) {
  const set = (changes: Partial<Edit["camera"]>) =>
    change((current) => ({ ...current, camera: { ...current.camera, ...changes } }));

  const limits = cameraLimits(camera, stage);
  const marginY = MARGIN * (stage.width / stage.height);
  const spotFor = ({ x, y }: { x: number; y: number }) => ({
    x: limits.minX + MARGIN + x * (limits.maxX - limits.minX - MARGIN * 2),
    y: limits.minY + marginY + y * (limits.maxY - limits.minY - marginY * 2),
  });

  return (
    <div className="space-y-5">
      {hasScreen && layout === "both" && (
        <Section title="Bubble">
          <Choices
            name="Camera shape"
            options={SHAPES}
            columns={5}
            value={camera.shape}
            onChange={(shape) => {
              // A wider or taller shape could poke off the stage where the old one fit.
              const next = { ...camera, shape };
              const fits = cameraLimits(next, stage);
              set({
                shape,
                x: Math.min(fits.maxX, Math.max(fits.minX, camera.x)),
                y: Math.min(fits.maxY, Math.max(fits.minY, camera.y)),
              });
            }}
          />
          <div className="flex items-center gap-4">
            <div className="grid w-32 shrink-0 grid-cols-3 rounded-xl bg-hover p-1">
              {SPOTS.map((spot) => {
                const place = spotFor(spot);
                const isHere = Math.hypot(place.x - camera.x, place.y - camera.y) < 0.02;
                return (
                  <button
                    key={spot.name}
                    type="button"
                    aria-label={`Move the camera to the ${spot.name.toLowerCase()}`}
                    aria-pressed={isHere}
                    title={spot.name}
                    onClick={() => set(place)}
                    className="group grid h-7 place-items-center rounded-md hover:bg-hover"
                  >
                    <span className="size-2 rounded-full bg-soft/40 transition-transform group-hover:scale-150 group-aria-pressed:scale-150 group-aria-pressed:bg-accent" />
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-soft">Pick a spot, or drag it on the video.</p>
          </div>
          <Slider
            label="Size"
            min={0.08}
            max={0.45}
            value={camera.size}
            onChange={(size) => set({ size })}
          />
          <Slider label="Shadow" value={camera.shadow} onChange={(shadow) => set({ shadow })} />
          <Switch
            label="Shrink while zoomed in"
            isOn={camera.shrinksOnZoom}
            onChange={(shrinksOnZoom) => set({ shrinksOnZoom })}
          />
        </Section>
      )}
      <Section title="Picture">
        <Switch
          label="Mirror"
          isOn={camera.isMirrored}
          onChange={(isMirrored) => set({ isMirrored })}
        />
      </Section>
    </div>
  );
}
