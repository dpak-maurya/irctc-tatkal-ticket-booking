# Contributing

Thanks for helping. The extension is used on booking day, when a mistake costs someone a ticket, so changes follow a few rules.

## Before you start

- **Small fixes** (a bug, a broken selector, a typo, the settings page): open a pull request.
- **Features, or changes to the booking flow:** open an issue first and wait for a go-ahead before writing code.
- **Ideas and questions:** start a [discussion](https://github.com/dpak-maurya/train-ticket-booking/discussions). Issues are for bugs and agreed work.
- Read [What it won't do](README.md#what-it-wont-do). Changes in that direction won't be merged.

## Pull requests

- **One change per pull request**, rebased on the latest `main`. Smaller is better; split bundles before sending.
- **Say what and why**, and link the issue (`Fixes #123`).
- **Say how you tested it:**
  - `npm run build` succeeds;
  - for the booking flow, `npm run simulate` passes;
  - if you tried it on IRCTC, say when and what happened, without personal details.
- **Report through the extension, not the page.** The booking run logs to Booking History (`logStep`), the toolbar badge and one notification at the end. Don't add `alert()` or anything else to IRCTC's page.
- **No personal data** in code, tests, screenshots or logs.

## The booking flow

These files are the core, and the maintainer designs and reviews every change to them:
- `chrome-extension/src/scripts/user-script.js`
- `chrome-extension/src/scripts/bookingLog.js`
- `chrome-extension/src/scripts/irctcResponses.js`
- `chrome-extension/src/scripts/extensionStatus.js`
- `chrome-extension/src/sw.js`

The flow follows what was measured on IRCTC:
- never click while IRCTC's loader is showing, and never send two requests for the same step;
- retry server failures ("Unable to perform this transaction", High Load) only after growing pauses, then hand over;
- stop completely when IRCTC blocks the connection;
- leave captchas, OTPs and payment approval to the user.

## Development

```bash
npm install
npm run build        # release build into dist/; load it with "Load unpacked"
npm run build:test   # stamped test build into builds/test/
npm run simulate     # the booking script against a simulated IRCTC and Akamai
npm run screenshots  # README screenshots from dist/, with demo data
```

## License

The project is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE): free for personal and non-profit use, no commercial use. By contributing, you agree that your contribution is licensed under the same terms, and that the maintainer may release future versions of the project, including your contribution, under other terms.

Please also follow the [Code of Conduct](CODE_OF_CONDUCT.md).
