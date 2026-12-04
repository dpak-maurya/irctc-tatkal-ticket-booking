<div align="center">

<h1><img src="chrome-extension/assets/icon-128.png" alt="" width="44" height="44" align="absmiddle">&nbsp;Tatkal Ticket Booking</h1>

<p><b>Fills your Tatkal, General and Opening Day train bookings on IRCTC's website, in your own browser.</b></p>

[![Latest release](https://img.shields.io/github/v/release/dpak-maurya/train-ticket-booking?include_prereleases&sort=semver&label=latest&color=orange)](https://github.com/dpak-maurya/train-ticket-booking/releases)
[![Stable release](https://img.shields.io/github/v/release/dpak-maurya/train-ticket-booking?sort=semver&label=stable)](https://github.com/dpak-maurya/train-ticket-booking/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/dpak-maurya/train-ticket-booking/build-and-release.yml?label=build)](https://github.com/dpak-maurya/train-ticket-booking/actions/workflows/build-and-release.yml)
[![Downloads](https://img.shields.io/github/downloads/dpak-maurya/train-ticket-booking/total?label=downloads)](https://github.com/dpak-maurya/train-ticket-booking/releases)
[![License: PolyForm Noncommercial](https://img.shields.io/badge/license-PolyForm%20Noncommercial-blue)](LICENSE)
<br>
![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)
![Chrome 120+](https://img.shields.io/badge/Chrome-120%2B-4285F4?logo=googlechrome&logoColor=white)
![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![MUI 6](https://img.shields.io/badge/MUI-6-007FFF?logo=mui&logoColor=white)
![webpack 5](https://img.shields.io/badge/webpack-5-8DD6F9?logo=webpack&logoColor=black)

[Download](https://github.com/dpak-maurya/train-ticket-booking/releases) ·
[Quick start](#quick-start) ·
[FAQ](#faq) ·
[Report a bug](https://github.com/dpak-maurya/train-ticket-booking/issues/new/choose) ·
[Ideas](https://github.com/dpak-maurya/train-ticket-booking/discussions/categories/ideas) ·
[Roadmap](#roadmap)

<sub>Unofficial and free for personal use; commercial use isn't allowed. Not affiliated with IRCTC. Use it at your own risk and within IRCTC's terms: see the <a href="DISCLAIMER.md">disclaimer</a>.</sub>

</div>

<img src="docs/screenshots/settings.png" alt="The settings page with a demo journey, passengers and eWallet payment" width="100%">

## Contents

[Features](#features) · [Quick start](#quick-start) · [Use it responsibly](#use-it-responsibly) · [What it won't do](#what-it-wont-do) · [FAQ](#faq) · [Roadmap](#roadmap) · [Contributing](#contributing) · [Legal](#legal)

## Features

- **On time, every time.** Signs in, searches 30 s before booking opens and checks seats just after the opening second: 10:00 for AC, 11:00 for non-AC, 08:00 for Opening Day.
- **Fills everything.** Passengers, mobile number, preferences and payment, plus Pay & Book if you turn it on.
- **Copes with busy minutes.** When IRCTC replies "Unable to perform this transaction" or "High Load", it tries again after growing pauses, then hands the page to you. It never clicks while IRCTC is still loading.
- **Stops when IRCTC says stop.** If IRCTC blocks the connection, it stops sending anything.
- **You can take over.** Click anything on the train list and it steps back; it picks up again on the passenger page.
- **Tells you what happened.** A toolbar badge (RUN, YOU, BLK), one notification when the run ends with your ticket status, and a Booking History of every run.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/booking-history.png" alt="Booking History with a demo run: ticket status, timings and steps"><p align="center"><sub>Booking History: what happened, step by step</sub></p></td>
    <td width="50%"><img src="docs/screenshots/guide.png" alt="The How to Use guide inside the extension"><p align="center"><sub>The How to Use guide, built into the extension</sub></p></td>
  </tr>
</table>

<sub>Screenshots use demo data: the people, journeys and login are made up.</sub>

## Quick start

1. **Download** the latest `.zip` from [Releases](https://github.com/dpak-maurya/train-ticket-booking/releases) and unzip it into a folder you'll keep. Releases marked **Pre-release** are for testing; the one marked **Latest** is the stable version.
2. **Install:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the folder. (Step-by-step with pictures: [installation guide](https://github.com/dpak-maurya/train-ticket-booking/discussions/59).)
3. **Set up:** click the extension's icon, fill in your login, journey, passengers and payment, then click **Save Booking Details**.
4. **Turn it on:** switch **Auto Booking** on the day before (Tatkal) or on the opening day, and keep Chrome open.
5. **Afterwards:** open **Booking History** to see what happened.

The full guide is inside the extension under **How to Use**, and there's a [demo video](https://www.youtube.com/watch?v=MvgoZzUy7Uo) (of an older version). To update, replace the folder's contents with the new release and click **Reload** in `chrome://extensions`.

## Use it responsibly

- **Book only for yourself** and the people travelling with you. No agents, bulk bookings or reselling.
- **Follow IRCTC's terms of use.** They restrict automated tools, and IRCTC can block connections or suspend accounts. That risk is yours.
- **Check before you pay.** You're responsible for every booking and payment in your session.
- **Keep your computer secure.** Your IRCTC login is stored in your browser, on your computer.

## What it won't do

It fills IRCTC's official website in your own browser and stops when IRCTC refuses. It will **not**:
- get around IRCTC's or Akamai's security, blocks or limits;
- use IRCTC's private APIs, or run on servers, RDP or VPS;
- solve captchas for you or pretend to be a person;
- book in bulk or for resale.

Requests in that direction are closed as out of scope.

## FAQ

**Will I get a confirmed ticket?** Not guaranteed. The extension saves you the typing and the timing; seats depend on IRCTC and on demand. Berths are allotted only when payment completes, so a fast payment method (IRCTC eWallet) helps.

**Can my IRCTC account be blocked?** It can. IRCTC's terms restrict automated tools. The extension stops on IRCTC's block messages and doesn't hammer the site, but the risk stays with you.

**Is my password safe?** It's stored only in your browser's extension storage on your computer and is sent only to IRCTC's website. See the [privacy policy](PRIVACY.md).

**Why does the passenger page wait about 45 seconds?** IRCTC holds Continue for a minimum time after Book Now, for everyone, including bookings made by hand. The extension clicks once and waits.

**Firefox or Edge?** Coming in 6.5.0, see the [roadmap](#roadmap).

## Roadmap

| Version | What it brings | Status |
|---|---|---|
| [6.4.0-beta.1](https://github.com/dpak-maurya/train-ticket-booking/releases/tag/v6.4.0-beta.1) | Timed search, error recovery, taking over, Booking History, new guide | Pre-release, testing |
| [6.4.0](https://github.com/dpak-maurya/train-ticket-booking/milestone/1) | The stable release of the beta | Next |
| [6.5.0](https://github.com/dpak-maurya/train-ticket-booking/milestone/2) | Firefox and Edge support, captcha code removed, small fixes | In progress |
| [6.6.0](https://github.com/dpak-maurya/train-ticket-booking/milestone/3) | Booking Planner (Beta): saved journeys and a toolbar pop-up | In progress |
| [6.7.0](https://github.com/dpak-maurya/train-ticket-booking/milestone/4) | IRCTC's new website | Planned |

## Contributing

Small fixes are welcome as pull requests. For features or changes to the booking flow, open an issue first. Ideas and questions go to [Discussions](https://github.com/dpak-maurya/train-ticket-booking/discussions). The rules and the development setup are in [CONTRIBUTING.md](CONTRIBUTING.md), and everyone follows the [Code of Conduct](CODE_OF_CONDUCT.md).

```bash
npm install && npm run build   # build into dist/, then "Load unpacked"
npm run simulate               # test the booking script against a simulated IRCTC
```

## Legal

- **[Disclaimer and terms of use](DISCLAIMER.md):** unofficial, provided "as is", personal use only, no liability for missed tickets, payments or blocked accounts.
- **[Privacy policy](PRIVACY.md):** everything stays on your computer; no servers, analytics or ads.
- **[Security policy](SECURITY.md):** report security problems privately.
- **[License](LICENSE):** [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0). Free for personal use and non-profit organisations; **commercial use is not allowed**, including selling the extension or offering bookings as a paid service. Provided "as is", with no liability.

IRCTC is a trademark of its owner and is named here only to describe what the extension works with.
