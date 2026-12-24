"use client";

import { Check, ChevronDown } from "lucide-react";
import { Select as Picker } from "radix-ui";
import { type ReactNode, useRef, useState } from "react";
import { PANEL, ROW } from "./menu";

export type Choice<Value extends string> = {
  value: Value;
  label: string;
  /** A second, quieter line under the label in the list. */
  detail?: string;
  icon?: ReactNode;
};

/**
 * A dropdown in Blimp's own look, in place of the browser's, which can't be styled. It opens a
 * card like the menus, and works by keyboard the same way a native one does.
 */
export function Select<Value extends string>({
  value,
  onChange,
  choices,
  label,
  disabled,
  className = "",
  children,
  chevronClassName = "",
  id,
}: {
  value: Value;
  onChange: (value: Value) => void;
  choices: Choice<Value>[];
  /** Read aloud, since the button shows only the choice. */
  label: string;
  disabled?: boolean;
  /** The button's look. It starts as a white field. */
  className?: string;
  /** What the button shows, when the chosen label alone isn't right. */
  children?: ReactNode;
  chevronClassName?: string;
  id?: string;
}) {
  // Closing gives the button its focus back, and browsers then ring it even after a mouse click.
  // The ring is for people on a keyboard, so it stays off until a key is pressed.
  const [isByMouse, setIsByMouse] = useState(false);
  const isOpen = useRef(false);
  return (
    <Picker.Root
      value={value}
      onOpenChange={(open) => (isOpen.current = open)}
      onValueChange={(next) => onChange(next as Value)}
      disabled={disabled}
    >
      <Picker.Trigger
        id={id}
        aria-label={label}
        data-by-mouse={isByMouse || undefined}
        onPointerDown={() => setIsByMouse(true)}
        onKeyDown={() => setIsByMouse(false)}
        onBlur={() => {
          if (!isOpen.current) setIsByMouse(false);
        }}
        className={`group inline-flex h-10 min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-line bg-panel px-3 text-left text-sm font-medium transition-colors outline-none hover:bg-hover not-data-by-mouse:focus-visible:ring-2 not-data-by-mouse:focus-visible:ring-accent/40 disabled:cursor-default disabled:opacity-50 data-[state=open]:bg-hover [&>svg]:shrink-0 ${className}`}
      >
        {children ?? (
          <span className="min-w-0 flex-1 truncate">
            <Picker.Value />
          </span>
        )}
        <ChevronDown
          aria-hidden
          className={`size-4 text-soft transition-transform group-data-[state=open]:rotate-180 ${chevronClassName}`}
        />
      </Picker.Trigger>
      <Picker.Portal>
        <Picker.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          onPointerUp={() => setIsByMouse(true)}
          onPointerDownOutside={() => setIsByMouse(true)}
          onKeyDown={() => setIsByMouse(false)}
          className={`${PANEL} max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-[max(var(--radix-select-trigger-width),12rem)]`}
        >
          <Picker.Viewport>
            {choices.map((choice) => (
              <Picker.Item
                key={choice.value}
                value={choice.value}
                className={`${ROW} ${choice.detail ? "!h-auto py-2" : ""} pr-9 data-[state=checked]:text-accent-strong`}
              >
                {choice.icon}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    <Picker.ItemText>{choice.label}</Picker.ItemText>
                  </span>
                  {choice.detail && (
                    <span className="block truncate text-xs font-normal text-soft">
                      {choice.detail}
                    </span>
                  )}
                </span>
                <Picker.ItemIndicator className="absolute right-3">
                  <Check className="size-4 text-accent" />
                </Picker.ItemIndicator>
              </Picker.Item>
            ))}
          </Picker.Viewport>
        </Picker.Content>
      </Picker.Portal>
    </Picker.Root>
  );
}
