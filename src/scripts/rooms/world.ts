import * as T from 'three';

export type Exhibit = {
  title: string;
  kicker?: string;
  summary?: string;
  detail?: string;
  hard?: string;
  stack?: string;
  stamp?: string;
  images?: string[];
  items?: string[];
  facts?: [string, string][];
  links?: { label: string; href: string }[];
  page?: string; // id suffix of a <template> holding this exhibit's page from the book
  go?: string; // a doorway, not a reading: reaching it leaves for this URL (the Exit arch)
};
type Point = { x: number; z: number };
export type Wall = { minX: number; maxX: number; minZ: number; maxZ: number };
type Section = { id: string; name: string; exhibits: Exhibit[] };
// view: the camera yaw that faces the room's main exhibits (0 looks north; the two south rooms look south).
export type Room = Section & Point & { halfWidth: number; door: Point; entry: Point; accent: string; view: number };
const navy = '#22405a', gold = '#c3a96a', blue = '#305b80', cream = '#faf7ed';
const green = '#4f7f5e', red = '#b8432f', amber = '#a86a12';
const stamps: Record<string, string> = { Live: red, 'Day job': blue, 'In progress': amber, 'Side quest': green };
const point = (x: number, z: number) => ({ x, z });
const layout: Record<string, Omit<Room, keyof Section>> = {
  lobby: { x: 0, z: 0, halfWidth: 7, door: point(0, 0), entry: point(0, 2), accent: gold, view: 0 },
  skills: { x: -13, z: 0, halfWidth: 6, door: point(-7, 0), entry: point(-10, 0), accent: green, view: 0 },
  experience: { x: 13, z: 0, halfWidth: 6, door: point(7, 0), entry: point(10, 0), accent: blue, view: 0 },
  projects: { x: 0, z: -12, halfWidth: 6, door: point(0, -6), entry: point(0, -10), accent: red, view: 0 },
  education: { x: -6, z: 12, halfWidth: 6, door: point(-4, 6), entry: point(-4, 9), accent: amber, view: Math.PI },
  contact: { x: 6, z: 12, halfWidth: 6, door: point(4, 6), entry: point(4, 9), accent: navy, view: Math.PI },
};
const quarter = Math.PI / 2;

export function createWorld(scene: T.Scene, sections: Section[]) {
  const rooms = sections.map(section => ({ ...section, ...layout[section.id] }));
  const walls: Wall[] = [];
  const cube = new T.BoxGeometry();
  const plane = new T.PlaneGeometry();
  const loader = new T.TextureLoader();
  const materials = new Map<string, T.MeshStandardMaterial>();
  const paper = 'paper', edge = 'paper-edge', ink = 'ink';
  const cuts: { group: T.Group; width: number }[] = [];
  const hotspots: { room: Room; data: Exhibit; group: T.Group; ring: T.Mesh; halo: T.Mesh; outline: T.Mesh }[] = [];
  // "Lobby" signs face into each room; from the lobby they would only show their backs.
  const lobbySigns: T.Object3D[] = [];
  const sky = new T.HemisphereLight(0xfffbf3, 0xe9dfc8);
  const sun = new T.DirectionalLight(0xfff8ed);
  sun.position.set(-4, 9, 5);
  scene.add(sky, sun);

  function material(color: string) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({
      color: color.startsWith('#') ? color : cream, flatShading: true,
    }));
    return materials.get(color)!;
  }
  function theme() {
    const css = getComputedStyle(document.documentElement);
    const dark = document.documentElement.dataset.theme === 'dark';
    scene.background = new T.Color(css.getPropertyValue('--desk').trim());
    for (const key of [paper, edge, ink]) material(key).color.set(css.getPropertyValue('--' + key).trim());
    sky.intensity = dark ? 1.65 : 2.15;
    sun.intensity = dark ? 0.95 : 1.42;
  }
  function group(x: number, z: number, angle = 0) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = angle;
    scene.add(g);
    return g;
  }
  function box(parent: T.Object3D, color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new T.Mesh(cube, material(color));
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function print(parent: T.Object3D, map: T.Texture, x: number, y: number, z: number, w: number, h: number) {
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const mesh = new T.Mesh(plane, new T.MeshBasicMaterial({ map, transparent: true }));
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  // A sign uses its physical aspect ratio, including when laid flat on a floor.
  function sign(parent: T.Object3D, lines: string[], x: number, y: number, z: number, w: number, h: number,
                bg = navy, fg = cream, tilt = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = w < 1.6 ? 256 : 640;
    canvas.height = Math.round(canvas.width * h / w);
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = H * .78 / lines.length;
    lines.forEach((line, i) => {
      const font = i === 0 ? 'bold 100px Georgia,serif' : '100px system-ui';
      ctx.font = font;
      const size = Math.min(step * .83, W * 90 / ctx.measureText(line).width);
      ctx.font = font.replace('100px', size + 'px');
      ctx.fillText(line, W / 2, H * .12 + step * (i + .5));
    });
    const face = print(parent, new T.CanvasTexture(canvas), x, y, z, w, h);
    face.rotation.x = tilt;
    return face;
  }
  function picture(parent: T.Group, url: string, x: number, y: number, w: number, h: number) {
    const texture = loader.load(url, map => {
      const ratio = map.image.width / map.image.height;
      face.scale.set(Math.min(w, h * ratio), Math.min(h, w / ratio), 1);
      face.visible = true;
    });
    const face = print(parent, texture, x, y, .27, w, h);
    face.visible = false;
  }

  // Walls share their footprint with collision. Omit the shared sides of adjoining rooms.
  function wall(x: number, z: number, length: number, vertical = false) {
    const w = vertical ? .2 : length, d = vertical ? length : .2;
    walls.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    const g = group(x, z, vertical ? quarter : 0);
    box(g, paper, 0, 1.5, 0, length, 3, .2);
    box(g, edge, 0, 2.98, 0, length, .09, .24);
    box(g, edge, 0, .12, 0, length, .24, .25);
    cuts.push({ group: g, width: length });
  }
  for (const s of [-1, 1]) {
    wall(s * 4.5, -6, 5);
    wall(s * 6, -12, 12, true);
    wall(s * 19, 0, 12, true);
    wall(s * 13, -6, 12);
    wall(s * 12, 12, 12, true);
    wall(s * 12.5, 6, 13);
    for (const end of [-4, 4]) wall(s * 7, end, 4, true);
  }
  wall(0, -18, 12);
  wall(0, 6, 4);
  wall(0, 12, 12, true);
  wall(0, 18, 24);

  for (const room of rooms) {
    const { x, z, halfWidth: hw, accent, door } = room;
    const base = group(x, z);
    box(base, edge, 0, -.21, 0, 2 * hw, .32, 12);
    box(base, paper, 0, -.04, 0, 2 * hw - .04, .08, 11.96);
    for (const s of [-1, 1]) {
      box(base, accent, 0, .002, s * 5.57, hw * 2 - .8, .003, .055);
      box(base, accent, s * (hw - .43), .002, 0, .055, .003, 11.2);
    }
    if (room.id === 'lobby') continue;
    const angle = door.z === 6 ? Math.PI : door.z === -6 ? 0 : -Math.sign(door.x) * quarter;
    const gate = group(door.x, door.z, angle);
    for (const s of [-1, 1]) {
      box(gate, accent, s * 2.11, 1.5, 0, .22, 3, .4);
      box(gate, gold, s * 2.11, .21, 0, .28, .42, .47);
    }
    box(gate, accent, 0, .006, 0, 4, .01, .44);
    const lintel = group(door.x, door.z, angle);
    box(lintel, accent, 0, 2.82, 0, 4.54, .48, .46);
    sign(lintel, [room.name], 0, 2.85, .4, 4.32, .74, accent, cream, -.44);
    const reverse = new T.Group();
    reverse.rotation.y = Math.PI;
    lintel.add(reverse);
    sign(reverse, ['Lobby'], 0, 2.85, .4, 4.32, .74, navy, gold, -.44);
    lobbySigns.push(reverse);
    cuts.push({ group: lintel, width: 4.6 });
  }

  const ringShape = new T.RingGeometry(.38, .47, 48);
  const glowShape = new T.CircleGeometry(.61, 48);
  const normal = new T.MeshBasicMaterial({ color: blue });
  const active = new T.MeshBasicMaterial({ color: gold });
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 96;
  const ctx = glowCanvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, 'rgba(112,193,255,0)');
  gradient.addColorStop(.7, 'rgba(112,193,255,.75)');
  gradient.addColorStop(1, 'rgba(112,193,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
  const glowMap = new T.CanvasTexture(glowCanvas);
  glowMap.colorSpace = T.SRGBColorSpace;
  const glow = new T.MeshBasicMaterial({ map: glowMap, transparent: true, depthWrite: false });
  const pot = new T.CylinderGeometry(.38, .29, .56, 10);
  const leaf = new T.OctahedronGeometry(1);
  function planter(x: number, z: number) {
    const g = group(x, z);
    const vase = new T.Mesh(pot, material(navy));
    vase.position.y = .28;
    g.add(vase);
    for (let i = 0; i < 7; i++) {
      const stem = new T.Mesh(leaf, material(i % 2 ? green : '#789263'));
      const angle = i * 2.4;
      const tilt = .22 + i * .12;
      stem.scale.set(.14, .62, .09);
      stem.rotation.set(0, angle, -tilt, 'YXZ');
      stem.position.set(.4 * Math.sin(tilt) * Math.cos(angle), .49 + .46 * Math.cos(tilt), -.4 * Math.sin(tilt) * Math.sin(angle));
      g.add(stem);
    }
    walls.push({ minX: x - .32, maxX: x + .32, minZ: z - .32, maxZ: z + .32 });
  }
  function exhibit(room: Room, index: number, x: number, z: number, angle: number, width: number, offset = 2) {
    const data = room.exhibits[index];
    const g = group(x, z, angle);
    const ring = new T.Mesh(ringShape, normal);
    const halo = new T.Mesh(glowShape, glow);
    for (const mesh of [ring, halo]) {
      mesh.rotation.x = -quarter;
      mesh.position.set(x + offset * Math.sin(angle), mesh === ring ? .024 : .018, z + offset * Math.cos(angle));
      scene.add(mesh);
    }
    const outline = room.id === 'lobby'
      ? box(g, gold, 0, .007, 0, width + .16, .006, 2.34)
      : box(g, gold, 0, 1.65, .135, width + .18, 2.38, .05);
    outline.visible = false;
    hotspots.push({ room, data, group: g, ring, halo, outline });
    if (room.id !== 'lobby') cuts.push({ group: g, width });
    return g;
  }

  for (const r of rooms) {
    const { accent, exhibits } = r;
    if (r.id === 'lobby') {
      const mat = exhibit(r, 0, 0, -3.4, 0, 5.6);
      // Keep the centre aisle clear on the route to the gallery.
      sign(mat, ['Adam Idris', 'Full-stack developer · Johor, Malaysia'], 0, .014, 0, 5.6, 2.18, navy, gold, -quarter);
      for (const side of [-1, 1]) {
        planter(side * 6.36, -5.34);
        planter(side * 6.36, 5.34);
        // Foil corner rules echo the workbook cover.
        box(mat, gold, side * 3, .006, 0, .025, .005, 2.6);
        box(mat, gold, 0, .006, side * 1.3, 6, .005, .025);
      }
      sign(group(0, .7), ['WASD or arrows to walk · click the floor to walk there'], 0, .013, 0, 5.8, .57, navy, cream, -quarter);
      continue;
    }
    if (r.id === 'projects') {
      const frames = [[0,-18,0], [3.8,-18,0], [6,-15.2,-quarter], [6,-10.9,-quarter],
        [4,-6,Math.PI], [-6,-10.9,quarter], [-6,-15.2,quarter], [-3.8,-18,0]];
      frames.forEach(([x,z,a], i) => {
        const p = exhibits[i];
        const g = exhibit(r, i, x, z, a, 3.25);
        box(g, ink, 0, 1.65, .19, 3.25, 2.2, .10);
        box(g, cream, 0, 1.65, .245, 3.08, 2.02, .04);
        if (p.images?.length) picture(g, p.images[0], 0, 1.84, 2.88, 1.49);
        else {
          const lines = p.summary!.match(/.{1,32}(?:\s|$)/g)!;
          sign(g, [p.title, ...lines], 0, 1.84, .27, 2.93, 1.5, cream, navy);
        }
        sign(g, [p.title], 0, .88, .28, 2.88, .38, navy);
        sign(g, [p.stamp!], 1.03, 2.41, .31, 1.03, .37, cream, stamps[p.stamp!]).rotation.z = -.10;
      });
    }
    if (r.id === 'skills') {
      exhibits.forEach((e, i) => {
        const g = exhibit(r, i, -17 + 4 * (i % 3), i < 3 ? -6 : 6, i < 3 ? 0 : Math.PI, 3.54);
        bench(g, accent);
        sign(g, [e.title], 0, 2.53, .19, 3.5, .51, accent);
        e.items!.forEach((item, j) => {
          const x = (j % 2 - .5) * 1.69, y = 2.02 - Math.floor(j / 2) * .32;
          box(g, edge, x, y, .18, 1.64, .30, .1);
          sign(g, [item], x, y, .24, 1.6, .28, cream, navy);
        });
      });
    }
    if (r.id === 'experience' || r.id === 'education') {
      const jobs = r.id === 'experience';
      const positions = jobs ? [[9,-6,0], [13,-6,0], [17,-6,0]] : [[-12,9,quarter], [-12,14,quarter]];
      positions.forEach(([x,z,a], i) => {
        const g = exhibit(r, i, x, z, a, 3.6);
        const e = exhibits[i];
        for (const s of [-1, 1]) box(g, edge, s * 1.75, 1.42, .42, .1, 2.84, .82);
        box(g, cream, 0, 1.67, .18, 3.42, 2.2, .08);
        sign(g, [e.title, e.kicker!], 0, 2.37, .25, 3.32, .74, accent);
        const logos = e.images!;
        logos.forEach((url, j) => picture(g, url, (j - (logos.length - 1) / 2) * 1.4, 1.46, 1.26, .86));
        if (!logos.length) sign(g, [e.summary!], 0, 1.42, .27, 3.25, .82, cream, amber);
        if (e.links?.length) sign(g, [e.links[0].label + ' →'], 0, .8, .29, 2.8, .4, navy, gold);
      });
      if (jobs) {
        const g = exhibit(r, 3, 19, 2.5, -quarter, 3.75);
        box(g, navy, 0, 1.2, .24, .18, 2.4, .2);
        sign(g, ['Next →', exhibits[3].title], 0, 2.08, .36, 3.72, 1.08);
      } else {
        const g = exhibit(r, 2, -5.5, 18, Math.PI, 8);
        sign(g, [exhibits[2].title + ' · 2025'], 0, 2.61, .21, 7.96, .52, amber);
        exhibits[2].items!.forEach((name, i) => {
          const x = (i % 3 - 1) * 2.7, y = 1.79 - Math.floor(i / 3) * 1.06;
          box(g, gold, x, y, .22, 2.54, 1, .12);
          sign(g, name.match(/.{1,23}(?:\s|$)/g)!, x, y, .29, 2.43, .9, cream, navy);
        });
      }
    }
    if (r.id === 'contact') {
      const desk = exhibit(r, 0, 12, 11, -quarter, 3.6);
      bench(desk, navy);
      sign(desk, [exhibits[0].title], 0, 2.5, .19, 3.6, .6);
      exhibits[0].links!.forEach(({ label }, i) => {
        sign(desk, [label], i === 4 ? 0 : (i % 2 - .5) * 1.8, 1.95 - Math.floor(i / 2) * .41, .2, 1.74, .38, cream, navy);
      });
      const post = exhibit(r, 1, 0, 11, quarter, 3.7);
      sign(post, [exhibits[1].title + ' →'], 0, 1.8, .22, 3.68, .85);
      const exit = exhibit(r, 2, 6, 18, Math.PI, 4);
      for (const s of [-1, 1]) box(exit, navy, 1.85 * s, 1.33, .3, .32, 2.66, .5);
      box(exit, navy, 0, 2.64, .3, 4, .7, .5);
      sign(exit, [exhibits[2].title], 0, 2.64, .57, 3.86, .61, navy, gold);
    }
  }
  function bench(g: T.Group, color: string) {
    box(g, color, 0, .84, .68, 3.54, .14, 1.15);
    for (const s of [-1, 1]) box(g, ink, s * 1.46, .39, .68, .19, .78, .92);
  }

  theme();
  // Include walls as occluders, so an exhibit behind a wall can't take the tap.
  const owners = new Map<T.Object3D, typeof hotspots[number]>();
  for (const h of hotspots) {
    owners.set(h.group, h);
    owners.set(h.ring, h);
    owners.set(h.halo, h);
  }
  const targets = [...new Set([...owners.keys(), ...cuts.map(c => c.group)])];
  const local = new T.Vector3();
  return {
    rooms, walls, theme,
    // A point just beyond a doorway exhibit (the Exit arch), for walking out through it.
    doorway(data: Exhibit) {
      const h = hotspots.find(spot => spot.data === data);
      if (!h) return;
      const dx = h.group.position.x - h.ring.position.x, dz = h.group.position.z - h.ring.position.z;
      const length = Math.hypot(dx, dz) || 1;
      return { x: h.group.position.x + dx / length * 1.1, z: h.group.position.z + dz / length * 1.1 };
    },
    pick(ray: T.Raycaster) {
      // Raycaster also intersects invisible meshes, including cutaway walls.
      for (const { object } of ray.intersectObjects(targets, true)) {
        let root = object;
        while (root.visible && root.parent && root.parent !== scene) root = root.parent;
        if (root.visible) return owners.get(root);
      }
    },
    update(position: T.Vector3, camera: T.Camera, room: Room, reading?: Exhibit) {
      // Cut away foreground walls and their fittings when they would cover the visitor.
      for (const cut of cuts) {
        const { group: g, width } = cut;
        const angle = g.rotation.y;
        local.copy(position).sub(g.position).applyAxisAngle(T.Object3D.DEFAULT_UP, -angle);
        const side = (camera.position.x - g.position.x) * Math.sin(angle) + (camera.position.z - g.position.z) * Math.cos(angle);
        g.visible = Math.abs(local.x) > width / 2 + 2.2 || Math.abs(local.z) > 5 || side * local.z > .001;
      }
      for (const s of lobbySigns) s.visible = room.id !== 'lobby';
      let nearest;
      let distance = 1.6;
      for (const h of hotspots) {
        if (h.room !== room) continue;
        const d = Math.hypot(position.x - h.ring.position.x, position.z - h.ring.position.z);
        if (d <= 1.6 && h.data === reading) { nearest = h; break; }
        if (d <= distance) { nearest = h; distance = d; }
      }
      for (const h of hotspots) {
        h.ring.material = h === nearest ? active : normal;
        h.halo.scale.setScalar(h === nearest ? 1.28 : 1);
        h.outline.visible = h === nearest;
      }
      return nearest?.data;
    },
  };
}
