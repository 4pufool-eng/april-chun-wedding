import { useMemo, useRef, useState } from 'react';
import { MAX_GUESTS, MEALS, LIMITS, validateRsvp } from '../../shared/rsvp-rules.js';
import { submitRsvp, lookupRsvp } from '../lib/api.js';
import { TextField, TextArea, RadioOption, Banner } from './Fields.jsx';

const EMPTY = { name: '', email: '', phone: '', attendance: '', guestNames: [], meals: [], dietary: '', message: '', website: '' };

function errorLabel(key) {
  if (key === 'name') return 'full name';
  if (key === 'email') return 'email address';
  if (key === 'phone') return 'phone number';
  if (key === 'attendance') return 'attendance';
  const [kind, idx] = key.split('-');
  const i = Number(idx);
  if (kind === 'meal') return i === 0 ? 'your main course' : `Guest ${i + 1} main course`;
  return key;
}
function joinList(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
const fieldIdFor = (key) => {
  const [kind, idx] = key.split('-');
  if (kind === 'meal') return `meal-${idx}-${MEALS[0].id}`;
  if (kind === 'attendance') return 'attendance-accept';
  return key;
};
const ERROR_ORDER = (errors) => {
  const keys = ['name', 'email', 'phone', 'attendance'];
  for (let i = 0; i < MAX_GUESTS; i += 1) keys.push(`meal-${i}`);
  return keys.filter((k) => errors[k]);
};

/** The RSVP form (Figma screens 03–07 and 09). */
export default function RsvpForm({ onSuccess }) {
  const [v, setV] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const [returning, setReturning] = useState(null);
  const summaryRef = useRef(null);
  const startedAt = useRef(Date.now());
  const submissionId = useRef(crypto.randomUUID());

  const update = (patch) => {
    const next = { ...v, ...patch };
    setV(next);
    if (attempted) setErrors(validateRsvp(next).errors);
    submissionId.current = crypto.randomUUID(); // answers changed → this is a new submission
  };

  const setAttendance = (attendance) =>
    update(attendance === 'decline'
      ? { attendance, guestNames: [], meals: [] } // hide and clear guest details
      : { attendance });

  const setMeal = (i, meal) => { const meals = [...v.meals]; meals[i] = meal; update({ meals }); };

  const checkReturning = async () => {
    const email = v.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setReturning(null); return; }
    const res = await lookupRsvp(email);
    setReturning(res.exists ? { email, submittedAt: res.submittedAt } : null);
  };

  const orderedErrors = useMemo(() => ERROR_ORDER(errors), [errors]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (sending) return; // prevents double taps
    setAttempted(true);
    setFailure('');
    const { errors: errs, data } = validateRsvp(v);
    setErrors(errs);
    const keys = ERROR_ORDER(errs);
    if (keys.length) {
      requestAnimationFrame(() => {
        summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.getElementById(fieldIdFor(keys[0]))?.focus({ preventScroll: true });
      });
      return;
    }

    setSending(true);
    const res = await submitRsvp({ submissionId: submissionId.current, startedAt: startedAt.current, website: v.website, data });
    setSending(false);

    if (res.ok) {
      onSuccess({ name: data.name, email: data.email, updated: res.status === 'updated' || !!returning });
      return;
    }
    if (res.errors) { setErrors(res.errors); return; }
    setFailure(res.error === 'rate_limited'
      ? 'Too many attempts in a short time. Please wait a few minutes and try again.'
      : 'Check your internet connection and try again. Your answers are still here.');
    requestAnimationFrame(() => summaryRef.current?.focus());
  };

  return (
    <>
      {orderedErrors.length > 0 && (
        <Banner innerRef={summaryRef} title={`Please check ${orderedErrors.length} field${orderedErrors.length > 1 ? 's' : ''}`}>
          {(() => { const l = joinList(orderedErrors.map(errorLabel)); return `${l.charAt(0).toUpperCase()}${l.slice(1)} ${orderedErrors.length > 1 ? 'need' : 'needs'} your attention.`; })()}
        </Banner>
      )}
      {failure && !orderedErrors.length && (
        <Banner innerRef={summaryRef} title="Your reply wasn’t sent">{failure}</Banner>
      )}
      {returning && !orderedErrors.length && !failure && (
        <Banner tone="info" title="You’ve already replied">
          We found an RSVP for {returning.email}{returning.submittedAt ? ` from ${returning.submittedAt}` : ''}. Any changes you submit will update it.
        </Banner>
      )}

      <div className="rounded-[14px] bg-card px-4 pb-6 pt-5">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" aria-busy={sending}>
          <fieldset disabled={sending} className={`flex flex-col gap-5 transition-opacity ${sending ? 'opacity-50' : ''}`}>
            <legend className="sr-only">Your details</legend>
            <TextField id="name" label="Full name *" placeholder="e.g. Aisha Rahman" helper="Required" autoComplete="name"
              maxLength={LIMITS.name} value={v.name} error={errors.name} onChange={(e) => update({ name: e.target.value })} required />
            <TextField id="email" type="email" inputMode="email" label="Email address *" placeholder="you@example.com"
              helper="Required · used for your confirmation & duplicate check" autoComplete="email" maxLength={LIMITS.email}
              value={v.email} error={errors.email} onChange={(e) => update({ email: e.target.value })} onBlur={checkReturning} required />
            <TextField id="phone" type="tel" inputMode="tel" label="Phone number (optional)" placeholder="+60 12-345 6789" helper="Optional"
              autoComplete="tel" maxLength={LIMITS.phone} value={v.phone} error={errors.phone} onChange={(e) => update({ phone: e.target.value })} />

            {/* Attendance Section */}
            <div className="flex flex-col gap-3" role="radiogroup" aria-labelledby="attendance-label" aria-describedby={errors.attendance ? 'attendance-help' : undefined}>
              <p id="attendance-label" className="text-[14px] font-medium text-ink">Will you be attending? *</p>
              <RadioOption id="attendance-accept" name="attendance" value="accept" label="Joyfully Accept"
                checked={v.attendance === 'accept'} error={!!errors.attendance} onChange={() => setAttendance('accept')} />
              <RadioOption id="attendance-decline" name="attendance" value="decline" label="Regretfully Decline"
                checked={v.attendance === 'decline'} error={!!errors.attendance} onChange={() => setAttendance('decline')} />
              {errors.attendance && <p id="attendance-help" className="text-[12px] font-medium text-ink">⚠ {errors.attendance}</p>}

              {v.attendance === 'accept' && (
                <div className="flex flex-col gap-5 rounded-lg border border-dashed border-line bg-panel p-4">

                  {Array.from({ length: MAX_GUESTS }, (_, i) => (
                    <div key={i} className="flex flex-col gap-5">
                      <div className="flex flex-col gap-2" role="radiogroup" aria-labelledby={`meal-${i}-label`}>
                        <p id={`meal-${i}-label`} className="text-[14px] font-medium text-ink">{i === 0 ? 'Your main course *' : `Guest ${i + 1} main course (optional)`}</p>
                        {i > 0 && <p className="-mt-1 text-[12px] text-muted">Leave blank if you’re coming alone. Tap a selected option again to clear it.</p>}
                        {MEALS.map((m) => (
                          <RadioOption key={m.id} id={`meal-${i}-${m.id}`} name={`meal-${i}`} value={m.id} label={m.label}
                            checked={v.meals[i] === m.id} error={!!errors[`meal-${i}`]} onChange={() => setMeal(i, m.id)}
                            onClick={i > 0 && v.meals[i] === m.id ? () => setMeal(i, '') : undefined} />
                        ))}
                        {errors[`meal-${i}`] && <p className="text-[12px] font-medium text-ink">⚠ {errors[`meal-${i}`]}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {v.attendance === 'decline' && (
                <div className="rounded-lg bg-panel p-4">
                  <p className="text-[13px] leading-[19px] text-muted">We’ll miss you! You can still leave a message for the couple below.</p>
                </div>
              )}
            </div>

            <TextField id="dietary" label="Dietary requirements (optional)" placeholder="e.g. halal, vegetarian, nut allergy" helper="Optional"
              maxLength={LIMITS.dietary} value={v.dietary} onChange={(e) => update({ dietary: e.target.value })} />
            <TextArea id="message" label="Message to the couple (optional)" placeholder="Share your wishes…" max={LIMITS.message}
              value={v.message} onChange={(e) => update({ message: e.target.value })} />

            {/* Honeypot: invisible to people, bots fill it in */}
            <div className="sr-only-hp" aria-hidden="true">
              <label htmlFor="website">Leave this empty</label>
              <input id="website" name="website" tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} />
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={sending}
            className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-6 py-[14px] text-[16px] font-semibold text-white transition-colors ${
              sending ? 'cursor-wait bg-rose' : 'bg-burgundy hover:bg-[#5c1215]'
            }`}
          >
            {sending && <span className="animate-spin-slow h-4 w-4 rounded-full border-2 border-white border-r-transparent" aria-hidden="true" />}
            {sending ? 'Sending…' : returning ? 'Update RSVP' : 'Submit RSVP'}
          </button>
          <p className="text-center text-[12px] leading-[17px] text-muted">
            One RSVP per email — submitting again updates your existing response.
          </p>
        </form>
      </div>
    </>
  );
}
