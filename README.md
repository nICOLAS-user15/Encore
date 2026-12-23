# Encore

[![CI](https://github.com/nICOLAS-user15/Encore/actions/workflows/ci.yml/badge.svg)](https://github.com/nICOLAS-user15/Encore/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A strength-training log built for **the phone, mid-set and with no signal**, and for the computer when you want to plan and follow your progress.

Encore is a PWA: it installs on the home screen (Android and iOS), opens full screen and works 100% offline. There is no server and no account: all data stays on the device.

**OPEN APP: [ENCORE](https://encore-nine-zeta.vercel.app)**

<p align="center">
  <img src="docs/img/workout.png" width="30%" alt="A workout in progress: the timer, and the squat sets with a personal record badge">
  <img src="docs/img/progress.png" width="30%" alt="Bench press progress: personal bests and charts of the estimated 1RM and the heaviest load per session">
  <img src="docs/img/history.png" width="30%" alt="History: this week's volume by muscle group and the latest workouts">
</p>

## Features

- **Active workout:** start from a routine or train freely; every set comes pre-filled with the last time (of the same routine), and a note left on an exercise shows up the next time. Workout timer with pause, automatic rest between sets (showing the next set and its plates), automatic warm-up ramps, swapping an exercise when the machine is taken, drop sets, and an optional one-tap RIR (reps in reserve) for each set.
- **Progression:** load suggestions through double progression, using each equipment's load step, and a deload suggestion when an exercise stalls; a plate calculator shows what goes on each side of the bar.
- **Personal records:** a set that beats your heaviest load or your estimated 1RM (Epley) gets a PR badge the moment you complete it. Bodyweight, timed and assisted exercises have records too: more reps, more time, less assistance.
- **Weekly goal:** one workout per routine of your split, or a number you pick; the Workout tab shows the week's progress and your streak of weeks on target.
- **Routines and splits:** build splits (Upper/Lower, PPL, ABC...) with their routines, sets, rep ranges, per-exercise rest and supersets (the sets alternate and rest comes at the end of each round), and plan the week with a routine per weekday. The next planned workout opens in Google Calendar, ready to save.
- **Exercises:** a library of 200 exercises, search by name, muscle or nickname, and custom exercises you can edit or delete.
- **History:** duration, sets and volume for every workout, compared with the previous time, plus a monthly calendar of the days you trained, where a day ahead opens its planned workout to add to Google Calendar, and this week's volume by muscle group, with an 8-week view of sets per muscle. A month and year review sums it all up. Finishing a workout opens a short summary, and finished workouts can be corrected set by set.
- **Progress:** each exercise has its own screen with personal bests and charts of the estimated 1RM and the heaviest load, session by session. Set a goal for an exercise and see when you should reach it at your pace; during a workout, see how far ahead of the last time you are; and over 8 weeks, which muscles are rising, steady or falling.
- **Body weight:** log your weight and follow the 7-day average, its weekly change and a chart.
- **Undo and backup:** deletions can be undone; export and import your data as a file to switch devices.
- **Portuguese and English**, screen kept on during a workout and a sound when rest is over.

## Stack

React 19 · TypeScript (`strict`) · Vite · Tailwind CSS v4 · React Router · Dexie (IndexedDB) · `vite-plugin-pwa` · Vitest + Testing Library · Playwright.

## Getting started

Requirements: Node 22 and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev       # development server
pnpm test      # unit and screen tests
pnpm e2e       # end-to-end tests (Playwright), including offline mode
pnpm lint      # ESLint + Prettier
pnpm build     # production build (generates the service worker)
pnpm preview   # serves the build: offline mode only works here
```

To publish and install on a phone, see [docs/INSTALLATION.md](docs/INSTALLATION.md).

## Documentation

- [Install and use on your phone](docs/INSTALLATION.md): deploying to Vercel, installing, backup and common problems.
- [Technical decisions and design](docs/DECISIONS.md): offline-first, a schema ready for sync, migrations, i18n, the design system.
- [CHANGELOG.md](CHANGELOG.md): what changed in each version.
- [CLAUDE.md](CLAUDE.md): project rules for anyone (or anything) changing the code.

## Structure

```
src/
  app/        router, layout, menu and the animated entrance
  features/   one folder per area (workout, routines, splits, exercises, history, settings)
  db/         Dexie schema, migrations, repository and seed
  i18n/       Portuguese and English texts
  ui/         base components and theme
  lib/        pure functions
```

## Roadmap

Version 2 is in progress. It stays a personal, offline-first PWA (no app store). Each step ships as a 1.x release, and the last one becomes 2.0.0. In this order:

- [x] Fix the defects found in the v1 review (1.2.0)
- [x] A richer exercise model: primary and secondary muscles, timed sets, per-side, bodyweight and assisted loads; a library of 200 exercises (1.3.0)
- [x] Design refinement, with real tablet and desktop layouts (1.4.0)
- [x] Training features: add an exercise to a finished workout, log a past workout, duplicate a routine, save a free workout as a routine, supersets and drop sets, open a workout from the calendar, RIR in the load suggestion, a weekly streak that does not change when the goal does (1.5.0)
- [ ] Speed with years of history (month review, exercise progress)
- [ ] Sign-in with Google or with email and password, and sync between devices (the engine is already in `src/features/sync/`)
- [ ] Ready-made programs, body measurements, planned deload weeks, a stopwatch for timed sets, CSV export
- [x] Send the next planned workout to Google Calendar with a link (1.6.0)
- [x] Follow your progress: goals per exercise with a forecast, the active workout against the last one, progress per muscle, and planned workouts from the History calendar (1.7.0 and 1.7.1)
- [ ] Keep Google Calendar up to date on its own (after sign-in)
- [ ] Unit preference (kg/lb)

## Privacy and security

The app makes no network requests other than downloading itself, and it collects no data. "Wellhub check-in" (off unless you turn it on) only opens that app. "Add to Google Calendar" is a link you choose to open: Google Calendar receives the event (the routine's name, its exercises and the time) from your browser, and the app itself sends nothing. The backup file is plain text (not encrypted): keep it like any personal data. To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
