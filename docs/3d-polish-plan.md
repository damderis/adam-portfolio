# 3D polish: socials, Exit, music, view angle, tap to read

Five changes to the 3D intro (`src/components/Intro.astro`, `src/scripts/intro/`) and the rooms (`src/pages/rooms.astro`, `src/scripts/rooms/`). Everything is decided; build it as written. Same rules as the earlier plans: no commits, pushes or deploys, no new dependencies, no runtime network assets, no new `!important` in `global.css`.

The owner is testing the current build on port 4400. Run your own preview and checks on **port 4401** (`npx astro preview --host 127.0.0.1 --port 4401`, `VERIFY_URL=http://127.0.0.1:4401`). Never touch 4400 or 4321.

## 1. Socials

- Intro: a row of round icon links in the top-right corner, the same size and style as the site header's round buttons (44 px, `1px solid var(--line)` circle): GitHub (`bi-github`) and LinkedIn (`bi-linkedin`), using the `GitHub` and `LinkedIn` entries of `profiles` in `src/data/skills.js` for the URLs. Each opens in a new tab with `rel="noopener noreferrer"`, an `aria-label` ("GitHub", "LinkedIn") and a `title`. On phones they stay top right, beside the wordmark row.
- Rooms: the same two icon links in the HUD top bar, before the theme toggle.
- They hide during a transition (the intro's `[data-moving]` state already hides its HUD).

## 2. Exit

- Rooms HUD: the "Classic view" text link becomes **Exit** (`href="/"`), with `bi-box-arrow-left` before the word (already in `src/assets/icons`).
- Contact room: the third exhibit's title "Back to the classic view" becomes **Exit**, and its link label "Classic view" becomes "Exit"; it still goes to `/`. The arch sign shows "Exit".
- Leave the no-WebGL / no-JS fallback's "Classic view" link as it is (there it really is the classic view).
- `/` now opens the 3D intro, so Exit lands there.

## 3. Music

A calm generated ambient track, made with the Web Audio API, so there is no audio file.

New module `src/scripts/music.ts`, used by both the intro and the rooms:

```ts
export function createMusic(): { start(): void; stop(): void; playing(): boolean };
```

Sound design:

- `AudioContext` created on the first `start()` (a user gesture). Master gain 0.12, fading in over 2 s and out over 0.6 s on `stop()`.
- A four-chord loop, 8 s per chord, warm and slow: Dmaj7 (D3 F#3 A3 C#4), Bm7 (B2 D3 F#3 A3), Gmaj7 (G2 B2 D3 F#3), A6 (A2 C#3 E3 F#3).
- Pad: each chord note is two oscillators (one sine, one triangle detuned by +6 cents) into a low-pass filter at 900 Hz; attack 2 s, release 3 s, overlapping the next chord.
- Plucks: on each eighth note at 60 BPM, with probability 0.3, a short note from D major pentatonic (D4 E4 F#4 A4 B4 D5): sine with a 10 ms attack and 1.2 s exponential decay, peak gain 0.25 of the pad, through a feedback delay (0.375 s, feedback 0.3).
- A small reverb: a `ConvolverNode` with a generated 2.5 s decaying-noise impulse, 30 % wet.
- Scheduling: a look-ahead scheduler (a `setInterval` every 200 ms schedules events up to 1 s ahead on the audio clock), so it never drifts or stutters.
- When the tab is hidden, suspend the context; resume when it is visible again and the music is on.
- `stop()` fades out, then suspends the context (keep it for the next `start()`).

Toggle:

- A round icon button next to the socials on the intro and in the rooms HUD: `bi-music-note-beamed` when off, `bi-volume-up` when on (both icons are already in `src/assets/icons`). `aria-label="Music"`, `aria-pressed` reflecting the state, `title` "Music on" / "Music off".
- Off by default. The choice is saved in `localStorage` as `music` = `on` / `off` (wrapped in try/catch). If saved as `on`, the music starts at the visitor's first click, tap or key press on the page (browsers block autoplay), not on load.
- The preference carries across pages: going from the intro to the rooms, the rooms page starts the music at the first interaction if it is on.
- With `prefers-reduced-motion`, the music still works; it is sound, not motion.

## 4. View angle on the X axis

Intro:

- Horizontal drag still spins the avatar around Y (unchanged). Vertical drag now tilts the camera's orbit around the avatar on the X axis, as if the camera walks up and down an arc around him: from 4° below the current eye height to 40° above it, clamped. Use the larger of the two drag components for each drag so a mostly-horizontal drag only spins and a mostly-vertical drag only tilts (decide on the first 6 px of movement).
- The Up and Down arrow keys tilt by 6° per press when the canvas or a button has focus.
- The framing above the text (`setViewOffset`) still applies, and the transitions start from wherever the camera currently is (update `eye` from the pitch, so `frame()` still lerps from it to `endEye`).
- Expose `pitch: () => radians` on `window.__intro`.

Rooms:

- Vertical drag changes the camera pitch; horizontal drag still turns the yaw. Decide the axis from the first 6 px, as above.
- Pitch range: from 28° (lower, looking across the room) to 72° (nearly top-down) above the horizontal. The default is the current camera angle. The camera distance from the avatar stays as it is now; only the angle changes.
- Page Up and Page Down tilt by 6° per press when focus is not in the panel or menu.
- A tap (under 6 px of movement) still walks to the floor point.
- Expose `pitch: () => radians` on `window.__rooms`.

## 5. Tap an exhibit to read it

The owner tapped an exhibit and nothing opened: today a tap on the 3D scene only walks to that floor point, and reading needs E or the small "Press E or tap to read" button. Make the exhibit itself the target:

- On a tap or click (under 6 px of movement), raycast against each exhibit's meshes (the frame, picture, bench, alcove, sign and its floor ring) before the floor. Hitting an exhibit in the current room or the room it is in walks the avatar to that exhibit's ring (through the doorways, like the room menu's routing), then opens its panel on arrival. If the avatar is already within reach of it, open the panel immediately.
- While the pointer is over an exhibit on desktop, show the `pointer` cursor.
- Keep the "Press E or tap to read" button and the E/Enter keys as they are.
- Floor taps that miss every exhibit still walk to the floor point.

## Checks

Extend `scripts/intro-check.mjs` and `scripts/rooms-check.mjs`:

- Intro: the GitHub and LinkedIn links exist with the URLs from `profiles`; a vertical drag changes `__intro.pitch()` and leaves `__intro.rotation()` unchanged; a horizontal drag changes rotation and not pitch; the music button toggles `aria-pressed` and, when on, an audio context is running (expose `window.__music = { playing: () => boolean }` from the module).
- Rooms: the HUD has an "Exit" link to `/` and no "Classic view" link (outside the fallback); the contact room's third exhibit is titled "Exit"; a vertical drag changes `__rooms.pitch()` and stays within 28°–72°; Page Up/Down change it; the music button toggles; in the project gallery, tapping (touch) and clicking (mouse) the Bokkeh frame opens its panel within 4 s, with the link to `/work/bokkeh/`, including from the far side of the room; the "Press E or tap to read" button opens it too when tapped.
- Everything that passed before must still pass.

## Done means

- `npm run build` passes.
- On port 4401: `verify`, `check:browser`, `check:rooms` and `check:intro` all pass.
- A short report: what changed, how each check went, anything you could not do.
