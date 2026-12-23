import type { Edit } from "@/lib/edit";
import { Section, Slider, Switch } from "../controls";
import type { ChangeEdit } from "../use-editor";

export function SoundPanel({ edit: { sound }, change }: { edit: Edit; change: ChangeEdit }) {
  const set = (changes: Partial<Edit["sound"]>) =>
    change((current) => ({ ...current, sound: { ...current.sound, ...changes } }));
  return (
    <Section title="Sound">
      <Switch
        label="Mute the video"
        isOn={sound.isMuted}
        onChange={(isMuted) => set({ isMuted })}
      />
      {!sound.isMuted && (
        <Slider label="Volume" value={sound.volume} onChange={(volume) => set({ volume })} />
      )}
    </Section>
  );
}
