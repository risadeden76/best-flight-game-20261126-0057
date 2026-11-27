// The HUD and the screens: altitude, speed, heading, throttle, fuel, rings, score and
// timer as lit DOM instruments, plus the title, pause, crash and score overlays.
// The HUD is DOM (crisp at any size, glowing in cockpit view) while the 3D panel
// inside the aircraft carries the same gauges in-world.
import { FONT } from './config.js';

export const SCREENS = { TITLE: 'title', FLYING: 'flying', PAUSED: 'paused', CRASHED: 'crashed', SCORED: 'scored' };

let els = {};

export function buildHud() {
  els = {
    alt: document.getElementById('hud-alt'),
    spd: document.getElementById('hud-spd'),
    hdg: document.getElementById('hud-hdg'),
    thr: document.getElementById('hud-thr'),
    thrBar: document.getElementById('hud-thr-bar'),
    fuel: document.getElementById('hud-fuel'),
    fuelBar: document.getElementById('hud-fuel-bar'),
    rings: document.getElementById('hud-rings'),
    score: document.getElementById('hud-score'),
    timer: document.getElementById('hud-timer'),
    combo: document.getElementById('hud-combo'),
    comboRow: document.getElementById('hud-combo-row'),
    boost: document.getElementById('hud-boost'),
    boostRow: document.getElementById('hud-boost-row'),
    arrow: document.getElementById('hud-arrow'),
    arrowRow: document.getElementById('hud-arrow-row'),
    arrowDist: document.getElementById('hud-arrow-dist'),
    warn: document.getElementById('hud-warn'),
    msg: document.getElementById('hud-msg'),
    title: document.getElementById('screen-title'),
    pause: document.getElementById('screen-pause'),
    crash: document.getElementById('screen-crash'),
    crashCause: document.getElementById('crash-cause'),
    scoreScreen: document.getElementById('screen-score'),
    scoreLines: document.getElementById('score-lines'),
    best: document.getElementById('hud-best'),
    hud: document.getElementById('hud'),
  };
  return els;
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function updateHud(state) {
  if (!els.alt) return;
  const altFt = Math.max(0, Math.round(state.pos.y * 3.28084));
  const spdKts = Math.round(state.speed * 1.94384);
  const hdg = Math.round(((state.heading * 180 / Math.PI) % 360 + 360) % 360);
  els.alt.textContent = `${altFt.toLocaleString('en-US')} ft`;
  els.spd.textContent = `${spdKts} kts`;
  els.hdg.textContent = `${String(hdg).padStart(3, '0')}°`;
  els.thr.textContent = `${Math.round(state.throttle * 100)}%`;
  els.thrBar.style.width = `${Math.round(state.throttle * 100)}%`;
  els.fuel.textContent = `${Math.max(0, Math.round(state.fuel))}%`;
  els.fuelBar.style.width = `${Math.max(0, state.fuel)}%`;
  els.fuelBar.style.background = state.fuel < 20 ? '#ff5a3c' : state.fuel < 45 ? '#ffc23d' : '#7dffb0';
  els.rings.textContent = `${state.ringsPassed} / ${state.ringTotal}`;
  els.score.textContent = `${state.score}`;
  els.timer.textContent = fmtTime(state.time);
  // Combo streak: only shown once a chain is going, so the HUD stays clean.
  els.combo.textContent = state.combo >= 2 ? `x${state.combo}` : '—';
  els.comboRow.style.visibility = state.combo >= 2 ? 'visible' : 'hidden';
  // Boost surge countdown while a boost ring's speed surge is live.
  els.boost.textContent = state.boostTimer > 0 ? `${Math.ceil(state.boostTimer)}s` : '—';
  els.boostRow.style.visibility = state.boostTimer > 0 ? 'visible' : 'hidden';
  // Next-ring arrow: bearing to the next unflown gold ring, relative to the
  // nose (0 deg = straight ahead). The arrow rotates; distance in metres.
  if (state.nextRingPos && state.phase === SCREENS.FLYING) {
    const dx = state.nextRingPos.x - state.pos.x;
    const dz = state.nextRingPos.z - state.pos.z;
    const bearing = Math.atan2(dx, dz);
    let rel = (bearing - state.heading) * 180 / Math.PI;
    rel = ((rel + 540) % 360) - 180;
    els.arrow.style.transform = `rotate(${rel}deg)`;
    els.arrowDist.textContent = `${Math.round(Math.hypot(dx, dz))} m`;
    els.arrowRow.style.visibility = 'visible';
  } else {
    els.arrowRow.style.visibility = 'hidden';
  }
  if (state.best > 0) els.best.textContent = `BEST ${state.best}`;

  // Warnings: stall, low fuel, terrain — the ones that change a pilot's decisions.
  const warnings = [];
  if (state.phase === SCREENS.FLYING) {
    if (state.speed < 16 && !state.onGround) warnings.push('STALL — NOSE DOWN, POWER UP');
    if (state.fuel < 20 && state.fuel > 0) warnings.push('LOW FUEL — LAND SOON');
    if (state.fuel <= 0) warnings.push('FUEL EMPTY — GLIDING, FIND THE RUNWAY');
    if (state.inStorm) warnings.push('IN STORM CELL — SPEED LOST');
    if (state.pos.y - state.groundY < 15 && !state.onGround && state.speed > 20) warnings.push('TERRAIN — PULL UP');
  }
  els.warn.textContent = warnings.join('  •  ');
  els.warn.style.visibility = warnings.length ? 'visible' : 'hidden';
  if (state.message) {
    els.msg.textContent = state.message;
    els.msg.style.opacity = '1';
  } else {
    els.msg.style.opacity = '0';
  }
  document.body.classList.toggle('cockpit', state.camera === 'cockpit');
}

export function showScreen(name, data) {
  if (!els.title) return;
  els.title.classList.toggle('hidden', name !== SCREENS.TITLE);
  els.pause.classList.toggle('hidden', name !== SCREENS.PAUSED);
  els.crash.classList.toggle('hidden', name !== SCREENS.CRASHED);
  els.scoreScreen.classList.toggle('hidden', name !== SCREENS.SCORED);
  els.hud.classList.toggle('hidden', name === SCREENS.TITLE || name === SCREENS.SCORED);
  if (name === SCREENS.CRASHED && data) {
    els.crashCause.textContent = data.cause;
  }
  if (name === SCREENS.SCORED && data) {
    els.scoreLines.innerHTML = data.lines.map((l) => `<div class="score-row"><span>${l[0]}</span><b>${l[1]}</b></div>`).join('');
  }
}

export { FONT };
