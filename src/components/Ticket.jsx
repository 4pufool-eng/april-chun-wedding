import Barcode from './Barcode.jsx';
import SlideToRsvp from './SlideToRsvp.jsx';
import { SITE } from '../config.js';

const pad = (n) => String(n).padStart(3, '0');

/** Black half-circle cut-outs on the tear line (Figma "Notch L / Notch R"). */
function Notches({ position }) {
  const y = position === 'bottom' ? 'bottom-[-12px]' : 'top-[-12px]';
  return (
    <>
      <span className={`absolute left-[-12px] ${y} h-6 w-6 rounded-full bg-black`} aria-hidden="true" />
      <span className={`absolute right-[-12px] ${y} h-6 w-6 rounded-full bg-black`} aria-hidden="true" />
    </>
  );
}

function CouplePhoto() {
  if (SITE.couplePhoto) {
    return (
      <div className="relative min-h-0 w-full flex-1 overflow-hidden rounded">
        <img
          src={SITE.couplePhoto}
          alt={SITE.couplePhotoAlt}
          className="h-full w-full object-cover"
          style={{ transform: 'scale(1.2)', transformOrigin: '0% 0%', objectPosition: '10% 50%' }}
          fetchpriority="high"
          decoding="async"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center px-3 pb-[18px] pt-16 text-[#CDBE95]"
          style={{ background: 'linear-gradient(to top, rgba(30,8,10,.78), rgba(30,8,10,0))' }}
        >
          <div className="flex w-full items-end justify-center gap-3.5">
            <span className="mb-[18px] text-[13px]" style={{ fontFamily: "'Pinyon Script', cursive" }}>every love</span>
            <span className="text-[58px] leading-[.9] tracking-[.02em]" style={{ fontFamily: "'Italiana', serif" }}>SAVE</span>
            <span className="mb-[18px] text-[13px]" style={{ fontFamily: "'Pinyon Script', cursive" }}>every detail</span>
          </div>
          <div className="flex items-end leading-[.9]">
            <span className="relative z-[1] -mr-[14px] text-[84px] leading-[.8]" style={{ fontFamily: "'Pinyon Script', cursive" }}>T</span>
            <span className="text-[58px] tracking-[.02em]" style={{ fontFamily: "'Italiana', serif" }}>HE DATE</span>
          </div>
        </div>
      </div>
    );
  }
  // Placeholder exactly as drawn in Figma until the real photo is added.
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-1.5 rounded bg-white" role="img" aria-label="Couple photograph placeholder">
      <span className="h-14 w-14 rounded-full border-[1.2px] border-burgundy/45" />
      <span className="text-[10px] font-semibold tracking-[0.16em] text-burgundy">COUPLE PHOTOGRAPH</span>
      <span className="text-[10px] text-burgundy/70">editorial crop · warm film tone</span>
    </div>
  );
}

/**
 * Figma "Wedding Ticket" component.
 * torn=false → State=Cover, torn=true → State=Torn (main part tilts and separates from the stub).
 */
export default function Ticket({ ticketNumber, torn, onSlideComplete }) {
  const num = pad(ticketNumber);
  const motion = 'transform 450ms cubic-bezier(.65,0,.35,1), margin 450ms cubic-bezier(.65,0,.35,1)';
  // On phones the ticket fills the screen up to the status bar, so the top part stays fixed to the top
  // and the stub tears away downward instead. On larger screens the original tear is kept.
  const isPhone = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 430px)').matches;
  const tear = torn && !isPhone;
  const stubTear = torn && isPhone;

  return (
    <article className="flex h-full w-full flex-col" aria-label="Wedding invitation ticket">
      {/* Ticket · Main */}
      <section
        className="ticket-shadow relative flex min-h-0 flex-1 flex-col gap-[14px] overflow-hidden rounded-b-[4px] bg-burgundy px-[18px] pb-[22px] min-[431px]:rounded-t-[18px]"
        style={{ paddingTop: 'max(40px, calc(env(safe-area-inset-top) + 20px))', transform: tear ? 'rotate(-1.5deg) translateY(-8px)' : 'none', transformOrigin: '30% 100%', transition: motion }}
      >
        <header className="flex items-center justify-between">
          <span className="text-[10px] font-bold tracking-[0.18em] text-white">ADMIT ONE</span>
          <span className="font-mono text-[10px] tracking-[0.06em] text-blush">— N° {num} —</span>
        </header>

        <CouplePhoto />

        <div className="flex flex-col items-center gap-1.5 text-center">
          <h1 className="font-serif text-[44px] italic leading-[46px] text-cream">{SITE.headline}</h1>
          <p className="text-[10px] font-medium tracking-[0.3em] text-blush">{SITE.smallHeading}</p>
        </div>

        <Notches position="bottom" />
      </section>

      {/* Ticket · Stub */}
      <section
        className="ticket-shadow relative flex shrink-0 flex-col gap-4 overflow-hidden rounded-t-[4px] bg-stub px-6 pt-5 min-[431px]:rounded-b-[18px]"
        style={{ paddingBottom: 'max(24px, calc(env(safe-area-inset-bottom) + 12px))', marginTop: tear ? 16 : 0, transform: stubTear ? 'translateY(16px) rotate(1.5deg)' : 'none', transformOrigin: '70% 0%', transition: motion }}
      >
        <span className="perforation absolute left-[18px] right-[18px] top-0" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[16px] font-bold tracking-[0.18em] text-white">ADMIT ONE</span>
            <span className="text-[11px] font-medium tracking-[0.3em] text-cream">VIP GUEST</span>
            <span className="font-mono text-[11px] tracking-[0.06em] text-blush">SERIAL {num} / {pad(SITE.totalTickets)}</span>
          </div>
          <Barcode />
        </div>
        <SlideToRsvp onComplete={onSlideComplete} />
        <Notches position="top" />
      </section>
    </article>
  );
}
