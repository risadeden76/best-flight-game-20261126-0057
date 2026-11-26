// Terrain of the archipelago: a procedural heightmap island with a volcanic cone,
// a sandy coastline, a lagoon, palm groves, the lit coastal runway and the ring course.
// terrainHeight(x, z) is the single source of truth for the mesh, the flight model
// (terrain collisions) and the runway flattening, so the picture and the physics agree.
import { PALETTE, RUNWAY, RINGS, WORLD } from './config.js';
import { createRandom, makeNoise } from './random.js';

// three.min.js loads as a classic script in index.html and sets window.THREE;
// the modules below read the global instead of importing the UMD build.
const THREE = window.THREE;

const VOLCANO = { x: -420, z: -480, height: 185, radius: 420 };
const SECOND_PEAK = { x: 520, z: -620, height: 95, radius: 300 };
const LAGOON = { x: 430, z: 260, radius: 190 };

let noise = makeNoise(7);

export function setTerrainSeed(seed) {
  noise = makeNoise(seed);
}

/** Ground height at (x, z). Sea level is 0; beaches sit just above it. */
export function terrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  // Island mask: high in the middle, falling to the sea at the edge.
  const mask = Math.max(0, 1 - Math.pow(dist / 1150, 2.2));
  let h = 14 * mask + 34 * mask * mask * noise(x * 0.004 + 5, z * 0.004 + 9);
  h += 26 * mask * Math.max(0, noise(x * 0.012 + 40, z * 0.012 + 3));
  // Volcanic cone and a smaller second peak.
  const dv = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  h += VOLCANO.height * Math.max(0, 1 - dv / VOLCANO.radius) ** 1.6;
  const dp = Math.hypot(x - SECOND_PEAK.x, z - SECOND_PEAK.z);
  h += SECOND_PEAK.height * Math.max(0, 1 - dp / SECOND_PEAK.radius) ** 1.5;
  // Crater bowl at the volcano summit.
  if (dv < 90) h -= 26 * (1 - dv / 90);
  // Lagoon: a shallow bowl of sand and clear water near the east beach.
  const dl = Math.hypot(x - LAGOON.x, z - LAGOON.z);
  if (dl < LAGOON.radius) h = Math.min(h, 1.2 + 2.5 * (dl / LAGOON.radius));
  // Flatten a pad for the coastal runway so takeoffs and landings are fair.
  const rx = Math.abs(x - RUNWAY.x); const rz = Math.abs(z - RUNWAY.z);
  const pad = Math.max(0, 1 - Math.max(rx / (RUNWAY.length / 2 + 60), rz / 110));
  if (pad > 0) h = h * (1 - pad) + RUNWAY.surfaceY * pad;
  // Open sea outside the island.
  if (dist > 1150) h = -6 - (dist - 1150) * 0.01;
  return h;
}

function groundColor(h, x, z, out) {
  if (h < 1.6) return out.setHex(PALETTE.sand);
  if (h < 7) return out.setHex(PALETTE.grass);
  if (h > 120) return out.setHex(PALETTE.rock);
  if (h > 60) return out.setHex(PALETTE.jungle).lerp(new THREE.Color(PALETTE.rock), (h - 60) / 90);
  const n = noise(x * 0.02, z * 0.02) * 0.5 + 0.5;
  return out.setHex(PALETTE.grass).lerp(new THREE.Color(PALETTE.jungle), n);
}

export function buildTerrain(scene) {
  const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, 150, 150);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i); const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    groundColor(h, x, z, c);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.receiveShadow = true;
  scene.add(ground);

  // Sea: a wide warm-tinted plane that catches the sunset.
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(7000, 7000),
    new THREE.MeshPhongMaterial({ color: PALETTE.seaDeep, specular: 0xff9a50, shininess: 90, transparent: true, opacity: 0.94 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  scene.add(sea);

  // Volcano crater glow: an ember disc plus a lazy smoke column.
  const crater = new THREE.Mesh(
    new THREE.CircleGeometry(46, 24),
    new THREE.MeshBasicMaterial({ color: PALETTE.lava }),
  );
  crater.rotation.x = -Math.PI / 2;
  crater.position.set(VOLCANO.x, terrainHeight(VOLCANO.x, VOLCANO.z) + 1.5, VOLCANO.z);
  scene.add(crater);
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0x8a7a72, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 5; i += 1) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(16 + i * 5, 10, 8), smokeMat);
    puff.position.set(VOLCANO.x + i * 9, terrainHeight(VOLCANO.x, VOLCANO.z) + 30 + i * 22, VOLCANO.z - i * 6);
    puff.scale.y = 0.7;
    scene.add(puff);
  }
  return { volcano: VOLCANO };
}

export function buildPalms(scene, seed) {
  const rand = createRandom(seed + 101);
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7a5230 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2f7a33, side: THREE.DoubleSide });
  let placed = 0; let tries = 0;
  while (placed < 70 && tries < 600) {
    tries += 1;
    const x = (rand() * 2 - 1) * 1050;
    const z = (rand() * 2 - 1) * 1050;
    const h = terrainHeight(x, z);
    if (h < 2 || h > 9) continue;
    if (Math.abs(z - RUNWAY.z) < 60 && Math.abs(x - RUNWAY.x) < RUNWAY.length / 2 + 40) continue;
    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 9, 6), trunkMat);
    trunk.position.y = 4.5; trunk.rotation.z = 0.12;
    palm.add(trunk);
    for (let l = 0; l < 6; l += 1) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7, 4), leafMat);
      const a = (l / 6) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 2.2, 9.2, Math.sin(a) * 2.2);
      leaf.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
      palm.add(leaf);
    }
    palm.position.set(x, h, z);
    palm.rotation.y = placed * 1.7;
    group.add(palm);
    placed += 1;
  }
  scene.add(group);
  return group;
}

export function buildClouds(scene) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffe8cc, transparent: true, opacity: 0.8 });
  const spots = [
    [-700, 260, -700, 90], [200, 300, -900, 120], [800, 240, -300, 80],
    [-300, 280, 500, 100], [650, 320, 700, 110], [0, 350, 0, 130],
    [-950, 230, 200, 70], [950, 260, -800, 90],
  ];
  for (const [x, y, z, s] of spots) {
    const cloud = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s * (0.35 + i * 0.12), 10, 8), mat);
      puff.position.set((i - 1.5) * s * 0.55, (i % 2) * s * 0.12, (i % 3 - 1) * s * 0.2);
      puff.scale.y = 0.32;
      cloud.add(puff);
    }
    cloud.position.set(x, y, z);
    group.add(cloud);
  }
  scene.add(group);
  return group;
}

export function buildRunway(scene) {
  const group = new THREE.Group();
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(RUNWAY.length, 0.6, RUNWAY.width),
    new THREE.MeshLambertMaterial({ color: PALETTE.runway }),
  );
  strip.position.set(RUNWAY.x, RUNWAY.surfaceY, RUNWAY.z);
  group.add(strip);
  // Centreline dashes.
  const dashMat = new THREE.MeshBasicMaterial({ color: PALETTE.runwayMark });
  for (let x = -RUNWAY.length / 2 + 20; x < RUNWAY.length / 2 - 10; x += 30) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 1.6), dashMat);
    dash.position.set(RUNWAY.x + x, RUNWAY.surfaceY + 0.4, RUNWAY.z);
    group.add(dash);
  }
  // Edge lights: warm amber studs down both sides, plus green threshold lights.
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffc23d });
  const endMat = new THREE.MeshBasicMaterial({ color: 0x39d98a });
  for (let x = -RUNWAY.length / 2; x <= RUNWAY.length / 2; x += 28) {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), edgeMat);
      lamp.position.set(RUNWAY.x + x, RUNWAY.surfaceY + 1, RUNWAY.z + side * (RUNWAY.width / 2 + 2));
      group.add(lamp);
    }
  }
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 6), endMat);
    lamp.position.set(RUNWAY.x + side * RUNWAY.length / 2, RUNWAY.surfaceY + 1, RUNWAY.z);
    group.add(lamp);
  }
  scene.add(group);
  return group;
}

/** The ring course: an arc around the island, each ring a glowing torus. */
export function buildRings(scene, seed) {
  const rand = createRandom(seed + 55);
  const group = new THREE.Group();
  const rings = [];
  const course = [
    [60, 70, 380], [260, 95, 60], [330, 120, -320], [80, 140, -620],
    [-320, 150, -560], [-560, 120, -180], [-480, 90, 240], [-220, 65, 520],
  ];
  for (let i = 0; i < RINGS.count; i += 1) {
    const [x, y, z] = course[i];
    const jy = (rand() * 2 - 1) * 8;
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(RINGS.radius, 1.6, 12, 40),
      new THREE.MeshBasicMaterial({ color: PALETTE.ringGold }),
    );
    mesh.position.set(x, y + jy, z);
    // Face each ring toward the previous one so the course reads as a path.
    const prev = course[(i + RINGS.count - 1) % RINGS.count];
    mesh.lookAt(prev[0], prev[1], prev[2]);
    group.add(mesh);
    // A small beacon light above each ring.
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 8, 6),
      new THREE.MeshBasicMaterial({ color: PALETTE.ringGold }),
    );
    beacon.position.set(x, y + jy + RINGS.radius + 6, z);
    group.add(beacon);
    rings.push({ mesh, beacon, pos: new THREE.Vector3(x, y + jy, z), passed: false });
  }
  scene.add(group);
  return rings;
}

/** A low sun disc on the horizon plus a warm haze band, for the golden-hour read. */
export function buildSun(scene) {
  const group = new THREE.Group();
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(70, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }),
  );
  sun.position.set(-1900, 150, -1100);
  sun.lookAt(0, 60, 0);
  group.add(sun);
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(130, 32),
    new THREE.MeshBasicMaterial({ color: 0xff9e57, transparent: true, opacity: 0.35, fog: false }),
  );
  halo.position.copy(sun.position).multiplyScalar(1.001);
  halo.lookAt(0, 60, 0);
  group.add(halo);
  scene.add(group);
  return group;
}
