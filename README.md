# NoteCheck

A local-first notes and checklist app for Android with day-based scheduling, a calendar planner, and a clean, accessible interface.

Everything stays on the device: no account, no ads, no tracking, no cloud sync.

## Features

- **Notes and checklists** with colors, tags, pinning and duplication
- **Quick capture** - add a note from the top of Home with natural language dates and repeats: "Milk tomorrow", "Pay rent on Friday", "in 3 days", "Dec 20", "Gym every Monday"
- **Markdown writing** - a compact formatting toolbar with links, dividers and code blocks, live word/character counts, plus rendered headings, lists, quotes, code, links and task lists in the read-only overview
- **Quick create** - a creation sheet with note/checklist choices and five ready-made templates (grocery, packing, meeting, daily reset, weekly review)
- **Archive** - move finished items off the working list without deleting them; browse and restore them from the Archive filter
- **Multi-select** - tap Select or long-press a card to pin, complete, archive or delete several items at once, with undo
- **Tag management** - see every tag and its item count in Settings, then rename it everywhere or remove it without deleting notes
- **Day-based scheduling** - start date, repeats (daily, weekdays, weekly, monthly, custom weekdays) and an optional end date; quickly move an item to today, tomorrow or next week from its overview
- **Calendar planner** - open any day to see its agenda, then add or review items
- **Read-only overview** before editing, with one-tap edit
- **Fast checklists** - paste several lines at once to add them as items
- **Fast retrieval** - highlighted search, tap-a-tag filtering, filter chips, and sort (last edited, created, title, due date)
- **Share a single note** - system share sheet, or copy as Markdown
- **Overview stats** - overdue, due today and done tasks, each acting as a filter
- **Completion** - mark items complete so they leave overdue/today; move checked items to the end of a checklist; repeating checklists start fresh each day
- **Undo** on destructive actions, plus a 30-day trash
- **Customizable** - light/dark theme, five accent colors, list or grid layout, and optional haptic feedback
- **Portable data** - JSON backup/import plus a one-file Markdown export of the whole library
- **Accessible** - keyboard paths, focus trapping, reduced-motion support, WCAG AA contrast

## Tech stack

- React 18 + TypeScript
- Vite
- Capacitor 9 (Android WebView shell)
- Plain CSS with design tokens
- Local storage persistence (no backend)

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (scheduler, quick capture, storage, trash, archive, selection, templates, markdown, tags, checklist, share, haptics, text stats)
npm run typecheck
npm run build
```

## Android

```bash
npm run build
npx cap sync android
```

The APK is built by GitHub Actions on every `v*.*.*` tag (`.github/workflows/android-beta-release.yml`) and attached to the GitHub release. Minimum Android version: 8.0 (API 26); tested on Android 9+.

## Privacy

See [PRIVACY.md](PRIVACY.md). In short: no data is collected, and nothing leaves the device except what you export yourself.
