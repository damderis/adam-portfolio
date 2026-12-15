import * as T from 'three';
import { createAvatar } from '../rooms/avatar';
import { createProps } from './props';
import { bindMusic } from '../music';

type Destination = 'rooms' | 'book';
type State = 'idle' | 'arrive' | Destination | 'done';
const mix = T.MathUtils.lerp;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

// Absolute times let the camera, hinge and fade overlap, even across missed frames.
function timeline(seconds: number) {
  return (start: number, duration: number, ease = smooth) =>
    ease(T.MathUtils.clamp((seconds - start) / duration, 0, 1));
}

export function mount(
  overlay: HTMLElement, canvas: HTMLCanvasElement, context: WebGL2RenderingContext,
  dismiss: () => void, signal: AbortSignal,
) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: devicePixelRatio === 1 });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, .02, 40);
  const avatar = createAvatar();
  const adam = avatar.root;
  const start = new T.Vector3(0, 0, .48);
  adam.position.copy(start);
  const sky = new T.HemisphereLight(0xfffbf3, 0xe9dfc8);
  const sun = new T.DirectionalLight(0xfff8ed);
  sun.position.set(-4, 9, 5);
  scene.add(adam, sky, sun);
  const { book, cover, door, theme } = createProps(scene);
  const rest = book.position.clone();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const buttons = overlay.querySelectorAll<HTMLButtonElement>('button[data-go]');
  bindMusic(overlay.querySelector<HTMLButtonElement>('.music-toggle')!, signal);
  const welcome = overlay.querySelector<HTMLElement>('.welcome')!;
  const hint = overlay.querySelector<HTMLElement>('.hint')!;
  const observer = new MutationObserver(light);
  function light() {
    const dark = document.documentElement.dataset.theme === 'dark';
    sky.intensity = dark ? 1.65 : 2.15;
    sun.intensity = dark ? .95 : 1.42;
    theme();
  }
  light();
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const eye = new T.Vector3(0, 2.1, 6.4);
  const centre = new T.Vector3(0, .87, 0);
  const pivot = new T.Vector3(0, centre.y, start.z);
  const eyeRadius = eye.distanceTo(pivot);
  const baseAngle = Math.atan2(eye.y - pivot.y, eye.z - pivot.z);
  const radians = T.MathUtils.degToRad;
  let pitch = 0;
  function tilt(delta: number) {
    pitch = T.MathUtils.clamp(pitch + delta, radians(-18), radians(40));
    eye.y = pivot.y + eyeRadius * Math.sin(baseAngle + pitch);
    eye.z = pivot.z + eyeRadius * Math.cos(baseAngle + pitch);
    fit();
  }
  const aim = new T.Vector3();
  const endEye = new T.Vector3();
  const endAim = new T.Vector3();
  let width = 0, height = 0, offset = 0, fov = 0;
  function frame(progress: number) {
    camera.position.lerpVectors(eye, endEye, progress);
    camera.lookAt(aim.lerpVectors(centre, endAim, progress));
    camera.fov = mix(fov, 38, progress);
    // Keep the stage centred in the space above the text, then use the full viewport.
    camera.setViewOffset(width, height, 0, offset * (1 - progress), width, height);
    camera.updateMatrixWorld();
  }
  function resize() {
    width = overlay.clientWidth;
    height = overlay.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(width, height, false);
    fit();
  }
  function fit() {
    const top = Math.min(56, height * .08);
    const available = Math.max(1, height - top - welcome.offsetHeight);
    // The near rim projects further below the centre than the roof rises above it.
    offset = welcome.offsetHeight / 2 - (width < available ? top / 2 : 0);
    // A high view reveals more of the platform's depth above the text.
    const scale = Math.max((4.05 + 2.2 * Math.max(0, Math.sin(pitch))) / available, 5.14 / width);
    fov = T.MathUtils.radToDeg(2 * Math.atan(height * scale / (2 * eye.distanceTo(centre))));
    frame(0);
    const head = new T.Vector3(0, 1.65, start.z).project(camera);
    hint.style.top = ((1 - head.y) * height / 2 - 8) + 'px';
    hint.style.left = (width / 2 + Math.min(62, width * .14)) + 'px';
  }
  resize();
  window.addEventListener('resize', resize, { signal });

  let state: State = 'idle';
  let drag: { id: number; x: number; y: number; time: number; axis?: 'x' | 'y' } | undefined;
  let speed = 0;
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || state !== 'idle') return;
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
    speed = 0;
  }, { signal });
  canvas.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (drag.axis === 'y') tilt(-dy * .005);
    else {
      const angle = dx * .013;
      adam.rotation.y += angle;
      speed = T.MathUtils.clamp(angle * 1000 / Math.max(8, e.timeStamp - drag.time), -6, 6);
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.time = e.timeStamp;
    hint.hidden = true;
  }, { signal });
  canvas.addEventListener('lostpointercapture', e => {
    if (drag?.id !== e.pointerId) return;
    if (e.timeStamp - drag.time > 100) speed = 0;
    drag = undefined;
  }, { signal });
  overlay.addEventListener('keydown', e => {
    if (state !== 'idle' || !(e.target as Element).matches('canvas, button')) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    speed = 0;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') tilt(radians(e.key === 'ArrowUp' ? 6 : -6));
    else adam.rotation.y += e.key === 'ArrowLeft' ? -.32 : .32;
    hint.hidden = true;
  }, { signal });
  const hintTimer = setTimeout(() => { hint.hidden = true; }, 4600);

  let began = 0, initialYaw = 0, turn = 0;
  const stop = new T.Vector3();
  function choose(destination: Destination) {
    if (state !== 'idle' || overlay.inert) return;
    state = destination;
    drag = undefined;
    began = performance.now();
    overlay.dataset.moving = destination;
    overlay.inert = true;
    for (const button of buttons) button.disabled = true;
    if (destination === 'rooms') {
      stop.set(-1.13, .025, -.48);
      endEye.set(-1.13, 1.08, -1.01);
      endAim.set(-1.13, 1.05, -1.69);
    } else {
      stop.set(.73, 0, -.02);
      endAim.set(stop.x, .94, stop.z + .48);
      const distance = Math.min(.92, 1.52 * height / width);
      endEye.set(endAim.x, endAim.y + distance * .12, endAim.z + distance);
    }
    initialYaw = adam.rotation.y;
    const delta = Math.atan2(stop.x, stop.z - start.z) - initialYaw;
    turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  }
  for (const button of buttons) {
    button.addEventListener('click', () => choose(button.dataset.go as Destination), { signal });
  }

  function sequence(destination: Destination, seconds: number, dt: number) {
    const tween = timeline(seconds);
    const rooms = destination === 'rooms';
    const still = reduced.matches;
    const duration = still ? .2 : rooms ? 2.8 : 3.2;
    if (!still) {
      const { x, z } = adam.position;
      adam.position.lerpVectors(start, stop, tween(.35, rooms ? 1.4 : 1.2));
      if (seconds <= .35) adam.rotation.y = initialYaw + turn * tween(0, .35, easeOut);
      const lift = rooms ? 0 : tween(1.55, .5);
      if (rooms) {
        door.rotation.y = tween(1.63, .5) * Math.PI * .49;
        // Keep walking through the opening, ahead of the following camera.
        adam.position.z -= tween(1.87, .82) * 1.02;
        frame(tween(1.7, 1, easeIn));
      } else {
        const open = tween(2.05, .6);
        const yaw = initialYaw + turn;
        if (lift > 0) adam.rotation.y = yaw - Math.atan2(Math.sin(yaw), Math.cos(yaw)) * lift;
        book.position.set(
          mix(rest.x, stop.x, lift) + .51 * Math.sin(lift * Math.PI) + .32 * open,
          mix(rest.y, .94, lift) + Math.sin(lift * Math.PI) * .27,
          mix(rest.z, stop.z + .41, lift),
        );
        book.rotation.x = mix(-.6, -.12, lift);
        cover.rotation.y = -Math.PI * open;
        frame(tween(2.15, .9, easeIn));
      }
      avatar.update(dt, adam.position.x - x, adam.position.z - z, false, lift);
    }
    const fade = still ? .2 : rooms ? .3 : .4;
    const layer = rooms ? canvas : overlay;
    layer.style.opacity = String(1 - tween(duration - fade, fade));
    if (seconds >= duration) {
      state = 'done';
      if (rooms) location.href = '/rooms/#lobby';
      else dismiss();
    }
  }

  let previous = performance.now();
  let raf = 0;
  function render(now: number) {
    const dt = Math.max(0, Math.min(.1, (now - previous) / 1000));
    previous = now;
    if (state === 'idle') {
      if (reduced.matches) speed = 0;
      if (!drag && Math.abs(speed) > .001) {
        adam.rotation.y += speed * dt;
        speed *= Math.exp(-6 * dt);
      }
      avatar.update(dt, 0, 0, reduced.matches);
    } else if (state === 'arrive') {
      arrive((now - began) / 1000, dt);
    } else if (state !== 'done') {
      sequence(state, (now - began) / 1000, dt);
    }
    if (signal.aborted || state === 'done') return;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(render);
  }
  function dispose() {
    state = 'done';
    clearTimeout(hintTimer);
    cancelAnimationFrame(raf);
    observer.disconnect();
    const resources = new Set<{ dispose(): void }>();
    scene.traverse(object => {
      if (!(object instanceof T.Mesh)) return;
      resources.add(object.geometry);
      resources.add(object.material);
      if (object.material.map) resources.add(object.material.map);
    });
    resources.forEach(resource => resource.dispose());
    renderer.dispose();
    Reflect.deleteProperty(window, '__intro');
  }
  // Arriving from the rooms (they leave a one-time note): walk out of the house door, which then
  // closes, and turn to face the visitor before the buttons appear. Reduced motion skips the walk.
  const doorstep = new T.Vector3(-1.13, .025, -.48);
  let arriving = false;
  try {
    arriving = sessionStorage.getItem('arrive-from-rooms') === '1';
    sessionStorage.removeItem('arrive-from-rooms');
  } catch {}
  arriving &&= !reduced.matches;
  function arrive(t: number, dt: number) {
    const { x, z } = adam.position;
    adam.position.lerpVectors(doorstep, start, smooth(T.MathUtils.clamp((t - .15) / 1.25, 0, 1)));
    door.rotation.y = Math.PI * .49 * (1 - smooth(T.MathUtils.clamp((t - .95) / .55, 0, 1)));
    avatar.update(dt, adam.position.x - x, adam.position.z - z, false);
    if (t > 1.4) {
      const turn = Math.atan2(Math.sin(-adam.rotation.y), Math.cos(-adam.rotation.y));
      adam.rotation.y += turn * (1 - Math.exp(-9 * dt));
    }
    if (t >= 1.85) {
      adam.rotation.y = 0;
      state = 'idle';
      greet();
    }
  }
  if (arriving) {
    state = 'arrive';
    began = performance.now();
    adam.position.copy(doorstep);
    adam.rotation.y = Math.PI;
    door.rotation.y = Math.PI * .49;
    overlay.dataset.moving = 'arrive';
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' });
  }
  function greet() {
    delete overlay.dataset.moving;
    for (const button of buttons) button.disabled = false;
    buttons[0].focus({ preventScroll: true });
  }
  try {
    render(previous);
  } catch (error) {
    dispose();
    throw error;
  }
  overlay.dataset.ready = '';
  if (!arriving) greet();
  Object.defineProperty(window, '__intro', {
    configurable: true,
    value: Object.freeze({ ready: true, rotation: () => adam.rotation.y, pitch: () => pitch, state: () => state }),
  });
  // A history restore from the rooms must not leave a faded, inert stage on screen.
  window.addEventListener('pageshow', e => {
    if (e.persisted && state === 'done') location.reload();
  }, { signal });
  return dispose;
}
