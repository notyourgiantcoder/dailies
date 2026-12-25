import type { Edit } from "@/lib/edit";

/** The one thing being worked on. The side panel shows its settings. */
export type Selection = {
  list: "clips" | "scenes" | "zooms" | "effectParts" | "marks";
  id: string;
} | null;
export type Select = (selection: Selection) => void;

type Item<L extends NonNullable<Selection>["list"]> = Edit[L][number];

/** Changes one clip, scene, zoom, part with its own effects or mark and leaves the rest alone. */
export function updateItem<L extends NonNullable<Selection>["list"]>(
  edit: Edit,
  list: L,
  id: string,
  changes: Partial<Item<L>>,
): Edit {
  const items = edit[list] as Item<L>[];
  return {
    ...edit,
    [list]: items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
  };
}

export const removeItem = (edit: Edit, { list, id }: NonNullable<Selection>): Edit => ({
  ...edit,
  [list]: (edit[list] as { id: string }[]).filter((item) => item.id !== id),
});
