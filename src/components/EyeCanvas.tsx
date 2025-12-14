import { useMemo } from "react";
import type { Root, Extension } from "../algorithm";

type Props = {
  roots: Root[];
  extensions: Extension[];
  width: number;
  height: number;
  showRoots: boolean;
  showLashes: boolean;
};

function degToRad(d: number) {
  return (d * Math.PI) / 180;
}

// PARABOLIC eyelid: shallow almond, not a dome
function lidYFromX(x: number, rx: number, ry: number) {
  const u = Math.max(-1, Math.min(1, x / rx));
  return -ry * (1 - u * u); // center -ry, corners 0
}

function lashCurvePath(x0: number, y0: number, angleDeg: number, length: number, curlAmt: number) {
  const ang = degToRad(angleDeg);

  const dx = Math.cos(ang) * length;
  const dy = -Math.sin(ang) * length;

  const x3 = x0 + dx;
  const y3 = y0 + dy;

  const dLen = Math.hypot(dx, dy) || 1;
  const ux = dx / dLen;
  const uy = dy / dLen;

    // perpendicular to lash direction
    let px = -uy;
    let py = ux;

    /**
     * Curl should bend TOWARD the eyelid, not screen-up.
     * Since lashes grow upward from the lid, the curl
     * should always bend opposite the lash direction’s
     * vertical component.
     */
    const curlSign = Math.sign(uy || 1); // uy < 0 means lash points upward
    px *= -curlSign;
    py *= -curlSign;


  const curl = Math.max(0, Math.min(1, curlAmt));
  const lift = length * (0.16 + curl * 0.26); // lower lift = no looping
  const side = length * 0.04;

  const x1 = x0 + dx * 0.25 + px * lift - ux * side;
  const y1 = y0 + dy * 0.25 + py * lift - uy * side;

  const x2 = x0 + dx * 0.62 + px * lift * 0.60 - ux * side * 0.6;
  const y2 = y0 + dy * 0.62 + py * lift * 0.60 - uy * side * 0.6;

  return `M ${x0} ${y0} C ${x1} ${y1}, ${x2} ${y2}, ${x3} ${y3}`;
}

export function EyeCanvas({ roots, extensions, width, height, showRoots, showLashes }: Props) {
  const rootMap = useMemo(() => {
    const m = new Map<string, Root>();
    for (const r of roots) m.set(r.id, r);
    return m;
  }, [roots]);

  const cx = width / 2;
  const cy = height / 2 + 60;

  // Flatter + wider like the lash chart
  const rx = width * 0.44;
  const ry = height * 0.08;

  const upper = `M ${cx - rx} ${cy} Q ${cx} ${cy - ry} ${cx + rx} ${cy}`;
  const lower = `M ${cx - rx} ${cy} Q ${cx} ${cy + ry * 0.55} ${cx + rx} ${cy}`;

  return (
    <div style={{ height: "100%", width: "100%", display: "flex" }}>
      <svg width={width} height={height} style={{ background: "#ffffff" }}>
        {/* eye outline */}
        <path d={upper} fill="none" stroke="#111" strokeWidth={7} strokeLinecap="round" />
        <path d={lower} fill="none" stroke="#111" strokeWidth={7} strokeLinecap="round" />

        {/* iris (move lower so it doesn't force “dome” perception) */}
        <circle cx={cx} cy={cy + 120} r={30} fill="#111" opacity={0.95} />

        {/* lashes */}
        {showLashes &&
          extensions.map((ex) => {
            const r = rootMap.get(ex.rootId);
            if (!r) return null;

            // MACRO placement from t on an almond/parabola lid (this fixes dome/circle)
            const xLocal = (r.t - 0.5) * (rx * 2);
            const yLocal = lidYFromX(xLocal, rx, ry);

            // micro jitter only
            const x0 = cx + xLocal + r.x * 0.06;
            const y0 = cy + yLocal + r.y * 0.06;

            // foreshorten toward corners (chart-like)
            const u = Math.min(1, Math.abs(xLocal) / rx);
            const lengthPx = ex.lengthPx * (1 - 0.48 * u);
            const curlAmt = ex.curlAmt * (1 - 0.35 * u);

            const d = lashCurvePath(x0, y0, ex.angleDeg, lengthPx, curlAmt);

            const opacity =
              ex.kind === "FEATHER" ? 0.42 :
              ex.kind === "BASE" ? 0.62 :
              ex.kind === "WISP" ? 0.82 :
              0.95;

            return (
              <path
                key={ex.rootId}
                d={d}
                fill="none"
                stroke="#111"
                strokeWidth={ex.strokeWidth}
                strokeLinecap="round"
                opacity={opacity}
              />
            );
          })}

        {/* roots */}
        {showRoots &&
          roots.map((r) => {
            const xLocal = (r.t - 0.5) * (rx * 2);
            const yLocal = lidYFromX(xLocal, rx, ry);

            const x = cx + xLocal + r.x * 0.06;
            const y = cy + yLocal + r.y * 0.06;

            const radius = r.layer === 1 ? 2.2 : r.layer === 2 ? 2.0 : 1.8;
            const opacity = r.layer === 1 ? 0.55 : r.layer === 2 ? 0.40 : 0.30;

            return <circle key={r.id} cx={x} cy={y} r={radius} fill="#111" opacity={opacity} />;
          })}
      </svg>
    </div>
  );
}
