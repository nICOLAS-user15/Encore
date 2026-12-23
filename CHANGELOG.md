# Changelog

All notable changes to Encore are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.7.1] - 2026-12-23

The three features below were announced with 1.7.0 but were missing from it.

### Added

- **Race against your last workout:** during a workout from a routine, a line under the timer says how far ahead of (or behind) the last time of that routine you are, set by set, and the total to beat.
- **Goals per exercise:** on an exercise's progress screen, set a goal for its estimated 1RM. You see how much is left, a bar of the way covered, the goal drawn on the chart, and when you should reach it at your current pace. Once reached, it says when and offers the next one.
- **Progress per muscle:** the 8-week screen in History now starts with the body drawing lit by progress: each muscle rising, steady or falling, comparing the last 4 weeks with the 4 before. Open a muscle to see its exercises.

## [1.7.0] - 2026-12-23

### Added

- **Wellhub check-in:** if you train through Wellhub, turn on "Wellhub check-in on the Workout tab" in Settings → During the workout. A "Wellhub check-in" button then sits under your next workout and opens the Wellhub app, where you check in. It is off until you turn it on, and Encore sends nothing to Wellhub.
- **Schedule a workout from the calendar:** in History, the calendar now goes up to a year ahead, and today and the days ahead can be opened. A day shows the workout your week plan has for it, with "Add to Google Calendar" for that date. On a rest day, or to swap a day, pick any other routine of the split.

### Changed

- **"Add to Google Calendar" is easier to spot:** it is now a raised row with a calendar icon, and it says which workout it will add.

## [1.6.0] - 2026-12-23

### Added

- **Your next workout in Google Calendar:** with a weekly plan set, "Add to Google Calendar" on the Routines tab opens Google Calendar with your next planned workout filled in: the routine's name, its exercises and the day, at 18:00 for one hour. Change the time, how long it lasts and whether it repeats right there, then save. The line beside the button says which workout it sends. It needs a connection only at that moment.

## [1.5.0] - 2026-12-22

The fourth step towards version 2: training features. Fix the history after the fact, build routines faster, and train with drop sets and supersets.

### Added

- **A real welcome:** every time you open Encore, a band of light crosses the dark screen and lights up the logo, its red "RE" switches on like a gym light, and a curtain opens onto your workout. A tap skips it, and "reduce motion" on your phone turns it off.
- **The Workout tab says hello:** a greeting for the time of day and what today holds (today's workout, the next one, a rest day, or the workout in progress). On that first opening its parts come in one after the other, your weekly goal counts up, and the start button lights up last.
- **A warm-up worked out for you:** "+ Warm-up" in the ⋯ menu of an exercise now shows a ramp toward your first set before adding it, each set with its share of the working load (about 40% × 8, 60% × 5, 80% × 3). A compound lift gets three sets, an isolation exercise two, and a muscle that already worked today a single one. One line says why.
- **Logged the wrong exercise?** Open the workout in the history and choose "Swap exercise" on it: all its sets move to the right one with the same loads and reps, and your records, charts and "last time" follow. During a workout, the same is in the ⋯ menu of the exercise. It can be undone.
- **Forgot to log an exercise?** Open the workout in the history and choose "+ Add exercise": it comes with one set filled with what you did before that day, ready for you to fix the numbers, and "+ Set" adds the rest.
- **Trained without your phone?** "Log a past workout" in the history asks for the day, the start, how long it took and the routine. It goes in already finished, on its own day, with the routine's sets filled from the time before, so you only fix the numbers. Your weekly goal, records and "last time" all place it on that day.
- **The calendar opens your workouts:** choose a day you trained in the history calendar to open that workout. If you trained twice that day, it asks which one.
- **Reps in reserve now count:** when you log how many reps you had left on every top set, the load suggestion uses it. Hit the top of the range with 3 or more to spare and the load goes up two steps instead of one (while that stays within 10% of the load); inside the range with 2 or more to spare it asks for two reps instead of one. The suggestion says "it was easy" when this happens.
- **Your streak keeps its weeks:** each workout now remembers the weekly goal of when you finished it, so changing your goal no longer rewrites the weeks you already did (raising it used to wipe your streak). The card also shows your best streak ever when it is longer than the current one.
- **Drop sets:** open a set and choose "+ Drop" to log the lighter load you went on with, without rest, up to five times. Each drop starts 20% lighter with the same reps, so you only fix the numbers. The set stays one set ("Drop: 45 kg × 8 · 30 kg × 8" under its numbers, in the workout and in the history); the drops count toward your volume, but not toward records or the load suggestion, since they are done tired.
- **Supersets:** in the routine editor, open an exercise and choose "Together with" the next one. In the workout the two are drawn together and their sets alternate: after a set of the first one, the next set is the second one's, with no rest; the rest comes at the end of each round, with the last exercise's time. Three or more exercises in a row make a giant set. Moving an exercise in the routine undoes its superset.
- **Duplicate a routine:** "Duplicate routine" in the routine editor opens a copy with the same exercises, targets, rest and warm-up, ready to rename and change. Nothing is saved until you save it.
- **Turn a workout into a routine:** "Save as a routine" on any finished workout opens a new routine with its exercises in the order you did them, as many sets as you did and a rep range from what you did. Give it a name and save.

### Changed

- **Every screen opens the same way:** the new page rises into place, on the phone and on the computer, instead of sliding from a different side each time.
- A warm-up from the routine no longer repeats the empty bar twice.

## [1.4.0] - 2026-12-17

The third step towards version 2: the design. The app looks and moves like one finished thing, on the phone and on the computer.

### Added

- **The app moves:** each screen slides in from the side it lives on, the mark of the tabs follows you, and menus and sheets leave the way they came. It is all quick, and "reduce motion" on your phone turns it off.
- **Charts that draw themselves:** the line runs through your sessions, the bars grow and the muscles light up when they come into view. In the calendar, the days you trained light up one by one.
- **The rest running out, at a glance:** a line in the rest bar empties with the time.
- **The muscle always in sight:** in the list of exercises, the name of the group stays at the top while you scroll through it. So does the month in the history.

- **A real site on the computer:** on a wide window, Encore now has its navigation across the top, big page titles, content in columns, dialogs in the middle of the page and notices in the corner, instead of a phone screen in the middle of the monitor. Everything the phone does works there too, and each page has its own address to save or open in a new tab. Tablets use the whole width.
- **Charts that answer:** point at a chart with the mouse, or touch it, and it tells the value and the date of that point. The weekly bars tell the week and its sets.
- **List and detail side by side on the computer:** a workout opens next to your history and an exercise next to the library, so going from one to the next takes one click, and your search and filters stay.
- **See the muscles, not only their names:** each exercise shows a body with its main muscle lit and the ones that help dimmer. The same drawing shows where the work went this week in the History, and in every finished workout.
- **Your next workout, ready to read:** the Workout tab opens with today's workout (or the next in the sequence), its exercises, their targets and your best set of the last time, before you start. The other routines say when you last did them.

### Changed

- **Settings is a short list now:** each subject (language, rest, load steps, bar and plates, weekly goal, backup) shows its current value and opens on its own page, instead of one long form. On the computer the list stays next to the subject. The backup reminder takes you straight to the backup.
- **Creating an exercise takes a name and two choices:** how it is counted, how its load is logged and the muscles that help already have an answer, and sit folded under "More options".
- **A calmer, cleaner look across the app:** only what you can tap has a border, capitals are kept for titles and main buttons, and the icons were redrawn as one family.
- **More room for your workout:** the title now sits in the top bar, next to the menu or the back arrow, and stays in view while you scroll. In the workout, the bar also shows how many sets are done, and the timer takes a single line.
- **Going back finds the page as you left it:** the same place in the list, the same search and filters, the same pages of history loaded.
- When you edit a set, "kg" now sits next to the number.
- **Easier to see where you are:** in the active workout only the next set is outlined, and finished sets step back.

### Fixed

- **The screen no longer slides sideways on Android.** Opening a screen made the page wider than the phone, and it stayed that way.
- With a larger font on the phone, the sets per muscle are no longer cut in the history.
- On the computer, the page no longer jumps sideways when a dialog opens.
- "Back" no longer seems dead when the Workout tab is tapped in the very instant the app opens on a workout in progress.
- On narrow phones, the volume of a big workout is no longer cut in the history.
- On narrow phones, "Edit" no longer sits on top of a routine's name.
- The "workout in progress" notice no longer piles up on the "Save" bar while you edit a routine.
- The rest bar no longer covers the next set or "+ Set": it is smaller, and the page moves just enough to keep the next set in view. Notices at the bottom no longer hide the last button of a screen either.
- On narrow phones, the load in an exercise's list of sessions no longer breaks into two lines.

## [1.3.0] - 2026-12-16

The second step towards version 2: the app now knows what each exercise is (muscles, reps or time, kind of load), and the library has almost doubled.

### Added

- **200 exercises in the library** (there were 107): more Smith and plate-loaded machines, one-arm and one-leg versions, bodyweight exercises, forearms, adductors and the assisted pull-up and dip machines. One you created with the same name stays yours and is not repeated.
- **Smarter search:** type the words in any order ("dumbbell incline"), a muscle ("back", "legs") or a nickname ("pec deck", "hack machine"); when a nickname matched, the list says so. If the chosen filters hide what you are looking for, one tap searches everything.
- **Muscles that help count too:** each set is one set for the exercise's main muscle and half a set for the ones that help (a bench press also works triceps and shoulders). It applies to "This week" and to the 8-week view, and changes the numbers of past weeks. An exercise shows which muscles it also works, and you can choose them for your own exercises.
- **Exercises counted in time:** planks are now logged in seconds ("45 s", or "10 kg × 45 s" with added load) in the workout, the routine, the history and the progress screen, with a target such as 3 × 30–60 s and suggestions of 5 more seconds. Your own exercises can be counted in time too. Planks you already logged keep their number, now read as seconds.
- **Assisted exercises** (pull-up and dip machines, or one you create): the load is the assistance. It reads "−20 kg × 8", the app suggests LESS assistance when you reach the top of the range, and its progress shows the least assistance you needed.
- **Records for everything:** more reps in bodyweight exercises and in sets above 12 reps, more time in timed exercises and less assistance in assisted ones. Your body weight never makes a record on its own.
- **New muscle groups:** forearms, adductors and traps. The hip adduction machine and the shrug moved to their own groups.

### Changed

- **Volume now counts what you really move.** The numbers of past workouts change too, always by the same rule:
  - one dumbbell, or one side of a machine, counts twice. If you log the total, say so on the exercise's screen;
  - pull-ups, push-ups and dips add the part of your body weight that you lift (from the Body weight screen);
  - timed exercises add nothing.
- The estimated 1RM stops at 12 reps: above that it was a guess. Exercises with no 1RM (bodyweight, assisted) show their reps instead.
- "This week" now ranks the muscles by sets instead of kg, which always put the legs first. The week's total in kg is still at the top.

## [1.2.0] - 2026-12-16

The first step towards version 2: the defects found in the review of v1.

### Changed

- **Done and to do, at a glance:** a set still to do is now an empty box, and only a completed set shows the ✓. Before, every row had a ✓ and only its shade changed.

### Fixed

- The load suggestion no longer offers to lower your next sets: once you complete a set heavier than the suggestion, it steps aside.
- In a finished workout, the warm-up label no longer runs over the load ("Aque50 kg").

## [1.1.0] - 2026-12-15

### Added

- **What comes next, while you rest:** the rest bar shows the next set (exercise, set number, load and the plates per side); tap it to jump to that set. After the last set of an exercise, the screen scrolls to the next one by itself.
- **Automatic warm-up:** give an exercise 1 to 3 warm-up sets in the routine, and every workout opens with a ramp up to the first working load, rounded to your equipment (never under the bar). Warm-up sets do not start a rest.
- **Swap an exercise** when the machine is taken: from the exercise's ⋯ menu, pick another (the list opens on the same muscle group). It takes the place of the sets left to do, keeps the routine's sets, range and rest, and starts from its own last time.
- **Recent sessions mid-workout:** tap an exercise's name to see its last five sessions, with RIR and notes, and a link to its progress.
- **Weekly plan:** the Routines tab shows your week; tap a day to give it a routine (or a rest day). The Workout tab then highlights today's workout, says when it is a rest day, offers to make up a workout you skipped earlier in the week, and the automatic weekly goal follows the planned days. The History calendar outlines the planned days ahead.
- **Your month and your year:** a review screen from the top of History with workouts, time, sets, volume, workouts per week and records for any month or year, plus the exercise that improved the most and the one you did the most.
- **Sets per muscle over 8 weeks:** from the "This week" card in History, a screen with each muscle group's working sets week by week, its 4-week average and lines at 10 and 20 sets, so a neglected (or overdone) muscle stands out.
- **Plateau detection:** when an exercise goes 3 sessions without beating your best, the workout says so and suggests a deload (10% lighter, one tap to apply), or, if you logged reps left in reserve, to push harder first. You can dismiss it for the workout.
- **Reps in reserve (RIR):** right after completing a set, the rest bar asks how many reps were left (0, 1, 2 or 3+), one tap and optional. It can also be set in the set editor and shows next to the set in the workout and the history.
- Exercises you created can be edited (name, muscle group, equipment) and deleted from their progress screen. An exercise still used by a routine asks you to remove it from there first; past workouts keep it in the history.
- **Plate calculator:** the set editor of barbell exercises shows which plates go on each side ("Per side: 20 + 2.5"), following the load as you change it. Set your bar weight and the plates your gym has in Settings.
- The post-workout summary offers a backup when the last one is a week old (or never happened), right when the phone is already in your hand.
- **Body weight:** a new screen in the side menu to log your weight, with the latest value, the 7-day average and how it moved against the week before, a chart and the list of entries. It is included in backups; backups from earlier versions still restore.
- A weekly goal: by default one workout per routine of your split (Upper/Lower with 4 routines = 4 a week), or a number you choose in Settings; the Workout tab shows this week's progress and how many weeks in a row you have hit it.
- A monthly calendar at the top of History: the days you trained are filled in, with the month total, and you can go back through past months.
- A post-workout summary: finishing a workout opens it with "Workout complete", how your volume compares with last time (or that it is your first time) and a "Done" button back to the workout list.
- Each set of the workout shows what you did in the same set last time ("Last: 25 kg × 8"), so the number to beat is right there.
- Notes per exercise: write a short note during the workout ("close grip", "shoulder felt off") from the exercise's ⋯ menu, and it shows up the next time you do that exercise. Notes can also be added or fixed in the history and travel with the backup.
- Finished workouts can be corrected: tap a set in the history to fix its load or reps, delete it (with undo), or add a set you did but forgot to log. Records, comparisons and charts follow the correction.

### Changed

- **Restoring a backup can now undo a mistake:** after you pick the file, choose "Merge" (as before) or "Replace everything", which leaves the phone exactly as the file and so brings back a workout deleted by accident. It asks before erasing anything. The merge also says how many records it skipped because the phone already had a newer version.
- With a weekly plan, today's workout shows "done today" once finished, and the highlight moves to the next planned day.
- More rest options: 45 seconds and 2:30, 4:00 and 5:00 minutes, in Settings and per exercise in a routine.
- Cleaner workout screen: the next set stands out and finished sets step back, loads never break across lines on small phones, the timer buttons fit, and titles are no longer cut off.
- Red is now only for the main action and records: the progress bar, chart lines and focused fields are no longer red, and a chart's one red point is your record. Charts also show their first and last dates.
- The summary after a workout leads with your progress (records, and how many exercises moved forward) instead of the volume change, which used to read like a bad day after a load increase.
- A new install opens on "Build your first workout" with a button to create a routine; an empty free workout points to adding an exercise.
- The extra set is now called "Extra" and the warm-up label reads "Aquec." (Portuguese) / "Warm." (English).
- Screen readers: each set's buttons and "+ Set" say which exercise they belong to, and notices are announced on iPhone too.
- The site now enforces its security policy: the app loads nothing from other sites and cannot send your data anywhere.
- "Last time" now comes from the same routine: an exercise in both Upper A (heavy) and Upper B (light) no longer fills one day with the other's numbers. The pre-filled sets, the "last time" lines, the suggestion and the plateau check all follow it.
- Load suggestions are more realistic: the load only goes up when all planned sets reached the top of the range; two sessions in a row under the range suggest lowering the load one step; right after a deload it suggests going back to the load from before; and bodyweight exercises with added load progress in 2.5 kg steps.
- "Apply" works set by set: lighter back-off sets keep their load, and "+1 rep" adds to each set's own reps (12, 10, 8 → 12, 11, 9).
- Warm-up loads are rounded to your equipment's step (no 22.5 kg on a 5 kg stack).
- The month/year review's "most improved" compares the period's best with your best before it, so a month that opens with a deload or a brand-new exercise no longer looks like a big jump.
- The app loads less code when it opens: secondary screens (settings, body weight, routine editor, progress, reviews) load when first visited, and still work offline.
- Progress and body weight charts can show the last 3 months, the last year or everything, so they stay readable after years of data.
- History is grouped by month and loads 20 workouts at a time ("Load more"), so it stays quick after years of training.
- The end of a rest is harder to miss: the screen flashes once and the vibration and beep repeat a few times until you dismiss the bar.
- The opening animation plays only once a day: opening the app again between sets goes straight to the workout.
- "Finish workout?" now says how many unmarked sets will be discarded, so a forgotten ✓ does not go unnoticed.
- The workout timer starts on its own when the first set is completed, if you did not start it yourself.

### Fixed

- The error screen is no longer a dead end: besides "Reload", it offers "Go to Workout", so a screen that keeps failing does not trap you in it.
- One mistyped number can no longer make every backup fail: reps and loads have a limit on screen (reps are always whole numbers), and a value out of range that is already saved, or a record made while the phone's clock was set ahead, is corrected in the backup file instead of blocking it.
- "Undo" now also covers discarding a workout, deleting a routine and deleting a split (which takes its routines along).
- Tapping ✓ on a set that still has 0 reps opens it for editing instead of logging an empty set.
- A routine you just edited starts with the edited exercises, even if you had opened it a moment before.
- The rest alert no longer flashes and beeps when you unlock the phone long after the rest ended.
- A double tap on "+ Set", "+ Extra" or the warm-up button adds one set, not two (in the workout and in the history).
- Swapping an exercise no longer offers the ones already in the workout, which merged two exercises into one.
- The set editor's title keeps the set number on small phones, and the exercise name in the workout is easier to tap.
- In English, weekday names keep their capital letter ("next: Thursday").
- Load suggestions no longer undo themselves: after "lower the load" the next workout does not ask you to go back up, and a lighter load you keep for a second session is treated as your choice. The load is only lowered when even your best set misses the range two sessions in a row (a tired last set is normal).
- A top set followed by lighter back-off sets now progresses: done the same way two sessions in a row, the load goes up when the top set reaches the top of the range.
- The plateau notice judges progress at the load you are using: lowering the load a little and then adding reps is no longer called a plateau.
- A workout you forgot to finish no longer goes into the history as an 18-hour session: finished more than an hour after its last set, it ends at that set. A workout that already has the wrong time can be fixed with "Fix duration" on its history page.
- A number field shows the value it actually kept when you type past its maximum.
- A broken or tampered backup file can no longer leave the app stuck: impossible dates, absurd loads or rep counts, unsafe ids and records pointing at nothing are rejected or skipped, and a huge file is refused instead of freezing the import.
- A very long note no longer makes every backup fail: names and notes now have a length limit, and over-long text in a backup is shortened instead of rejected.
- Restoring a backup on a phone where an exercise was renamed and a new one created with the old name keeps the two apart.
- Restoring a large history is much faster.
- The plateau notice no longer fires after a normal load jump (fewer reps at a heavier load is progress), no longer asks for another deload right after one, and never suggests a deload down to 0 kg.
- "You skipped" no longer appears when you swapped two days of your plan.
- The month review counts records set after midnight and in the same order as the workout screen.
- A quick double tap no longer duplicates things: starting a workout, adding or creating an exercise, logging body weight or creating a split now happens once, and deleting a workout twice followed by "Undo" no longer brings it back without its sets.
- Typing a new maximum in a rep range (e.g. 10 in 8–12) no longer changes the minimum.
- Restoring a backup on a new phone keeps the day notes of every exercise, and a workout left open in the file comes in properly finished (or discarded if nothing was done) instead of an empty workout in the history.
- "Undo" no longer brings sets back into a workout that was discarded or finished meanwhile.
- Cancelling "Delete split?" no longer closes the split editor too.
- "Back" works again after tapping the Workout tab while the app opened straight on the workout.
- Personal bests show their exact value (102.5 kg instead of 103 kg).
- Saving that fails (for example, with the phone's storage full) now says so in Settings, the split editor and when deleting a routine, instead of failing silently.
- Opening a routine just to look at it no longer shows "Workout in progress": a workout only counts as in progress once the timer is started or a set is completed.
- Deleting a set offers "Undo" again.
- A quick double tap on a set's ✓ or on "Complete set" no longer un-completes the set.
- A routine opened just to look at it and started hours later becomes a fresh workout, with the right date and duration in the history.
- Switching routine while the timer is running now asks first, instead of discarding the workout.
- "Back" works again when the app opens straight on the workout in progress.
- Backups from a device whose routines were all deleted before workout splits existed could not be restored; they now can, and every export is checked before it is saved.
- "Backup exported" only shows (and the backup reminder only resets) when the file was really saved.

## [1.0.0] - 2026-11-19

### Added

- **Personal records:** a completed working set that beats your heaviest load or your estimated 1RM (Epley) for that exercise gets a PR badge, a "New record" notice and a count on the workout detail. Warm-up sets, bodyweight sets, ties and the first time an exercise is ever done are never records.
- **Exercise progress:** tapping an exercise in the Exercises tab opens its own screen with personal bests, charts of the estimated 1RM and the heaviest load per session (most reps for bodyweight exercises) and the list of sessions, each linking to its workout.
- **Weekly volume:** a "This week" card at the top of History with the total volume and one bar per muscle group, from Monday until now.
- A progress bar in the active workout, loading placeholders instead of blank screens, and summary numbers that count up.
- Panels close by dragging them away: sheets downwards, the side menu to the left.
- A short vibration when a set is completed (Android).
- End-to-end tests (Playwright) against the production build, including a test that logs a workout with the network turned off.

### Changed

- New visual depth: three surface levels, a soft light on cards, a glow on the screen's primary action, list entrances and screen transitions that follow the navigation direction. Everything respects the system's reduced-motion setting.
- The code, documentation and commit history are now in English. The app itself is still available in Portuguese and English.

### Fixed

- The side menu and sheets now close when tapping outside them on iOS.

## [0.1.0] - 2026-11-19

First version.

### Added

- Offline-first PWA: installs on Android and iOS, works with no signal and keeps all data on the device (IndexedDB).
- Active workout from a routine or free, with every set pre-filled from the last time, warm-up sets, a workout timer with pause and automatic rest between sets.
- Load suggestions through double progression, using each equipment's load step.
- Routines grouped in splits (Upper/Lower, PPL...), with sets, rep ranges and rest per exercise.
- A library of about 100 exercises, accent-insensitive search and custom exercises.
- History with duration, sets and volume per workout, compared with the previous time of the same routine.
- Undo after deleting, backup export and import, and a reminder when the last backup is old.
- Portuguese and English, screen kept awake during a workout and a sound when rest is over.

[Unreleased]: https://github.com/nICOLAS-user15/Encore/compare/v1.7.1...HEAD
[1.7.1]: https://github.com/nICOLAS-user15/Encore/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/nICOLAS-user15/Encore/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/nICOLAS-user15/Encore/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/nICOLAS-user15/Encore/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/nICOLAS-user15/Encore/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/nICOLAS-user15/Encore/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/nICOLAS-user15/Encore/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/nICOLAS-user15/Encore/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/nICOLAS-user15/Encore/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/nICOLAS-user15/Encore/releases/tag/v0.1.0
