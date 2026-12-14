// Jigsaw-piece outlines for the UI (M3 design "Puzzle × Zine").

/** Brand colours from the Stadtpuzzeln style guide. */
export const BRAND = { pink: "#f6c", blue: "#069", yellow: "#fc0", ink: "#1b1b1b", paper: "#f6f1e7" };

// One knob, in units of k, along an edge running in +u with the tab bulging towards +v.
const KNOB = [
  [-0.5, 0],
  [-0.33, 0, -0.29, 0.17, -0.42, 0.33],
  [-0.62, 0.6, -0.42, 1, 0, 1],
  [0.42, 1, 0.62, 0.6, 0.42, 0.33],
  [0.29, 0.17, 0.33, 0, 0.5, 0],
];

/**
 * SVG path of a w × h piece, starting at (0,0), clockwise.
 * Edges t/r/b/l: 1 = tab sticking out, -1 = hole, 0 = straight. `k` = tab depth in px.
 * @param {number} w @param {number} h
 * @param {{ t?: number, r?: number, b?: number, l?: number }} edges
 * @param {number} k
 */
export function piecePath(w, h, { t = 0, r = 0, b = 0, l = 0 } = {}, k = 34) {
  const f = (n) => Math.round(n * 100) / 100;
  const edge = (x0, y0, x1, y1, sign, nx, ny) => {
    if (!sign) return `L${f(x1)},${f(y1)}`;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const dx = (x1 - x0) / len, dy = (y1 - y0) / len;
    const p = (u, v) => {
      const a = len / 2 + u * k, o = v * k * sign;
      return `${f(x0 + dx * a + nx * o)},${f(y0 + dy * a + ny * o)}`;
    };
    let d = `L${p(KNOB[0][0], KNOB[0][1])}`;
    for (const c of KNOB.slice(1)) d += `C${p(c[0], c[1])} ${p(c[2], c[3])} ${p(c[4], c[5])}`;
    return `${d}L${f(x1)},${f(y1)}`;
  };
  return `M0,0${edge(0, 0, w, 0, t, 0, -1)}${edge(w, 0, w, h, r, 1, 0)}${edge(w, h, 0, h, b, 0, 1)}${edge(0, h, 0, 0, l, -1, 0)}Z`;
}

/** Small puzzle-piece icon path (30 × 30 box, tabs top/right). */
export const PIECE_ICON = piecePath(30, 30, { t: 1, r: 1, b: -1, l: -1 }, 9);
