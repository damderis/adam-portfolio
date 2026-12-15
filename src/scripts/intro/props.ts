import * as THREE from 'three';

function canvasTexture(
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) paint(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createProps(scene: THREE.Scene) {
  const props = new THREE.Group();
  scene.add(props);
  const matte = (color: number) => new THREE.MeshStandardMaterial({ color, flatShading: true });
  const paper = matte(0xfaf7ed);
  const edge = matte(0xebe6d6);
  const plaster = matte(0xf0e7d6);
  const trim = matte(0xf9f1e0);
  const threshold = matte(0xd7c7a6);
  const roof = matte(0x39556a);
  const darkRoof = matte(0x293e51);
  const navy = matte(0x22405a);
  const navyInset = matte(0x2d4d67);
  const wood = matte(0x98674a);
  const woodGrain = matte(0x7d5037);
  const woodEdge = matte(0xb4835f);
  const page = matte(0xf7efd8);
  const pageEdge = matte(0xe0d1ac);
  const interior = matte(0x243948);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc3a96a, roughness: 0.43, metalness: 0.45 });
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 96);
  function block(
    parent: THREE.Group, material: THREE.Material,
    x: number, y: number, z: number, width: number, height: number, depth: number,
  ) {
    const mesh = new THREE.Mesh(cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  }
  function disc(material: THREE.Material, radius: number, height: number, y: number) {
    const mesh = new THREE.Mesh(cylinder, material);
    mesh.position.y = y;
    mesh.scale.set(radius, height, radius);
    props.add(mesh);
  }
  function image(parent: THREE.Group, texture: THREE.Texture, width: number, height: number) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.92 }),
    );
    parent.add(mesh);
    return mesh;
  }

  disc(edge, 2.2, 0.14, -0.099);
  disc(paper, 2.175, 0.04, -0.020);
  const inlay = new THREE.Mesh(new THREE.RingGeometry(2.09, 2.105, 96), edge);
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = 0.001;
  props.add(inlay);

  const shadowMap = canvasTexture(128, 128, context => {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 63);
    gradient.addColorStop(0, 'rgba(26, 16, 10, .42)');
    gradient.addColorStop(0.65, 'rgba(26, 16, 10, .18)');
    gradient.addColorStop(1, 'rgba(26, 16, 10, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  });
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowMap, transparent: true, depthWrite: false,
  });
  function shadow(x: number, y: number, z: number, width: number, depth: number) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), shadowMaterial);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    props.add(mesh);
  }
  shadow(0, -0.174, 0.18, 5.75, 5.15);
  shadow(-1.11, 0.003, -0.82, 1.71, 1.52);
  shadow(1.13, 0.003, -0.56, 1.34, 1.20);

  const house = new THREE.Group();
  house.position.set(-1.13, 0, -0.87);
  props.add(house);
  for (const side of [-1, 1]) {
    block(house, plaster, side * 0.625, 0.971, 0, 0.21, 1.942, 0.15);
    block(house, trim, side * 0.703, 0.98, 0.089, 0.067, 1.96, 0.04);
    block(house, trim, side * 0.554, 0.955, 0.089, 0.068, 1.91, 0.044);
    block(house, threshold, side * 0.626, 0.075, 0.025, 0.214, 0.15, 0.192);
  }
  block(house, plaster, -0.671, 0.972, -0.498, 0.134, 1.944, 0.848);
  block(house, interior, 0, 0.967, -0.903, 1.24, 1.934, 0.018);
  block(house, interior, 0, 0.011, -0.478, 1.107, 0.022, 0.858);
  block(house, threshold, 0, 0.0125, 0.149, 1.19, 0.025, 0.30);
  block(house, trim, 0, 1.925, 0.091, 1.18, 0.076, 0.06);

  const gable = new THREE.Shape();
  gable.moveTo(-0.732, 1.942);
  gable.lineTo(0.732, 1.942);
  gable.lineTo(0, 2.487);
  gable.closePath();
  const pediment = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.14, bevelEnabled: false }), plaster);
  pediment.position.z = -0.073;
  house.add(pediment);
  const eave = 0.792;
  const rise = 0.584;
  const slope = Math.atan2(rise, eave);
  const rafterLength = Math.hypot(eave, rise);
  for (const side of [-1, 1]) {
    const panel = block(house, roof, side * eave / 2, 1.948 + rise / 2, -0.431, rafterLength + 0.04, 0.088, 1.108);
    panel.rotation.z = -side * slope;
    const face = block(house, darkRoof, panel.position.x, panel.position.y, 0.14, rafterLength + 0.065, 0.105, 0.04);
    face.rotation.z = panel.rotation.z;
    for (const z of [-0.82, -0.60, -0.38, -0.16, 0.06]) {
      const seam = block(house, darkRoof, panel.position.x + side * 0.029, panel.position.y + 0.044, z,
        rafterLength - 0.037, 0.012, 0.013);
      seam.rotation.z = panel.rotation.z;
    }
  }
  block(house, darkRoof, 0, 2.557, -0.429, 0.062, 0.04, 1.15);

  const sign = canvasTexture(384, 104, context => {
    context.fillStyle = '#22405a';
    context.fillRect(0, 0, 384, 104);
    context.strokeStyle = '#c3a96a';
    context.lineWidth = 2;
    context.strokeRect(9, 9, 366, 86);
    context.fillStyle = '#f2dfaa';
    context.font = '42px Georgia, serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('The rooms', 192, 53);
  });
  block(house, brass, 0, 2.09, 0.079, 0.55, 0.154, 0.035);
  image(house, sign, 0.535, 0.145).position.set(0, 2.09, 0.098);

  const door = new THREE.Group();
  door.position.set(-1.65, 0.025, -0.87);
  props.add(door);
  block(door, navy, 0.52, 0.94, 0, 1.04, 1.88, 0.076);
  for (const [y, height] of [[0.467, 0.67], [1.341, 0.84]]) {
    block(door, darkRoof, 0.52, y, 0.039, 0.79, height, 0.015);
    block(door, navyInset, 0.52, y, 0.049, 0.724, height - 0.066, 0.014);
    block(door, navy, 0.52, y, 0.06, 0.598, height - 0.192, 0.011);
  }
  block(door, brass, 0.916, 0.939, 0.048, 0.052, 0.109, 0.014);
  block(door, brass, 0.916, 0.967, 0.073, 0.026, 0.023, 0.05);
  block(door, brass, 0.877, 0.969, 0.098, 0.105, 0.022, 0.026);
  for (const y of [0.27, 1.58]) block(door, brass, 0.031, y, 0.045, 0.035, 0.085, 0.015);

  const lectern = new THREE.Group();
  lectern.position.set(1.13, 0, -0.70);
  props.add(lectern);
  block(lectern, woodGrain, 0, 0.035, 0.047, 0.77, 0.07, 0.51);
  block(lectern, woodEdge, 0, 0.077, 0.047, 0.69, 0.027, 0.45);
  block(lectern, wood, 0, 0.149, 0.04, 0.438, 0.125, 0.334);
  block(lectern, woodEdge, 0, 0.215, 0.04, 0.375, 0.035, 0.285);
  block(lectern, wood, 0, 0.503, 0.029, 0.315, 0.55, 0.249);
  block(lectern, woodGrain, 0, 0.499, 0.156, 0.214, 0.465, 0.013);
  block(lectern, woodEdge, 0, 0.499, 0.165, 0.166, 0.422, 0.014);
  block(lectern, woodGrain, 0, 0.771, 0.026, 0.43, 0.051, 0.37);
  const head = new THREE.Group();
  head.position.set(0, 1.087, -0.107);
  head.rotation.x = -0.60;
  lectern.add(head);
  block(head, wood, 0, 0, -0.007, 0.847, 0.85, 0.09);
  block(head, woodEdge, 0, 0.001, 0.04, 0.817, 0.819, 0.012);
  block(head, woodGrain, 0, -0.411, 0.098, 0.839, 0.047, 0.11);
  block(head, woodEdge, 0, -0.429, 0.153, 0.848, 0.019, 0.027);

  const book = new THREE.Group();
  book.position.set(1.13, 1.16, -0.70);
  book.rotation.x = -0.60;
  props.add(book);
  block(book, navy, 0, 0, -0.074, 0.64, 0.80, 0.031);
  block(book, navy, -0.315, 0, -0.003, 0.042, 0.80, 0.148);
  block(book, pageEdge, 0.005, 0, -0.01, 0.574, 0.752, 0.105);
  for (const z of [-0.052, -0.033, -0.018, 0.009, 0.024]) {
    block(book, page, 0.005, 0, z, 0.578, 0.756, 0.006);
  }
  block(book, page, 0.005, 0, 0.045, 0.576, 0.758, 0.012);

  const cover = new THREE.Group();
  cover.position.set(-0.32, 0, 0.067);
  book.add(cover);
  block(cover, navy, 0.32, 0, 0, 0.64, 0.80, 0.027);
  block(cover, page, 0.322, 0, -0.015, 0.575, 0.752, 0.006);
  const coverTexture = canvasTexture(512, 640, context => {
    context.fillStyle = '#22405a';
    context.fillRect(0, 0, 512, 640);
    const shine = context.createRadialGradient(369, 103, 10, 369, 103, 489);
    shine.addColorStop(0, 'rgba(91, 144, 175, .54)');
    shine.addColorStop(1, 'rgba(29, 53, 73, 0)');
    context.fillStyle = shine;
    context.fillRect(0, 0, 512, 640);
    for (let x = 0; x < 512; x += 3) {
      context.fillStyle = x % 9 === 0 ? 'rgba(230, 224, 185, .036)' : 'rgba(0, 15, 32, .09)';
      context.fillRect(x, 0, 1, 640);
    }
    for (let y = 0; y < 640; y += 3) {
      context.fillStyle = y % 9 === 0 ? 'rgba(0, 15, 32, .11)' : 'rgba(230, 224, 185, .044)';
      context.fillRect(0, y, 512, 1);
    }
    context.fillStyle = '#172e43';
    context.fillRect(0, 0, 37, 640);
    const foil = context.createLinearGradient(66, 244, 447, 361);
    foil.addColorStop(0, '#e8dba9');
    foil.addColorStop(0.38, '#c3a96a');
    foil.addColorStop(0.52, '#f4e9c4');
    foil.addColorStop(0.70, '#b2965a');
    foil.addColorStop(1, '#e3d39f');
    context.strokeStyle = foil;
    context.lineWidth = 2;
    context.strokeRect(53, 31, 428, 578);
    context.strokeRect(62, 40, 410, 560);
    context.fillStyle = foil;
    context.font = '86px Georgia, serif';
    context.fillText('Adam’s', 90, 296);
    context.font = 'italic 86px Georgia, serif';
    context.fillText('workbook.', 86, 390, 361);
    context.fillRect(92, 433, 77, 2);
  });
  image(cover, coverTexture, 0.639, 0.799).position.set(0.32, 0, 0.014);

  function theme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    paper.color.set(dark ? 0x1b2124 : 0xfaf7ed);
    edge.color.set(dark ? 0x333b3f : 0xebe6d6);
    plaster.color.set(dark ? 0x393e3f : 0xf0e7d6);
    trim.color.set(dark ? 0x686a63 : 0xf9f1e0);
    threshold.color.set(dark ? 0x534d41 : 0xd7c7a6);
    wood.color.set(dark ? 0x754e39 : 0x98674a);
    woodEdge.color.set(dark ? 0x976d4f : 0xb4835f);
  }

  theme();
  return { door, book, cover, theme };
}
