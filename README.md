<div align="center">

<img src="chrome-extension/assets/icon-128.png" alt="Tatkal Ticket Booking" width="96" height="96">

# Tatkal Ticket Booking

**A Chrome extension that fills IRCTC's official website for you at Tatkal time, in your own browser, for your own bookings.**

[![Latest release](https://img.shields.io/github/v/release/dpak-maurya/irctc-tatkal-ticket-booking?include_prereleases&sort=semver&label=latest&color=orange)](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/releases)
[![Stable release](https://img.shields.io/github/v/release/dpak-maurya/irctc-tatkal-ticket-booking?sort=semver&label=stable)](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/dpak-maurya/irctc-tatkal-ticket-booking/build-and-release.yml?label=build)](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/actions/workflows/build-and-release.yml)
[![Downloads](https://img.shields.io/github/downloads/dpak-maurya/irctc-tatkal-ticket-booking/total?label=downloads)](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/releases)

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)
![Chrome 120+](https://img.shields.io/badge/Chrome-120%2B-4285F4?logo=googlechrome&logoColor=white)
![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![MUI 6](https://img.shields.io/badge/MUI-6-007FFF?logo=mui&logoColor=white)
![webpack 5](https://img.shields.io/badge/webpack-5-8DD6F9?logo=webpack&logoColor=black)

[![Open issues](https://img.shields.io/github/issues/dpak-maurya/irctc-tatkal-ticket-booking)](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/issues)
[![Last commit](https://img.shields.io/github/last-commit/dpak-maurya/irctc-tatkal-ticket-booking)](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/commits/main)
[![Small fixes welcome](https://img.shields.io/badge/PRs-small%20fixes%20welcome-brightgreen)](#contributing)

[Download](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/releases) ·
[How to use](#usage) ·
[Report a bug](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/issues/new) ·
[Ideas](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/discussions/categories/ideas) ·
[Roadmap](#roadmap) ·
[Changelog](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/releases)

<sub>Unofficial. Not affiliated with or endorsed by IRCTC. For educational use; follow IRCTC's terms.</sub>

</div>

<img width="1624" alt="The extension's settings page" src="https://github.com/user-attachments/assets/1714a66a-2475-4007-92df-cad37fe97351" />
<img width="1624" alt="Booking details and passengers" src="https://github.com/user-attachments/assets/0e41db27-30a1-487e-a3cb-f969ce322c4a" />

**Demo video:** [watch on YouTube](https://www.youtube.com/watch?v=MvgoZzUy7Uo)

<a href="https://www.youtube.com/watch?v=MvgoZzUy7Uo" target="_blank">
  <img src="https://img.youtube.com/vi/MvgoZzUy7Uo/0.jpg" alt="Watch the demo video" width="480">
</a>

## Contents

- [What it does](#what-it-does)
- [What it won't do](#what-it-wont-do)
- [Installation](#installation)
- [Usage](#usage)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Development](#development)
- [Disclaimer](#disclaimer)
- [Privacy Policy](#privacy-policy)

## What it does

- **Times the booking for you.** It signs in, searches 30 s before booking opens and sends the first seat check just after the opening second (10:00 AC, 11:00 non-AC, 08:00 Opening Day).
- **Fills everything fast.** Passengers, mobile number, preferences, payment choice, and Pay & Book if you turn it on.
- **Copes with IRCTC's busy minutes.** "Unable to perform this transaction" and "High Load" are retried after growing pauses, then the extension stops and hands the page to you. It never clicks while IRCTC is still loading, and it waits through IRCTC's own minimum time on the passenger page.
- **Stops when IRCTC says stop.** On IRCTC's security block ("Unable to Process Request … Client IP") it stops sending anything.
- **Lets you take over.** Click anything on the train list and it steps back; it picks up again on the passenger page.
- **Tells you what happened.** A toolbar badge (RUN, YOU, BLK), one notification when the run ends with your ticket status, and **Booking History**: every run's steps, timings and IRCTC's messages, with a shareable log that leaves out your personal details.

## What it won't do

This extension fills IRCTC's official website in your own browser, for your own bookings, and stops when IRCTC refuses. It will **not**:
- get around IRCTC's or Akamai's security, blocks or rate limits;
- use IRCTC's private APIs, or run on servers, RDP or VPS;
- solve captchas for you or pretend to be a person;
- book in bulk or for resale.

Requests in that direction are closed as out of scope.

## Installation

1. Download the latest `.zip` from the [Releases page](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/releases). Releases marked **Pre-release** (for example `v6.4.0-beta.1`) are for testing; the one marked **Latest** is the stable version.
2. Unzip it to a folder you'll keep.
3. In Chrome, open `chrome://extensions/` and turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped folder.
5. To update later, replace the folder's contents with the new release and click **Reload** on the extension.

Stuck? There's a step-by-step guide with pictures in [this discussion](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/discussions/59).

## Usage

Open the extension's settings (click its toolbar icon), fill in your journey, passengers and payment, and switch on **Auto Booking**. The full guide is inside the extension under **How to Use**: what each setting does, what to do on booking day and what to avoid.

After a run, open **Booking History** to see what happened. If something went wrong, **Report on GitHub** opens an issue with the log already filled in, minus your personal details.

## Roadmap

| Version | What it brings | Status |
|---|---|---|
| [6.4.0-beta.1](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/releases/tag/v6.4.0-beta.1) | Timed search, error recovery, taking over, Booking History, new guide | Pre-release, testing |
| [6.4.0](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/milestone/1) | The stable release of the beta | Next |
| [6.5.0](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/milestone/2) | Firefox and Edge support, captcha code removed, small fixes | In progress |
| [6.6.0](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/milestone/3) | Booking Planner (Beta): saved journeys and a toolbar pop-up | In progress |
| [6.7.0](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/milestone/4) | IRCTC's new website | Planned |

## Contributing

Thanks for helping. To keep the extension reliable on booking day:
- **Small fixes** (a bug, a wrong selector, a typo, the options page): open a pull request.
- **Features, or changes to the booking flow** (`chrome-extension/src/scripts/user-script.js`, the run log, the service worker): open an issue first and wait for a go-ahead before writing code. The booking flow is designed around what we measured on IRCTC, and the owner reviews every change to it.
- **One change per pull request**, rebased on the latest `main`, saying how you tested it.
- **Ideas and questions** go to [Discussions](https://github.com/dpak-maurya/irctc-tatkal-ticket-booking/discussions); issues are for bugs and agreed work.
- Changes that conflict with [What it won't do](#what-it-wont-do) won't be merged.

## Development

```bash
npm run build        # release build into dist/
npm run build:test   # stamped test build into builds/test/ (dist/ is left alone)
npm run simulate     # run the booking script against a simulated IRCTC and Akamai
```

**Testing a branch.** `npm run build:test` stamps the build so you always know which one is loaded:
- `chrome://extensions` shows **Tatkal Ticket Booking (TEST x.y.z)** with the branch and commit,
- the toolbar icon shows a version badge,
- the settings page shows a **TEST** chip, and Booking History logs record the build.

Load `builds/test/` once with **Load unpacked**. After that, switch branch, run `npm run build:test` again and click **Reload**: Chrome keeps your settings because the folder stays the same. To keep several builds side by side, use `npm run build:test -- --keep` (one folder per branch) and turn on only one at a time, or both will try to book.

**Simulator.** `npm run simulate` runs the real content script in jsdom against a simulated IRCTC (delays, "Unable to perform", High Load, the passenger-page wait, eWallet and gateway results) and Akamai (rate and session blocks), with scripted takeovers. Run it before sending a change to the booking flow.

## Disclaimer

This project is for **educational purposes only**. It is not affiliated with or endorsed by IRCTC; all rights to the IRCTC platform and its services belong to IRCTC. Everything here is provided in good faith, with no warranty of any kind about its accuracy, reliability or availability.

**Use it in line with IRCTC's terms of service.** Don't use it for bulk bookings or reselling tickets. Any misuse is at the user's own risk, and the authors accept no liability for any loss or damage from using this repository or the extension.

## Privacy Policy

- **Stored on your device only.** Your settings, including your IRCTC username and password, passenger details and Booking History, are kept in Chrome's local extension storage on your computer. They are not sent to the developer or to anyone else.
- **Sent to IRCTC.** The extension types your details into IRCTC's own website, exactly as you would; IRCTC receives them as it does when you book by hand.
- **Optional captcha reading.** Up to 6.4, if you turn on the optional captcha auto-solve (off by default), the captcha image is sent to the OCR.space service to read it. This option is removed from 6.5.
- **Shared logs.** "Copy log to share" and "Report on GitHub" leave out your login, passenger names, mobile number, PNR and IP address, and nothing leaves your computer unless you click them.
- **No tracking.** The extension has no analytics and no ads.
