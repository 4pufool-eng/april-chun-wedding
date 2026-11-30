# April & Chun — Wedding Invitation & RSVP

A mobile-first invitation website built from the Figma file **“Wedding Ticket Cover — Mobile 390”**.

Guests see the burgundy admission ticket, **slide to RSVP**, the ticket tears away, and the **Kindly Reply** form fades in.
Replies are saved to **Google Sheets** through a secure server endpoint.

```
Guest's phone ──▶ Vercel website ──▶ /api/rsvp (Vercel server) ──▶ Google Apps Script ──▶ Google Sheet
                                       holds the secret password      checks the password     RSVPs + Summary
```

---

## What's in this folder

| Path | What it is |
|---|---|
| `src/config.js` | **Edit me.** Headline, couple photo, ticket numbering, RSVP deadline |
| `shared/rsvp-rules.js` | Meal options, max guests (1 — one RSVP per person), field limits — used by both the form and the server |
| `src/components/` | `Ticket`, `SlideToRsvp`, `Barcode`, `RsvpPage`, `RsvpForm`, `Fields`, `Confirmation`, `CheersIcon` |
| `tailwind.config.js` | Colours and fonts copied from Figma |
| `api/rsvp.js` | Secure server endpoint (runs on Vercel) |
| `apps-script/Code.gs` | Code you paste into Google Apps Script |
| `public/images/` | Put your couple photo here |
| `.env.example` | List of the two secret settings (no real values) |

---

## Phase 0 — Before you start (one time)

1. Install **Node.js** (the "LTS" version) from https://nodejs.org — just click through the installer.
2. Install **GitHub Desktop** from https://desktop.github.com (easiest way to upload without commands).
3. Have a **Google account** and create a free **Vercel** account at https://vercel.com (choose "Continue with GitHub").

### Try the site on your computer
Open the **Terminal** (Mac) or **Command Prompt** (Windows) in this folder and run:
```bash
npm install        # downloads the building blocks (once)
npm run dev:demo   # opens a preview where the form pretends to save
```
Then open the link it prints (usually http://localhost:5173). Press `Ctrl + C` to stop.

> **Demo mode** never saves anything. Type `aisha@example.com` as the email to see the "You've already replied" state.

---

## Add your couple photo

1. Export the photo (portrait, at least 1200 px tall, JPG, under ~400 KB is ideal — https://squoosh.app helps).
2. Save it as `public/images/couple.jpg`.
3. In `src/config.js` change `couplePhoto: null` to `couplePhoto: '/images/couple.jpg'`.

Until then the white Figma placeholder is shown.

## Personal ticket numbers (optional)

Send each guest their own link: `https://your-site.vercel.app/?guest=014` → the ticket shows **N° 014** and **SERIAL 014 / 081**.
The normal link shows 001.

---

## Phase 4 — Google Sheets + Apps Script

1. Go to https://sheets.google.com → **Blank spreadsheet**. Name it e.g. *April & Chun RSVPs*.
2. Menu **Extensions → Apps Script**. Delete everything in `Code.gs`, then paste the whole content of `apps-script/Code.gs`. Click 💾 **Save**.
3. Make a secret password: a long random string (e.g. from https://1password.com/password-generator, 40+ characters, letters and numbers only). Keep it somewhere safe — you'll paste it twice.
4. In Apps Script click ⚙️ **Project Settings** → scroll to **Script properties** → **Add script property**:
   - `SHARED_SECRET` = your secret password  **(required)**
   - `ORGANISER_EMAIL` = the email that should get a message for every RSVP  *(optional)*
   - `SEND_GUEST_EMAIL` = `false` only if you **don't** want guests to get a confirmation email *(optional)*
5. Back in the editor (`< >` icon), choose the function **setup** in the dropdown at the top → **Run**.
   Google asks for permission → **Review permissions** → choose your account → **Advanced** → **Go to … (unsafe)** → **Allow**.
   (It says "unsafe" only because it's your own unpublished script.) Your sheet now has an **RSVPs** tab and a **Summary** tab.
6. Click **Deploy → New deployment** → ⚙️ **Select type: Web app**.
   - Description: `RSVP v1`
   - Execute as: **Me**
   - Who has access: **Anyone**  ← required, the secret password protects it
   - Click **Deploy** and copy the **Web app URL** (ends with `/exec`).
7. Test: paste that URL in a browser. You should see `{"ok":true,"service":"rsvp",…}`.

**Spreadsheet columns:** Timestamp · Guest Name · Email · Phone · Attendance Status · Number of Guests · Additional Guest Names · Meal Choices · Fjord Trout (qty) · Short Ribs (qty) · Dietary Requirements · Message · Submission ID · Last Updated

**Summary tab:** confirmed attendees (incl. additional guests), attending responses, declined responses, total responses, and the count of each main course.

> If you change `Code.gs` later: **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. The URL stays the same.

---

## Phase 5 — Upload to GitHub

1. Open **GitHub Desktop** → **File → Add local repository** → choose this folder → it offers to **create a repository** → click it.
2. Check the left panel: you should **not** see `node_modules`, `dist` or `.env.local` (the `.gitignore` file hides them). ✅
3. Summary: `First version` → **Commit to main** → **Publish repository**. Keep **"Keep this code private"** ticked.

Never upload a file containing your secret password. Secrets only go into Vercel (next step).

---

## Phase 6 — Deploy on Vercel

1. https://vercel.com → **Add New… → Project** → **Import** your GitHub repository.
2. Framework Preset: **Vite** (detected automatically). Leave build settings as they are.
3. Open **Environment Variables** and add:
   - `APPS_SCRIPT_URL` = the Web app URL from Phase 4 step 6
   - `RSVP_SHARED_SECRET` = the same secret password as `SHARED_SECRET`
4. Click **Deploy**. After ~1 minute you get a public address like `https://april-chun.vercel.app` — that's the link to share.
5. Optional: **Settings → Domains** to use your own domain.

> Changed an environment variable? **Deployments → ⋯ → Redeploy** so it takes effect.
> Every time you **Commit + Push** in GitHub Desktop, Vercel republishes automatically.

---

## Phase 7 — Test checklist

Do these on the live Vercel link, on your phone:

- [ ] Ticket fills the screen; photo, barcode and serial number look right
- [ ] Slide the handle halfway and let go → it snaps back
- [ ] Slide all the way → ticket tears → RSVP page fades in
- [ ] Phone's back button returns to the ticket
- [ ] Submit an empty form → error summary + red fields; cursor jumps to the first problem
- [ ] Accept with 2 guests → guest name + main course for Guest 2 appear; Decline hides and clears them
- [ ] Submit a real test → "Sending…" → thank-you screen with the cheers icon
- [ ] The row appears in the **RSVPs** tab; **Summary** numbers update
- [ ] Organiser and guest emails arrive (check spam the first time)
- [ ] Submit again with the **same email** → "You've already replied" banner, button says **Update RSVP**, the same row is updated (no new row)
- [ ] Turn on airplane mode and submit → "Your reply wasn't sent" message, answers kept
- [ ] Desktop and tablet: the same mobile design shows centred
- [ ] Delete your test rows from the sheet before sending invitations

---

## Troubleshooting

| What you see | Likely cause | Fix |
|---|---|---|
| "Your reply wasn't sent" on every try | Missing/incorrect environment variables | Vercel → Settings → Environment Variables → check both, then **Redeploy** |
| Vercel logs: `not_configured` | A variable name is misspelled | Must be exactly `APPS_SCRIPT_URL` and `RSVP_SHARED_SECRET` |
| Vercel logs: `Apps Script did not return JSON` | Web app access isn't "Anyone", or URL is the editor link | Redeploy the Web app with **Who has access: Anyone**; use the URL ending in `/exec` |
| Vercel logs: `Apps Script rejected the RSVP: unauthorized` | Passwords don't match | Make `SHARED_SECRET` (Apps Script) and `RSVP_SHARED_SECRET` (Vercel) identical, no spaces |
| `Run setup() first` | Step 5 of Phase 4 skipped | Run **setup** in Apps Script |
| Changes to `Code.gs` have no effect | Old version still deployed | Manage deployments → Edit → **New version** |
| No emails arrive | `ORGANISER_EMAIL` missing, spam folder, or Google's daily limit (~100/day on free accounts) | Check properties and spam; RSVPs are still saved |
| Build fails on Vercel | Node version | Vercel → Settings → General → Node.js Version **20.x** |

Where to look: **Vercel → your project → Logs** (server errors) and **Apps Script → Executions** (Google side).

---

## Security notes

- The secret password and the Apps Script URL live only in Vercel and Apps Script — never in the browser or on GitHub.
- The server checks every field again, blocks other websites from posting, limits repeated attempts, and ignores bots (hidden "honeypot" field + a minimum time to fill the form).
- Apps Script checks the password, locks the sheet while writing, rejects reused submission IDs, updates by email instead of duplicating, and adds `'` in front of anything starting with `= + - @` so it can't run as a spreadsheet formula.
- The "You've already replied" check only reveals *whether* an email has replied and when — never the answers.
