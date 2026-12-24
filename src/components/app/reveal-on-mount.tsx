"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Announces its content and scrolls just far enough to show it when it appears. */
export function RevealOnMount({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <div className="scroll-mb-5" ref={ref} role="alert">
      {children}
    </div>
  );
}
