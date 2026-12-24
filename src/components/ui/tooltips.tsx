"use client";

import { CircleAlert } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Hover labels in Blimp's own look, for every element on the page with a `title`.
 *
 * The browser's tooltip can't be styled, so while the pointer is on an element its `title` is
 * set aside, which keeps the browser's from showing, and put back when the pointer leaves. The
 * attribute is there the rest of the time, for screen readers and for React, which owns it.
 * Forms' complaints, like a field left empty, come the same way instead of the browser's bubble.
 * Mounted once, near the root.
 */

const DELAY_MS = 450;
/** Moving from one labelled thing to the next soon after shows the next straight away. */
const WARM_MS = 600;
const GAP = 8;
const EDGE = 8;

type Tip = { text: string; anchor: DOMRect; isWarning?: boolean };
const WARNING_MS = 4000;

export function Tooltips() {
  const [tip, setTip] = useState<Tip | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; isBelow: boolean } | null>(null);

  useEffect(() => {
    let timer = 0;
    let lastHiddenAt = 0;
    /** The element whose title is set aside, and that title. */
    let held: { element: Element; text: string } | null = null;
    /** A form's complaint is showing, which scrolling to its field mustn't hide. */
    let isWarning = false;
    let warnedAt = 0;

    const giveBack = () => {
      if (!held) return;
      // React may have set a new title meanwhile; that one wins.
      if (!held.element.hasAttribute("title")) held.element.setAttribute("title", held.text);
      held = null;
    };
    const hide = () => {
      clearTimeout(timer);
      isWarning = false;
      giveBack();
      setTip((current) => {
        if (current) lastHiddenAt = Date.now();
        return null;
      });
    };
    const showFor = (element: Element, text: string, isNow: boolean) => {
      clearTimeout(timer);
      const show = () => {
        if (!element.isConnected) return;
        setTip({ text, anchor: element.getBoundingClientRect() });
      };
      if (isNow || Date.now() - lastHiddenAt < WARM_MS) show();
      else timer = window.setTimeout(show, DELAY_MS);
    };

    const labelled = (target: EventTarget | null) =>
      target instanceof Element ? target.closest("[title]:not(iframe)") : null;

    const onOver = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const element = labelled(event.target);
      if (held && element === held.element) return;
      hide();
      const text = element?.getAttribute("title")?.trim();
      if (!element || !text) return;
      held = { element, text };
      element.removeAttribute("title");
      showFor(element, text, false);
    };
    const onOut = (event: PointerEvent) => {
      if (!held) return;
      const next = event.relatedTarget;
      if (next instanceof Node && held.element.contains(next)) return;
      hide();
    };
    const onFocus = (event: FocusEvent) => {
      const element = labelled(event.target);
      if (!element || !(event.target as Element).matches(":focus-visible")) return;
      const text = element.getAttribute("title")?.trim();
      if (text) showFor(element, text, true);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    const hideUnlessWarning = () => {
      if (!isWarning) hide();
    };
    const onInvalid = (event: Event) => {
      event.preventDefault();
      // Each empty field complains; the first one speaks for the form.
      if (Date.now() - warnedAt < 200) return;
      warnedAt = Date.now();
      const field = event.target as HTMLInputElement;
      field.focus();
      field.scrollIntoView({ block: "nearest" });
      clearTimeout(timer);
      giveBack();
      isWarning = true;
      setTip({
        text: field.validationMessage,
        anchor: field.getBoundingClientRect(),
        isWarning: true,
      });
      timer = window.setTimeout(hide, WARNING_MS);
    };
    const onInput = () => {
      if (isWarning) hide();
    };

    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    document.addEventListener("pointerdown", hide, true);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", hideUnlessWarning);
    document.addEventListener("keydown", onKey);
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onInput);
    window.addEventListener("scroll", hideUnlessWarning, true);
    window.addEventListener("blur", hide);
    return () => {
      hide();
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("pointerdown", hide, true);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", hideUnlessWarning);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onInput);
      window.removeEventListener("scroll", hideUnlessWarning, true);
      window.removeEventListener("blur", hide);
    };
  }, []);

  // Above the element if it fits, otherwise below, and never past the window's edges.
  useLayoutEffect(() => {
    if (!tip || !box.current) return setPlace(null);
    const { width, height } = box.current.getBoundingClientRect();
    const { anchor } = tip;
    const isBelow = anchor.top - GAP - height < EDGE;
    const top = isBelow ? anchor.bottom + GAP : anchor.top - GAP - height;
    // A form's complaint starts where its field does; a label centres on what it names.
    const start = tip.isWarning ? anchor.left + 12 : anchor.left + anchor.width / 2 - width / 2;
    const left = Math.min(Math.max(start, EDGE), window.innerWidth - width - EDGE);
    setPlace({ left, top, isBelow });
  }, [tip]);

  if (!tip) return null;
  // In full screen only the full-screen element shows, so the label goes inside it.
  return createPortal(
    <div
      ref={box}
      role={tip.isWarning ? "alert" : "tooltip"}
      style={place ? { left: place.left, top: place.top } : { left: 0, top: 0, opacity: 0 }}
      className={`pointer-events-none fixed z-[100] flex max-w-72 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs leading-snug font-semibold text-white shadow-[0_10px_30px_-8px_rgb(20_22_28/0.5)] ${tip.isWarning ? "bg-[#c4283a]" : "bg-ink"} ${place ? (place.isBelow ? "tip-in-below" : "tip-in") : ""}`}
    >
      {tip.isWarning && <CircleAlert aria-hidden className="size-3.5 shrink-0" />}
      {tip.text}
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
