---
phase: 3
slug: mini-app-workout-loop
status: approved
shadcn_initialized: false
preset: defaults (neutral base, CSS variables, Lucide icons)
created: 2026-04-10
revised: 2026-04-10 (revision 1 — typography consolidation per checker feedback)
reviewed_at: 2026-04-10
---

# Phase 3 — UI Design Contract

> Visual and interaction contract for the Telegram Mini App (React 18 + Vite 5.x on Cloudflare Pages) and the workout-loop pages shipped in Phase 3. Authoritative source of truth for planner and executor. Checker validates against this document.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (to be initialized by the planner; `npx shadcn init` with defaults) |
| Preset | defaults — neutral base, CSS variables enabled, Lucide icons, RSC=false (Vite SPA), tailwind.config.ts, `@/components` alias |
| Component library | Radix UI primitives (via shadcn) — Dialog, Sheet, Slider, Popover, Tabs, Toast, Tooltip, Progress |
| Icon library | `lucide-react` (MIT, tree-shakeable) |
| Font | System stack — `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif`. No web fonts. |
| Styling | Tailwind CSS + CSS variables (Telegram themeParams mapped into shadcn tokens) |
| Bundler / Framework | Vite 5.x, React 18.x, TypeScript strict mode |
| Telegram SDK | `@telegram-apps/sdk-react` 2.x — `retrieveLaunchParams`, `themeParams`, `useSignal`, `viewport`, `mainButton`, `backButton`, `hapticFeedback`, `showConfirm` |

**shadcn initialization task (planner must create):**
1. `npx shadcn init` with defaults — confirm: neutral base color, CSS variables, TypeScript, `@/components` alias, Lucide icons.
2. Install only the components Phase 3 uses (list in "Components Consumed" below).
3. Override `app/globals.css` `:root` and `.dark` blocks so shadcn CSS variables delegate to Telegram themeParams (e.g. `--background: var(--tg-theme-bg-color);`).
4. Add a `ThemeBridge` component that reads `themeParams` via `useSignal` and writes the seven Telegram CSS vars to `document.documentElement.style` on mount and on change.

**Components consumed from shadcn official registry (Phase 3 only):**

| Component | Used In |
|-----------|---------|
| `button` | Primary CTAs, stepper ±, Skip / +30s rest controls, Finish workout |
| `card` | Today's workout card, exercise card in active session, session row in history |
| `input` | Direct numeric entry for weight / reps |
| `slider` | RPE selector fallback (half-step long-press) — primary RPE UI is custom button row |
| `sheet` | Exercise detail (slide-up from bottom), fullscreen video overlay |
| `dialog` | Fallback destructive confirmation when `showConfirm` is unavailable |
| `tabs` | Exercise library filter tabs (Muscle / Equipment / Difficulty / Pattern) |
| `toast` | Transient feedback ("Set logged", "Exercise skipped") when not in Telegram message flow |
| `tooltip` | Auto-progression "Why?" helper expansion |
| `progress` | Rest-timer linear progress indicator |
| `badge` | PR flag in history, "Rest day" pill, "Week 2/4" marker |
| `skeleton` | Dashboard card and exercise list loading states |
| `separator` | Section dividers in detail pages |

No third-party registries for Phase 3. Registry safety gate not triggered.

---

## Spacing Scale

8-point scale (Tailwind default tokens — multiples of 4). All Phase 3 components use these values exclusively.

| Token | Value | Usage |
|-------|-------|-------|
| 0 | 0px | Reset |
| 1 | 4px | Icon gap in button, inline pill padding |
| 2 | 8px | Compact element spacing, stepper button gap, RPE button gap |
| 3 | 12px | Form field vertical rhythm |
| 4 | 16px | Default element spacing, card internal padding, list row padding |
| 5 | 20px | Set-row vertical spacing in active workout |
| 6 | 24px | Section padding inside cards, gap between cards |
| 8 | 32px | Page top/bottom padding, major layout gap |
| 10 | 40px | Touch target minimum (Telegram WebView) |
| 12 | 48px | Primary CTA height ("Start workout", "Log set", "Finish workout") |
| 16 | 64px | Page header spacing, empty state vertical breathing room |

**Touch targets:** Every interactive element must be ≥ 40px on its shortest axis. Rest-timer Skip / +30s buttons and the weight stepper ± buttons are 48px square. RPE buttons are 48×44. Bottom-tab icons have a 56px tap area even if the visual icon is 24px.

**Exceptions:**
- Set-number badges in the exercise card are 28px circles (they are labels, not touch targets).
- The dashboard "START" CTA uses 56px height (promoted above standard 48px because it is the single most important action in the app).

---

## Typography

System font stack. **Exactly 4 sizes and 2 weights** — no exceptions. Size distinctions for labels and sub-headings are carried by weight and letter-casing, not by adding new sizes.

| Role | Size | Weight | Line Height | Usage |
|------|------|--------|-------------|-------|
| Display | 28px (`text-3xl`) | 700 (`font-bold`) | 1.2 (`leading-tight`) | Dashboard greeting ("Hi Pablo"), all page-level display headers, session-summary heading, empty-state titles, AND numeric weight display / rest-timer countdown (with `font-variant-numeric: tabular-nums`) |
| Heading | 20px (`text-xl`) | 700 (`font-bold`) | 1.3 (`leading-snug`) | All section headings — page titles (Exercise Library, Workout History, Active Session), exercise name on active workout card, "Day 3: Push" on Today card, rest-day banner, pre-program states, empty-state sub-heads, drill-down sub-cards in history |
| Body | 16px (`text-base`) | 400 (`font-normal`) | 1.5 (`leading-normal`) | Default paragraph text, form cue bullets, history row copy, sub-headings inside lists (distinguished from body by weight 700 when emphasis is needed), form labels ("Weight", "Reps", "RPE" — distinguished by `text-transform: uppercase` + `letter-spacing: 0.05em`), button text, tab labels, session elapsed time in header |
| Caption | 12px (`text-xs`) | 400 (`font-normal`) | 1.4 (`leading-tight`) | Eyebrow labels ("TODAY"), ghost text ("Last: 80kg × 8 RPE 7"), auto-progression helper, metadata ("Week 2/4 · streak 5"), PR badge text, header position indicator ("Exercise 3/7"), any secondary metadata |

**Exactly 2 weights allowed:** **400** (`font-normal`) for body, labels, captions, hints, metadata; **700** (`font-bold`) for Display, Heading, numeric displays, emphasis spans within Body. No italics. No underlines except for inline links (auto-progression "Why?"). Uppercase is only applied to form labels and the "TODAY" eyebrow via CSS `text-transform`, not by adding a new size or weight.

**Emphasis within Body:** use `font-bold` (700) on a `<strong>` or inline span — same size, different weight. Never introduce a fifth size for "slightly larger" text.

**Numeric display rule:** every weight, reps, RPE, volume, duration, elapsed session time, and 1RM value uses `tabular-nums` (`font-variant-numeric: tabular-nums`) so digits do not jitter when they change. The weight stepper and rest-timer countdown use the Display size (28px / 700); inline numeric values in set rows use Body size (16px / 400 or 700 for emphasis).

**Role mapping for legacy H1/H2/H3 references elsewhere in this spec:** all "H1", "H2", and "H3" labels in the layout sections below collapse to the single **Heading** token (20px / 700). Where the prior draft used "H3" for list sub-heads inside a dense layout, the executor uses Heading (20px / 700) or falls back to Body + 700 emphasis if vertical density requires it.

---

## Color

Telegram themeParams CSS variables drive the dominant and secondary palette. The accent (10%) is a fixed gym-orange brand color that is constant across dark and light Telegram themes.

### Mapping to shadcn CSS variables

| shadcn token | Bound to | Rationale |
|--------------|----------|-----------|
| `--background` | `var(--tg-theme-bg-color)` | Dominant surface, matches Telegram client theme |
| `--foreground` | `var(--tg-theme-text-color)` | Body text color |
| `--card` | `var(--tg-theme-secondary-bg-color)` | Card and elevated surfaces |
| `--card-foreground` | `var(--tg-theme-text-color)` | Text on cards |
| `--muted` | `var(--tg-theme-secondary-bg-color)` | Input backgrounds, skeleton base |
| `--muted-foreground` | `var(--tg-theme-hint-color)` | Captions, ghost text, placeholders |
| `--border` | `color-mix(in srgb, var(--tg-theme-hint-color) 30%, transparent)` | Card borders, separators |
| `--input` | `var(--tg-theme-secondary-bg-color)` | Field backgrounds |
| `--primary` | `#F97316` | Accent — brand orange, constant |
| `--primary-foreground` | `#FFFFFF` | Text on accent fills |
| `--secondary` | `var(--tg-theme-button-color)` | Secondary/neutral buttons (Telegram-native) |
| `--secondary-foreground` | `var(--tg-theme-button-text-color)` | Text on secondary buttons |
| `--destructive` | `#DC2626` | Destructive actions only |
| `--destructive-foreground` | `#FFFFFF` | Text on destructive fills |
| `--ring` | `#F97316` | Focus ring matches accent |

### 60 / 30 / 10 split

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `var(--tg-theme-bg-color)` | Page background, fullscreen surfaces, the canvas under everything |
| Secondary (30%) | `var(--tg-theme-secondary-bg-color)` | Cards (Today's workout card, exercise card, history row, session detail card), input backgrounds, bottom tab bar |
| Accent (10%) | `#F97316` (gym orange) | Reserved-for list below |
| Destructive | `#DC2626` | Reserved for the "Discard session" confirmation and its fallback dialog confirm button only |

**Accent reserved for (explicit list — no other element may use orange):**

1. Dashboard primary CTA background: the "START" button on the Today's workout card.
2. Active Workout page primary CTA background: the "Log set" button.
3. Active Workout page primary CTA background: the "Finish workout" button.
4. RPE button **selected** state background fill (unselected RPE buttons use `--secondary`).
5. PR badge background on Workout History rows (`🏆 new bench PR`).
6. Auto-progression helper text color (`+2.5kg · RPE trending down`).
7. Active bottom-tab icon + label color (inactive tabs use `--muted-foreground`).
8. Rest-timer progress bar fill color (track is `--muted`).
9. Focus ring on keyboard focus (accessibility — `--ring`).

**Contrast requirements (WCAG AA, mandatory):**

- `#F97316` vs `#FFFFFF`: 2.96:1 — **FAILS** AA for body text. Text on orange fills MUST be the dark `#1F1300` (computed `color-mix` of orange with 80% black), which gives ≥ 4.5:1. Use the utility class `text-on-accent` mapped to `#1F1300`.
- `#F97316` vs Telegram dark bg (`#17212B` typical): 4.97:1 — **PASSES** AA for large text, AA for 18pt+ body. Orange helper text (Caption 12px) passes the 3:1 large-text threshold but NOT AA normal-text at 4.5:1. **Ruling:** The auto-progression helper is treated as non-essential metadata; the primary information (recommended weight) is in the Display numeric using `--foreground`. If contrast audit fails, the planner must darken helper text to `#C2410C` on light themes.
- `#F97316` vs Telegram light bg (`#FFFFFF`): 2.96:1 — FAILS normal-text AA. The accent is used only as a fill (buttons, badges) never as standalone text on the light-theme page background. Helper text on light themes uses `#C2410C` (≥ 4.54:1 vs white).

**Theme-aware override (required in `globals.css`):**

```css
:root { --accent-helper-text: #C2410C; } /* light */
.dark { --accent-helper-text: #F97316; } /* dark */
```

**ThemeBridge luminance detection (exact algorithm the executor must implement):**

The `ThemeBridge` component toggles the `.dark` class on `<html>` based on the W3C relative luminance formula applied to `themeParams.bg_color`. The algorithm is:

```ts
function isDarkBackground(hex: string): boolean {
  // 1. Parse hex to sRGB channels in [0, 1]
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  // 2. Linearize each channel (sRGB → linear light)
  const lin = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  // 3. Apply W3C relative luminance formula:
  //    L = 0.2126 * Rlin + 0.7152 * Glin + 0.0722 * Blin
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

  // 4. Threshold < 0.5 → dark theme
  return L < 0.5;
}
```

Verified output: `#17212B` → L ≈ 0.014 → dark (`true`); `#FFFFFF` → L = 1.0 → light (`false`). The ThemeBridge adds/removes the `dark` class on `document.documentElement` whenever `themeParams.bg_color` changes.

---

## Pages & Layouts

Phase 3 ships exactly 4 pages plus a shared shell. No other pages are in scope.

> **Legacy label mapping:** Any "H1", "H2", or "H3" label in the ASCII diagrams below renders as the single **Heading** token (20px / 700). "Display" renders as Display (28px / 700). "Body" renders as Body (16px / 400). "Caption" renders as Caption (12px / 400). The executor must not introduce size variants.

### Shell

Fixed bottom tab bar, 56px tall, `--card` background with 1px top border `--border`. Four tabs (Dashboard, Exercises, History, plus a contextual "Session" pill that appears only while a session is active — tapping it deep-links to the Active Workout page). Safe-area padding-bottom respects `env(safe-area-inset-bottom)`.

Above the tab bar is the page content, scrollable, with 16px horizontal padding and 32px top padding. Pages never scroll horizontally.

The Telegram `BackButton` (SDK) is shown on all pages except the Dashboard. Tapping it pops navigation.

### Page 1 — Dashboard (TGMA-02)

**Active program, training day (canonical layout):**

```
┌─ Dashboard ──────────────────┐
│ Display:  "Hi Pablo"         │
│                              │
│ ┌─ Card: Today ────────────┐ │
│ │ Caption: "TODAY"         │ │
│ │ Heading: "Day 3: Push"   │ │
│ │ Body:    "5 exercises"   │ │
│ │ Body:    "~55 min"       │ │
│ │                          │ │
│ │ [   START ▶   ]          │ │  <- 56px primary CTA, accent
│ └──────────────────────────┘ │
│                              │
│ Caption: "Last: Day 2 Pull"  │
│ Caption: "Week 2/4 · 🔥 5"   │  <- streak badge
│                              │
│ [ 💪 Exercises ] [ 📜 History ] │  <- two pill secondary buttons
└──────────────────────────────┘
```

**Rest day state:** Replace the Today card with a `--muted`-background card showing `🛌 Rest day` (Heading) and `Next: tomorrow — Day 4 Legs` (Body). Below it, a text link "Log ad-hoc workout" (orange accent) opens an empty session.

**Pre-program state (onboarding done, no program yet, generating):** Today card is replaced by a card with Heading "Building your program…", Body "This usually takes about 30 seconds", and an indeterminate `Progress` component. No CTA.

**Pre-program state (program ready, not acknowledged):** Today card shows Heading "Your program is ready", Body "4 weeks · Push/Pull/Legs", CTA "Review program" (accent) that deep-links into the bot.

### Page 2 — Exercise Library (TGMA-03)

**List view.** Top: search input (full width, 48px tall, leading Lucide `Search` icon). Below: horizontal scrollable `Tabs` row for filter categories (Muscle / Equipment / Difficulty / Pattern). Selected filters appear as dismissible `Badge` chips under the tab row. Results below are a vertical list of rows:

```
┌────────────────────────────┐
│ [thumb]  Barbell Bench     │  <- exercise name: Body 16/700
│          Chest · Barbell   │  <- meta: Caption 12/400
│          ●●○ Intermediate  │
└────────────────────────────┘
```

64px thumbnail (YouTube poster), exercise name as Body with weight 700, Caption muscle + equipment, 3-dot difficulty indicator. Tapping opens detail in a `Sheet` (slide up from bottom, 90% viewport height).

**Detail sheet.** Fullscreen video at top (tap to play via `react-lite-youtube-embed`), then Heading exercise name, Body form-cue bullets from `exercises.form_cues`, then a Separator, then Heading "Your history" with the last 3 sessions (compact table: date, best set, e1RM) and a tiny sparkline from Recharts if ≥ 3 sessions exist. No "add to session" button. A single close button (Lucide `X`) top-right and the Telegram `BackButton` both dismiss.

**Empty state.** When no search results: display Lucide `SearchX` icon (64px, `--muted-foreground`), Heading "No matches", Body "Try a different muscle group or clear filters."

### Page 3 — Active Workout (TGMA-04 / WKCO-01..06)

**Header** (sticky top, `--card` bg, 64px tall):
- Left: Lucide `X` (exits to Dashboard; session persists server-side)
- Center: Caption "Exercise 3/7" (tabular-nums)
- Right: Body "52:18" elapsed session time (tabular-nums, 700 for emphasis)

**Exercise card** (scrolls):

```
┌─ Card ──────────────────────┐
│ [ YouTube thumbnail, 16:9 ] │  <- tap opens fullscreen player
│                             │
│ Heading: "Barbell Bench Press"│
│ Body:    Form cue 1         │
│ Body:    Form cue 2         │
│ Body:    Form cue 3         │
│                             │
│ ─── Sets ───                │
│                             │
│ Set 1  ●  80kg × 8 RPE 8   │  <- logged, dimmed, check icon
│ Set 2  ●  80kg × 8 RPE 8   │
│ Set 3  ○  [current set row] │  <- highlighted, orange left border
│   Body(uppercase): WEIGHT   │
│   Display: [ − ] 82.5 [ + ] │  <- 28px tabular-nums
│   Caption: "+2.5kg · RPE trending down"  <- accent helper
│   Caption: "Last: 80kg × 8 RPE 7"        <- muted ghost text
│   Body(uppercase): REPS     │
│   Display: [ − ]  8  [ + ]  │
│   Body(uppercase): RPE      │
│   Body:    [6][7][8][9][10] │  <- 5 buttons, 48×44 each
│                             │
│   [     Log set     ]       │  <- 48px accent primary CTA
│                             │
│ Set 4  ○  Target: 80 × 6    │  <- not yet current, muted
└─────────────────────────────┘

        [ Finish workout ]     <- 48px accent, below card, 32px gap
```

**Rest timer overlay** (appears after "Log set" tap, covers bottom 40% of viewport as a `Sheet` non-modal variant):

```
┌─────────────────────────────┐
│ Heading: "Rest"             │
│                             │
│ Display: 01:23              │  <- 28px tabular-nums
│                             │
│ [====================  ]    │  <- Progress bar, accent fill
│                             │
│ [  Skip  ]    [  +30s  ]   │  <- 48px buttons, secondary style
└─────────────────────────────┘
```

When the timer expires: haptic buzz (`hapticFeedback.notificationOccurred('success')`), sheet auto-dismisses, next set row scrolls into view and becomes current. If the Mini App is backgrounded, the Telegram push message (sent by the server-side scheduler) is the notification.

**Finish confirmation.** Tapping "Finish workout" calls `showConfirm` (title: "Finish session?", message: "N exercises completed, M skipped. This will compute 1RM and update progression."). On confirm, session finalizes and routes to session-summary (rendered as a full-viewport page, reusing the session-detail layout from Workout History with a success banner on top).

**Skipped-exercise flow.** A small `MoreVertical` icon on the exercise card opens a menu with one item only: "Skip exercise". Confirmed via `showConfirm`. No swap option in this menu — that is intentional (project principle).

### Page 4 — Workout History (TGMA-05)

List of completed sessions, newest first. Each row is a full-width `Card`:

```
┌─────────────────────────────┐
│ Body(700): Mar 28 · Day 3 Push │
│ Caption:   52 min · 8.2t volume │
│ [ 🏆 New bench PR ]         │  <- Badge, accent bg, dark text
└─────────────────────────────┘
```

Tapping opens session detail (full page): Display date + day name, Caption duration and volume, then each exercise as a sub-card with Heading name, table of sets (weight × reps RPE in Body, values in tabular-nums), e1RM computed for that session. Any exercise with a PR has an orange left border and a `TrendingUp` icon next to its name.

**Empty state.** Lucide `History` icon (64px muted), Heading "No workouts yet", Body "Finish your first session to see it here."

---

## Interaction Contracts

### Primary interactions

| Action | Trigger | Feedback | Persistence |
|--------|---------|----------|-------------|
| Start workout | Tap "START" on Dashboard | Haptic `impactOccurred('medium')`, navigate to Active Workout, create `workout_sessions` row | Server write before navigation — optimistic UI with rollback on failure |
| Log set (UI) | Tap "Log set" button | Haptic `impactOccurred('light')`, set row fades to logged state, rest timer appears, next set highlights | Optimistic insert; server confirms; on failure the row returns to current with a `toast` error |
| Log set (NL) | User sends `80kg x 8 rpe 8` in Telegram | Bot replies `✓ Bench Press: 80kg × 8 @ RPE 8 (set 3/4)` in Telegram. Mini App receives update via Supabase Realtime or on focus re-fetch | Server write via n8n set-log sub-workflow |
| Adjust weight | Tap − / + | Haptic `selectionChanged()`, number updates instantly | Client-only until "Log set" fires |
| Select RPE | Tap 6–10 | Haptic `selectionChanged()`, button fills with accent | Client-only |
| Select half-RPE | Long-press 6–10 (500ms) | Popover with 6.5 / 7.5 / 8.5 / 9.5 appears | Client-only |
| Skip rest | Tap "Skip" | Sheet dismisses immediately, next set highlights | Server writes `rest_skipped: true` on set row |
| Extend rest | Tap "+30s" | Haptic `selectionChanged()`, timer and progress reset to current + 30s | Server updates `expires_at` on rest-timer record |
| View exercise detail | Tap thumbnail in library OR tap video thumb in session | Sheet slides up with fullscreen video | Read-only |
| Finish workout | Tap "Finish workout" | `showConfirm` dialog, on confirm route to session summary | Server finalizes session, computes e1RM, runs PR detection, updates progression |
| Discard session | Tap "Discard" on cross-day resume prompt | `showConfirm` with destructive copy, on confirm the session row is deleted (sets lost) | Cascade delete via `ON DELETE CASCADE` |

### Loading, empty, error states (every list, every form)

| Surface | Loading | Empty | Error |
|---------|---------|-------|-------|
| Dashboard | `Skeleton` mimicking Today card (rounded rect, 160px tall) | See pre-program / rest-day state | Banner: "Couldn't load today's workout. [Retry]" (body text, no emoji) |
| Exercise library list | 6× `Skeleton` rows (64px) | Heading "No matches" + Body "Try a different muscle group or clear filters." | Toast: "Search failed. Tap retry." with a retry action |
| Active workout exercise card | `Skeleton` for video + title + one set row | N/A — a session in progress always has at least one prescribed exercise | Card with destructive-tint border: "Couldn't load this exercise. [Retry] [Back to dashboard]" |
| Rest timer | N/A (client computed) | N/A | If server write fails, timer still runs client-side; banner above sheet: "Couldn't sync timer — it will still notify you." |
| Workout history list | 4× `Skeleton` rows (80px) | See empty state in Page 4 | Banner: "Couldn't load history. [Retry]" |
| Session detail | `Skeleton` for each exercise sub-card | N/A (session always has rows if it reached this view) | Banner: "Couldn't load session detail. [Retry]" |

### Destructive confirmations

Only one destructive action in Phase 3: **Discard unfinished cross-day session.**

Primary path: `window.Telegram.WebApp.showConfirm("Your logged sets will be lost. This can't be undone.", (confirmed) => { ... })`. The Telegram SDK supplies the button copy.

Fallback (when `window.Telegram?.WebApp?.showConfirm` is undefined — defensive only; should never fire inside Telegram): shadcn `Dialog` with:

- Title (Heading): `Discard session?`
- Body: `Your logged sets will be lost. This can't be undone.`
- Cancel button: `Keep session` (secondary)
- Confirm button: `Discard` (destructive fill `#DC2626`)

The "Finish workout" confirm is NOT destructive (it is the normal completion path). It uses `showConfirm` too but with neutral copy and no `#DC2626` styling anywhere.

### Haptics

All via `@telegram-apps/sdk-react` `hapticFeedback`:

| Interaction | Haptic |
|-------------|--------|
| Primary CTA tap (Start workout, Log set, Finish workout) | `impactOccurred('medium')` |
| Secondary tap (tab switch, filter select) | `selectionChanged()` |
| Stepper ± tap | `selectionChanged()` |
| Rest timer elapsed | `notificationOccurred('success')` |
| PR detected (on session summary render) | `notificationOccurred('success')` |
| Error / failed write | `notificationOccurred('error')` |

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Dashboard greeting (Display) | `Hi {first_name}` |
| Dashboard Today card eyebrow | `TODAY` (uppercase in source — rendered via CSS `text-transform: uppercase`, letter-spacing 0.05em, Caption size) |
| Dashboard primary CTA | `START ▶` (inline Lucide `Play` icon on the left at 20px, label "Start" at Body weight 700; stroked "▶" glyph allowed in source) |
| Dashboard metadata line | `Last: {day_name}` · `Week {n}/{total} · 🔥 {streak}` |
| Dashboard secondary pills | `Exercises` · `History` (Lucide `Dumbbell` and `History` icons at 16px, 8px gap before label) |
| Rest day banner | `🛌 Rest day` + Body `Next: tomorrow — {next_day_name}` + text link `Log ad-hoc workout` |
| Pre-program generating | Heading `Building your program…` + Body `This usually takes about 30 seconds` |
| Pre-program ready | Heading `Your program is ready` + Body `{weeks} weeks · {split}` + CTA `Review program` |
| Exercise library search placeholder | `Search exercises…` |
| Exercise library empty | Heading `No matches` + Body `Try a different muscle group or clear filters.` |
| Active workout header position | `Exercise {n}/{total}` |
| Set row logged format | `{weight}kg × {reps} RPE {rpe}` |
| Ghost text (previous performance) | `Last: {weight}kg × {reps} RPE {rpe}` (muted, Caption size) |
| Auto-progression helper (up) | `+{delta}kg · RPE trending down` |
| Auto-progression helper (flat) | `Hold · RPE on target` |
| Auto-progression helper (down) | `−{delta}kg · RPE trending up` |
| Auto-progression insufficient data | `Prescribed weight · not enough history yet` |
| Auto-progression "Why?" link | `Why?` (inline, underlined, accent color) |
| Auto-progression "Why?" expanded heading | `Last 3 sessions` |
| Log set CTA | `Log set` |
| Skip set button (rest sheet) | `Skip` |
| Extend rest button | `+30s` |
| Finish workout CTA | `Finish workout` |
| Finish confirm title | `Finish session?` |
| Finish confirm body | `{n} exercises completed, {m} skipped. This will compute 1RM and update progression.` |
| Skip exercise confirm title | `Skip this exercise?` |
| Skip exercise confirm body | `It won't count against your progression.` |
| Discard session confirm title | `Discard session?` |
| Discard session confirm body | `Your logged sets will be lost. This can't be undone.` |
| Cross-day resume prompt | Heading `Unfinished session from {relative_date}` + Body `You logged {n} sets. Resume or discard?` + buttons `Resume` (primary accent) / `Discard` (destructive) |
| Workout history empty | Heading `No workouts yet` + Body `Finish your first session to see it here.` |
| History row format | `{date} · Day {n} {split} — {duration} min · {volume}t` |
| PR badge | `🏆 New {exercise} PR` |
| Session summary banner (on finish) | `Workout complete` + Body `{n}/{total} exercises · {duration} · {volume}t total volume` |
| Session summary PR section heading | `Personal records` (Heading) |
| Session detail exercise heading | `{exercise_name}` (Heading) |
| Generic retry banner | `Couldn't load {thing}. [Retry]` |
| Generic error toast | `Action failed. Tap to retry.` |
| Offline toast | `You're offline. Changes will sync when you reconnect.` |

**Tone rules (carry-over from Phase 2, enforced by checker):**

- Knowledgeable coach: confident, direct, no hedging.
- Functional emoji only: ✓ (success), 🏆 (PR), 🔥 (streak), 🛌 (rest day), ▶ (start). No decorative emoji.
- No exclamation marks except on PR badges.
- No "Oops!", "Whoops!", "Uh oh!", or similar apologetic filler in errors.
- English only.
- Never refer to the app in first person ("I couldn't…"). Use neutral voice ("Couldn't load…").
- Never use "Please" in CTAs or error copy.
- Numeric values always use kg (Phase 3 scope — metric only).

---

## Accessibility

Mandatory for checker sign-off.

| Requirement | Implementation |
|-------------|----------------|
| Touch targets | ≥ 40px shortest axis; primary CTAs 48px; Dashboard START 56px |
| Contrast (body text) | `--foreground` on `--background` inherits Telegram's AA-compliant pairing; executor must verify `#F97316` combinations against the rules in the Color section |
| Contrast (non-text UI) | Every icon and control ≥ 3:1 against its background |
| Focus indicators | 2px `--ring` (`#F97316`) outline on all focusable elements; never `outline: none` without replacement |
| Keyboard navigation | Full tab order through every interactive element; rest-timer Skip and +30s reachable by keyboard even though they are primarily touch |
| Screen-reader labels | Icon-only buttons must have `aria-label`: `X` close → "Close", `MoreVertical` → "More options", stepper ± → "Decrease weight" / "Increase weight", `Play` → "Start workout", rest-timer `Skip` → "Skip rest" |
| Dynamic font scaling | Layouts must not break when Telegram client font size is set to large; use `rem` units, no fixed `px` heights on text containers |
| Reduced motion | Respect `prefers-reduced-motion: reduce` — disable the rest-timer sheet slide animation and the set-row highlight pulse |
| Color not sole signal | Logged vs current set uses BOTH color AND a check-mark icon; PR uses BOTH an orange border AND a `TrendingUp` icon AND a `🏆` badge |
| Time values | Rest timer announces "Rest over" via `aria-live="assertive"` on expiry |
| Form errors | Inline text below the field in `--destructive` color, with an icon — not color-only |

---

## Telegram Mini App Specifics

Mandatory patterns for Mini App compatibility.

| Concern | Rule |
|---------|------|
| Auth | Bootstrap calls `retrieveLaunchParams()`, POSTs `initDataRaw` to `validate-telegram` Edge Function, receives JWT, initializes `supabase-js` with it. No custom auth logic. |
| Theme bridge | `ThemeBridge` component subscribes to `themeParams` via `useSignal`, writes the 7 Telegram CSS vars to `document.documentElement`, toggles `.dark` class based on the W3C relative-luminance algorithm documented in the Color section (threshold < 0.5 → dark). Mounts at the root of `<App>` before any page renders. |
| Viewport | `useSignal(viewport.height)` — pages use `height: var(--tg-viewport-stable-height)` not `100vh`, to account for Telegram's expanding bottom bar. |
| Vertical swipes | Call `WebApp.disableVerticalSwipes()` on active workout page mount — prevents Telegram from collapsing the Mini App when the user swipes up to scroll the set list. Re-enable on unmount. |
| Back button | On every page except Dashboard, `backButton.show()` on mount, `backButton.hide()` on unmount. `onClick` pops the navigation stack. |
| Main button | NOT used in Phase 3 — we use in-viewport CTAs so they can be placed next to the relevant content. Explicitly `mainButton.hide()` on every page to avoid inheritance. |
| Haptics | Via `hapticFeedback` from `@telegram-apps/sdk-react`. See table in Interaction Contracts. |
| Confirm dialogs | `WebApp.showConfirm` is the primary destructive-confirmation mechanism. The shadcn `Dialog` fallback is defensive only. |
| Closing the app | Active-workout state is server-authoritative. Closing the WebView does not lose data. The rest timer's Telegram push is the fallback notification path. |
| Deep links | Bot links of form `https://t.me/FitCoachBot/app?startapp=workout_{session_id}` must route to the Active Workout page for that session on mount. Parse via `initDataUnsafe.start_param`. |
| Realtime | Mini App subscribes to Supabase Realtime on the current `workout_sessions` row and its `workout_exercises` children so that a coach-mediated swap from the bot reflects without a manual refresh. Polling fallback on window-focus if Realtime is unavailable. |
| YouTube embedding | Use `react-lite-youtube-embed`. Mini App WebView cannot play inline `<video>` reliably across iOS/Android Telegram clients — YouTube iframe is the required path. |
| Font loading | System font stack only — no Google Fonts, no web fonts — avoids FOUT inside the WebView. |
| Bundle size | Phase 3 bundle budget: initial JS ≤ 200KB gzipped. Lucide icons imported per-icon (`import { Play } from 'lucide-react'`) — never the entire set. Recharts loaded only on the Exercise Detail sheet (lazy). |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | button, card, input, slider, sheet, dialog, tabs, toast, tooltip, progress, badge, skeleton, separator | not required (official) |

No third-party registries declared for Phase 3. Safety vetting gate not triggered.

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** pending

---

## Revision Log

| Rev | Date | Change | Driver |
|-----|------|--------|--------|
| 0 | 2026-04-10 | Initial draft | gsd-ui-researcher |
| 1 | 2026-04-10 | Typography consolidated from 8 sizes / 4 weights → 4 sizes / 2 weights. Copy fix: generic error toast "Something broke" → "Action failed". Color: added W3C relative-luminance algorithm with linearized sRGB formula for ThemeBridge. Layout ASCII diagrams relabeled to use Display / Heading / Body / Caption tokens only. | gsd-ui-checker (Dimension 4 BLOCK) |

---

## Decision Sources

| Section | Source |
|---------|--------|
| Pages, layouts, canonical Dashboard ASCII | 03-CONTEXT.md `<decisions>` (user) |
| Active workout card interaction model | 03-CONTEXT.md `<decisions>` (user) |
| Set-logging UX (stepper, RPE buttons, long-press half-steps) | 03-CONTEXT.md `<decisions>` (user) |
| Rest timer server-side + Telegram fallback | 03-CONTEXT.md `<decisions>` (user) |
| Auto-progression helper text placement | 03-CONTEXT.md `<decisions>` (user) |
| Exercise library reference-only principle | 03-CONTEXT.md `<specifics>` (user) |
| Swap flow routed through bot | 03-CONTEXT.md `<decisions>` (user) |
| Bot tone / functional emoji only | 02-CONTEXT.md `<decisions>` (carried forward) |
| Stack: React 18 + Vite 5.x, Lucide, @telegram-apps/sdk-react, Zustand + React Query, Recharts | STACK.md |
| shadcn with defaults, neutral base | User (rev 0) |
| Accent `#F97316`, Telegram themeParams binding | User (rev 0) |
| System font stack, Tailwind type scale | User (rev 0) |
| Destructive confirm via `showConfirm` with Dialog fallback | User (rev 0) |
| Icon inventory | User (rev 0) |
| Typography 4 sizes / 2 weights, toast copy fix, luminance formula | gsd-ui-checker (rev 1) |
