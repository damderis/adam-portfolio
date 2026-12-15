import * as THREE from 'three';
import type { Room, Wall } from './world';

export type Target = { room: Room; x: number; z: number; open: () => void };

const radius = 0.35;
const exhibitReach = 1.6;
const walkSpeed = 4;
const sprintSpeed = 7;
const roomHalfDepth = 6;
const dragThreshold = 6;
const defaultPitch = Math.PI / 4;
const minPitch = THREE.MathUtils.degToRad(12);
const maxPitch = THREE.MathUtils.degToRad(72);
const pitchStep = THREE.MathUtils.degToRad(6);
const movementKeys = new Set([
  'w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', 'shift',
]);

function editingOrReading(target: EventTarget | null) {
  return target instanceof Element &&
    target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), #detail a');
}

export function createControls(
  canvas: HTMLCanvasElement,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  position: THREE.Vector3,
  walls: Wall[],
  rooms: Room[],
  reduced: MediaQueryList,
  pick: (ray: THREE.Raycaster) => Target | undefined,
) {
  const lobby = rooms.find((room) => room.id === 'lobby') ?? rooms[0];
  const keys = new Set<string>();
  const waypoints: { x: number; z: number }[] = [];
  const focus = position.clone();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const floorHit = new THREE.Vector3();
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.32, 32),
    new THREE.MeshBasicMaterial({ color: 0x305b80 }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);

  let yaw = 0;
  let pitch = defaultPitch;
  const look = new THREE.Vector3();
  // Each room has a view that faces its exhibits. The camera turns to it on arrival, but never while
  // movement keys are held: turning mid-step would flip what "forward" means and walk the visitor back out.
  let targetYaw: number | null = null;
  let lastRoom = '';
  let onArrival: (() => void) | undefined;
  // Leaving: input is ignored; the avatar walks out through a doorway, or the camera lifts away.
  let leaving: { through?: { x: number; z: number }; t: number; from: Room } | null = null;
  let drag: {
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    axis: 'x' | 'y' | null;
  } | null = null;

  function containingRoom(x: number, z: number) {
    return rooms.find((room) =>
      Math.abs(x - room.x) <= room.halfWidth && Math.abs(z - room.z) <= roomHalfDepth,
    );
  }

  function room() {
    // Walking out through the Exit arch leaves every room; keep the one being left, so the
    // label and camera stay put for the goodbye.
    if (leaving) return leaving.from;
    return containingRoom(position.x, position.z) ?? lobby;
  }

  function canStand(x: number, z: number) {
    if (!containingRoom(x, z)) return false;
    return !walls.some((wall) => {
      const dx = x - THREE.MathUtils.clamp(x, wall.minX, wall.maxX);
      const dz = z - THREE.MathUtils.clamp(z, wall.minZ, wall.maxZ);
      return dx * dx + dz * dz < radius * radius;
    });
  }

  function move(dx: number, dz: number) {
    // Small steps keep a slow frame from moving through a thin wall.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius / 2)));
    for (let step = 0; step < steps; step++) {
      const x = position.x + dx / steps;
      if (canStand(x, position.z)) position.x = x;
      const z = position.z + dz / steps;
      if (canStand(position.x, z)) position.z = z;
    }
  }

  function stop() {
    waypoints.length = 0;
    marker.visible = false;
    onArrival = undefined;
  }

  function route(destination: Room) {
    const current = room();
    if (current === destination) return;
    if (current !== lobby) waypoints.push(current.door);
    if (current !== lobby && destination !== lobby) waypoints.push(lobby);
    if (destination !== lobby) waypoints.push(destination.door);
  }

  function go(destination: Room, instant = false) {
    stop();
    keys.clear();
    targetYaw = destination.view;
    if (instant || reduced.matches) {
      position.x = destination.entry.x;
      position.z = destination.entry.z;
      focus.copy(position);
      yaw = destination.view;
      targetYaw = null;
      return;
    }

    route(destination);
    waypoints.push(destination.entry);
  }

  function tilt(delta: number) {
    pitch = THREE.MathUtils.clamp(pitch + delta, minPitch, maxPitch);
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (leaving || editingOrReading(event.target) ||
        event.altKey || event.ctrlKey || event.metaKey) return;
    if (key === 'pageup' || key === 'pagedown') {
      if (event.target instanceof Element && event.target.closest('#detail, #destinations, #choose')) return;
      event.preventDefault();
      if (!event.repeat) tilt(key === 'pageup' ? pitchStep : -pitchStep);
      return;
    }
    if (!movementKeys.has(key)) return;
    event.preventDefault();
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('focusin', (event) => {
    if (editingOrReading(event.target)) keys.clear();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) keys.clear();
  });

  function aim(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    );
    raycaster.setFromCamera(pointer, camera);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (leaving || !event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      axis: null,
    };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) {
      if (event.pointerType === 'mouse') {
        aim(event);
        canvas.style.cursor = pick(raycaster) ? 'pointer' : '';
      }
      return;
    }
    if (drag.id !== event.pointerId) return;
    if (!drag.axis) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (Math.hypot(dx, dy) < dragThreshold) return;
      drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }
    if (drag.axis === 'x') {
      yaw -= (event.clientX - drag.lastX) * 0.009;
      targetYaw = null;
    } else {
      tilt(-(event.clientY - drag.lastY) * 0.009);
    }
    canvas.style.cursor = '';
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
  });
  canvas.addEventListener('pointerleave', () => {
    canvas.style.cursor = '';
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const moved = drag.axis ||
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= dragThreshold;
    drag = null;
    if (moved) return;
    aim(event);
    const target = pick(raycaster);
    if (target) {
      stop();
      keys.clear();
      if (room() === target.room && Math.hypot(position.x - target.x, position.z - target.z) <= exhibitReach) {
        target.open();
      } else {
        route(target.room);
        waypoints.push(target);
        onArrival = target.open;
      }
      return;
    }
    if (!raycaster.ray.intersectPlane(floor, floorHit) || !canStand(floorHit.x, floorHit.z)) return;

    stop();
    waypoints.push({ x: floorHit.x, z: floorHit.z });
    marker.position.set(floorHit.x, 0.035, floorHit.z);
    marker.visible = true;
  });
  canvas.addEventListener('lostpointercapture', (event) => {
    if (drag?.id === event.pointerId) drag = null;
  });

  function update(dt: number) {
    const forward = Number(keys.has('w') || keys.has('arrowup')) -
      Number(keys.has('s') || keys.has('arrowdown'));
    const right = Number(keys.has('d') || keys.has('arrowright')) -
      Number(keys.has('a') || keys.has('arrowleft'));
    if (leaving) {
      leaving.t += dt;
      const target = leaving.through;
      if (target) {
        // Straight through the doorway, past the wall: no collision on the way out.
        const dx = target.x - position.x, dz = target.z - position.z, gap = Math.hypot(dx, dz);
        if (gap > 0.02) {
          const step = Math.min(walkSpeed * 0.75 * dt, gap);
          position.x += dx / gap * step;
          position.z += dz / gap * step;
        }
      } else {
        pitch = THREE.MathUtils.lerp(pitch, maxPitch, 1 - Math.exp(-3 * dt));
      }
    }
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    if (forward || right) {
      stop();
      const speed = keys.has('shift') ? sprintSpeed : walkSpeed;
      const distance = speed * dt / Math.hypot(forward, right);
      move((right * cos - forward * sin) * distance, (-right * sin - forward * cos) * distance);
    } else if (waypoints.length && dt > 0) {
      const target = waypoints[0];
      const dx = target.x - position.x;
      const dz = target.z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.02) {
        waypoints.shift();
        if (!waypoints.length) {
          const open = onArrival;
          stop();
          open?.();
        }
      } else {
        const ratio = Math.min((marker.visible ? walkSpeed : sprintSpeed) * dt / distance, 1);
        const previousX = position.x;
        const previousZ = position.z;
        move(dx * ratio, dz * ratio);
        if (Math.hypot(position.x - previousX, position.z - previousZ) < 0.00001) stop();
      }
    }

    const here = room();
    if (here.id !== lastRoom) {
      lastRoom = here.id;
      if (drag?.axis !== 'x') targetYaw = here.view;
    }
    if (targetYaw !== null && !forward && !right) {
      const turn = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
      yaw += reduced.matches ? turn : turn * (1 - Math.exp(-4 * dt));
      if (Math.abs(turn) < 0.002) targetYaw = null;
    }

    focus.lerp(position, reduced.matches ? 1 : 1 - Math.exp(-10 * dt));
    // Rotate the camera and its look target together around the avatar.
    const height = 9 + 1.5 * (1 - Math.min(camera.aspect, 1));
    const lead = 1.7;
    const tiltCos = Math.cos(pitch - defaultPitch);
    const tiltSin = Math.sin(pitch - defaultPitch);
    const distance = (height - lead) * tiltCos - (height + 0.65) * tiltSin;
    const targetDistance = -lead * tiltCos - 0.65 * tiltSin;
    camera.position.set(
      focus.x + sin * distance,
      focus.y + (height - lead) * tiltSin + (height + 0.65) * tiltCos,
      focus.z + cos * distance,
    );
    look.set(
      focus.x + sin * targetDistance,
      focus.y - lead * tiltSin + 0.65 * tiltCos,
      focus.z + cos * targetDistance,
    );
    // Below the default angle the camera also comes in closer (to 42% at the lowest), so a low,
    // near eye-level view stays inside the room instead of behind a wall.
    if (pitch < defaultPitch) {
      const close = THREE.MathUtils.lerp(0.42, 1, (pitch - minPitch) / (defaultPitch - minPitch));
      camera.position.sub(look).multiplyScalar(close).add(look);
    }
    if (leaving && !leaving.through) {
      // Exit from the HUD: the camera pulls back and up while the page fades.
      const pull = 1 + 0.7 * (1 - Math.exp(-2.2 * leaving.t));
      camera.position.sub(look).multiplyScalar(pull).add(look);
    }
    camera.lookAt(look);
  }

  function leave(through?: { x: number; z: number }) {
    stop();
    keys.clear();
    drag = null;
    targetYaw = null;
    leaving = { through, t: 0, from: room() };
  }

  update(0);
  return { go, update, room, leave, pitch: () => pitch };
}
