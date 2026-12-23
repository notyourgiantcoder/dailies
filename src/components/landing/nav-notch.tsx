"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Mark } from "@/components/ui/mark";
import { SECTIONS } from "./sections";

/** The recorder's notch, doing a second job: it drops in as the menu once you scroll. */
export function NavNotch() {
  const topOfPage = useRef<HTMLSpanElement>(null);
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    if (!topOfPage.current) return;
    const observer = new IntersectionObserver(([entry]) => setIsShown(!entry.isIntersecting));
    observer.observe(topOfPage.current);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span ref={topOfPage} aria-hidden="true" className="absolute top-0 h-[60vh] w-px" />
      <nav
        aria-label="Page"
        inert={!isShown}
        className={`hardware notch fixed top-0 left-1/2 z-40 flex h-14 w-max -translate-x-1/2 items-center gap-1 rounded-b-[1.4rem] pr-2 pl-4 transition-transform duration-500 ease-(--settle) ${isShown ? "" : "-translate-y-[110%]"}`}
      >
        <Link href="/" aria-label="Back to the top" className="mr-2 rounded-md sm:mr-3">
          <Mark className="size-9" />
        </Link>
        {SECTIONS.map(({ href, label }) => (
          <a
            key={href}
            href={href}
            className="rounded-lg px-3 py-2 text-sm font-medium text-soft transition-colors hover:bg-hover hover:text-ink max-sm:hidden"
          >
            {label}
          </a>
        ))}
        <ButtonLink href="#desktop" variant="accent" className="ml-1 h-10 sm:ml-2">
          <Download /> Download
        </ButtonLink>
      </nav>
    </>
  );
}
