// Screenshot staging for Senja Sky Run (?shot=cover|cockpit|runway|rings|start|play|end).
// Each scene is the real game, flown forward a short way from a fixed starting state
// with a fixed seed, so the same seed always paints the same frame: the plane is
// placed, the throttle and speed are set, the physics steps forward half a second,
// and the renderer paints twice before the harness reads the frame.
import { STEP } from './config.js';
import { showScreen, SCREENS } from './hud.js';

const NEUTRAL = { pitch: 0, roll: 0, throttleUp: false, throttleDown: false, airbrake: false };

/** Fly the staged state forward a little so the frame is a live moment, not a pose. */
function settle(api, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    api.step(STEP, NEUTRAL);
    if (api.state.phase !== SCREENS.FLYING) break;
  }
}

/** Put the plane somewhere with a heading, speed and throttle, ready to fly. */
function place(api, x, y, z, headingDeg, speed, throttle) {
  const s = api.state;
  s.pos.set(x, y, z);
  s.heading = (headingDeg * Math.PI) / 180;
  s.pitch = 0; s.roll = 0;
  s.speed = speed; s.throttle = throttle;
  s.onGround = false;
  s.phase = SCREENS.FLYING;
  showScreen(SCREENS.FLYING);
}

function passRings(api, count) {
  for (let i = 0; i < count && i < api.rings.length; i += 1) {
    const r = api.rings[i];
    r.passed = true;
    r.mesh.material.color.setHex(0x39d98a);
    r.beacon.material.color.setHex(0x39d98a);
  }
  api.state.ringsPassed = count;
  api.state.score = count * 250;
}

/** Stage `name` on the live game and leave the screen it should show. */
export function stageShot(api, name, seed) {
  const s = api.state;
  s.camera = 'chase';
  if (name === 'start') {
    // Title screen: the plane waits on the lit runway at dusk.
    api.reset();
    return;
  }
  if (name === 'end') {
    // Score screen after a full sortie: all rings, a gentle landing, fuel to spare.
    api.reset();
    s.phase = SCREENS.SCORED;
    passRings(api, 8);
    s.time = 214; s.fuel = 34;
    s.score = 8 * 250 + 500 + 250 + 26 + 68;
    s.best = Math.max(s.best, s.score);
    showScreen(SCREENS.SCORED, {
      lines: [
        ['Rings threaded', '8 / 8  (+2000)'],
        ['Landing', 'Gentle touchdown  (+750)'],
        ['Time bonus', '+26'],
        ['Fuel left', '34%  (+68)'],
        ['TOTAL SCORE', `${s.score}`],
        ['Best', `${s.best}`],
      ],
    });
    return;
  }
  if (name === 'cockpit') {
    // Cockpit view on final approach: runway lights ahead, instruments glowing.
    // Blades horizontal so the prop does not bar the windscreen.
    s.camera = 'cockpit';
    place(api, 330, 45, 620, 270, 32, 0.45);
    api.aircraft.prop.rotation.z = 1.2;
    s.pitch = -0.06;
    s.time = 168; s.fuel = 41;
    passRings(api, 8);
    api.say('FINAL — runway ahead, hold 60 kts, flare over the numbers');
    settle(api, 0.4);
    return;
  }
  if (name === 'runway') {
    // Low pass down the lit runway at dusk, sea and palms on the left.
    place(api, -260, 30, 620, 90, 44, 0.85);
    s.time = 12; s.fuel = 96;
    api.say('LOW PASS — gear down, lights on, crowd on the beach');
    settle(api, 0.5);
    return;
  }
  if (name === 'rings') {
    // Ring-course action: the next gold ring fills the windscreen.
    place(api, 190, 128, -380, 205, 38, 0.8);
    s.time = 96; s.fuel = 63;
    passRings(api, 3);
    api.say('RING 4 / 8 — thread the gold, keep the speed up');
    settle(api, 0.5);
    return;
  }
  // 'cover' and 'play': the money shot — chase view, volcano and coastline ahead,
  // a glowing ring in the distance, full HUD lit. Shot three-quarter rear:
  // the chase camera swings to the plane's right so the wing and fuselage side
  // give the aircraft depth, while the heading keeps the volcano, the next
  // gold ring and the coastline ahead as in the v1 composition.
  api.input.look.x = 0.5;
  place(api, 150, 88, 350, 160, 36, 0.75);
  s.time = 74; s.fuel = 82;
  passRings(api, 2);
  api.say('RING 3 / 8 — thread the gold, keep the speed up');
  settle(api, 0.5);
}
