"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";

/** A small window over the page, with a title, a close button and room for buttons. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  width = "28rem",
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  width?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgb(24_12_60/0.32)] backdrop-blur-[3px]" />
        <Dialog.Content
          aria-describedby={undefined}
          // Unless a field asks for the cursor, the window itself takes focus, not its close button.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          style={{ width: `min(${width}, calc(100vw - 2rem))` }}
          className="step-in fixed top-1/2 left-1/2 z-50 flex focus-visible:outline-none max-h-[calc(100dvh-2rem)] -translate-1/2 flex-col overflow-hidden rounded-[1.5rem] bg-panel text-ink shadow-[0_0_0_1px_var(--line),0_40px_90px_-30px_rgb(42_24_110/0.5)]"
        >
          <div className="flex items-start gap-3 px-6 pt-5 pb-3">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
              {description && <p className="mt-1 text-sm text-soft">{description}</p>}
            </div>
            <Dialog.Close
              aria-label="Close"
              className="-mr-2 grid size-9 shrink-0 place-items-center rounded-full text-soft transition-colors hover:bg-hover hover:text-ink [&_svg]:size-5"
            >
              <X />
            </Dialog.Close>
          </div>
          <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-6 pb-5">{children}</div>
          {footer && (
            <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-3.5">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
