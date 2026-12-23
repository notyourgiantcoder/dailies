import { BACKDROP_IDS, BACKDROPS, type BackdropId, backdropProps } from "@/lib/backdrops";

export function BackdropPicker({
  value,
  onChange,
  className = "",
}: {
  value: BackdropId;
  onChange: (id: BackdropId) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label="Backdrop" className={`flex flex-wrap gap-2 ${className}`}>
      {BACKDROP_IDS.map((id) => {
        const { style } = backdropProps(id);
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === value}
            aria-label={BACKDROPS[id].name}
            title={BACKDROPS[id].name}
            onClick={() => onChange(id)}
            className="rounded-full p-[3px] ring-2 ring-transparent transition-shadow hover:ring-line aria-checked:ring-ink"
          >
            <span style={style} className="set block size-7 rounded-full border border-black/10" />
          </button>
        );
      })}
    </div>
  );
}
