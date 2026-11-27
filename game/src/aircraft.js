// The bush plane, built from primitives so it reads as an aircraft, not a box:
// a tapered fuselage, cabin glass, high wing with struts, tail, a spinning propeller,
// landing gear, and red/green navigation lights. The cockpit gets a real instrument
// panel: glowing gauge faces drawn on a canvas texture, lit from within.
import { PALETTE } from './config.js';

const THREE = window.THREE;

function gaugeTexture(gauges) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 224;
  const ctx = canvas.getContext('2d');
  // Cluster face: near-black with a warm amber rim, so it reads as lit at dusk.
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, 256, 224);
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 212);
  // Corner screws.
  ctx.fillStyle = '#8a7a5a';
  for (const [sx, sy] of [[18, 18], [238, 18], [18, 206], [238, 206]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Four gauges in a 2x2 grid. The tick sweep leaves a gap at the TOP of each
  // dial, where the label sits — so a gauge whose lower half is hidden behind
  // the cowling still shows its name and needle.
  const spots = [[64, 56], [192, 56], [64, 168], [192, 168]];
  for (let i = 0; i < 4; i += 1) {
    const g = gauges[i];
    const [x, y] = spots[i];
    const r = 46;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0f14'; ctx.fill();
    // Glowing amber bezel.
    ctx.save();
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 10;
    ctx.lineWidth = 4; ctx.strokeStyle = '#ffb347'; ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, r - 6, 0, Math.PI * 2);
    ctx.lineWidth = 1; ctx.strokeStyle = '#3a4a5a'; ctx.stroke();
    // Tick marks around the lower three-quarters; the top gap holds the label.
    for (let t = 0; t < 8; t += 1) {
      const a = Math.PI * 1.75 + (t / 7) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11));
      ctx.lineTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5));
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffe9c4'; ctx.stroke();
    }
    // Red low arc on the fuel gauge.
    if (g.low) {
      ctx.beginPath(); ctx.arc(x, y, r - 8, Math.PI * 1.75, Math.PI * 1.95);
      ctx.lineWidth = 5; ctx.strokeStyle = '#ff5a3c'; ctx.stroke();
    }
    // Needle, glowing green.
    const na = Math.PI * 1.75 + g.needle;
    ctx.save();
    ctx.shadowColor = '#7dffb0'; ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(na) * (r - 13), y + Math.sin(na) * (r - 13));
    ctx.lineWidth = 3; ctx.strokeStyle = '#7dffb0'; ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe9c4'; ctx.fill();
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(g.label, x, y - r + 17);
    ctx.fillStyle = '#7dffb0'; ctx.font = '9px sans-serif';
    ctx.fillText(g.sub, x, y - r + 30);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Non-power-of-two canvas: no mipmaps, plain linear filtering.
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

export function buildAircraft() {
  const plane = new THREE.Group();
  const cream = new THREE.MeshLambertMaterial({ color: PALETTE.planeCream });
  const teal = new THREE.MeshLambertMaterial({ color: PALETTE.planeTeal });
  const orange = new THREE.MeshLambertMaterial({ color: PALETTE.planeOrange });
  const glass = new THREE.MeshPhongMaterial({ color: 0x9fd8e8, shininess: 120, specular: 0xffffff, transparent: true, opacity: 0.35 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x22262e });

  // Fuselage: a long tapered body (cylinder + nose cone) with a teal belly stripe.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 5.4, 12), cream);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.4;
  plane.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 12), orange);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = 3.8;
  plane.add(nose);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.87, 0.57, 5.2, 12, 1, true, 0, Math.PI), teal);
  stripe.rotation.x = Math.PI / 2;
  stripe.rotation.y = Math.PI;
  stripe.position.z = 0.4;
  stripe.position.y = -0.12;
  plane.add(stripe);
  // Orange cheatlines along both fuselage flanks, so the cream body is not one flat tint.
  for (const side of [-1, 1]) {
    const cheat = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 4.6), orange);
    cheat.position.set(side * 0.84, 0.08, 0.4);
    plane.add(cheat);
  }
  // Antenna mast over the cabin and a pitot tube under the left wing.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), dark);
  mast.position.set(0, 1.25, -0.9);
  plane.add(mast);
  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), dark);
  pitot.rotation.x = Math.PI / 2;
  pitot.position.set(-2.6, 0.85, 0.9);
  plane.add(pitot);

  // Cabin: glass canopy over the middle of the fuselage.
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), glass);
  cabin.scale.set(0.85, 0.75, 1.5);
  cabin.position.set(0, 0.55, 0.6);
  plane.add(cabin);

  // High wing: one long thin wing with rounded tips, plus lift struts. The wing
  // sits over the cabin (z 0.1), clear of the instrument panel at the front, so
  // the pilot can see the panel over the nose instead of the wing blocking it.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 1.4), teal);
  wing.position.set(0, 0.95, 0.1);
  plane.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), orange);
    tip.scale.set(1, 0.35, 2.6);
    tip.position.set(side * 5.7, 0.95, 0.1);
    plane.add(tip);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6), dark);
    strut.position.set(side * 2.2, -0.1, 0.1);
    strut.rotation.z = side * 0.6;
    plane.add(strut);
  }

  // Tail: vertical fin and horizontal stabiliser, orange-tipped.
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.7, 1.4), teal);
  fin.position.set(0, 0.85, -2.9);
  fin.rotation.x = 0.25;
  plane.add(fin);
  const finTip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 1.0), orange);
  finTip.position.set(0, 1.65, -3.1);
  finTip.rotation.x = 0.25;
  plane.add(finTip);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 1.1), cream);
  stab.position.set(0, 0.35, -3.0);
  plane.add(stab);

  // Propeller: spinner cone + two slim blades on a hub at the nose. The spin
  // reads through two extra pairs of faint "ghost" blades set 60 degrees off
  // the solid pair — motion blur without a disc. (A translucent blur disc
  // was tried in v1/v2: from the chase camera it left a visible circle
  // floating over the plane, so the disc is gone for good.)
  const prop = new THREE.Group();
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 10), orange);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = 0.3;
  prop.add(spinner);
  const bladeMat = new THREE.MeshLambertMaterial({ color: 0x4a4f58 });
  for (const side of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 0.08), bladeMat);
    blade.position.y = side * 1.05;
    prop.add(blade);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.35, 0.09), orange);
    tip.position.y = side * 2.1;
    prop.add(tip);
  }
  // Ghost blades: the "blur" group render() hides in the cockpit view.
  const blur = new THREE.Group();
  const ghostMat = new THREE.MeshLambertMaterial({ color: 0x4a4f58, transparent: true, opacity: 0.16 });
  for (const ang of [Math.PI / 3, (2 * Math.PI) / 3]) {
    const ghost = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 0.06), ghostMat);
    ghost.rotation.z = ang;
    blur.add(ghost);
  }
  prop.add(blur);
  prop.position.set(0, 0, 4.6);
  plane.add(prop);

  // Landing gear: two main wheels on struts plus a tail wheel.
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), dark);
    leg.position.set(side * 0.9, -1.0, 1.2);
    leg.rotation.z = side * 0.25;
    plane.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.05, -1.5, 1.2);
    plane.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 10), dark);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.85, -2.9);
  plane.add(tailWheel);

  // Navigation lights: red left, green right, white tail — emissive, always on.
  const navLights = [];
  const navDefs = [
    { color: 0xff2a1a, pos: [-5.75, 0.95, 0.1] },
    { color: 0x2aff5a, pos: [5.75, 0.95, 0.1] },
    { color: 0xffffff, pos: [0, 0.4, -3.6] },
  ];
  for (const def of navDefs) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: def.color }),
    );
    lamp.position.set(...def.pos);
    plane.add(lamp);
    navLights.push(lamp);
  }

  // Cockpit instruments: TWO clusters of four glowing gauges each (altimeter,
  // airspeed, compass, vertical speed, fuel, RPM, oil, temperature), raked back
  // so their faces point up toward the pilot. Two clusters, not one wide panel:
  // the fuselage top hides anything below it on the centreline, so a single
  // panel loses its middle gauges behind the cowling — the gap between the
  // clusters leaves the nose cone visible down the middle instead. Each cluster
  // shows its gauges only on the face toward the pilot; the other faces are
  // dark, so nothing reads as gauges from outside the cockpit. A throttle
  // lever sits at the right cluster's outer edge, and slim windscreen posts
  // frame the view. (No glare shield: a horizontal shelf above the panel
  // reads as a black bar from the pilot's seat.)
  const leftGauges = [
    { label: 'ALT', sub: 'FT x100', needle: 0.9 },
    { label: 'SPD', sub: 'KNOTS', needle: 1.5 },
    { label: 'VSI', sub: 'FT/MIN', needle: 0.4 },
    { label: 'FUEL', sub: 'PERCENT', needle: 1.9, low: true },
  ];
  const rightGauges = [
    { label: 'HDG', sub: 'COMPASS', needle: 2.4 },
    { label: 'RPM', sub: 'x100', needle: 1.2 },
    { label: 'OIL', sub: 'PRESSURE', needle: 1.7 },
    { label: 'TEMP', sub: 'DEG C', needle: 0.7 },
  ];
  const cockpit = new THREE.Group();
  for (const [side, gauges] of [[-1, leftGauges], [1, rightGauges]]) {
    const face = new THREE.MeshBasicMaterial({ map: gaugeTexture(gauges) });
    const cluster = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.85, 0.12),
      [dark, dark, dark, dark, dark, face],
    );
    cluster.position.set(side * 0.72, 0.98, 1.85);
    cluster.rotation.x = 0.42;
    cockpit.add(cluster);
  }
  // Throttle lever: a quadrant at the right cluster's outer edge with a lever
  // leaning back toward the pilot and an orange knob.
  const quadrant = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.28), dark);
  quadrant.position.set(1.02, 0.42, 1.62);
  cockpit.add(quadrant);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), dark);
  lever.position.set(1.02, 0.55, 1.55);
  lever.rotation.x = -0.5;
  cockpit.add(lever);
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 8, 6),
    new THREE.MeshLambertMaterial({ color: PALETTE.planeOrange }),
  );
  knob.position.set(1.02, 0.75, 1.44);
  cockpit.add(knob);
  // Windscreen posts: slim dark pillars at the clusters' outer edges.
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.8, 0.09), dark);
    post.position.set(side * 1.28, 1.0, 1.85);
    post.rotation.z = -side * 0.12;
    post.rotation.x = -0.1;
    cockpit.add(post);
  }
  // Canopy frame depth (v4): a short sill under each gauge cluster grounds
  // the panel in the airframe. (A top rail and slanted side rails were tried
  // first and read as giant black bars across the windscreen from the
  // pilot's seat — they sit too close to the cockpit camera — so they are
  // gone; the slim windscreen posts above already frame the view.)
  for (const side of [-1, 1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.3), dark);
    sill.position.set(side * 0.72, 0.52, 1.8);
    cockpit.add(sill);
  }
  // Cockpit-only: the panel clusters, throttle lever and windscreen posts are
  // visible ONLY from the pilot's seat. From the chase camera they poked up
  // above the wing behind the fuselage and read as a glitch, so render()
  // hides this whole group unless state.camera === 'cockpit'. Geometry and
  // look are untouched — only visibility is toggled.
  plane.add(cockpit);

  plane.traverse((obj) => { if (obj.isMesh) obj.castShadow = true; });
  return { group: plane, prop, blur, navLights, cockpit };
}

/** Spin the propeller faster with throttle; blink the nav lights. */
export function animateAircraft(aircraft, throttle, time) {
  aircraft.prop.rotation.z += (2 + throttle * 38) * (1 / 60);
  const blink = Math.sin(time * 6) > 0;
  aircraft.navLights[2].visible = blink;
}
