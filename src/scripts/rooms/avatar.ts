import * as THREE from 'three';

export function createAvatar() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const matte = (color: number) => new THREE.MeshStandardMaterial({ color, flatShading: true });
  const skin = matte(0x8a5a3c);
  const hair = matte(0x15130f);
  const navy = matte(0x1f3047);
  const collar = matte(0x2d435d);
  const white = matte(0xf1f1ee);
  const trousers = matte(0x2b2d30);
  const black = matte(0x1a1a19);
  const silver = new THREE.MeshStandardMaterial({
    color: 0xc9ced1,
    flatShading: true,
    metalness: 0.3,
    roughness: 0.45,
  });

  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const ellipsoid = (
    parent: THREE.Group, material: THREE.Material,
    x: number, y: number, z: number, width: number, height: number, depth: number,
  ) => {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width / 2, height / 2, depth / 2);
    parent.add(mesh);
    return mesh;
  };
  const block = (
    parent: THREE.Group, material: THREE.Material,
    x: number, y: number, z: number, width: number, height: number, depth: number,
  ) => {
    const mesh = new THREE.Mesh(box, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  };

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 64;
  const context = shadowCanvas.getContext('2d');
  if (context) {
    const fade = context.createRadialGradient(32, 32, 2, 32, 32, 31);
    fade.addColorStop(0, 'rgba(24, 20, 14, 0.32)');
    fade.addColorStop(0.6, 'rgba(24, 20, 14, 0.20)');
    fade.addColorStop(1, 'rgba(24, 20, 14, 0)');
    context.fillStyle = fade;
    context.fillRect(0, 0, 64, 64);
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    shadowTexture.colorSpace = THREE.SRGBColorSpace;
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.88),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    root.add(shadow);
  }

  block(body, trousers, 0, 0.58, 0, 0.37, 0.18, 0.23);
  ellipsoid(body, navy, 0, 0.83, 0, 0.49, 0.57, 0.30);
  ellipsoid(body, white, 0, 0.89, 0.124, 0.31, 0.47, 0.12);
  for (const side of [-1, 1]) {
    const placket = block(body, navy, side * 0.116, 0.855, 0.134, 0.094, 0.36, 0.07);
    placket.rotation.z = side * -0.14;
    const lapel = block(body, collar, side * 0.115, 1.035, 0.155, 0.077, 0.14, 0.029);
    lapel.rotation.z = side * 0.39;
  }
  // One strap from the right shoulder down to the bag: across the chest to its front top corner,
  // and across the back to its back top corner. Each piece spans two points, so the joins meet.
  const up = new THREE.Vector3(0, 1, 0);
  const strap = (...points: [number, number, number][]) => {
    for (let i = 1; i < points.length; i++) {
      const a = new THREE.Vector3(...points[i - 1]);
      const b = new THREE.Vector3(...points[i]);
      const piece = new THREE.Mesh(box, black);
      piece.position.copy(a).add(b).multiplyScalar(0.5);
      piece.scale.set(0.05, a.distanceTo(b) + 0.02, 0.022);
      piece.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
      body.add(piece);
    }
  };
  strap([-0.155, 1.074, 0.184], [0.15, 0.71, 0.19], [0.245, 0.585, 0.16]);
  strap([-0.153, 1.083, -0.133], [0.13, 0.70, -0.15], [0.245, 0.585, -0.18]);
  block(body, black, -0.154, 1.064, 0.029, 0.05, 0.035, 0.292).rotation.z = 0.19;
  // A laptop sling bag (messenger style) flat against the outside of the left thigh, face outward.
  const bag = new THREE.Group();
  bag.position.set(0.245, 0.45, -0.01);
  bag.rotation.y = Math.PI / 2;
  body.add(bag);
  block(bag, black, 0, 0, 0, 0.36, 0.27, 0.07);
  block(bag, matte(0x262624), 0, 0.045, 0.039, 0.365, 0.19, 0.012);
  block(bag, silver, 0, -0.035, 0.047, 0.05, 0.035, 0.008);

  const legs: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, 0.62, 0);
    ellipsoid(leg, trousers, 0, -0.27, 0, 0.185, 0.58, 0.205);
    ellipsoid(leg, black, 0, -0.55, 0.049, 0.195, 0.14, 0.32);
    legs.push(leg);
    body.add(leg);

    const arm = new THREE.Group();
    arm.position.set(side * 0.237, 1.02, 0);
    arm.rotation.z = side * 0.16;
    ellipsoid(arm, navy, 0, -0.15, 0, 0.152, 0.37, 0.168);
    ellipsoid(arm, skin, 0, -0.346, 0.003, 0.111, 0.14, 0.12);
    arms.push(arm);
    body.add(arm);
  }

  ellipsoid(body, skin, 0, 1.106, 0.017, 0.194, 0.216, 0.183);
  ellipsoid(body, skin, 0, 1.337, 0.024, 0.444, 0.478, 0.375);
  for (const side of [-1, 1]) {
    ellipsoid(body, skin, side * 0.211, 1.322, 0.027, 0.089, 0.118, 0.112);
    ellipsoid(body, black, side * 0.087, 1.349, 0.199, 0.042, 0.046, 0.024);
  }
  ellipsoid(body, skin, 0, 1.309, 0.21, 0.072, 0.074, 0.065);

  ellipsoid(body, hair, 0, 1.508, -0.008, 0.458, 0.225, 0.388);
  ellipsoid(body, hair, 0, 1.411, -0.092, 0.438, 0.312, 0.232);
  ellipsoid(body, hair, -0.183, 1.436, 0.035, 0.153, 0.236, 0.255).rotation.z = -0.13;
  ellipsoid(body, hair, 0.183, 1.44, 0.023, 0.15, 0.248, 0.253).rotation.z = 0.13;
  // Offset the waves around a loose centre part.
  ellipsoid(body, hair, -0.105, 1.543, 0.086, 0.225, 0.159, 0.22).rotation.z = 0.36;
  ellipsoid(body, hair, 0.098, 1.542, 0.077, 0.229, 0.164, 0.25).rotation.z = -0.27;
  ellipsoid(body, hair, -0.119, 1.473, 0.147, 0.14, 0.19, 0.127).rotation.z = -0.52;
  ellipsoid(body, hair, -0.062, 1.456, 0.169, 0.102, 0.165, 0.10).rotation.z = 0.5;
  ellipsoid(body, hair, 0.092, 1.473, 0.163, 0.127, 0.188, 0.116).rotation.z = -0.63;
  ellipsoid(body, hair, 0.151, 1.447, 0.143, 0.105, 0.139, 0.10).rotation.z = -0.43;

  const frame = new THREE.Shape();
  frame.moveTo(-0.06, -0.051);
  frame.lineTo(0.06, -0.051);
  frame.quadraticCurveTo(0.084, -0.051, 0.089, -0.025);
  frame.lineTo(0.091, 0.029);
  frame.quadraticCurveTo(0.091, 0.051, 0.068, 0.051);
  frame.lineTo(-0.068, 0.051);
  frame.quadraticCurveTo(-0.091, 0.051, -0.091, 0.029);
  frame.lineTo(-0.089, -0.025);
  frame.quadraticCurveTo(-0.084, -0.051, -0.06, -0.051);
  const frameCurve = new THREE.CatmullRomCurve3(
    frame.getPoints(5).slice(0, -1).map(point => new THREE.Vector3(point.x, point.y, 0)),
    true,
  );
  const frameGeometry = new THREE.TubeGeometry(frameCurve, 36, 0.006, 5, true);
  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(frameGeometry, silver);
    lens.position.set(side * 0.103, 1.349, 0.215);
    lens.rotation.y = side * 0.12;
    body.add(lens);
    const temple = block(body, silver, side * 0.199, 1.379, 0.129, 0.011, 0.012, 0.154);
    temple.rotation.y = side * -0.13;
  }
  ellipsoid(body, silver, 0, 1.369, 0.23, 0.051, 0.014, 0.015);

  let stride = 0;
  let idle = 0;
  let swing = 0;
  return {
    root,
    update(dt: number, dx: number, dz: number, reduced: boolean, holdingBook = 0) {
      const distance = Math.hypot(dx, dz);
      const walking = distance > 0.0001;
      const responsiveness = 1 - Math.exp(-dt * 16);
      if (walking) {
        const target = Math.atan2(dx, dz);
        const turn = target - root.rotation.y;
        root.rotation.y = reduced
          ? target
          : root.rotation.y + Math.atan2(Math.sin(turn), Math.cos(turn)) * responsiveness;
        stride = (stride + distance * 8.5) % (2 * Math.PI);
      }
      swing = THREE.MathUtils.lerp(swing, walking ? Math.sin(stride) * 0.51 : 0, responsiveness);
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      arms[0].rotation.x = THREE.MathUtils.lerp(-swing * 0.79, -1.26, holdingBook);
      arms[1].rotation.x = THREE.MathUtils.lerp(swing * 0.79, -1.26, holdingBook);

      idle += dt;
      const bob = walking ? Math.abs(Math.sin(stride)) * 0.027 : Math.sin(idle * 2.4) * 0.009;
      body.position.y = reduced ? 0 : THREE.MathUtils.lerp(body.position.y, bob, responsiveness);
    },
  };
}
