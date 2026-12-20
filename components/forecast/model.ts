// The model behind /forecast: one fixed "past" path up to today, and a set of
// simulated futures (random walks with drift) that can be re-rooted at any step.

export const STEPS = 150; // number of time steps across the chart
export const PATHS = 70; // simulated futures
export const SD = 9; // per-step standard deviation, in chart units
export const DRIFT = -0.7; // per-step drift (negative is up)
export const T0 = 2024.5; // year at step 0
export const YEARS_PER_STEP = 0.04; // 150 steps = 6 years
export const W = 1440; // chart coordinate space
export const H = 900;
export const X0 = 80;
export const STEP_PX = 8;
export const MIN_STEP = 4;
export const MAX_STEP = STEPS - 4;

export const stepX = (step: number) => X0 + step * STEP_PX;
export const stepYear = (step: number) => T0 + step * YEARS_PER_STEP;
export const clampStep = (step: number) => Math.max(MIN_STEP, Math.min(MAX_STEP, Math.round(step)));
export const yearToStep = (year: number) =>
  Math.max(0, Math.min(STEPS, Math.round((year - T0) / YEARS_PER_STEP)));

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rand: () => number) {
  return Math.sqrt(-2 * Math.log(Math.max(rand(), 1e-9))) * Math.cos(2 * Math.PI * rand());
}

export type World = {
  nowStep: number;
  noise: Float32Array[]; // PATHS x (STEPS + 1) standard normals
  past: number[]; // y for steps 0..nowStep
  cutA: number; // outcome thresholds at the right edge, fixed from today's forecast
  cutB: number;
};

export function buildWorld(seed: number, nowStep: number): World {
  const rand = mulberry32(seed * 7919 + 3);
  const noise: Float32Array[] = [];
  for (let k = 0; k < PATHS; k += 1) {
    const row = new Float32Array(STEPS + 1);
    for (let i = 0; i <= STEPS; i += 1) row[i] = gauss(rand);
    noise.push(row);
  }
  // The past never resamples: it already happened.
  const pastRand = mulberry32(11);
  const past = [612];
  for (let i = 1; i <= nowStep; i += 1) past.push(past[i - 1] - 1.6 + gauss(pastRand) * 5);

  const expectedEnd = past[nowStep] + DRIFT * (STEPS - nowStep);
  return { nowStep, noise, past, cutA: expectedEnd - 36, cutB: expectedEnd + 36 };
}

// The single line being followed: the real past, then one chosen future.
export function buildTruth(world: World, followed: number) {
  const truth = world.past.slice();
  for (let i = world.nowStep + 1; i <= STEPS; i += 1) {
    truth.push(truth[i - 1] + DRIFT + SD * world.noise[followed][i]);
  }
  return truth;
}

// Every simulated future, re-rooted at `from`. fan[k][n] is path k at step from + n.
export function buildFan(world: World, truth: number[], from: number) {
  const fan: Float32Array[] = [];
  for (let k = 0; k < PATHS; k += 1) {
    const ys = new Float32Array(STEPS - from + 1);
    ys[0] = truth[from];
    for (let i = from + 1; i <= STEPS; i += 1) {
      ys[i - from] = ys[i - from - 1] + DRIFT + SD * world.noise[k][i];
    }
    fan.push(ys);
  }
  return fan;
}

export const outcomeOf = (world: World, endY: number) =>
  endY < world.cutA ? 0 : endY > world.cutB ? 2 : 1;

export function pathD(ys: ArrayLike<number>, from: number, every = 1) {
  let d = "";
  const last = ys.length - 1;
  for (let n = 0; n <= last; n += 1) {
    if (n % every !== 0 && n !== last) continue;
    d += `${n === 0 ? "M" : "L"}${stepX(from + n)} ${ys[n].toFixed(1)}`;
  }
  return d;
}

export function bandD(baseY: number, from: number) {
  let up = "";
  let down = "";
  for (let i = from; i <= STEPS; i += 1) {
    const mean = baseY + DRIFT * (i - from);
    const half = 1.96 * SD * Math.sqrt(i - from);
    const cmd = i === from ? "M" : "L";
    up += `${cmd}${stepX(i)} ${(mean - half).toFixed(1)}`;
    down += `${cmd}${stepX(i)} ${(mean + half).toFixed(1)}`;
  }
  return up + down;
}
