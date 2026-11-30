import { useState } from 'react';
import RsvpForm from './RsvpForm.jsx';
import Confirmation from './Confirmation.jsx';
import { SITE } from '../config.js';

/** Figma screens 03–09: "Kindly Reply" page with the form or the confirmation. */
export default function RsvpPage({ onBack }) {
  const [result, setResult] = useState(null);

  const handleSuccess = (r) => {
    setResult(r);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="mx-auto flex min-h-[100svh] w-full max-w-app flex-col gap-6 bg-white px-6 pb-10 pt-11">
      <button
        type="button"
        onClick={onBack}
        className="-ml-1 flex min-h-11 w-fit items-center rounded-lg px-1 text-[16px] font-semibold text-burgundy underline underline-offset-2"
      >
        ← Back to Ticket
      </button>

      <header className="flex flex-col gap-1.5">
        <h1 className="font-serif text-[40px] italic leading-[52px] text-burgundy">{SITE.rsvpTitle}</h1>
        {result ? (
          <p className="text-[13px] leading-[19px] text-muted">Your reply has been saved.</p>
        ) : (
          <p className="text-[13px] leading-[19px] text-muted">
            Please respond by <strong className="font-semibold">{SITE.rsvpDeadline}</strong>.<br />
            Fields marked * are required.
          </p>
        )}
      </header>

      {result ? (
        <div className="rounded-[14px] bg-card px-4 pb-6 pt-5">
          <Confirmation {...result} onBack={onBack} />
        </div>
      ) : (
        <RsvpForm onSuccess={handleSuccess} />
      )}
    </main>
  );
}
