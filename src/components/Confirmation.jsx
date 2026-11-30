import { useEffect, useRef } from 'react';
import CheersIcon from './CheersIcon.jsx';

/** Figma "RSVP Form · Submitted" (08 · RSVP — Confirmation). */
export default function Confirmation({ name, email, updated, onBack }) {
  const headingRef = useRef(null);
  useEffect(() => { headingRef.current?.focus(); }, []);

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-line bg-panel px-6 py-8 text-center">
      <CheersIcon />
      <h2 ref={headingRef} tabIndex={-1} className="text-[22px] font-semibold leading-[26px] text-ink outline-none">
        Thank you, {name}!
      </h2>
      <p className="text-[14px] leading-[21px] text-burgundy">
        {updated ? 'Your RSVP has been updated.' : 'Your RSVP has been received.'}
        <br />
        A confirmation email is on its way to <span className="inline-block max-w-full [overflow-wrap:anywhere]">{email}</span>.
      </p>
      <button
        type="button"
        onClick={onBack}
        className="min-h-12 w-full rounded-lg border-[1.5px] border-burgundy px-6 py-[14px] text-[16px] font-semibold text-ink transition-colors hover:bg-white"
      >
        Back to Ticket
      </button>
    </div>
  );
}
