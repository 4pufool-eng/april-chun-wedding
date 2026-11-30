import { useCallback, useEffect, useMemo, useState } from 'react';
import Ticket from './components/Ticket.jsx';
import RsvpPage from './components/RsvpPage.jsx';
import { SITE } from './config.js';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Reads ?guest=014 so each guest can receive a personal ticket number. */
function useTicketNumber() {
  return useMemo(() => {
    const n = Number.parseInt(new URLSearchParams(window.location.search).get('guest') ?? '', 10);
    return Number.isInteger(n) && n >= 1 && n <= SITE.totalTickets ? n : SITE.defaultTicketNumber;
  }, []);
}

/**
 * Flow from the Figma prototype:
 * 01 Ticket Cover → (drag slider) → 02 Slide Complete (ticket tears, 450ms)
 * → wait 350ms → Dissolve 500ms → 03 RSVP. "Back to Ticket" returns to 01.
 */
export default function App() {
  const ticketNumber = useTicketNumber();
  const [stage, setStage] = useState(() => (window.location.hash === '#rsvp' ? 'rsvp' : 'cover'));
  const [coverKey, setCoverKey] = useState(0);

  // Keep the browser/phone back button in sync with the two views.
  useEffect(() => {
    const onPop = () => {
      if (window.location.hash === '#rsvp') setStage('rsvp');
      else { setStage('cover'); setCoverKey((k) => k + 1); }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    // Switch the phone's top and bottom bars to white the moment the RSVP page starts fading in.
    const light = stage === 'rsvp' || stage === 'fading';
    // On the cover, the phone's status bar and any bounce/overscroll area match the ticket colours,
    // so the ticket reads as edge-to-edge from top to bottom.
    document.body.style.backgroundColor = light ? '#FFFFFF' : '#4A0E10';
    // The area above the page (pull-down bounce on iPhone) uses the ticket's top burgundy,
    // and the bounce itself is switched off on the cover so no other colour can show.
    document.documentElement.style.backgroundColor = light ? '#FFFFFF' : '#4A0E10';
    document.documentElement.style.overscrollBehaviorY = light ? '' : 'none';
    document.body.style.overscrollBehaviorY = light ? '' : 'none';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#FFFFFF' : '#4A0E10');
  }, [stage]);

  const openRsvp = useCallback(() => {
    const quick = reduceMotion();
    setStage('torn');
    setTimeout(() => {
      setStage('fading');
      window.scrollTo(0, 0);
      setTimeout(() => {
        setStage('rsvp');
        if (window.location.hash !== '#rsvp') window.history.pushState(null, '', '#rsvp');
      }, quick ? 0 : 1000);
    }, quick ? 0 : 450 + 350);
  }, []);

  const backToTicket = useCallback(() => {
    if (window.location.hash === '#rsvp') window.history.pushState(null, '', window.location.pathname + window.location.search);
    setCoverKey((k) => k + 1);
    setStage('cover');
    window.scrollTo(0, 0);
  }, []);

  const showTicket = stage !== 'rsvp';
  const showRsvp = stage === 'fading' || stage === 'rsvp';

  return (
    <>
      {showRsvp && (
        <div className="animate-[fadeIn_1000ms_ease-in-out_both] bg-white" style={{ animationName: stage === 'fading' ? 'fadeIn' : 'none' }}>
          <RsvpPage onBack={backToTicket} />
        </div>
      )}
      {showTicket && !showRsvp && (
        // Colour layer that reaches past the screen edges, so anything above the ticket is burgundy
        // and anything below it (bounce, browser toolbar area) is the stub colour.
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 -bottom-[50vh] -top-[50vh] -z-10"
          style={{ background: '#4A0E10' }}
        />
      )}
      {showTicket && (
        <div
          className={`${showRsvp ? 'fixed inset-0 z-10 bg-transparent' : 'relative bg-black'} flex min-h-[100svh] justify-center supports-[height:100dvh]:min-h-[100dvh] transition-opacity duration-1000 ease-in-out`}
          style={{ opacity: stage === 'fading' ? 0 : 1 }}
        >
          <div className="mx-auto flex h-[100svh] min-h-[600px] w-full max-w-app items-stretch self-center supports-[height:100dvh]:h-[100dvh] min-[431px]:max-h-[932px]">
            <Ticket key={coverKey} ticketNumber={ticketNumber} torn={stage !== 'cover'} onSlideComplete={openRsvp} />
          </div>
        </div>
      )}
    </>
  );
}
