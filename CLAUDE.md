# Yalla — working notes for Claude

A Hebrew root (shoresh) trainer: Vite + React 19 + TypeScript + zustand. The user is Jonah.
Read `README.md` first; this file is the part that isn't obvious from the code.

## Commands

```bash
npm run dev            # http://localhost:5173 (the .claude/launch.json entry is `yalla-dev`)
npm test               # vitest, node env, src/**/*.test.ts — must stay green
npm run lint && npx tsc -p tsconfig.app.json --noEmit
npm run build          # PWA → dist/
npm run build:artifact # single-file dist/yalla.html; fails on purpose if Firebase leaks in
firebase deploy --only hosting,firestore:rules   # targets `app` (yalla-677b9) + `roots` (yalla-roots)
firebase deploy --only functions                 # push reminders (Blaze plan; secret VAPID_PRIVATE_KEY)
cd functions && npm test                         # the reminder function's own vitest suite
```

A combined `firebase deploy --only functions,hosting,…` does **not** release hosting when the
functions part fails (it uploads, then skips the release). After any failed functions deploy,
re-run `--only hosting` and confirm the live `assets/index-*.js` matches `dist/`. Forcing the
Cloud Scheduler job (`…:run`) can lag minutes and carries the *next* slot's `scheduleTime`,
which is what `remind` judges due-ness by — test by aiming a probe at a real upcoming slot.

Ship = commit on `main` + deploy. Both live URLs serve the same build:
https://yalla-roots.web.app (canonical, `CANONICAL_HOST` in `src/lib/site.ts`) and
https://yalla-677b9.web.app (legacy: `shouldMove` sends people to the canonical host when the
device has no progress or syncs to an account; otherwise Home shows a move banner).

## Non-negotiables

- **Both build targets matter.** The artifact build must be offline-complete: no Google Fonts
  links, no network fonts, no Firebase. `cloud-loader.ts` folds the cloud module out via the
  `__ARTIFACT__` define; keep every Firebase import inside `src/lib/cloud.ts`.
- **Unit ids are stable forever** (`speech-1`). Grow a section by appending serials in
  `src/data/course.ts`; add a theme by appending a `SectionDef` (never reorder — path position
  is what unlocks the next unit for existing users). Saved progress refers to unit ids.
- **Root bank rules** are enforced by `src/data/roots.test.ts`: 5–10 roots per unit, unique
  `r` (digit suffix = homograph with a different `short` and a `note`), nikud on every word,
  no vocalized word under two roots anywhere, unique `short`/gloss within a unit, `short`
  ≤16 chars and one sense. Counts in the README prose go stale — update them with a batch.
- **Pure logic in `src/lib`, tested.** Rewards (`rewards.ts`), sync decisions
  (`storage.ts`: `mergeProgress`, `reconcileSignIn`, `applyIncoming`), SRS, lessons and
  placement are all pure functions with vitest coverage. Stores are thin wrappers.
- **Design tokens** live in `src/styles/tokens.css`; all component CSS is in
  `src/styles/global.css`, sectioned by view. The look is "Yalla Mobile": cream ground,
  clay cards with a hard drop shadow (`--drop`), plum / coral / gold, chunky radii, Assistant
  (UI) + Frank Ruhl Libre (Hebrew). No borders, no blurred shadows. Dark mode is the same
  language on a deep plum ground — keep both palettes in tokens.css.

## How progress and sync work

- `Progress` (`src/types.ts`) is one JSON record in `localStorage` (`yalla.v3`), normalized on
  load by `normalize()`. Every mutation goes through `persist()` in `src/store/progress.ts`,
  which saves locally and debounces a push to the attached `RemoteBackend`.
- Web build: Google sign-in (Firebase Auth) + one Firestore doc `users/{uid}` =
  `{ v, updatedAt, resetAt, json }`. On sign-in `reconcileSignIn` merges for a never-synced
  device or the same uid, replaces for a different uid, and never uploads another person's
  local record. `resetAt` is an epoch: a reset wins wholesale on merge. Snapshot updates merge
  in but never push back. Signing in counts as onboarding. If the account record can't be
  loaded at sign-in (offline), the device stays local-only (`pulled: false`) and `resync()`
  re-attaches on `online` / foreground — never upload over an unknown record.
- Artifact build: the same merge against the Claude artifact DB (`connectRemote`).
- Firebase project `yalla-677b9`; public config in `src/lib/firebase-config.ts`. `authDomain`
  is the page's own origin on the hosts in `FIRST_PARTY_AUTH_HOSTS` (first-party sign-in, the
  only way redirect sign-in works on iPhones / installed PWAs); a host goes in that list only
  after `https://<host>/__/auth/handler` is an authorized redirect URI on the OAuth client in
  Google Cloud Credentials. Phones sign in by redirect, desktops by popup. Rules in
  `firestore.rules`.

## Rewards

Gems: 15 + 3×correct (+20 perfect) per lesson/practice/daily; +50 unit chest (once, `chestAt`);
+50 section chest (once, only if no unit in the section was placed); +40 for the first
placement; a speed round pays 15 only if the timer ran out + 3×min(right, 20), never perfect.
Eighteen seals with ASCII ids in `SEALS`. All settled by `applySessionEnd` at
session end — never sprinkle rewards into `recordAnswer`. Non-session actions (quests, bags,
shop, collect, stories) call `awardSeals`, never `settle` (settle would pay chests silently).

## Economy (v1.0) — spending must survive a max-merge

- `p.gems` is **lifetime earned** and only goes up (merge = max). Spending is the
  `p.purchases` ledger (unique id → `{at, item, cost}`, union-merged); balance =
  `gemBalance(p)` in `src/lib/shop.ts`. Never decrement `gems`. Prizes that must not duplicate
  on merge use a deterministic purchase id (the bag id).
- Shekels (the Shuk, `src/lib/shuk.ts`): `shuk.earned` lifetime (max), stall `levels` and
  `perks` (max per key); balance = earned − deterministic cost of levels/perks (`shekels()`).
  Income = fresh (memorized, not due) roots × level multiplier; due roots wilt. Offline
  accrual since `lastCollect`, capped by the storage perk; `rush` multiplies the overlap.
- Streak freezes: owned = freezes in purchases − `frozenDays` marked "freeze"; repairs mark
  days "repair". `touchStreak`/`streakAlive` bridge frozen days; show `visibleStreak(p)`.
- Deterministic randomness (`src/lib/rng.ts` `seeded`) for anything two devices must agree
  on: daily quests, bag prizes, league rivals, root of the day.
- Daily housekeeping is `useProgress().tick()` (App mount + foreground): freezes, league
  settling, root of the day, starting the Shuk clock.

## UI conventions (v0.7)

- Never call `confirm()`/`alert()`: use `useUi.getState().confirm({ title, body, actions })`
  (resolves to the tapped action's value, null on Escape/backdrop). `ConfirmSheet` is mounted on
  both App branches (Play and the shell).
- Hebrew text goes through `<Heb>` (adds `lang="he"`); root glyph divs carry `lang="he"`.
- View headers: `.view-h` with `div.actions` holding `<HeaderGear />` (Home has its own gear).
- Tricky roots (`isTricky`, `trickyRoots`, `trickyQueue` in `srs.ts`) and session milestones
  (`crossings`) are pure and tested; `Plan` = `{ kind: "practice", focus?: "tricky" }`.
- Back / Escape close the top layer; layers come from `layerStack` in `src/lib/history.ts`;
  never call `history.*` outside `src/store/nav.ts`. Session exits go through `session.quit()`
  (running) and `session.leave()` (summary); tools leave via `ui.leaveTool()`.
- Question modes: rootMeaning, meaningRoot, wordRoot, buildWord (root + form → word), cloze (sentence
  blank), typeRoot, typeWord (dictation), hearWord, whichBinyan, guessWord; binyan lessons only:
  verbMeaning, spotBinyan. No odd-one-out (removed v0.8). `makeQuestion(…, fixed?)` pins the word.
  Example sentences live in `src/data/sentences/*.ts` keyed by the exact vocalized word;
  `src/data/sentences.test.ts` enforces the rules, including grammar guards: the key is the bank's
  form (3ms past verb / m.sg. adjective), so no such key after a pronoun or pointed plural noun of
  another gender/number (`SINGULAR_HEAD` names the right exceptions), the English opens with the
  Hebrew's pronoun, and a prefix glued to the key keeps the key's pointing right — never drop a
  dagesh to force a verbatim match; rewrite the sentence. Cloze tiles never offer a family word of
  the same kind as the key (it could fit too). All 1,012 were audited by hand for agreement
  (v1.1); a verb glossed "she"/"they" must have that shape (`roots.test.ts`). Conjugation is
  generated by rule (`src/lib/conjugate.ts`, strong roots only) — never stored.
- Typing: `KEY_ROWS` is the standard Israeli layout left to right with final letters (a test ties
  it to `QWERTY`); the `.kb` renders `dir="ltr"`. Answers keep final letters; compare with
  `sameLetters` (final = medial). Filling the last slot doesn't submit — check / Enter does.
  Dictation asks only single words (`typeWords`, ≤ `TYPE_MAX` letters).
- Binyan lessons: `Plan { kind: "binyan", binyan }` (`src/lib/binyan.ts`): 5 verbs met
  (verbMeaning), then used (spotBinyan / cloze / buildWord). `planRules().rootSrs` is false: they
  write word memory, XP, streak and gems but never a root's schedule, and log mistakes only for
  roots already seen. The binyan page is a `PAGE_VIEWS` entry (`ui.openBinyan`,
  `startBinyanLesson`); its summary returns there (`summaryExit`). Teaching content (spot, forms,
  uses) is in `src/data/binyanim.ts`.
- Feedback sheet: verdict pinned on top, Next pinned below, details scroll between. Never
  `autoFocus` inside a scroller (it scrolls the verdict away) — use `useFocusNoScroll`. English
  text with Hebrew words in it goes through `<Mixed text>` (each Hebrew word bidi-isolated).
- Sounds via `playCue`/`buzz` in `src/lib/sound.ts`, always gated on `settings.sounds`. Speech keeps
  nikud (`speak()` strips cantillation only).
- The daily plan is a session chain: `session.startChain(dailyPlan(...))`, `nextInChain()`.
- Content flags live in `Progress.flags` (tombstoned on clear); text export via `flagsToText`.
- Tap targets are 44px (hit expanders via `::after` on small controls); focus ring = `--ring`.
- Six tabs (`SHELL_VIEWS`: home, path, shuk, bank, patterns, progress). Full-screen pages
  without a unit (`PAGE_VIEWS`: story, listen, notebook, league, binyan, phrases, cards) open with
  `ui.openPage(v)` and return to the tab they came from via `leaveTool()`.
- Everyday phrases (v1.2) live in `src/data/phrases.ts`: row n is `ph-n` (append only; `rank` can
  override position), English-only `note`, feminine form in `fem`/`femTo`, root tags as exact
  substrings; `src/data/phrases.test.ts` enforces it. Jonah wants them taught *in lessons*, not as
  flashcards: lessons in the first `PHRASE_LESSON_UNITS` (13, the first six themes) give 4 of 16
  slots to 2 phrases (`src/lib/phraseLesson.ts`: `lessonPhrases`, `weavePhrases`). A phrase slot's
  `slots` entry is a stand-in root (`phraseRoot`, id `ph-NNN`); `Session.phraseAt` / `Question.phrase`
  mark it, and `answer()` then records XP/day via `recordAnswer(…, srs=false)` plus `recordWord`,
  never root state, `missed` or the mistake notebook. Wrong options must never be right:
  `mayOverlap` (same topic or a shared content word) excludes them; a test checks every phrase.
- Root flashcards: Roots tab → a root → Flashcards (`ui.openCards({kind:"root", root})`, the `cards`
  page) decks that root's words; Know / Again write word memory only. `SwipeDeck` is shared with
  the unit flashcards. The all-roots deck is the same page with `{kind:"all", scope?}`
  (`src/views/RootCards.tsx`; pool/draw in `rootPool`/`rootDeck`, `src/lib/cards.ts`): a picker
  (status chip, theme, size, face) then root cards. It writes nothing to progress — Jonah wanted
  it as a separate learning mode, so it must never mark unmet roots seen or move a schedule.
- Stories live in `src/data/stories/{a,b,c}.ts` (ids `st-a01`… stable forever); tags are exact
  substrings of the line → root id; `src/data/stories.test.ts` enforces it. A story unlocks
  when every tagged root has been seen.
- Legal pages: `privacy.html` / `terms.html` at the repo root are static Vite entries (web build
  only) styled by `src/styles/legal.css` on the app's tokens and fonts; served at `/privacy` and
  `/terms` (rewrites in `firebase.json`, a Workbox `navigateFallbackDenylist` entry). They state
  what the code does, so a change to what is stored, synced or sent (a new Firestore doc, a third
  party, analytics) must update them and their "Last updated" date. In-app links live in
  `src/components/Legal.tsx` and are hidden under `__ARTIFACT__`. `public/og-image.png` comes
  from `node scripts/og-image.mjs`.
- Push reminders: `functions/` (scheduled `remind`, web-push, secret `VAPID_PRIVATE_KEY`),
  `public/push-sw.js` imported into the Workbox SW; subscriptions in Firestore `push/{uid}`.

## Verifying UI changes

The in-app browser pane is often hidden (screenshots come back blank). A reliable
alternative: headless Chrome over CDP against the dev server at 402×874 — see the
`shots-*.mjs` pattern (spawn Chrome with `--remote-debugging-port`, `Page.captureScreenshot`).
Seed state through `localStorage.setItem('yalla.v3', …)` and reload.
