# 3D rooms: build plan

A walkable 3D version of the portfolio at `/rooms/`. Each room is one section of Adam's resume. Visitors steer an avatar of Adam between rooms and walk up to exhibits to read them. The book homepage at `/` stays as the fast, accessible version; `/rooms/` is an extra mode.

Everything below is decided. Build it as written; if something here is impossible, stop and say why instead of redesigning.

## Constraints

- Work only in this worktree. Do not commit, push or deploy.
- One new dependency is already installed: `three@0.187.0`. Add no others.
- No external network assets at runtime: no CDN scripts, fonts, models or textures. Build all geometry in code; textures come only from images already in `src/assets/images` (through `astro:assets`).
- Content comes only from the existing data files listed below, plus the one new data file in this plan. Do not write new claims about Adam.
- Do not change existing pages except the entry points listed under "Entry points".
- `scripts/verify.mjs` asserts exactly 5 `!important` in `src/styles/global.css`. Add none. Put the rooms styles in a stylesheet used only by the rooms page.
- Keep code plain and readable: TypeScript in `<script>` modules (Astro/Vite bundles them), short comments that explain why.

## Files

| Path | What |
| --- | --- |
| `src/pages/rooms.astro` | The page. A full-viewport canvas, the HUD, the room menu, the detail panel and a no-JS fallback. Reads the data files in its frontmatter and passes one JSON blob to the client in `<script type="application/json" id="rooms-data">`. |
| `src/scripts/rooms/main.ts` | Entry: renderer, loop, resize, visibility pause, debug hook. |
| `src/scripts/rooms/world.ts` | Builds the rooms, doors, walls (with collision boxes) and exhibits from the data. |
| `src/scripts/rooms/avatar.ts` | Builds and animates the avatar. |
| `src/scripts/rooms/controls.ts` | Keyboard, tap/click-to-walk, camera drag, collision. |
| `src/scripts/rooms/ui.ts` | HUD, room menu, detail panel, hash routing. |
| `src/styles/rooms.css` | Styles for the rooms page only. |
| `src/data/credentials.js` | New: Adam's six Microsoft certifications (list below). |
| `scripts/rooms-check.mjs` | Playwright checks for the rooms page (see "Checks"). Add `"check:rooms": "node scripts/rooms-check.mjs"` to `package.json`. |

Split differently if it reads better, but keep it to a handful of files.

## Rooms

A hub with five rooms off it. The lobby is in the middle; each room connects to the lobby through a wide open doorway (no doors to open). Rooms are about 12 m × 12 m, walls 3 m high with no ceiling (the camera looks down at about 45°), so a visitor can always see where they are.

Each room has a large sign over its doorway (lobby side) with its name, drawn with a canvas texture.

| Room | Resume section | Content and source |
| --- | --- | --- |
| Lobby | Professional summary | Spawn point. A welcome sign: "Adam Idris · Full-stack developer · Johor, Malaysia". One exhibit: the intro (lede and the three facts from the homepage intro: Building, Day job, Toolkit). A short floor hint: "WASD or arrows to walk · click the floor to walk there". |
| Skills workshop | Technical skills | One workbench per group in `skills` from `src/data/skills.js` (4 groups), plus one for each `strengths` group (2). Each bench shows its chips as small labelled tiles. Exhibit panel lists the group's items. |
| Experience hall | Experience | One alcove per entry in `journey` from `src/data/journey.js` that is a job: the freelance entry (Jan 2025), EY (Mar–Aug 2025), WinWin (Mar 2026). Each alcove shows the entry's logos (from `src/assets/logos`) on the wall. Panel: `what`, `where`, `when`, `note`. The "Next" entry (DevOps and AI agents) is a signpost at the far end pointing ahead. Add a link plaque to `/work/winwin/` ("More from WinWin") by the WinWin alcove. |
| Project gallery | Selected projects | All 8 entries of `projects` from `src/data/projects.js`, in order, as framed pictures on the walls. The picture is the project's desktop capture (`shotsFor(slug).desktop`), or its first phone screen (`phones[0]`), or, for projects with neither (the ERP ones, AM Johor), a canvas-drawn card with the name and summary. Each frame has its `stamp` (Live, Day job, In progress, Side quest) as a small stamp texture in the corner. Panel: name, kind, summary, detail, "The hard part", stack, a "Read the case study" link to `/work/<slug>/`, and the live link when the project has one. |
| Education & awards | Education, certifications, awards | Two journey entries: the degree (2020–2025) and hackathons and awards (2024–2025), each with its logos. A certificate wall with the six Microsoft certifications from `src/data/credentials.js`. |
| Contact | Contact and how Adam works | A desk with the profiles from `profiles` in `src/data/skills.js` (GitHub, LinkedIn, the two products), the resume download (`/Adam_Idris_Resume_2026.pdf`), a sign to "How I work with AI agents" (`/how-i-work/`) and an exit arch "Back to the classic view" (`/`). |

`src/data/credentials.js`:

```js
// Microsoft certifications, all earned in 2025 (from Adam's resume).
export const credentials = [
  'Azure Fundamentals',
  'Azure AI Fundamentals',
  'Azure Data Fundamentals',
  'Security, Compliance and Identity Fundamentals',
  'Power BI Data Analyst Associate',
  'Power Platform Fundamentals',
];
```

Image URLs: in the page frontmatter, use `getImage` (from `astro:assets`) with `width: 640, format: 'webp'` for every picture you pass to the client, and pass the resulting `src`. Logos are PNGs in `src/assets/logos`; pass them the same way.

## Look

Match the site, not a game: warm and calm.

- Palette from `src/styles/global.css`: paper `#faf7ed` floors and walls, edges `#ebe6d6`, ink `#303b35`, blue `#305b80` for signs and floor hotspots, cover navy `#22405a` and foil gold `#c3a96a` for the lobby, stamp colours as on the site.
- Low-poly, flat-shaded `MeshStandardMaterial`, one hemisphere light plus one directional light. No real-time shadows; a soft round blob shadow under the avatar.
- Each room gets one accent so it's recognisable from the doorway: lobby gold, skills green `#4f7f5e`, experience blue `#305b80`, projects red `#b8432f`, education amber `#a86a12`, contact navy.
- Dark theme: if `document.documentElement.dataset.theme === 'dark'`, use the site's dark tokens (`--desk #121618`, `--paper #1b2124`, `--ink #e7e3d7`) and dimmer light. Read it once on load and again when the theme toggle changes it (a MutationObserver on `data-theme` is enough).

## Avatar

A friendly, stylised version of Adam, built from Three.js primitives, about 1.6 units tall with a slightly large head (chibi-leaning, not a baby). Base it on his About portrait (`src/assets/images/adam-idris-avatar.webp`); never put the photo itself on the model.

- Skin: warm brown, about `#8a5a3c`.
- Hair: black (`#15130f`), full and wavy, built from several overlapping squashed spheres on top and sides, with a fringe that falls over the forehead.
- Glasses: thin clear-silver rectangular frames (two rounded rectangles plus a bridge, `#c9ced1`, slightly metallic), sitting on the face.
- Shirt: navy denim (`#1f3047`), open at the front over a white tee (`#f1f1ee`) visible down the middle of the chest; sleeves the shirt colour.
- Trousers dark grey (`#2b2d30`), dark shoes.
- A black bag strap running diagonally from the right shoulder.
- Simple face: two dark eyes behind the glasses, no mouth needed.

Animation: idle breathing (tiny vertical bob), a walk cycle (legs and arms swing opposite, small body bob) while moving, and the avatar turns smoothly to face the direction it walks. With `prefers-reduced-motion: reduce`, no idle bob and no bob while walking; turning is instant.

## Controls

- Keyboard: WASD and the arrow keys walk relative to the camera (forward = away from the camera). Shift walks faster. Ignore keys while focus is in an input or while a panel link has focus.
- Mouse or touch: click or tap the floor to walk there in a straight line, sliding along walls. Show a small ring where it will walk.
- Camera: third-person, behind and above the avatar, following smoothly (instant with reduced motion). Drag with the mouse or one finger to orbit around the avatar horizontally. No vertical tilt, no zoom.
- Collision: walls are axis-aligned boxes; the avatar is a circle of radius 0.35. Doorways are gaps in the walls. Keep the avatar inside the world.
- Exhibits: each has a glowing ring on the floor in front of it. When the avatar is within 1.6 units of an exhibit's ring, show a small prompt "Press E or tap to read" and highlight the exhibit. E, Enter or a tap on the prompt opens the detail panel. Walking away closes it.
- Room menu: always available (a button in the HUD that opens a list of the six rooms). Choosing a room walks the avatar to that room's entry point (teleports with reduced motion). The current room is marked.
- Hash routing: `#lobby`, `#skills`, `#experience`, `#projects`, `#education`, `#contact`. Entering a room updates the hash with `replaceState`. Loading with a hash starts the avatar in that room.

## HUD and panels (real HTML over the canvas)

- Top bar: the wordmark "Adam Idris." linking to `/`, the current room name, the room menu button, and a "Classic view" link to `/`.
- Bottom-left help, shown for the first 8 seconds or until the first move: "WASD or arrows to walk · click the floor · E to read".
- Detail panel: a side panel on desktop (right side, 380 px wide), a bottom sheet on phones (under 700 px wide). Real text and real links, scrollable, a close button, Esc closes it. Use the site's fonts and type (Georgia display, system body) and its button styles.
- The page has exactly one `h1` (visually hidden is fine: "Adam Idris, portfolio in 3D").
- A live region announces the room name on entering a room.

## Accessibility and fallbacks

- No WebGL (renderer creation throws, or no WebGL2/WebGL context): hide the canvas and show a message, "This browser can't show the 3D rooms", with a link to the classic view and the room menu as a plain list of links to the matching sections on the classic site (`/#work`, `/#about`, `/#journey`, `/work/<slug>/`).
- `<noscript>`: the same message and links.
- Everything in the panels is reachable with the keyboard: Tab moves through the HUD, the room menu and open panel links.
- Respect `prefers-reduced-motion` as described above.

## Performance

- Cap the pixel ratio at 1.5. `antialias: true` only when the pixel ratio is 1.
- Pause the render loop when the tab is hidden.
- Reuse geometries and materials; merge static wall geometry per room if it is easy.
- Textures at most 640 px wide.
- Target: smooth on an Intel Iris Xe laptop at 1440×900. The rooms page's own JS (three included) should be under 250 KB gzipped; report the actual size.

## Entry points (the only changes to existing files)

- `src/layouts/Base.astro`: in the header, before the terminal button, a link to `/rooms/` styled like the other round header buttons, using `<Icon name="bi-badge-3d" />` (the icon is already in `src/assets/icons`), with `aria-label="Explore in 3D"` and `title="Explore in 3D"`. Hide it on the rooms page itself.
- `src/pages/index.astro`: in the phone jump menu (`#jump-menu`), after "How I work", add `<li><a href="/rooms/"><span>+</span>Explore in 3D</a></li>`.
- `src/components/Terminal.astro`: a `rooms` command that says "Opening the 3D rooms..." and goes to `/rooms/`; add it to `help` and to tab completion.
- `scripts/verify.mjs`: add `'/rooms/'` to `routes`.

Do not touch the book, the case studies or their CSS beyond these.

## Debug hook for tests

On the rooms page only, expose a read-only object:

```js
window.__rooms = {
  ready: true,                   // set once the first frame has rendered
  room: () => 'lobby',           // current room id
  position: () => ({ x, z }),    // avatar position
  panelOpen: () => false,        // whether the detail panel is open
};
```

## Checks (`scripts/rooms-check.mjs`)

Use the same Playwright and Chromium setup as `scripts/browser-check.mjs` (copy its module and executable lookup), against `VERIFY_URL` (default `http://127.0.0.1:4400`). Each failing assertion exits non-zero.

1. 1440×900: `/rooms/` loads with no console errors and no page errors; `__rooms.ready` becomes true; a screenshot of the canvas is not blank (pixel values vary); there is exactly one `h1`.
2. Holding ArrowUp for 600 ms changes the avatar position.
3. Choosing "Project gallery" in the room menu ends with `__rooms.room() === 'projects'` and the hash `#projects`.
4. Walking to the first project exhibit (or teleporting through the room menu and walking forward) and pressing E opens the panel; the panel has a link to `/work/bokkeh/`; Esc closes it.
5. Loading `/rooms/#education` starts in the education room.
6. 390×844 with touch: the page renders, there is no horizontal scroll, tapping the floor moves the avatar, and the panel opens as a bottom sheet.
7. With reduced motion: loads, moves, no errors.
8. With JavaScript disabled: the noscript fallback text and the link to `/` are visible.

## Done means

- `npm run build` passes.
- With the built site served (`npx astro preview --host 127.0.0.1 --port 4400`; port 4321 is the owner's own dev server, leave it alone): `VERIFY_URL=http://127.0.0.1:4400 npm run verify`, `VERIFY_URL=http://127.0.0.1:4400 npm run check:browser` and `VERIFY_URL=http://127.0.0.1:4400 npm run check:rooms` all pass. The existing checks must still pass unchanged.
- A short report: files added and changed, the rooms page's JS size gzipped, how each check went, and anything from this plan you could not do.
