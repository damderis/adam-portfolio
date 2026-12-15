# 3D intro: build plan

Visiting `/` opens on a 3D scene of Adam's avatar instead of going straight to the book. Visitors can spin the avatar, then choose **Enter the rooms** or **Read the book**, and an animated transition takes them there. This builds on the rooms work in `docs/3d-rooms-plan.md` and reuses its avatar.

Since the rooms build, Claude changed three things in `src/scripts/rooms/`: each room has a `view` yaw the camera turns to on arrival, the "Lobby" signs on the south doorways hide while the avatar is in the lobby, and the camera height went from 10.5 to 9. Keep them.

Everything below is decided. Build it as written; if something is impossible, stop and say why instead of redesigning.

## Constraints

- Same as the rooms plan: work only in this worktree, no commits, pushes or deploys, no new dependencies, no runtime network assets, content only from existing data, no new `!important` in `global.css`.
- The book page at `/` must keep working exactly as now for search engines, no-JS visitors, no-WebGL browsers and deep links. The intro is an overlay on top of it, never a replacement.
- Load three.js on `/` only when the intro is actually shown (dynamic `import()`), so visitors who skip or deep-link don't download it.

## When the intro shows

On `/` only, on every page load, unless any of these is true:

- the URL has a hash (deep links like `/#page-bokkeh` from case-study back links, `/#about`, `/#journey`);
- the URL has `?no-intro` (used by the existing browser checks and by "Skip intro" history);
- JavaScript is off;
- WebGL2 is unavailable (`canvas.getContext('webgl2')` returns null or the renderer throws).

To avoid the book flashing before the intro, an inline script in `<head>` (in `Base.astro`, only on `/`) sets `document.documentElement.dataset.intro = 'on'` when there is no hash and no `no-intro`. CSS then shows the overlay's paper background immediately. If WebGL turns out to be unavailable, the module removes the attribute and the book is shown as normal.

While the intro is shown, the book underneath is `inert` and the book script does not run its own cover intro (the first-visit cover that auto-opens after 1400 ms). It builds the book on the contents spread instead, ready for the hand-off.

## The scene

A calm, warm stage in the site's palette (same tokens and lighting as the rooms; dark theme supported the same way).

- **Stage:** a low round platform (radius about 2.2, paper colour with an edge ring) with the avatar in the middle, facing the camera.
- **House:** to the avatar's left and behind, a small house facade: two walls, a pitched roof, a navy door with a gold handle and a small sign over it, "The rooms". The door is a separate mesh hinged on one side so it can swing open.
- **Lectern:** to the avatar's right and behind, a wooden lectern holding a closed book. The book is a box with a navy cover (`#22405a`), cream page block, and a canvas texture on the cover matching the site's cover: "Adam’s" / "workbook." in gold foil (`#c3a96a`), serif. The front cover is a separate hinged mesh so it can open.
- **Camera:** in front, slightly above chest height, framing the avatar and both props. A gentle idle: the avatar breathes (the existing idle bob); no auto-rotation.

## HTML over the scene

- Top left: "Adam Idris." wordmark. Bottom centre, stacked on phones: the name "Adam Idris" (Georgia) and "Full-stack developer · Johor, Malaysia", then two buttons, **Enter the rooms** and **Read the book**, styled like the site's `.button-link` (the book button filled). Below them a small **Skip intro** text link.
- A hint near the avatar for the first few seconds: "Drag to spin me around".
- The overlay is a `section` with `aria-label="Welcome"`; focus moves to the first button when it appears. Esc = Skip intro.
- One `h1` on the page stays the book's; the intro's name is not a heading.

## Interaction

- **Spin:** dragging horizontally (mouse or one finger) rotates the avatar around the Y axis, with a little inertia after release. The Left and Right arrow keys rotate it while the canvas or a button has focus. Rotation only, never position.
- **Skip intro:** fades the overlay out over 250 ms, removes it, un-inerts the book and focuses the book's contents (desktop) or the page top (phones). Uses `history.replaceState` to add nothing to history.

## Transitions

Use a tiny local timeline helper (sequenced tweens with easing, driven by the render loop). No new library. Each sequence disables both buttons while it runs.

**Enter the rooms** (about 2.8 s):

1. The avatar turns to face the house door (0.35 s, ease out).
2. It walks to the doorstep using the existing walk cycle (`avatar.update` with real per-frame movement), about 1.4 s.
3. The door swings open (0.5 s), starting as the avatar arrives.
4. The camera dollies after the avatar toward and into the doorway (1.0 s, ease in), overlapping step 3.
5. The overlay fades to the paper colour (0.3 s), then `location.href = '/rooms/#lobby'`.

On `/rooms/`, add a 400 ms fade-in from the paper colour when the page loads (CSS only, skipped with reduced motion), so the hand-off feels continuous.

**Read the book** (about 3.2 s):

1. The avatar turns to the lectern (0.35 s) and walks to it (about 1.2 s).
2. The book lifts off the lectern into the avatar's hands, in front of its chest (0.5 s).
3. The front cover swings open to show cream pages (0.6 s).
4. The camera zooms toward the open book until the pages fill the viewport (0.9 s, ease in).
5. The overlay crossfades out (0.4 s), revealing the real book underneath, already on the contents spread (desktop) or the page top (phones). Focus moves to the contents heading (desktop) or the first heading (phones). Remove the overlay and dispose of the renderer.

**Reduced motion** (`prefers-reduced-motion: reduce`): no spin inertia, no walks or zooms. Both buttons do a 200 ms fade and go straight to their destination.

## Files

| Path | What |
| --- | --- |
| `src/components/Intro.astro` | Overlay markup, its styles (scoped), and a module script that decides whether to start and dynamically imports the scene. Included only by `src/pages/index.astro`. |
| `src/scripts/intro/scene.ts` | Stage, house, lectern and book, camera, render loop, spin, the two sequences, timeline helper. Reuse `createAvatar` from `src/scripts/rooms/avatar.ts` unchanged (add an optional parameter only if you need hand placement for the book). |
| `src/layouts/Base.astro` | The head inline script described above, only when the page is `/`. |
| `src/pages/index.astro` | Include `<Intro />`. In the book script: when `data-intro="on"`, build the book on the contents spread without the cover auto-open, and listen for an `intro-done` event to focus the contents. |
| `src/styles/rooms.css` | The arrival fade-in. |
| `scripts/browser-check.mjs` | Load `/` as `/?no-intro` wherever it loads the homepage without a hash, so its existing assertions (including the cover intro) keep testing the book. Change nothing else. |
| `scripts/intro-check.mjs` | New checks (below). Add `"check:intro": "node scripts/intro-check.mjs"` to `package.json`. |

## Debug hook for tests

On `/` while the intro is shown:

```js
window.__intro = {
  ready: true,              // after the first frame
  rotation: () => 0,        // avatar Y rotation in radians
  state: () => 'idle',      // 'idle' | 'rooms' | 'book' | 'done'
};
```

## Checks (`scripts/intro-check.mjs`)

Same Playwright and Chromium setup as the other checks, against `VERIFY_URL` (default `http://127.0.0.1:4400`).

1. 1440×900, `/`: the overlay is visible, `__intro.ready` becomes true, the canvas is not blank, no console or page errors, focus is on a button.
2. Dragging across the canvas changes `__intro.rotation()`; the arrow keys change it too.
3. **Read the book**: within 5 s the overlay is gone, the book is not inert, and the book's current tab is the contents (`.book-tabs a[aria-current]` has `data-tab="work"`).
4. **Enter the rooms** (fresh load): within 5 s the URL is `/rooms/#lobby` and `__rooms.ready` becomes true.
5. **Skip intro** and Esc each remove the overlay within 1 s.
6. `/#page-bokkeh` and `/?no-intro` show no overlay and do not request three.js (check the network log for the rooms/intro chunk).
7. No WebGL (an init script makes `getContext('webgl2')` return null): no overlay, the book works.
8. 390×844 with touch: the overlay renders, there is no horizontal scroll, both buttons are visible without scrolling, and **Read the book** reveals the page top.
9. Reduced motion: both buttons reach their destination within 1 s.

## Done means

- `npm run build` passes.
- With the built site served on port 4400 (never 4321): `verify`, `check:browser`, `check:rooms` and `check:intro` all pass with `VERIFY_URL=http://127.0.0.1:4400`. The existing checks must pass with only the `?no-intro` change.
- A short report: files added and changed, the size of what `/` downloads with and without the intro (gzipped), how each check went, and anything you could not do.
