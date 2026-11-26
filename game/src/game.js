// Senja Sky Run — the game itself: boot, the fixed-step flight model, the mission
// loop (take off, thread 8 rings, land back on the runway), crashes, fuel and score.
// The plane flies an arcade model on purpose: throttle sets speed, pitch sets climb,
// bank turns the nose, and below stall speed the wing gives up.
import { STEP, PLANE, RUNWAY, RINGS, SCORE, BEST_KEY } from './config.js';
import { setTerrainSeed, terrainHeight, buildTerrain, buildPalms, buildRocksAndBushes, buildVillage, buildBeachTents, buildClouds, buildRunway, buildRings, buildSun } from './terrain.js';
import { buildAircraft, animateAircraft } from './aircraft.js';
import { createRenderer, updateChaseCamera, updateCockpitCamera, placeChaseCamera } from './render.js';
import { buildHud, updateHud, showScreen, SCREENS } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const THREE = window.THREE;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function createGame(seed) {
  setTerrainSeed(seed);
  const { renderer, scene, chaseCamera, cockpitCamera } = createRenderer();
  buildTerrain(scene);
  buildPalms(scene, seed);
  buildRocksAndBushes(scene, seed);
  buildVillage(scene);
  buildBeachTents(scene);
  buildClouds(scene);
  buildRunway(scene);
  const rings = buildRings(scene, seed);
  buildSun(scene);
  const aircraft = buildAircraft();
  scene.add(aircraft.group);
  const input = createInput();
  const audio = createAudio();
  buildHud();

  const state = {
    phase: SCREENS.TITLE,
    pos: new THREE.Vector3(-150, RUNWAY.surfaceY + PLANE.gearHeight, RUNWAY.z),
    heading: Math.PI / 2, pitch: 0, roll: 0,
    speed: 0, throttle: 0, fuel: PLANE.fuelStart,
    score: 0, ringsPassed: 0, ringTotal: RINGS.count,
    time: 0, onGround: true, camera: 'chase',
    message: '', messageTimer: 0, groundY: RUNWAY.surfaceY,
    best: Number(localStorage.getItem(BEST_KEY) || 0),
    cause: '', verticalSpeed: 0, landedSoft: false,
  };

  function reset() {
    state.pos.set(-150, RUNWAY.surfaceY + PLANE.gearHeight, RUNWAY.z);
    state.heading = Math.PI / 2; state.pitch = 0; state.roll = 0;
    state.speed = 0; state.throttle = 0; state.fuel = PLANE.fuelStart;
    state.score = 0; state.ringsPassed = 0; state.time = 0;
    state.onGround = true; state.message = ''; state.messageTimer = 0;
    state.cause = ''; state.verticalSpeed = 0; state.landedSoft = false;
    for (const r of rings) {
      r.passed = false;
      r.mesh.material.color.setHex(0xffc23d);
      r.beacon.material.color.setHex(0xffc23d);
    }
    showScreen(SCREENS.TITLE);
    state.phase = SCREENS.TITLE;
    syncPlane();
    placeChaseCamera(chaseCamera, aircraft.group);
  }

  function say(text, seconds = 2.5) {
    state.message = text; state.messageTimer = seconds;
  }

  function forwardVector() {
    const cp = Math.cos(state.pitch);
    return new THREE.Vector3(Math.sin(state.heading) * cp, Math.sin(state.pitch), Math.cos(state.heading) * cp);
  }

  function onRunway() {
    return Math.abs(state.pos.z - RUNWAY.z) < RUNWAY.width / 2 + 2
      && Math.abs(state.pos.x - RUNWAY.x) < RUNWAY.length / 2;
  }

  function crash(cause) {
    state.phase = SCREENS.CRASHED;
    state.cause = cause;
    audio.crash();
    showScreen(SCREENS.CRASHED, { cause });
  }

  function land() {
    state.phase = SCREENS.SCORED;
    state.onGround = true;
    state.speed = 0; state.throttle = 0;
    const soft = state.landedSoft;
    const landingPts = SCORE.landing + (soft ? SCORE.landingSoftBonus : 0);
    const timeBonus = state.ringsPassed === RINGS.count
      ? Math.max(0, Math.round(SCORE.timeParSeconds - state.time))
      : 0;
    const fuelBonus = Math.round(state.fuel * 2);
    state.score += landingPts + timeBonus + fuelBonus;
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem(BEST_KEY, String(state.best));
    }
    audio.thud();
    const lines = [
      ['Rings threaded', `${state.ringsPassed} / ${RINGS.count}  (+${state.ringsPassed * SCORE.ring})`],
      ['Landing', soft ? `Gentle touchdown  (+${landingPts})` : `Down safe  (+${landingPts})`],
      ['Time bonus', `+${timeBonus}`],
      ['Fuel left', `${Math.round(state.fuel)}%  (+${fuelBonus})`],
      ['TOTAL SCORE', `${state.score}`],
      ['Best', `${state.best}`],
    ];
    showScreen(SCREENS.SCORED, { lines });
  }

  /** One fixed physics step. `ctl` is {pitch, roll, throttleUp, throttleDown, airbrake}. */
  function step(dt, ctl) {
    if (state.phase !== SCREENS.FLYING) return;
    state.time += dt;
    if (state.messageTimer > 0) {
      state.messageTimer -= dt;
      if (state.messageTimer <= 0) state.message = '';
    }

    // Throttle: Shift up, Ctrl down, 0.5/s. Out of fuel the engine is dead.
    if (state.fuel <= 0) state.throttle = 0;
    else if (ctl.throttleUp) state.throttle = clamp(state.throttle + 0.5 * dt, 0, 1);
    else if (ctl.throttleDown) state.throttle = clamp(state.throttle - 0.5 * dt, 0, 1);
    if (state.fuel > 0 && state.throttle > 0) {
      state.fuel = Math.max(0, state.fuel - PLANE.fuelBurn * state.throttle * dt);
    }

    // Speed chases the throttle target; the airbrake halves it.
    let target = state.throttle * PLANE.maxSpeed;
    if (ctl.airbrake) target *= 0.5;
    const prevSpeed = state.speed;
    state.speed += clamp(target - state.speed, -PLANE.accel * dt, PLANE.accel * dt);
    if (state.onGround) state.speed = Math.max(0, state.speed);

    // Stick: pitch up with W, bank with A/D. Bank turns the nose.
    const pitchIn = -ctl.pitch; // W gives -1 from input, which means nose up
    const rollIn = -ctl.roll;   // A gives -1, which means bank left
    if (state.onGround) {
      state.pitch = 0;
      state.roll = 0;
      // Take off: fast enough and pulling up lifts the wheels off the runway.
      if (state.speed > PLANE.takeoffSpeed && pitchIn > 0) {
        state.onGround = false;
        state.pitch = 0.12;
        say('AIRBORNE — climb out over the lagoon, then chase the gold rings');
      }
    } else {
      state.pitch = clamp(state.pitch + pitchIn * PLANE.pitchRate * dt, -PLANE.maxPitch, PLANE.maxPitch);
      state.roll = clamp(state.roll + rollIn * PLANE.rollRate * dt, -PLANE.maxRoll, PLANE.maxRoll);
      state.heading -= state.roll * 0.55 * dt;
      // A stalled wing drops the nose and sinks.
      if (state.speed < PLANE.stallSpeed) {
        state.pitch = Math.max(state.pitch - 0.35 * dt, -0.4);
        if (Math.random() < 0.06) audio.alarm();
      }
    }
    // Level the wings when the stick is centred; ease the pitch back too.
    if (rollIn === 0 && !state.onGround) state.roll *= Math.pow(0.4, dt);
    if (pitchIn === 0 && !state.onGround) state.pitch *= Math.pow(0.5, dt);

    // Move along the nose; a slow wing sinks.
    const fwd = forwardVector();
    state.pos.addScaledVector(fwd, state.speed * dt);
    if (!state.onGround && state.speed < PLANE.stallSpeed) {
      state.pos.y -= PLANE.sinkRate * (1 - state.speed / PLANE.stallSpeed) * dt;
    }
    state.verticalSpeed = (state.speed - prevSpeed) * 0 + fwd.y * state.speed;

    // Rings, in order: fly through the next glowing ring to bank points.
    const next = rings.find((r) => !r.passed);
    if (next && state.pos.distanceTo(next.pos) < RINGS.passRadius) {
      next.passed = true;
      next.mesh.material.color.setHex(0x39d98a);
      next.beacon.material.color.setHex(0x39d98a);
      state.ringsPassed += 1;
      state.score += SCORE.ring;
      audio.chime();
      say(state.ringsPassed === RINGS.count
        ? 'ALL 8 RINGS — now bring her home to the runway!'
        : `RING ${state.ringsPassed} / ${RINGS.count}  +${SCORE.ring}`);
    }

    // Ground contact: runway landing, or a crash with a named cause.
    state.groundY = terrainHeight(state.pos.x, state.pos.z);
    const clearance = state.pos.y - PLANE.gearHeight - state.groundY;
    if (clearance <= 0) {
      state.pos.y = state.groundY + PLANE.gearHeight;
      if (state.onGround && onRunway()) return; // taxiing along the runway
      const gentle = state.verticalSpeed > -4 && state.speed < 32 && Math.abs(state.pitch) < 0.25;
      if (onRunway() && state.groundY > 3 && gentle) {
        state.landedSoft = state.verticalSpeed > -2.5;
        land();
      } else if (onRunway()) {
        crash('Slammed into the runway — too fast and too steep. Flare gently next time.');
      } else if (state.groundY <= 0.6) {
        crash('Ditched in the sea — the lagoon is beautiful, but it is not a runway.');
      } else if (state.speed < PLANE.stallSpeed) {
        crash('Stalled and dropped out of the sky — keep the speed up and the nose down.');
      } else {
        crash('Clipped the terrain — the volcano does not forgive a low pass.');
      }
    }
    // Out of the world: turn back with a warning instead of falling off the map.
    if (Math.abs(state.pos.x) > 1250 || Math.abs(state.pos.z) > 1250) {
      say('EDGE OF THE CHART — turn back toward the island');
      state.heading += Math.PI * dt * 0.5;
    }
  }

  function syncPlane() {
    aircraft.group.position.copy(state.pos);
    aircraft.group.rotation.order = 'YXZ';
    aircraft.group.rotation.y = state.heading;
    aircraft.group.rotation.x = -state.pitch;
    aircraft.group.rotation.z = -state.roll;
    animateAircraft(aircraft, state.throttle, state.time);
  }

  function render() {
    // The prop blur disc is a chase-view cue; in the cockpit it would fill the
    // windscreen, so it stays hidden there.
    aircraft.blur.visible = state.camera !== 'cockpit';
    // The cockpit panel clusters, throttle lever and windscreen posts are a
    // pilot's-seat cue; in chase view they poked through the roof and read as
    // a glitch, so they stay hidden there (v2.1 fix).
    aircraft.cockpit.visible = state.camera === 'cockpit';
    if (state.camera === 'cockpit') {
      updateCockpitCamera(cockpitCamera, aircraft.group);
      renderer.render(scene, cockpitCamera);
    } else {
      updateChaseCamera(chaseCamera, aircraft.group, input.look, 1 / 60);
      renderer.render(scene, chaseCamera);
    }
  }

  const api = { state, rings, aircraft, input, audio, reset, step, syncPlane, render, say };

  // Main loop: fixed-step physics, render every frame.
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Keys that act once per press.
    if (input.pressed('KeyC')) {
      state.camera = state.camera === 'cockpit' ? 'chase' : 'cockpit';
      say(state.camera === 'cockpit' ? 'COCKPIT VIEW — instruments lit' : 'CHASE VIEW');
    }
    if (input.pressed('KeyP')) {
      if (state.phase === SCREENS.FLYING) { state.phase = SCREENS.PAUSED; showScreen(SCREENS.PAUSED); }
      else if (state.phase === SCREENS.PAUSED) { state.phase = SCREENS.FLYING; showScreen(SCREENS.FLYING); }
    }
    if (input.pressed('KeyR')) { reset(); }
    // One pressed('Enter') call only: pressed() consumes the key, so two
    // separate checks (TITLE, then CRASHED/SCORED) ate it on the first check
    // and Enter never restarted from the crash/score screens.
    if (input.pressed('Enter')) {
      if (state.phase === SCREENS.TITLE) {
        audio.unlock();
        state.phase = SCREENS.FLYING;
        showScreen(SCREENS.FLYING);
        say('FULL THROTTLE (hold Shift) — pull up gently at 40 kts');
      } else if (state.phase === SCREENS.CRASHED || state.phase === SCREENS.SCORED) {
        reset();
      }
    }
    if (state.phase === SCREENS.FLYING) {
      acc += dt;
      while (acc >= STEP) {
        step(STEP, {
          pitch: input.pitch(), roll: input.roll(),
          throttleUp: input.throttleUp(), throttleDown: input.throttleDown(),
          airbrake: input.airbrake(),
        });
        acc -= STEP;
        if (state.phase !== SCREENS.FLYING) { acc = 0; break; }
      }
      audio.setFlight(state.throttle, state.speed, state.speed < PLANE.stallSpeed && !state.onGround);
    }
    syncPlane();
    render();
    updateHud(state);
  }

  // Screenshot staging (?shot=...): stage the scene from the real game code,
  // paint twice, then tell the capture harness the frame is ready.
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedParam = Number(params.get('seed') || 7);
  if (shot) {
    stageShot(api, shot, seedParam);
    syncPlane();
    if (state.camera === 'cockpit') updateCockpitCamera(cockpitCamera, aircraft.group);
    else placeChaseCamera(chaseCamera, aircraft.group, input.look);
    updateHud(state);
    render();
    requestAnimationFrame(() => {
      render();
      window.__shotReady = true;
    });
  } else {
    reset();
    syncPlane();
    render();
    requestAnimationFrame(frame);
  }
  // Debug/test hook: the live game object, so a harness can read state and drive it.
  window.__senja = api;
  return api;
}

createGame(7);
