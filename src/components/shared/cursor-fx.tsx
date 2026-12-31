"use client";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

/** Lightweight GPU-composited radial spotlight tracking cursor position without React re-renders. */
export function CursorSpotlight({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const hostRef = useRef<HTMLElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const host = hostRef.current;
    const glow = glowRef.current;
    if (!host || !glow || reduced) return;
    if (typeof window !== "undefined" && window.matchMedia("(hover: none)").matches) return;

    let rafId = 0;
    let nextX = 0;
    let nextY = 0;

    function onMove(e: PointerEvent) {
      if (!host || !glow) return;
      const rect = host.getBoundingClientRect();
      nextX = e.clientX - rect.left - 240;
      nextY = e.clientY - rect.top - 240;
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (glow) {
          glow.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
          glow.style.opacity = "1";
        }
      });
    }

    function onLeave() {
      if (glow) glow.style.opacity = "0";
    }

    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced]);

  return (
    <main id="main" ref={hostRef} className={`cursor-stage ${className}`}>
      <div ref={glowRef} className="cursor-spotlight" aria-hidden="true" />
      {children}
    </main>
  );
}

/** GPU-only subtle parallax depth wrapper for hero flow diagram previews. */
export function ParallaxStage({ children }: { children: React.ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduced || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 8;
    boxRef.current.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  }

  function onLeave() {
    if (boxRef.current) boxRef.current.style.transform = "translate3d(0, 0, 0)";
  }

  return (
    <div ref={boxRef} className="parallax-stage" onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </div>
  );
}

/** Lightweight GPU magnetic pull on primary action controls. */
export function MagneticControl({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = Math.max(-4, Math.min(4, ((e.clientX - rect.left) / rect.width - 0.5) * 8));
    const dy = Math.max(-4, Math.min(4, ((e.clientY - rect.top) / rect.height - 0.5) * 8));
    ref.current.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  }

  function onLeave() {
    if (ref.current) ref.current.style.transform = "translate3d(0, 0, 0)";
  }

  return (
    <div ref={ref} className="magnetic-wrap" onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </div>
  );
}
