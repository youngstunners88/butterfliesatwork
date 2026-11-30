"use client";

import { useEffect, useRef } from "react";

/**
 * The cursor IS the butterfly.
 *
 * The native pointer is hidden (html.butterfly-cursor) only on devices with a fine pointer and
 * only after this component mounts, so a JS failure leaves everyone with a normal cursor.
 *
 * Motion: position is lerped for a little life, the wings flap faster the quicker you move,
 * the body banks into horizontal movement, and a click releases a ring of sparkles.
 * Everything is a transform on a compositor layer - no layout, no paint per frame.
 */

const SPARK_COLORS = ["#d9a441", "#a3445c", "#7b5ea7", "#2f6f8f", "#f0b7c8"];

export function ButterflyCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLImageElement>(null);
  const rightRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // Hidden only where a real mouse is present. Touch-first devices keep the system cursor
    // (there is no hover there, and a lagging butterfly on a phone would feel broken).
    const motionOk = window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
    const hasFinePointer =
      window.matchMedia("(any-pointer: fine)").matches || window.matchMedia("(pointer: fine)").matches;
    const touchOnly = navigator.maxTouchPoints > 0 && !hasFinePointer;
    if (!motionOk || touchOnly) return;

    const root = document.documentElement;
    const cursor = cursorRef.current;
    const left = leftRef.current;
    const right = rightRef.current;
    if (!cursor || !left || !right) return;

    let tx = window.innerWidth / 2;
    let ty = window.innerHeight / 2;
    let x = tx;
    let y = ty;
    let px = tx;
    let py = ty;
    let speed = 0;
    let hovering = false;
    let visible = false;
    let raf = 0;
    let start = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX;
      ty = e.clientY;
      if (!visible) {
        visible = true;
        x = tx;
        y = ty;
        cursor.style.opacity = "1";
        // The native pointer is hidden only now - after a real mouse has moved.
        root.classList.add("butterfly-cursor");
      }
    };

    const onOver = (e: PointerEvent) => {
      const t = e.target as Element | null;
      hovering = !!t?.closest("a, button, [role='button'], summary, label, .cursor-lift");
    };

    const onLeave = () => {
      visible = false;
      cursor.style.opacity = "0";
      root.classList.remove("butterfly-cursor");
    };

    const spark = (cx: number, cy: number) => {
      const n = 10;
      for (let i = 0; i < n; i++) {
        const s = document.createElement("span");
        const angle = (i / n) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 28 + Math.random() * 52;
        const size = 5 + Math.random() * 7;
        s.className = "bf-spark";
        s.style.width = `${size}px`;
        s.style.height = `${size}px`;
        s.style.left = `${cx}px`;
        s.style.top = `${cy}px`;
        s.style.borderRadius = i % 3 === 0 ? "2px" : "999px";
        s.style.background = SPARK_COLORS[i % SPARK_COLORS.length];
        s.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
        s.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
        s.style.setProperty("--rot", `${Math.random() * 180 - 90}deg`);
        s.style.animation = `bf-spark-out ${520 + Math.random() * 380}ms cubic-bezier(.2,.7,.3,1) forwards`;
        document.body.appendChild(s);
        window.setTimeout(() => s.remove(), 950);
      }
      // one bright ring behind the burst
      const ring = document.createElement("span");
      ring.className = "bf-spark";
      ring.style.left = `${cx}px`;
      ring.style.top = `${cy}px`;
      ring.style.width = "18px";
      ring.style.height = "18px";
      ring.style.borderRadius = "999px";
      ring.style.border = "2px solid #d9a441";
      ring.style.animation = "bf-spark-out 620ms ease-out forwards";
      ring.style.setProperty("--dx", "0px");
      ring.style.setProperty("--dy", "0px");
      document.body.appendChild(ring);
      window.setTimeout(() => ring.remove(), 700);
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      spark(e.clientX, e.clientY);
    };

    const loop = (now: number) => {
      start ||= now;
      const t = (now - start) / 1000;

      x += (tx - x) * 0.38;
      y += (ty - y) * 0.38;
      speed = speed * 0.86 + Math.min(Math.hypot(tx - px, ty - py), 60) * 0.14;
      px = tx;
      py = ty;

      const bank = Math.max(-16, Math.min(16, (tx - x) * 0.9));
      const lift = hovering ? 1.18 : 1;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${bank}deg) scale(${lift})`;

      // Idle = slow, small beats. Moving = quick, wide strokes.
      const amp = (hovering ? 24 : 10) + Math.min(speed * 2.4, 46);
      const freq = 2.6 + Math.min(speed * 0.5, 20);
      const beat = (Math.sin(t * freq) * 0.5 + 0.5) * amp;
      left.style.transform = `perspective(220px) rotateY(${beat}deg)`;
      right.style.transform = `perspective(220px) rotateY(${-beat}deg)`;

      raf = requestAnimationFrame(loop);
    };

    cursor.style.opacity = "0";
    raf = requestAnimationFrame(loop);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove("butterfly-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={cursorRef} className="bf-cursor" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={leftRef} src="/images/brand/wing-left.webp" alt="" width={128} height={208} className="bf-cursor__wing bf-cursor__wing--l" draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={rightRef} src="/images/brand/wing-right.webp" alt="" width={128} height={208} className="bf-cursor__wing bf-cursor__wing--r" draggable={false} />
      <span className="bf-cursor__dot" />
    </div>
  );
}
