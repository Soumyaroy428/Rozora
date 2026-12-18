'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface CarouselSlide {
  src: string;
  alt: string;
  caption?: string;
}

const AUTOPLAY_MS = 4500;

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={direction === 'left' ? 'm14.5 5-7 7 7 7' : 'm9.5 5 7 7-7 7'} />
    </svg>
  );
}

/**
 * Hero image carousel (autoplay with pause-on-hover/focus/interaction,
 * prev/next arrows, dot indicators, keyboard arrows, reduced-motion aware).
 * Slides come from `public/images/` in worker-web.
 */
export function ImageCarousel({ slides }: { slides: readonly CarouselSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const goTo = useCallback(
    (next: number) => {
      setIndex(((next % slides.length) + slides.length) % slides.length);
    },
    [slides.length],
  );

  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timerRef.current = setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, AUTOPLAY_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [paused, slides.length, index]);

  if (slides.length === 0) return null;

  const active = slides[index] ?? slides[0]!;

  return (
    <div
      className="relative overflow-hidden rounded-[2rem] border border-rw-border bg-rw-surface shadow-sm"
      role="region"
      aria-roledescription="carousel"
      aria-label="Rozora worker moments"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          prev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          next();
        }
      }}
    >
      <div className="relative aspect-[4/3] w-full sm:aspect-[16/10]">
        {slides.map((slide, i) => (
          <img
            key={slide.src}
            src={slide.src}
            alt={i === index ? slide.alt : ''}
            width={900}
            height={680}
            loading={i === 0 ? 'eager' : 'lazy'}
            fetchPriority={i === 0 ? 'high' : 'auto'}
            aria-hidden={i !== index}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
              i === index ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          />
        ))}
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Previous image"
            className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-rw-ink shadow-sm transition-colors hover:bg-white focus:outline-none focus:ring-2 focus:ring-rw-indigo"
          >
            <Chevron direction="left" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next image"
            className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-rw-ink shadow-sm transition-colors hover:bg-white focus:outline-none focus:ring-2 focus:ring-rw-indigo"
          >
            <Chevron direction="right" />
          </button>

          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1.5 pb-3">
            {active.caption && (
              <span className="rounded-full bg-black/45 px-3 py-1 text-[11px] font-semibold text-white">
                {active.caption}
              </span>
            )}
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Choose image">
              {slides.map((slide, i) => (
                <button
                  key={slide.src}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Show image ${i + 1}: ${slide.caption ?? slide.alt}`}
                  onClick={() => goTo(i)}
                  className={`h-2.5 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-white ${
                    i === index ? 'w-6 bg-white' : 'w-2.5 bg-white/60 hover:bg-white/85'
                  }`}
                />
              ))}
            </div>
          </div>
        </>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        Image {index + 1} of {slides.length}
        {active.caption ? `: ${active.caption}` : ''}
      </span>
    </div>
  );
}
