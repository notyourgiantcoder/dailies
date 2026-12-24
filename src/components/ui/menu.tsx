"use client";

import { Check, ChevronRight } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";

/** Menus share one look: a white card, soft rows, purple when chosen. */

export const PANEL =
  "step-in z-50 min-w-60 overflow-hidden rounded-2xl border border-line bg-panel p-1.5 text-ink shadow-[0_24px_60px_-20px_rgb(42_29_92/0.45)] focus-visible:outline-none";
export const ROW =
  "relative flex h-10 cursor-default items-center gap-3 rounded-xl px-3 text-[0.9375rem] font-medium outline-none select-none data-[disabled]:opacity-45 data-[highlighted]:bg-hover [&>svg]:size-[1.125rem] [&>svg]:shrink-0 [&>svg]:text-soft";

export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;

export function MenuContent({
  children,
  align = "start",
  className = "",
  ...rest
}: ComponentProps<typeof DropdownMenu.Content>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align={align}
        sideOffset={8}
        collisionPadding={12}
        className={`${PANEL} ${className}`}
        {...rest}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
}

export function MenuItem({
  icon,
  children,
  isDanger = false,
  ...rest
}: ComponentProps<typeof DropdownMenu.Item> & { icon?: ReactNode; isDanger?: boolean }) {
  return (
    <DropdownMenu.Item
      className={`${ROW} ${isDanger ? "text-[#c4283a] [&>svg]:!text-[#c4283a] data-[highlighted]:bg-[#fdecee]" : ""}`}
      {...rest}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </DropdownMenu.Item>
  );
}

/** A row that's ticked or not, which stays open when pressed. */
export function MenuCheckItem({
  checked,
  onCheckedChange,
  children,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <DropdownMenu.CheckboxItem
      checked={checked}
      onCheckedChange={onCheckedChange}
      onSelect={(event) => event.preventDefault()}
      className={ROW}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <DropdownMenu.ItemIndicator>
        <Check className="size-4 text-accent" strokeWidth={2.5} />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.CheckboxItem>
  );
}

export function MenuSub({
  icon,
  label,
  children,
  onOpenChange,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <DropdownMenu.Sub onOpenChange={onOpenChange}>
      <DropdownMenu.SubTrigger className={`${ROW} data-[state=open]:bg-hover`}>
        {icon}
        <span className="flex-1">{label}</span>
        <ChevronRight className="!size-4" />
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent
          sideOffset={6}
          alignOffset={-6}
          collisionPadding={12}
          className={PANEL}
        >
          {children}
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="-mx-1.5 my-1.5 h-px bg-line" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <DropdownMenu.Label className="truncate px-3 pt-1.5 pb-1 text-sm text-soft">
      {children}
    </DropdownMenu.Label>
  );
}
