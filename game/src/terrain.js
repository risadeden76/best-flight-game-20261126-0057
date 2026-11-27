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
  // The pad is fully flat (pad = 1) over the whole strip, then blends out
  // over 60 m past each end and 70 m to each side. (The old formula faded
  // from the centre, so the strip's ends sat ~4 m below the surrounding
  // ground — the runway read as a distant sliver from the final approach
  // because the near half was buried under its own terrain.)
  const rx = Math.abs(x - RUNWAY.x); const rz = Math.abs(z - RUNWAY.z);
  const padX = 1 - Math.max(0, (rx - RUNWAY.length / 2) / 60);
  const padZ = 1 - Math.max(0, (rz - 40) / 70);
  const pad = Math.max(0, Math.min(padX, padZ));
  if (pad > 0) h = h * (1 - pad) + RUNWAY.surfaceY * pad;
  // Open sea outside the island.
  if (dist > 1150) h = -6 - (dist - 1150) * 0.01;
  return h;
}

function groundColor(h, x, z, out, slope) {
  const dist = Math.hypot(x, z);
  // Wide sand band hugs the coastline, so the island reads as beaches, not a green disc.
  if (h < 2.6 || (dist > 980 && h < 5)) return out.setHex(PALETTE.sand);
  // Steep ground is bare rock — cliff faces and the volcano's flanks.
  if (slope > 0.55 || h > 120) return out.setHex(PALETTE.rock);
  if (h > 60) return out.setHex(PALETTE.jungle).lerp(new THREE.Color(PALETTE.rock), (h - 60) / 90);
  // Patchwork fields: two greens plus dry golden grass, so the ground is never one flat tint.
  const n = noise(x * 0.02, z * 0.02) * 0.5 + 0.5;
  const patch = noise(x * 0.055 + 31, z * 0.055 + 17) * 0.5 + 0.5;
  const dry = new THREE.Color(0x8a7d3a);
  out.setHex(PALETTE.grass).lerp(new THREE.Color(PALETTE.jungle), n);
  if (patch > 0.62) out.lerp(dry, (patch - 0.62) * 1.8);
  return out;
}

export function buildTerrain(scene) {
  const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, 200, 200);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i); const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    // Slope from a finite difference: steep faces get rock, flats keep grass.
    const slope = Math.max(Math.abs(terrainHeight(x + 12, z) - h), Math.abs(terrainHeight(x, z + 12) - h)) / 12;
    groundColor(h, x, z, c, slope);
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
    new THREE.MeshPhongMaterial({ color: PALETTE.seaDeep, specular: 0xffb060, shininess: 140, transparent: true, opacity: 0.94 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  scene.add(sea);

  // Sun-glitter path: a warm additive streak on the water running from the
  // island toward the low sun, so the sea reads as glittering, not flat.
  // Sun azimuth 245 deg: the streak's long axis runs along that bearing.
  const glitterGeo = new THREE.PlaneGeometry(110, 1900);
  glitterGeo.rotateX(-Math.PI / 2);
  glitterGeo.rotateY((245 * Math.PI) / 180);
  const glitter = new THREE.Mesh(
    glitterGeo,
    new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glitter.position.set(-820, 0.6, -380);
  scene.add(glitter);
  const glitterCoreGeo = new THREE.PlaneGeometry(42, 1500);
  glitterCoreGeo.rotateX(-Math.PI / 2);
  glitterCoreGeo.rotateY((245 * Math.PI) / 180);
  const glitterCore = new THREE.Mesh(
    glitterCoreGeo,
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glitterCore.position.set(-820, 0.7, -380);
  scene.add(glitterCore);

  // Volcano crater glow: an ember disc, a glowing rim, and a rising plume.
  // The plume is a column of puffs that grows, thins and drifts downwind as
  // it climbs, so it reads as smoke leaving the crater — never as a ball
  // floating above the mountain (the v3 cover's grey sphere is gone).
  const crater = new THREE.Mesh(
    new THREE.CircleGeometry(46, 24),
    new THREE.MeshBasicMaterial({ color: PALETTE.lava }),
  );
  crater.rotation.x = -Math.PI / 2;
  crater.position.set(VOLCANO.x, terrainHeight(VOLCANO.x, VOLCANO.z) + 1.5, VOLCANO.z);
  scene.add(crater);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(46, 3.5, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xff8a3c }),
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(VOLCANO.x, terrainHeight(VOLCANO.x, VOLCANO.z) + 2.5, VOLCANO.z);
  scene.add(rim);
  const craterTop = terrainHeight(VOLCANO.x, VOLCANO.z);
  // A soft, wide column: many overlapping puffs with small size steps and
  // jittered offsets, so it merges into one rising smoke column instead of
  // a stack of discs or a floating ball (the v3 cover's grey sphere is gone).
  const plumeCols = [0x4a3f3a, 0x5d4f48, 0x6e5c52, 0x7d6a5e, 0x8a7a72, 0x97867c, 0xa39088, 0xab9c92];
  const plumeJitter = [[0, 0], [7, 4], [-5, 7], [10, 2], [-8, 9], [4, 12], [-3, 5], [9, 10]];
  for (let i = 0; i < 8; i += 1) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(24 + i * 3.5, 10, 8),
      new THREE.MeshLambertMaterial({ color: plumeCols[i], transparent: true, opacity: 0.42 - i * 0.035 }),
    );
    // Drifts east (+x) and south (+z) with the wind as it rises and widens.
    puff.position.set(VOLCANO.x + i * 7 + plumeJitter[i][0], craterTop + 10 + i * 13, VOLCANO.z + i * 4 + plumeJitter[i][1]);
    puff.scale.y = 0.75;
    scene.add(puff);
  }
  // Embers: a few bright sparks just above the crater, catching the light.
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xffc23d });
  for (const [ex, ey, ez] of [[-12, 8, 6], [10, 14, -8], [0, 20, 12], [18, 6, 4]]) {
    const ember = new THREE.Mesh(new THREE.SphereGeometry(1.6, 6, 5), emberMat);
    ember.position.set(VOLCANO.x + ex, craterTop + ey, VOLCANO.z + ez);
    scene.add(ember);
  }
  return { volcano: VOLCANO };
}

export function buildPalms(scene, seed) {
  const rand = createRandom(seed + 101);
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7a5230 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2f7a33, side: THREE.DoubleSide });
  let placed = 0; let tries = 0;
  while (placed < 170 && tries < 1500) {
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

/** Scattered boulders and low bushes, so the fields are not empty green. */
export function buildRocksAndBushes(scene, seed) {
  const rand = createRandom(seed + 202);
  const group = new THREE.Group();
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x7a6a5c });
  const bushMat = new THREE.MeshLambertMaterial({ color: 0x2a5a26 });
  let placed = 0; let tries = 0;
  while (placed < 120 && tries < 900) {
    tries += 1;
    const x = (rand() * 2 - 1) * 1050;
    const z = (rand() * 2 - 1) * 1050;
    const h = terrainHeight(x, z);
    if (h < 2.5) continue;
    if (Math.abs(z - RUNWAY.z) < 50 && Math.abs(x - RUNWAY.x) < RUNWAY.length / 2 + 30) continue;
    const s = 1.5 + rand() * 3.5;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rockMat);
    rock.position.set(x, h + s * 0.3, z);
    rock.scale.y = 0.6 + rand() * 0.4;
    rock.rotation.y = rand() * Math.PI;
    group.add(rock);
    placed += 1;
  }
  placed = 0; tries = 0;
  while (placed < 160 && tries < 1000) {
    tries += 1;
    const x = (rand() * 2 - 1) * 1050;
    const z = (rand() * 2 - 1) * 1050;
    const h = terrainHeight(x, z);
    if (h < 2 || h > 40) continue;
    if (Math.abs(z - RUNWAY.z) < 50 && Math.abs(x - RUNWAY.x) < RUNWAY.length / 2 + 30) continue;
    const s = 1.2 + rand() * 2.2;
    const bush = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), bushMat);
    bush.position.set(x, h + s * 0.45, z);
    bush.scale.y = 0.6;
    group.add(bush);
    placed += 1;
  }
  scene.add(group);
  return group;
}

/** A small coastal village south of the runway: whitewashed houses with
 * terracotta roofs and warm lit windows, plus a striped lighthouse on the
 * beach — the golden-hour settlement the runway shot flies past. */
export function buildVillage(scene) {
  const group = new THREE.Group();
  const wallColors = [0xf5ead0, 0xffe9c4, 0xd8e8e0, 0xf2d8b8];
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xb5502a });
  const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const spots = [
    [140, 800], [175, 815], [210, 795], [245, 812], [160, 845], [200, 850],
    [240, 845], [120, 835], [275, 830], [185, 875], [225, 880], [150, 880],
    [260, 860], [105, 865],
  ];
  for (let i = 0; i < spots.length; i += 1) {
    const [x, z] = spots[i];
    const h = terrainHeight(x, z);
    const house = new THREE.Group();
    const wallMat = new THREE.MeshLambertMaterial({ color: wallColors[i % wallColors.length] });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 7), wallMat);
    walls.position.y = 2.5;
    house.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.6, 4), roofMat);
    roof.position.y = 6.8;
    roof.rotation.y = Math.PI / 4;
    house.add(roof);
    // Two lit windows facing the sea (south, +z) and one facing the runway.
    for (const [wx, wy, wz, ry] of [[-2.2, 2.6, 3.55, 0], [2.2, 2.6, 3.55, 0], [4.55, 2.6, 0, Math.PI / 2]]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), windowMat);
      win.position.set(wx, wy, wz);
      win.rotation.y = ry;
      house.add(win);
    }
    house.position.set(x, h, z);
    house.rotation.y = (i % 5) * 0.35 - 0.5;
    group.add(house);
  }
  // Lighthouse on the beach at the village's east end: white tower, orange
  // cap, glowing lamp — a landmark visible from the runway and the rings.
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 3, 22, 10),
    new THREE.MeshLambertMaterial({ color: 0xf5f2e8 }),
  );
  const lx = 320; const lz = 830;
  tower.position.set(lx, terrainHeight(lx, lz) + 11, lz);
  group.add(tower);
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.5, 2.4, 10),
    new THREE.MeshLambertMaterial({ color: 0xe8722a }),
  );
  band.position.set(lx, terrainHeight(lx, lz) + 14, lz);
  group.add(band);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }),
  );
  lamp.position.set(lx, terrainHeight(lx, lz) + 23.5, lz);
  group.add(lamp);
  scene.add(group);
  return group;
}

/** Colourful beach tents and a windsock by the runway, for the low-pass shot. */
export function buildBeachTents(scene) {
  const group = new THREE.Group();
  const tentColors = [0xe8722a, 0x2a9d8f, 0xffc23d, 0xd84a5a, 0x4a7ad8, 0x7dffb0];
  const tentSpots = [[-40, 700], [-10, 712], [25, 698], [60, 715], [95, 702], [130, 712]];
  for (let i = 0; i < tentSpots.length; i += 1) {
    const [x, z] = tentSpots[i];
    const h = terrainHeight(x, z);
    const tent = new THREE.Mesh(
      new THREE.ConeGeometry(4.5, 4, 6),
      new THREE.MeshLambertMaterial({ color: tentColors[i % tentColors.length] }),
    );
    tent.position.set(x, h + 2, z);
    group.add(tent);
  }
  // Windsock at the runway's west threshold: pole + orange cone pointing downwind.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 9, 6),
    new THREE.MeshLambertMaterial({ color: 0xdddddd }),
  );
  const wx = RUNWAY.x - RUNWAY.length / 2 - 24;
  pole.position.set(wx, RUNWAY.surfaceY + 4.5, RUNWAY.z - 24);
  group.add(pole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 5, 8),
    new THREE.MeshLambertMaterial({ color: 0xe8722a }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(wx + 2.5, RUNWAY.surfaceY + 8.6, RUNWAY.z - 24);
  group.add(sock);
  scene.add(group);
  return group;
}
export function buildClouds(scene) {
  const group = new THREE.Group();
  // High clouds: soft pale-gold puffs, lit from below by the sunset — six
  // puffs each, flattened, so they read as clouds instead of orange blobs.
  const mat = new THREE.MeshLambertMaterial({ color: 0xfff0d8, transparent: true, opacity: 0.55 });
  const spots = [
    [-700, 260, -700, 90], [200, 300, -900, 120], [800, 240, -300, 80],
    [-300, 280, 500, 100], [650, 320, 700, 110], [0, 350, 0, 130],
    [-950, 230, 200, 70], [950, 260, -800, 90], [-500, 300, -100, 95],
    [400, 270, -650, 85], [-250, 360, -100, 100], [900, 300, 300, 75],
  ];
  for (const [x, y, z, s] of spots) {
    const cloud = new THREE.Group();
    for (let i = 0; i < 6; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s * (0.3 + (i % 3) * 0.13), 10, 8), mat);
      puff.position.set((i - 2.5) * s * 0.5, ((i * 7) % 3) * s * 0.08, ((i * 5) % 3 - 1) * s * 0.22);
      puff.scale.y = 0.38;
      cloud.add(puff);
    }
    cloud.position.set(x, y, z);
    group.add(cloud);
  }
  // Thin high streaks: long flat wisps catching the last light.
  const streakMat = new THREE.MeshLambertMaterial({ color: 0xffd9b0, transparent: true, opacity: 0.4 });
  for (const [x, y, z, len] of [[-400, 380, -800, 420], [300, 400, 200, 520], [-800, 360, 400, 380], [600, 390, -600, 440]]) {
    const streak = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), streakMat);
    streak.scale.set(len, 7, 26);
    streak.position.set(x, y, z);
    streak.rotation.y = 0.5;
    group.add(streak);
  }
  // Low sea clouds: a few soft banks drifting just above the water, so the
  // horizon has depth below the flight level.
  const lowMat = new THREE.MeshLambertMaterial({ color: 0xf2c9a0, transparent: true, opacity: 0.5 });
  for (const [x, y, z, s] of [[-1000, 70, -600, 110], [900, 60, -950, 130], [-600, 80, 1000, 100], [1000, 75, 500, 120]]) {
    const cloud = new THREE.Group();
    for (let i = 0; i < 5; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s * (0.35 + (i % 3) * 0.12), 10, 8), lowMat);
      puff.position.set((i - 2) * s * 0.55, (i % 2) * s * 0.1, (i % 3 - 1) * s * 0.2);
      puff.scale.y = 0.28;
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
  // Threshold bars: white piano keys across the strip at both ends, so the
  // runway reads as a runway from the final approach, not a grey slab.
  const barMat = new THREE.MeshBasicMaterial({ color: PALETTE.runwayMark });
  for (const end of [-1, 1]) {
    for (let k = -3; k <= 3; k += 1) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(9, 0.2, 2.2), barMat);
      bar.position.set(RUNWAY.x + end * (RUNWAY.length / 2 - 10), RUNWAY.surfaceY + 0.4, RUNWAY.z + k * 3.2);
      group.add(bar);
    }
  }
  // PAPI lights: four boxes beside the west threshold (red/white pairs), the
  // glide-path cue a pilot watches on final — two red, two white on slope.
  const papiRed = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  const papiWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const papiX = RUNWAY.x - RUNWAY.length / 2 + 24;
  for (let k = 0; k < 4; k += 1) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.6, 2.6),
      k < 2 ? papiRed : papiWhite,
    );
    box.position.set(papiX, RUNWAY.surfaceY + 1.2, RUNWAY.z - RUNWAY.width / 2 - 9 - k * 4.5);
    group.add(box);
  }
  scene.add(group);
  return group;
}

/** Cyan boost rings: three gates between the gold rings — thread one for
 * +150 points and a 6-second speed surge. Smaller and cyan, never gold. */
export function buildBoostRings(scene) {
  const group = new THREE.Group();
  const boostRings = [];
  const course = [[300, 90, 140], [-200, 130, -420], [-380, 105, 30]];
  const cyan = 0x22d3ee;
  for (let i = 0; i < course.length; i += 1) {
    const [x, y, z] = course[i];
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(12, 1.8, 12, 48),
      new THREE.MeshBasicMaterial({ color: cyan }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 80, 0);
    group.add(mesh);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(15, 0.7, 8, 48),
      new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.3 }),
    );
    halo.position.copy(mesh.position);
    halo.lookAt(0, 80, 0);
    group.add(halo);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(2.0, 8, 6),
      new THREE.MeshBasicMaterial({ color: cyan }),
    );
    beacon.position.set(x, y + 18, z);
    group.add(beacon);
    boostRings.push({ mesh, beacon, pos: new THREE.Vector3(x, y, z), passed: false });
  }
  scene.add(group);
  return boostRings;
}

/** Storm cells: three dark thunderheads off the ring course, each with a
 * lightning bolt that flickers. Flying inside one costs speed and points. */
export function buildStormCells(scene) {
  const group = new THREE.Group();
  const cells = [];
  const spots = [[-60, 150, -700], [420, 155, -180], [-650, 135, 60]];
  // Unlit basic material: a Lambert thunderhead faces away from the low sun
  // and renders near-black; basic keeps it a readable dark grey-purple.
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x4a4a63, transparent: true, opacity: 0.85 });
  const bellyMat = new THREE.MeshBasicMaterial({ color: 0x5d5470, transparent: true, opacity: 0.82 });
  for (let i = 0; i < spots.length; i += 1) {
    const [x, y, z] = spots[i];
    const cell = new THREE.Group();
    for (let p = 0; p < 6; p += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(26 + (p % 3) * 9, 10, 8), p < 4 ? darkMat : bellyMat);
      puff.position.set((p - 2.5) * 22, (p % 2) * 10, ((p * 7) % 3 - 1) * 18);
      puff.scale.y = 0.55;
      cell.add(puff);
    }
    // Lightning bolt: a slim bright zig-zag hanging under the cell, flickered
    // by the game loop so it strobes instead of glowing steadily.
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xfff2a8 });
    const bolt = new THREE.Group();
    let bx = 0; let by = -18;
    for (let s = 0; s < 4; s += 1) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 12, 1.6), boltMat);
      const nx = bx + (s % 2 === 0 ? 4 : -4);
      seg.position.set((bx + nx) / 2, by - 5, 0);
      seg.rotation.z = Math.atan2(nx - bx, 10);
      bolt.add(seg);
      bx = nx; by -= 10;
    }
    bolt.position.set(6, -6, 8);
    bolt.visible = false;
    cell.add(bolt);
    cell.position.set(x, y, z);
    group.add(cell);
    cells.push({ pos: new THREE.Vector3(x, y, z), radius: 48, bolt, group: cell });
  }
  scene.add(group);
  return cells;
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
      new THREE.TorusGeometry(RINGS.visualRadius, 2.0, 12, 48),
      new THREE.MeshBasicMaterial({ color: PALETTE.ringGold }),
    );
    mesh.position.set(x, y + jy, z);
    // Face each ring toward the previous one so the course reads as a path.
    const prev = course[(i + RINGS.count - 1) % RINGS.count];
    mesh.lookAt(prev[0], prev[1], prev[2]);
    group.add(mesh);
    // A faint outer halo ring, so each gate glows instead of reading as a thin wire.
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(RINGS.visualRadius + 3.5, 0.7, 8, 48),
      new THREE.MeshBasicMaterial({ color: PALETTE.ringGold, transparent: true, opacity: 0.28 }),
    );
    halo.position.copy(mesh.position);
    halo.lookAt(prev[0], prev[1], prev[2]);
    group.add(halo);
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
  // The low sun itself: a bigger disc and a stronger halo carry the drama
  // (thin ray planes were tried in v4 and read as white sticks, so they are
  // gone for good — the disc + halo do the work instead).
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(140, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }),
  );
  sun.position.set(-1900, 150, -1100);
  sun.lookAt(0, 60, 0);
  group.add(sun);
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(260, 32),
    new THREE.MeshBasicMaterial({ color: 0xff9e57, transparent: true, opacity: 0.45, fog: false }),
  );
  halo.position.copy(sun.position).multiplyScalar(1.001);
  halo.lookAt(0, 60, 0);
  group.add(halo);
  const halo2 = new THREE.Mesh(
    new THREE.CircleGeometry(420, 32),
    new THREE.MeshBasicMaterial({ color: 0xff9e57, transparent: true, opacity: 0.18, fog: false }),
  );
  halo2.position.copy(sun.position).multiplyScalar(1.002);
  halo2.lookAt(0, 60, 0);
  group.add(halo2);
  scene.add(group);
  return group;
}
