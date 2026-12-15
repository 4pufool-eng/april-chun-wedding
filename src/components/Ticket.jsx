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

/** Wedding date, venue and time, shown under "The wedding of April & Chun". */
function EventCalendar() {
  return (
    <div className="flex flex-col items-center gap-2 text-center text-cream">
      <div className="flex flex-col gap-[3px] text-[10px] font-bold uppercase tracking-[0.14em] text-blush">
        <span>{SITE.eventVenue}</span>
        <span className="font-medium">{SITE.eventDay} {SITE.eventMonth} {SITE.eventYear} · {SITE.eventTime}</span>
      </div>
    </div>
  );
}

const POSTER_FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

/** Swiss poster-style date, time, venue and coordinates laid over the couple photo. */
function PosterDetails() {
  const two = (n) => String(n).padStart(2, '0');
  const month = new Date(`${SITE.eventMonth} 1, ${SITE.eventYear}`).getMonth() + 1;
  const shortDate = `${two(SITE.eventDay)}.${two(month)}.${String(SITE.eventYear).slice(-2)}`;
  const [hour, ampm] = SITE.eventTime.split(' — ')[0].replace(':00', '').split(' ');
  const big = 'text-[46px] font-normal leading-[.9] tracking-[-0.03em]';
  const small = 'text-[9px] leading-[1.3]';
  return (
    <div
      className="pointer-events-none absolute inset-0 p-3.5 text-white"
      style={{
        fontFamily: POSTER_FONT,
        textShadow: '0 1px 12px rgba(0,0,0,.25)',
        background: 'linear-gradient(to bottom, rgba(20,6,8,.35), rgba(20,6,8,.12) 30%, rgba(20,6,8,.12))',
      }}
    >
      <div className="flex items-start justify-between">
        <div className={big}>{shortDate}</div>
        <div className={`${small} w-24`}>
          <span className="block">April &amp; Chun</span>
          <span className="block">{SITE.eventYear}</span>
          <span className="block">Wedding</span>
        </div>
      </div>
      <div className="mt-[26px] flex justify-between">
        <div className={big}>
          <span className="block">{hour}</span>
          <span className="block">{ampm}</span>
        </div>
        <div className="flex gap-3.5">
          <div className={small}>
            <span className="block">
              {SITE.eventDay} {SITE.eventMonth} {SITE.eventYear}
            </span>
            <span className="block">{SITE.eventTime}</span>
          </div>
          <div className={`${small} w-24`}>
            <span className="block">{SITE.eventVenue.split(' · ')[0]}</span>
            {SITE.eventAddress.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className={`absolute right-3.5 top-[46%] text-right ${big}`}>
        <span className="block">{SITE.eventLatitude}</span>
        <span className="block">N</span>
      </div>
      <div className={`absolute left-3.5 top-[62%] ${big}`}>
        <span className="block">{SITE.eventLongitude}</span>
        <span className="block">E</span>
      </div>
    </div>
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
          style={{ transform: 'scale(1.1)', transformOrigin: '0% 0%', objectPosition: '0% 0%' }}
          fetchpriority="high"
          decoding="async"
        />
        <PosterDetails />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-1.5 px-3 pb-[18px] pt-[90px] text-center"
          style={{ background: 'linear-gradient(to top, rgba(30,8,10,.8), rgba(30,8,10,.45) 55%, rgba(30,8,10,0))' }}
        >
          <h1 className="font-serif text-[46px] italic leading-[48px] text-cream">{SITE.headline}</h1>
          <p className="text-[10px] font-medium tracking-[0.3em] text-blush">{SITE.smallHeading}</p>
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
        style={{ paddingTop: 'max(18px, calc(env(safe-area-inset-top) + 12px))', transform: tear ? 'rotate(-1.5deg) translateY(-8px)' : 'none', transformOrigin: '30% 100%', transition: motion }}
      >

        <CouplePhoto />

        <EventCalendar />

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
