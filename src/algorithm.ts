export type Inputs = {
  eyeShape: "UP" | "MID" | "DOWN";
  eyeWidth: "S" | "M" | "L";
  lashDirectionDeg: number; // rotates whole field
  tier: "BLUE" | "PINK" | "ORANGE";
  subcat: "STD" | "FOX" | "RABBIT";
  featherPct: number; // 0..100
  wispPct: number;    // 0..100
  spikesPct: number;  // 0..100
  density: number;    // total roots
  seed: number;
};

export type Root = {
  id: string;
  t: number; // 0..1 along lash line
  x: number;
  y: number;
  layer: 1 | 2 | 3;
  naturalAngleDeg: number;
};

export type Extension = {
  rootId: string;
  lengthMm: number;
  lengthPx: number;
  angleDeg: number;
  curlAmt: number;     // 0..1
  strokeWidth: number;
  kind: "FEATHER" | "BASE" | "WISP" | "SPIKE";
};

export type Generated = {
  roots: Root[];
  extensions: Extension[];
  widthPx: number;
  arcPx: number;
};

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Lid curve (upper lash line) ---
function lashLinePoint(t: number, widthPx: number, arcPx: number) {
  const x = (t - 0.5) * widthPx;
  const y = -Math.sin(Math.PI * t) * arcPx;
  return { x, y };
}

// --- Reference-like top length map (mm) ---
function lengthByT_STD(t: number) {
  if (t < 0.2) return 9 + (t / 0.2) * 1;                // 9→10
  if (t < 0.45) return 10 + ((t - 0.2) / 0.25) * 2;     // 10→12
  return 12;                                            // hold
}

function lengthByT_FOX(t: number) {
  if (t < 0.18) return 9 + (t / 0.18) * 1;              // 9→10
  if (t < 0.5) return 10 + ((t - 0.18) / 0.32) * 2;     // 10→12
  return 12 + Math.min(0.8, (t - 0.5) * 1.4);           // slightly longer outer
}

function lengthByT_RABBIT(t: number) {
  if (t < 0.18) return 9 + (t / 0.18) * 1;              // 9→10
  if (t < 0.42) return 10 + ((t - 0.18) / 0.24) * 2;    // 10→12
  if (t < 0.75) return 12;
  return 11.3;                                          // soften outer
}

function lengthByT(subcat: Inputs["subcat"], t: number) {
  if (subcat === "FOX") return lengthByT_FOX(t);
  if (subcat === "RABBIT") return lengthByT_RABBIT(t);
  return lengthByT_STD(t);
}

// --- Curl logic (0..1) ---
function curlByEyeShape(shape: Inputs["eyeShape"], t: number) {
  if (shape === "MID") return 0.55;
  if (shape === "UP") return 0.40 + 0.25 * t;
  return 0.45 + 0.40 * t; // DOWN
}

// --- Tier parameters ---
function tierParams(tier: Inputs["tier"]) {
  if (tier === "BLUE") return { stroke: 1.2, coverage: 0.72, mmToPx: 3.0 };
  if (tier === "PINK") return { stroke: 1.6, coverage: 0.86, mmToPx: 3.2 };
  return { stroke: 2.0, coverage: 0.92, mmToPx: 3.4 };
}

// --- Spike cluster centres ---
const spikeCenters = [0.36, 0.53, 0.70, 0.86];

function nearAnySpikeCenter(t: number) {
  let best = 0;
  for (const c of spikeCenters) {
    const d = Math.abs(t - c);
    best = Math.max(best, Math.max(0, 1 - d / 0.06));
  }
  return best; // 0..1
}

function pickWeighted<T>(
  items: T[],
  count: number,
  rnd: () => number,
  weight: (item: T) => number
) {
  // Weighted sampling without replacement
  const picked = new Set<number>();
  const out: T[] = [];
  const safeCount = Math.min(count, items.length);

  for (let k = 0; k < safeCount; k++) {
    let total = 0;
    const weights: number[] = [];

    for (let i = 0; i < items.length; i++) {
      if (picked.has(i)) {
        weights.push(0);
        continue;
      }
      const w = Math.max(0, weight(items[i]));
      weights.push(w);
      total += w;
    }

    if (total <= 0) break;

    let r = rnd() * total;
    let chosen = -1;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        chosen = i;
        break;
      }
    }

    if (chosen >= 0) {
      picked.add(chosen);
      out.push(items[chosen]);
    }
  }

  return out;
}

export function generateMap(inputs: Inputs): Generated {
  const rnd = mulberry32(inputs.seed);

  const widthPx =
    inputs.eyeWidth === "S" ? 260 :
    inputs.eyeWidth === "M" ? 320 : 380;

  const arcPx =
    inputs.eyeShape === "UP" ? 36 :
    inputs.eyeShape === "MID" ? 34 : 40;

  // 1) roots (natural lash bed)
  const roots: Root[] = [];

  for (let i = 0; i < inputs.density; i++) {
    const t = Math.min(0.999, Math.max(0.001, rnd()));
    const p = lashLinePoint(t, widthPx, arcPx);

    // layer distribution
    const r = rnd();
    const layer: 1 | 2 | 3 = r < 0.52 ? 1 : r < 0.86 ? 2 : 3;

    // follicle jitter (human randomness)
    const jitterX = (rnd() - 0.5) * 6;
    const jitterY = (rnd() - 0.5) * 6;

    // --- FRONT-FACING PERSPECTIVE ANGLE FIELD ---
    // Goal:
    // - middle straight up
    // - inner leans left
    // - outer leans right
    const baseUp = 90;          // straight up in our renderer
    const d = t - 0.5;          // -0.5..+0.5

    const pow = 2.5;            // higher = straighter for longer near center
    const maxSplay = 80;        // how much corners lean

    const u = Math.min(1, Math.abs(d) / 0.5);   // 0..1
    const eased = Math.pow(u, pow);

    // RIGHT EYE:
    // d<0 (inner) -> + deviation (angle > 90, left)
    // d>0 (outer) -> - deviation (angle < 90, right)
    const deviation = -Math.sign(d) * eased * maxSplay;

    const user = inputs.lashDirectionDeg;
    const jitter = (rnd() - 0.5) * 5;

    const naturalAngleDeg = baseUp + user + deviation + jitter;

    roots.push({
      id: `r${i}`,
      t,
      x: p.x + jitterX,
      y: p.y + jitterY + layer * 2.5,
      layer,
      naturalAngleDeg,
    });
  }

  // 2) decide which roots get extensions (coverage)
  const { stroke, coverage, mmToPx } = tierParams(inputs.tier);
  const eligible = roots.filter(() => rnd() < coverage);

  // 3) select wisp + spikes from upper-ish layers
  const upper = eligible.filter((r) => r.layer === 2 || r.layer === 3);

  const wispTarget = Math.round(upper.length * (inputs.wispPct / 100));
  const spikeTarget = Math.round(upper.length * (inputs.spikesPct / 100));

  // Wisp: bias mid→outer
  const wispPicked = pickWeighted(
    upper,
    wispTarget,
    rnd,
    (r) => (r.t < 0.2 ? 0.15 : 0.55 + r.t)
  );
  const wispSet = new Set(wispPicked.map((r) => r.id));

  // Spikes: cluster centres
  const spikeCandidates = upper.filter((r) => r.t > 0.22 && r.t < 0.95);
  const spikesPicked = pickWeighted(
    spikeCandidates,
    spikeTarget,
    rnd,
    (r) => 0.05 + nearAnySpikeCenter(r.t) * 2.2
  );
  const spikeSet = new Set(spikesPicked.map((r) => r.id));

  // 4) build extensions
  const feather = inputs.featherPct / 100;

  const extensions: Extension[] = eligible.map((r) => {
    const baseMm = lengthByT(inputs.subcat, r.t);

    let lengthMm = baseMm * (1 - feather * 0.06);

    const isWisp = wispSet.has(r.id);
    const isSpike = spikeSet.has(r.id);

    // wisp = slightly longer
    if (isWisp) lengthMm += 0.7 + rnd() * 0.35;

    // spikes = longer + bolder
    if (isSpike) lengthMm += 1.2 + rnd() * 0.9;

    // small variation
    if (!isSpike) lengthMm += (rnd() - 0.5) * 0.35;

    const curlAmt = curlByEyeShape(inputs.eyeShape, r.t);

    const lengthPx = lengthMm * mmToPx;

    const strokeWidth =
      isSpike ? stroke * 1.45 :
      r.layer === 1 ? stroke * 0.85 :
      isWisp ? stroke * 1.05 :
      stroke;

    const kind: Extension["kind"] =
      isSpike ? "SPIKE" :
      isWisp ? "WISP" :
      r.layer === 1 ? "FEATHER" :
      "BASE";

    return {
      rootId: r.id,
      lengthMm,
      lengthPx,
      angleDeg: r.naturalAngleDeg,
      curlAmt,
      strokeWidth,
      kind,
    };
  });

  return { roots, extensions, widthPx, arcPx };
}
