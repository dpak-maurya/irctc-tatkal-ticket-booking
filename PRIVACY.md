# Privacy policy

_Last updated: 4 December 2026_

**In short: everything stays on your computer.** The extension has no server, no account with us, no analytics and no ads.

## What the extension stores

In Chrome's local extension storage, on your computer only:
- your settings: journey, timing and payment choices;
- your IRCTC username and password, if you enter them;
- passenger details (names, ages, gender, berth and food choices) and your mobile number;
- Booking History: your last 10 runs, with their steps, timings, IRCTC's on-screen messages and the ticket status;
- small preferences: debug mode, custom page selectors and the last tab you opened.

Nothing is stored anywhere else, and the developers can't see any of it.

## Where your data goes

- **IRCTC's website.** The extension types your details into irctc.co.in, just as you would. IRCTC receives them as it does when you book by hand, and IRCTC's privacy policy applies.
- **Payment providers.** With Pay & Book, payment happens on IRCTC's or your provider's pages, under their terms. The extension never sees card numbers, UPI PINs or OTPs.
- **OCR.space (up to version 6.4, optional, off by default).** If you turn on captcha auto-solve, the captcha image, and only that image, is sent to OCR.space to read it. This option is removed in 6.5.
- **Nowhere else.** No analytics, tracking or advertising, and no data is sold or shared.

## Sharing a log

"Copy log to share" and "Report on GitHub" in Booking History build a log without your login, passenger names, mobile number, PNR or IP address. Nothing leaves your computer unless you click them, and an issue you post on GitHub is public.

## Permissions, and why

| Permission | Why it's needed |
|---|---|
| `storage` | Keep your settings and Booking History on your computer |
| `alarms` | Wake up at your scheduled booking time |
| `notifications` | Tell you when a run starts and when it ends |
| `tabs` | Open or switch to the IRCTC tab at booking time |
| `https://www.irctc.co.in/*` | Fill in IRCTC's pages |
| `https://api.ocr.space/*` | Optional captcha reading (up to 6.4) |

## Deleting your data

- **Clear Booking Details** removes your saved settings, and **Clear** in Booking History removes past runs.
- Removing the extension from Chrome deletes everything it stored.

## Changes and questions

Changes to this policy are published in this repository. For questions, open an issue or a discussion on GitHub, and don't post personal details there.
