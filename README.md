# NoteCheck

A GitHub-ready prototype for a minimal, customizable **notes + checklist** mobile-first web app.  
This repository includes a working Vite + React + TypeScript prototype focused on essential product flows, plus a clear roadmap for the full app.

## Prototype scope (implemented)

- **Notes & checklists**: create, edit, delete, pin.
- **Checklist interactions**: add/remove items, mark done, quick toggle from card.
- **Organization/search**: filter chips, global search by title/content/tags/items.
- **Customization**: light/dark theme, accent color presets, grid/list view.
- **Local persistence**: saved to browser `localStorage`.
- **Responsive UI**: mobile-first layout with bottom navigation and editor modal.

## Tech stack

- React 18
- TypeScript
- Vite
- Plain CSS (design tokens via CSS variables)

## Getting started

> Requires Node.js 18+ and npm.

```bash
npm install
npm run dev
```

Build and typecheck:

```bash
npm run typecheck
npm run build
```

## Project structure

```text
.
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── Editor.tsx         # Create/edit modal for notes & checklists
│   │   └── Settings.tsx       # Theme/accent/layout settings
│   ├── data/
│   │   └── seed.ts            # Initial demo data
│   ├── hooks/
│   │   └── useLocalStorageState.ts
│   ├── styles/
│   │   └── index.css          # Design tokens + UI styles
│   ├── types/
│   │   └── index.ts
│   ├── utils/
│   │   ├── id.ts
│   │   └── storage.ts
│   ├── App.tsx                # Main app shell, state, filters, navigation
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Product plan (systematic)

### 1. Vision
A calm, fast, highly customizable notes + checklist app: **capture anything quickly, organize it your way, and trust it everywhere**.

### 2. Design direction (informed by research)
- **Minimal, content-first UI** inspired by modern note/checklist patterns seen on Dribbble/Mobbin-style references.
- **Dark mode as a real theme**, not inverted colors: layered surfaces, muted accents, readable contrast (WCAG-aware).
- **Simple but expressive customization**: theme, accent, layout, density/typography (roadmap).
- References consulted:
  - https://dribbble.com/search/note-taking-application
  - https://dribbble.com/search/minimal-notes-app
  - https://mobbin.com/explore/mobile/screens/dark-mode
  - https://webpo.space/blog/best-dark-mode-mobile-app-design
  - https://devoqdesign.wordpress.com/2025/07/28/the-ux-ui-app-designer-checklist-for-perfect-mobile-experiences/

### 3. Core information architecture
- **Tabs**: Home, Tasks, Search, Settings (prototype)
- **Entities**: Note, Checklist, ChecklistItem, Tag (prototype); Folder/Smart View/Reminder (roadmap)
- **Primary flows**: quick capture → organize → find → complete → customize

### 4. Essential features (MVP target)
- Notes & checklists CRUD, pin/archive/trash, tags
- Search/filter/sort, offline-first local storage
- Light/dark/system theme + accent presets
- Reminders/notifications, basic widgets, share/export
- Onboarding, backup/export, crash reporting

### 5. Recommended next features (high value)
- **Templates & smart views** (Today, Upcoming, Pinned+Work)
- **Recurring tasks, subtasks, due dates, reminders**
- **Cloud sync + account** with conflict resolution
- **Attachments/voice notes** and share-sheet intake
- **Command palette / natural-language quick add**
- **Version history & encrypted note lock**
- **Collaboration/shared lists** (phase 3)

### 6. UX, accessibility, and quality guardrails
- Minimum touch targets (44pt/48dp), visible focus, semantic labels
- Contrast-safe accent usage; color is not the only status indicator
- Reduced-motion support, dynamic type, screen-reader-friendly structure
- Offline/conflict transparency, undo/recovery, privacy-respecting analytics

## Roadmap

- [ ] Phase 1: MVP hardening (archive/trash, reminders, sort, onboarding, export)
- [ ] Phase 2: Sync/account, templates, recurring tasks, attachments, version history
- [ ] Phase 3: Collaboration, AI opt-in assists, E2EE locked notes, web/desktop companion

## License

MIT (add a `LICENSE` file if publishing publicly).
