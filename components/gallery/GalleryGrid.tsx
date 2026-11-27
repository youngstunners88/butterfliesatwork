"use client";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export type GalleryCard = { id: string; image: string; alt: string; caption: string; categoryLabel: string; width: number; height: number };

export function GalleryGrid({ items }: { items: GalleryCard[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const go = useCallback((delta: number) => setIndex((i) => (i === null ? i : (i + delta + items.length) % items.length)), [items.length]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (index !== null && !d.open) d.showModal();
    if (index === null && d.open) d.close();
  }, [index]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, go]);

  if (!items.length) return <p className="py-16 text-center text-muted">No photos here yet. Check back soon.</p>;
  const current = index !== null ? items[index] : null;

  return (
    <>
      <ul className="columns-2 gap-3 sm:gap-5 lg:columns-3">
        {items.map((item, i) => (
          <li key={item.id} className="reveal mb-4 break-inside-avoid sm:mb-6" style={{ ["--i" as string]: i % 6 }}>
            <figure>
              <button
                type="button"
                onClick={(e) => {
                  triggerRef.current = e.currentTarget;
                  setIndex(i);
                }}
                className="group block w-full overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-[var(--shadow-soft)]"
                aria-label={`Open photo: ${item.caption}`}
              >
                <Image src={item.image} alt={item.alt} priority={i === 0} fetchPriority={i === 0 ? "high" : undefined} quality={i === 0 ? 60 : undefined} width={item.width || 1200} height={item.height || 1500} sizes="(min-width: 1024px) 30vw, 46vw" className="h-auto w-full transition-transform duration-700 group-hover:scale-[1.03]" />
              </button>
              <figcaption className="mt-2 flex flex-col gap-0.5 px-1 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                <span>{item.caption}</span>
                <span className="shrink-0 text-gold-text">{item.categoryLabel}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        onClose={() => {
          setIndex(null);
          triggerRef.current?.focus();
        }}
        onClick={(e) => e.target === e.currentTarget && setIndex(null)}
        className="m-auto max-h-[92dvh] w-[min(56rem,94vw)] max-w-none overflow-visible bg-transparent p-0 backdrop:bg-ink/85"
        aria-label="Photo viewer"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        {current && (
          <figure className="relative">
            <Image src={current.image} alt={current.alt} width={current.width || 1200} height={current.height || 1500} sizes="94vw" className="mx-auto max-h-[80dvh] w-auto rounded-2xl object-contain" />
            <figcaption className="mt-3 text-center text-white">
              {current.caption} <span className="text-white/70">· {index! + 1} of {items.length}</span>
            </figcaption>
            <button type="button" onClick={() => setIndex(null)} className="absolute -top-3 right-0 inline-flex h-11 w-11 -translate-y-full items-center justify-center rounded-full bg-white text-ink" aria-label="Close photo viewer" autoFocus>
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {items.length > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink" aria-label="Previous photo">
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink" aria-label="Next photo">
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </>
            )}
          </figure>
        )}
      </dialog>
    </>
  );
}
