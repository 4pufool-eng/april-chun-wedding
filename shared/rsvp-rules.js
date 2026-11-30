/**
 * RSVP rules shared by the browser form and the server (/api/rsvp).
 * Keeping them in one place means the server enforces exactly what the form shows.
 */
export const MAX_GUESTS = 1; // each invitation is for the person replying only
export const LIMITS = { name: 80, email: 120, phone: 30, dietary: 200, message: 500 };

export const MEALS = [
  { id: 'trout', label: 'Oven Baked Norwegian Fjord Trout', short: 'Fjord Trout' },
  { id: 'ribs', label: '12 Hours Braised Short Ribs', short: 'Short Ribs' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanMultiline = (v, max) => String(v ?? '').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim().slice(0, max);

export function guestLabel(i) {
  return i === 0 ? 'Your' : `Guest ${i + 1}`;
}

/**
 * Validates and normalises a submission.
 * Returns { errors, data } — errors is an object keyed by field id (empty when valid).
 */
export function validateRsvp(input = {}) {
  const errors = {};
  const data = {
    name: clean(input.name, LIMITS.name),
    email: clean(input.email, LIMITS.email).toLowerCase(),
    phone: clean(input.phone, LIMITS.phone),
    attendance: input.attendance === 'accept' || input.attendance === 'decline' ? input.attendance : '',
    guestCount: 0,
    guestNames: [],
    meals: [],
    dietary: clean(input.dietary, LIMITS.dietary),
    message: cleanMultiline(input.message, LIMITS.message),
  };

  if (data.name.length < 2) errors.name = 'Please enter your full name';
  if (!EMAIL_RE.test(data.email)) errors.email = 'Enter a valid email address';
  if (data.phone && !/^[+()\d\s-]{6,30}$/.test(data.phone)) errors.phone = 'Enter a valid phone number, or leave it blank';
  if (!data.attendance) errors.attendance = 'Please let us know if you can attend';

  if (data.attendance === 'accept') {
    const mealIds = MEALS.map((m) => m.id);
    const pick = (i) => (Array.isArray(input.meals) && mealIds.includes(input.meals[i]) ? input.meals[i] : '');

    // The person replying always needs a main course.
    if (!pick(0)) errors['meal-0'] = 'Please choose your main course';
    data.meals.push(pick(0));

    // Additional guests are optional: a guest counts when their main course is chosen.
    let extra = 0;
    for (let i = 1; i < MAX_GUESTS; i += 1) {
      const meal = pick(i);
      if (meal) { data.meals.push(meal); extra += 1; }
    }
    data.guestCount = 1 + extra;
  }

  return { errors, data };
}
