// Rendering: the WebGL renderer, the golden-hour lighting rig, the two cameras
// (chase and cockpit) and the sky. The chase camera trails the plane and never
// fights the pilot — the mouse only adds a look offset on top of it.
import { SUN } from './config.js';

const THREE = window.THREE;

export function createRenderer() {
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SUN.fogColor, SUN.fogNear, SUN.fogFar);

  // Sky: a big gradient dome, deep blue overhead fading to sunset orange at the horizon.
  // The horizon glows warmest toward the sun (azimuth 245 deg) and cooler
  // mauve away from it, so the sunset has a direction instead of a flat band.
  const skyGeo = new THREE.SphereGeometry(3200, 24, 16);
  const top = new THREE.Color(SUN.skyTop);
  const horizonWarm = new THREE.Color(SUN.skyHorizon);
  const horizonCool = new THREE.Color(0xc98a9e);
  const skyColors = new Float32Array(skyGeo.attributes.position.count * 3);
  const pos = skyGeo.attributes.position;
  const c = new THREE.Color();
  const sunAz = (SUN.azimuthDeg * Math.PI) / 180;
  const sunDirX = Math.sin(sunAz); const sunDirZ = Math.cos(sunAz);
  for (let i = 0; i < pos.count; i += 1) {
    const t = Math.max(0, Math.min(1, pos.getY(i) / 3200 * 1.6 + 0.25));
    const len = Math.hypot(pos.getX(i), pos.getZ(i)) || 1;
    const warmth = Math.pow(Math.max(0, (pos.getX(i) / len) * sunDirX + (pos.getZ(i) / len) * sunDirZ), 2);
    c.copy(horizonCool).lerp(horizonWarm, warmth).lerp(top, t);
    skyColors[i * 3] = c.r; skyColors[i * 3 + 1] = c.g; skyColors[i * 3 + 2] = c.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
  scene.add(sky);

  // Sun: warm directional light low on the horizon, plus a soft amber fill.
  const sun = new THREE.DirectionalLight(SUN.color, SUN.intensity);
  const az = (SUN.azimuthDeg * Math.PI) / 180;
  const el = (SUN.elevationDeg * Math.PI) / 180;
  sun.position.set(Math.cos(el) * Math.sin(az) * 900, Math.sin(el) * 900, Math.cos(el) * Math.cos(az) * 900);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -500; sun.shadow.camera.right = 500;
  sun.shadow.camera.top = 500; sun.shadow.camera.bottom = -500;
  sun.shadow.camera.far = 2600;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(SUN.ambientColor, 0.85));
  const hemi = new THREE.HemisphereLight(0xffb877, 0x2e4a3a, 0.75);
  scene.add(hemi);

  const chaseCamera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 7000);
  const cockpitCamera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 7000);
  scene.add(chaseCamera);
  scene.add(cockpitCamera);

  function resize() {
    const w = window.innerWidth; const h = window.innerHeight;
    renderer.setSize(w, h);
    chaseCamera.aspect = w / h; cockpitCamera.aspect = w / h;
    chaseCamera.updateProjectionMatrix(); cockpitCamera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  return { renderer, scene, sun, chaseCamera, cockpitCamera, resize };
}

/** Snap the chase camera behind the plane (used on reset and for shots). `look`
 * swings it off-axis for a three-quarter rear view, the same offset the mouse
 * look applies while flying; {x: 0, y: 0} is dead behind. `dist` is how far
 * back the camera sits — staged shots pull it closer so the aircraft fills
 * the frame. */
export function placeChaseCamera(camera, plane, look = { x: 0, y: 0 }, dist = 11.5) {
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion);
  const back = forward.clone().multiplyScalar(-dist);
  back.y += 4.0;
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(plane.quaternion);
  back.add(right.multiplyScalar(look.x * 6));
  back.y += look.y * 4;
  camera.position.copy(plane.position).add(back);
  const lookAt = plane.position.clone().add(forward.clone().multiplyScalar(24));
  lookAt.y += 1 + look.y * 3;
  camera.lookAt(lookAt);
}

/** Chase camera: behind and above the plane, smoothed, with the mouse look offset. */
export function updateChaseCamera(camera, plane, look, dt, dist = 11.5) {
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion);
  const back = forward.clone().multiplyScalar(-dist);
  back.y += 4.0;
  // Mouse look swings the camera around the plane a little, never the plane itself.
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(plane.quaternion);
  back.add(right.multiplyScalar(look.x * 6));
  back.y += look.y * 4;
  const target = plane.position.clone().add(back);
  camera.position.lerp(target, 1 - Math.pow(0.0001, dt));
  const lookAt = plane.position.clone().add(forward.clone().multiplyScalar(24));
  lookAt.y += 1 + look.y * 3;
  camera.lookAt(lookAt);
}

/** Cockpit camera: in the pilot's seat, above the wing, looking out over the
 * nose — and down just enough that the instrument panel fills the bottom of
 * the frame while the runway or rings stay ahead. The nose cone sits low in
 * the frame now (it used to swallow the centre), and the panel keeps its
 * full height. v4: the look-down eased from 7.5 to 5.5 m so the big beige
 * nose triangle shrinks and the horizon sits higher in the windscreen. */
export function updateCockpitCamera(camera, plane) {
  const offset = new THREE.Vector3(0, 1.6, 0.5).applyQuaternion(plane.quaternion);
  camera.position.copy(plane.position).add(offset);
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion);
  const target = camera.position.clone().add(forward.clone().multiplyScalar(40));
  target.y -= 5.5;
  camera.lookAt(target);
}
