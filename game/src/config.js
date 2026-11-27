// Senja Sky Run — every tuning number, colour and mission constant in one place.
// Golden-hour bush-plane flight over a fictional volcanic archipelago. All units are
// metres, seconds and degrees unless a name says otherwise.

export const STEP = 1 / 60;
export const WORLD = { size: 2600, seaLevel: 0 };

export const SUN = {
  // Low on the western horizon: warm directional light, long shadows, orange fog.
  azimuthDeg: 245,
  elevationDeg: 16,
  color: 0xffb066,
  intensity: 2.4,
  ambientColor: 0xff9a6b,
  ambientIntensity: 0.55,
  fogColor: 0xf2a35e,
  fogNear: 500,
  fogFar: 2300,
  skyTop: 0x3a4a7a,
  skyHorizon: 0xff9e57,
};

export const PALETTE = {
  seaDeep: 0x1d5f7a,
  seaShallow: 0x2e8fa3,
  sand: 0xe8c98a,
  grass: 0x4f7d3a,
  jungle: 0x2e5d2a,
  rock: 0x6b4a3a,
  lava: 0xff5a1f,
  ash: 0x3d3330,
  runway: 0x2c2f36,
  runwayMark: 0xf5f2e8,
  planeCream: 0xf3e6c8,
  planeTeal: 0x2a9d8f,
  planeOrange: 0xe8722a,
  ringGold: 0xffc23d,
  ringDone: 0x39d98a,
  hudText: '#ffe9c4',
  hudWarn: '#ff5a3c',
  hudGood: '#7dffb0',
};

export const PLANE = {
  maxSpeed: 58,          // m/s at full throttle, level flight
  cruiseSpeed: 34,
  stallSpeed: 15,        // below this the wing stops flying
  accel: 9,              // m/s^2 toward the throttle target speed
  climbRate: 11,         // m/s at full pitch up and full power
  sinkRate: 7,           // m/s falling when stalled or out of fuel
  pitchRate: 0.9,        // rad/s at full stick
  rollRate: 1.7,         // rad/s at full stick
  turnRate: 0.55,        // rad/s of heading per rad of bank
  maxPitch: 0.55,
  maxRoll: 1.1,
  fuelBurn: 0.55,        // % per second at full throttle
  fuelStart: 100,
  gearHeight: 1.6,       // wheels below the fuselage centre
  takeoffSpeed: 19,
};

export const RUNWAY = {
  x: 0, z: 620, length: 340, width: 26, headingDeg: 90, // runs east-west
  surfaceY: 4.2,
};

export const RINGS = { count: 8, radius: 13, visualRadius: 16, points: 250, passRadius: 15 };

/** Cyan boost rings: fewer, faster, worth +150 and a 6 s speed surge. */
export const BOOST = { count: 3, radius: 10, visualRadius: 12, points: 150, passRadius: 13, speedKick: 14, surgeSeconds: 6 };

/** Storm cells: dark cells to dodge — flying in costs speed and 50 points. */
export const STORM = { count: 3, radius: 48, speedFactor: 0.82, pointsPenalty: 50 };

export const SCORE = {
  ring: 250,
  boost: 150,
  stormPenalty: 50,
  landing: 500,
  landingSoftBonus: 250,   // gentle touchdown on the centreline
  timeParSeconds: 240,     // beating par adds up to this many points
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'senja-sky-run.best';
