import * as T from 'three';
import { createWorld, type Exhibit } from './world';
import { createControls } from './controls';
import { createAvatar } from './avatar';
import { createUI } from './ui';
import { bindMusic } from '../music';

function start() {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
  let renderer: T.WebGLRenderer;
  try {
    const antialias = devicePixelRatio === 1;
    const context = canvas.getContext('webgl2', { antialias });
    if (!context) throw new Error('WebGL2 unavailable');
    renderer = new T.WebGLRenderer({ canvas, context, antialias });
  } catch {
    document.getElementById('fallback')!.hidden = false;
    return;
  }
  document.getElementById('tour')!.hidden = false;
  bindMusic(document.querySelector<HTMLButtonElement>('.music-toggle')!);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(46, 1, .1, 75);
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);
  const world = createWorld(scene, JSON.parse(document.getElementById('rooms-data')!.textContent!));
  new MutationObserver(world.theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const avatar = createAvatar();
  scene.add(avatar.root);
  const position = avatar.root.position;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = createControls(canvas, scene, camera, position, world.walls, world.rooms, reduced, ray => {
    const exhibit = world.pick(ray);
    if (!exhibit) return;
    const { x, z } = exhibit.ring.position;
    return { x, z, room: exhibit.room, open: () => ui.readExhibit(exhibit.data) };
  });
  let leaving = false;
  function leave(href: string, through?: Exhibit) {
    if (leaving) return;
    leaving = true;
    const still = reduced.matches;
    const door = through && !still ? world.doorway(through) : undefined;
    controls.leave(door);
    // The homepage reads this once and walks Adam back out of the house.
    try { sessionStorage.setItem('arrive-from-rooms', '1'); } catch {}
    const total = still ? 250 : door ? 1500 : 1000;
    const fadeMs = still ? 250 : 450;
    const fade = Object.assign(document.createElement('div'), { className: 'leave-fade' });
    document.body.append(fade);
    fade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fadeMs, delay: total - fadeMs, easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => { location.href = href; }, total);
  }
  // Coming back with the browser's Back button must not restore a faded, frozen page.
  addEventListener('pageshow', event => { if (event.persisted && leaving) location.reload(); });
  const ui = createUI(world.rooms, controls.go, leave);

  let previous = performance.now();
  let frame = 0;
  function draw(now: number) {
    const dt = Math.max(0, Math.min((now - previous) / 1000, .1));
    previous = now;
    const { x, z } = position;
    controls.update(dt);
    avatar.update(dt, position.x - x, position.z - z, reduced.matches);
    const room = controls.room();
    ui.update(room, world.update(position, camera, room, ui.reading()), x !== position.x || z !== position.z);
    renderer.render(scene, camera);
    if (!document.hidden) frame = requestAnimationFrame(draw);
  }
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) {
      previous = performance.now();
      frame = requestAnimationFrame(draw);
    }
  });
  draw(previous);
  Object.defineProperty(window, '__rooms', {
    value: Object.freeze({
      ready: true,
      room: () => controls.room().id,
      position: () => ({ x: position.x, z: position.z }),
      panelOpen: ui.panelOpen,
      pitch: controls.pitch,
    }),
  });
}
start();
