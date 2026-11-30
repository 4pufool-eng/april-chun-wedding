import { useCallback, useEffect, useRef, useState } from 'react';

const PAD = 4;      // track padding
const HANDLE = 48;  // handle diameter
const THRESHOLD = 0.9;

/**
 * "SLIDE TO RSVP" control from the Figma "Slide to RSVP" component (Idle / Complete).
 * Drag the handle right; release past 90% to complete, otherwise it snaps back.
 * Keyboard: focus the handle and press Enter, Space or → to complete.
 */
export default function SlideToRsvp({ onComplete }) {
  const trackRef = useRef(null);
  const drag = useRef(null);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);

  const maxX = () => (trackRef.current ? trackRef.current.clientWidth - HANDLE - PAD * 2 : 0);

  const complete = useCallback(() => {
    setDone(true);
    setX(maxX());
    if (navigator.vibrate) navigator.vibrate(12);
    onComplete?.();
  }, [onComplete]);

  useEffect(() => {
    const onResize = () => done && setX(maxX());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [done]);

  const onPointerDown = (e) => {
    if (done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, from: x };
    setDragging(true);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const next = Math.min(Math.max(drag.current.from + e.clientX - drag.current.startX, 0), maxX());
    setX(next);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    if (x >= maxX() * THRESHOLD) complete();
    else setX(0);
  };
  const onKeyDown = (e) => {
    if (done) return;
    if (['Enter', ' ', 'ArrowRight', 'End'].includes(e.key)) {
      e.preventDefault();
      complete();
    }
  };

  const progress = maxX() ? x / maxX() : 0;
  const ease = dragging ? 'none' : 'transform 450ms cubic-bezier(.65,0,.35,1), width 450ms cubic-bezier(.65,0,.35,1), opacity 300ms';

  return (
    <div ref={trackRef} className="relative h-14 w-full overflow-hidden rounded-[28px] bg-slider select-none">
      {/* Progress Fill — follows the handle, fills the whole track when complete */}
      <div
        className="absolute inset-y-0 left-0 rounded-[28px] bg-wine"
        style={{ width: done ? '100%' : x + HANDLE + PAD * 2, opacity: x > 0 || done ? 1 : 0, transition: ease }}
        aria-hidden="true"
      />

      {/* Label Group */}
      <div
        className="pointer-events-none absolute inset-y-0 flex items-center justify-center gap-2"
        style={done ? { left: 0, right: HANDLE + PAD * 2 } : { left: HANDLE + PAD * 2 + 10, right: 0 }}
        aria-hidden="true"
      >
        {done ? (
          <span className="text-[12px] font-bold tracking-[0.14em] text-white">OPENING YOUR RSVP…</span>
        ) : (
          <>
            <span className="text-[12px] font-bold tracking-[0.14em] text-white">SLIDE TO RSVP →</span>
            <span className="text-[14px] text-white" style={{ opacity: 0.45 }}>› › ›</span>
          </>
        )}
      </div>

      {/* Handle */}
      <button
        type="button"
        role="slider"
        aria-label="Slide to open the RSVP form"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-valuetext={done ? 'Opening RSVP' : 'Not started'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="absolute top-1 flex h-12 w-12 touch-none items-center justify-center rounded-full bg-white text-burgundy cursor-grab active:cursor-grabbing"
        style={{ left: PAD, transform: `translateX(${x}px)`, transition: ease, boxShadow: '0 2px 6px rgba(0,0,0,.18)' }}
      >
        {done ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
        )}
      </button>
    </div>
  );
}
