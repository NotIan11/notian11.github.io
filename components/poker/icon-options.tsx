import type { ReactNode } from "react";

// Candidate drawings for the three flop cards, on the same 100 x 110 field as
// the jokers: thin ink lines and one gold accent. Shown together at /holdem/icons.

const CARD_INK = "#17130F";
const CARD_PAPER = "#F6F0E1";
const SERIF = { fontFamily: "var(--font-bodoni), Didot, serif" };

export type IconOption = { art: string; name: string; idea: string };

// The sets currently being chosen between, shown at /holdem/icons.
// The set currently being chosen between, shown at /holdem/icons.
export const iconOptions: { card: string; prefix: string; note: string; options: IconOption[] }[] = [
  {
    card: "Interests",
    prefix: "C",
    note: "The river card: poker chips, less tidy.",
    options: [
      { art: "c-lean", name: "The leaning stack", idea: "One stack, each chip a little off the one below." },
      { art: "c-toppled", name: "The toppled chip", idea: "A stack with one chip propped against it and one on the felt." },
      { art: "c-two", name: "The two stacks", idea: "A tall stack, a short one, and a loose chip in front." },
      { art: "c-heap", name: "The heap", idea: "A pile raked in, chips at every angle." },
      { art: "c-spill", name: "The spill", idea: "A stack sliding over to the right." },
      { art: "c-above", name: "The pot from above", idea: "Loose chips seen top-down, edge spots showing." },
      { art: "c-face", name: "The chip and the stack", idea: "One chip face-on, leaning on a short stack." },
      { art: "chips", name: "The stack", idea: "The tidy version from before, for comparison." },
    ],
  },
];

// A fixed scatter of points, so the Monte Carlo card looks the same every time.
const scatter = (() => {
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 26 }, () => [20 + next() * 60, 25 + next() * 60] as const);
})();

// `palette` redraws the same figure for another surface (the forecast page uses white on black).
export function optionArt(kind: string, accent: string, clip: string, palette?: { ink: string; paper: string }): ReactNode | null {
  const INK = palette?.ink ?? CARD_INK;
  const PAPER = palette?.paper ?? CARD_PAPER;
  const line = { fill: "none", stroke: INK, strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const hair = { fill: "none", stroke: INK, strokeWidth: 0.6, strokeOpacity: 0.45 };
  const solid = { fill: PAPER, stroke: INK, strokeWidth: 1.4, strokeLinejoin: "round" as const };
  const gold = { fill: accent, stroke: INK, strokeWidth: 1.2, strokeLinejoin: "round" as const };

  // A poker chip lying flat, seen at an angle: striped edge, and on `top` chips the ring and edge spots of the face.
  const chip = (key: string, cx: number, cy: number, opts: { rx?: number; h?: number; top?: boolean; mark?: boolean; rot?: number } = {}) => {
    const { rx = 23, h = 6.5, top = false, mark = false, rot = 0 } = opts;
    const ry = rx * 0.32;
    const edge = [-0.8, -0.36, 0.36, 0.8].map((u) => `M${(cx + u * rx).toFixed(1)} ${(cy + ry * Math.sqrt(1 - u * u) + 0.9).toFixed(1)}v${h - 1.4}`).join("");
    const spots = [20, 90, 160, 200, 270, 340]
      .map((deg) => {
        const t = (deg * Math.PI) / 180;
        const at = (f: number) => `${(cx + f * rx * Math.cos(t)).toFixed(1)} ${(cy + f * ry * Math.sin(t)).toFixed(1)}`;
        return `M${at(0.74)}L${at(0.97)}`;
      })
      .join("");
    return (
      <g key={key} transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined}>
        <path d={`M${cx - rx} ${cy}v${h}a${rx} ${ry} 0 0 0 ${2 * rx} 0v${-h}`} fill={PAPER} stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
        <path d={edge} fill="none" stroke={INK} strokeWidth={1} strokeOpacity={0.75} />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={PAPER} stroke={INK} strokeWidth={1.2} />
        {top ? (
          <>
            <path d={spots} fill="none" stroke={INK} strokeWidth={1} strokeOpacity={0.75} />
            <ellipse cx={cx} cy={cy} rx={rx * 0.58} ry={ry * 0.58} fill={mark ? accent : "none"} stroke={INK} strokeWidth={0.8} />
          </>
        ) : null}
      </g>
    );
  };
  // The same chip seen straight on.
  const chipFace = (key: string, cx: number, cy: number, r: number, mark = false) => {
    const ring = r - 3;
    const dash = (2 * Math.PI * ring) / 16;
    return (
      <g key={key}>
        <circle cx={cx} cy={cy} r={r} fill={PAPER} stroke={INK} strokeWidth={1.2} />
        <circle cx={cx} cy={cy} r={ring} fill="none" stroke={INK} strokeWidth={4.2} strokeDasharray={`${dash.toFixed(2)} ${dash.toFixed(2)}`} />
        <circle cx={cx} cy={cy} r={r * 0.56} fill={mark ? accent : "none"} stroke={INK} strokeWidth={0.8} />
      </g>
    );
  };
  // A stack: chips from the felt up, each nudged sideways by `drift`.
  const stack = (key: string, cx: number, base: number, drift: number[], mark = false) =>
    drift.map((dx, i) => chip(`${key}-${i}`, cx + dx, base - i * 6.5, { top: i === drift.length - 1, mark: mark && i === drift.length - 1 }));
  switch (kind) {
    // ── The Player ──────────────────────────────────────────────
    case "p-gauss": {
      const bell = "M8 84C32 84 36 24 50 24S68 84 92 84";
      return (
        <>
          <clipPath id={clip}>
            <rect x={38} y={0} width={24} height={110} />
          </clipPath>
          <path d={`${bell}Z`} fill={accent} clipPath={`url(#${clip})`} />
          <path d={bell} {...line} />
          <path d="M6 84H94" {...line} />
          <path d="M38 84v4M50 84v4M62 84v4M26 84v4M74 84v4" {...hair} strokeOpacity={0.8} />
        </>
      );
    }
    case "p-tail": {
      // The upper tail: the top few percent.
      const bell = "M8 84C32 84 36 24 50 24S68 84 92 84";
      return (
        <>
          <clipPath id={clip}>
            <rect x={71} y={0} width={40} height={110} />
          </clipPath>
          <path d={`${bell}Z`} fill={accent} clipPath={`url(#${clip})`} />
          <path d={bell} {...line} />
          <path d="M6 84H94" {...line} />
          <path d="M71 84V20" {...hair} strokeDasharray="2 3" strokeOpacity={0.9} />
        </>
      );
    }
    case "p-walk": {
      const ups = "++-+++--+-++-+++-++";
      let y = 80;
      const points = [`12 ${y}`];
      ups.split("").forEach((step, i) => {
        y += step === "+" ? -6 : 6;
        points.push(`${16 + i * 4} ${y}`);
      });
      return (
        <>
          <path d="M12 16V94M8 80H92" {...hair} strokeOpacity={0.8} />
          <path d={`M${points.join("L")}`} {...line} />
          <circle cx={88} cy={y} r={3.6} {...gold} />
        </>
      );
    }
    case "p-die":
      return (
        <g transform="rotate(-10 50 55)">
          <rect x={22} y={27} width={56} height={56} rx={10} {...line} />
          {[
            [36, 41],
            [64, 41],
            [36, 69],
            [64, 69],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={3.8} fill={INK} />
          ))}
          <circle cx={50} cy={55} r={4.4} fill={accent} />
        </g>
      );
    case "p-galton": {
      const pegs: [number, number][] = [];
      for (let n = 0; n < 4; n += 1) for (let k = 0; k <= n; k += 1) pegs.push([50 + (2 * k - n) * 8, 16 + n * 10]);
      return (
        <>
          {pegs.map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={1.7} fill={INK} />
          ))}
          {[8, 21, 34, 21, 8].map((h, i) => (
            <rect key={i} x={15 + i * 14} y={96 - h} width={14} height={h} fill={i === 2 ? accent : PAPER} stroke={INK} strokeWidth={1.2} />
          ))}
          <path d="M8 96H92" {...line} />
        </>
      );
    }
    case "p-venn":
      return (
        <>
          <path d="M50 34.200A24 24 0 0 1 50 75.800A24 24 0 0 1 50 34.200Z" fill={accent} />
          <circle cx={38} cy={55} r={24} {...line} />
          <circle cx={62} cy={55} r={24} {...line} />
        </>
      );
    case "p-expect":
      return (
        <>
          <path d="M26 22H17V88H26M74 22H83V88H74" fill="none" stroke={accent} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          <text x={50} y={78} textAnchor="middle" fontSize={66} fontStyle="italic" fill={INK} style={SERIF}>
            E
          </text>
        </>
      );
    case "p-cone":
      return (
        <>
          <path d="M14 55C40 50 66 36 90 18V92C66 74 40 60 14 55Z" fill={accent} fillOpacity={0.28} />
          <path d="M14 55C40 50 66 36 90 18M14 55C40 60 66 74 90 92" {...line} />
          <path d="M14 55H90" {...hair} strokeDasharray="2 3" strokeOpacity={0.9} />
          <path d="M14 55L22 53L30 57L38 51L46 54L54 45L62 50L70 41L78 46L86 37" {...line} strokeWidth={1} />
          <circle cx={14} cy={55} r={3.4} {...gold} />
        </>
      );
    case "p-coin":
      return (
        <>
          <circle cx={50} cy={55} r={35} {...line} />
          <circle cx={50} cy={55} r={29} fill="none" stroke={accent} strokeWidth={1.6} />
          <text x={50} y={70} textAnchor="middle" fontSize={42} fill={INK} style={SERIF}>
            ½
          </text>
        </>
      );
    case "p-simplex":
      return (
        <>
          <path d="M56 64L50 16M56 64L14 88M56 64L86 88" {...hair} strokeDasharray="2 3" strokeOpacity={0.9} />
          <path d="M50 16L86 88H14Z" {...line} />
          <circle cx={56} cy={64} r={4.2} {...gold} />
        </>
      );
    case "p-monte":
      return (
        <>
          <rect x={16} y={21} width={68} height={68} {...line} />
          <path d="M16 21A68 68 0 0 1 84 89" {...line} />
          {scatter.map(([x, y]) => {
            const inside = Math.hypot(x - 16, y - 89) < 68;
            return <circle key={`${x}`} cx={x} cy={y} r={inside ? 2.1 : 1.6} fill={inside ? accent : INK} fillOpacity={inside ? 1 : 0.55} />;
          })}
        </>
      );

    // ── The Experience ──────────────────────────────────────────
    case "e-descent":
      return (
        <>
          <g transform="rotate(-22 58 62)">
            <ellipse cx={58} cy={62} rx={44} ry={28} {...hair} strokeOpacity={0.9} />
            <ellipse cx={58} cy={62} rx={33} ry={20.5} {...line} strokeWidth={1} />
            <ellipse cx={58} cy={62} rx={22} ry={13} {...hair} strokeOpacity={0.9} />
            <ellipse cx={58} cy={62} rx={11} ry={6} {...line} strokeWidth={1} />
          </g>
          <path d="M12 26L28 34L32 48L46 51L50 59L58 62" {...line} />
          {[
            [12, 26],
            [28, 34],
            [32, 48],
            [46, 51],
            [50, 59],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={2} fill={INK} />
          ))}
          <circle cx={58} cy={62} r={4} {...gold} />
        </>
      );
    case "e-sigma":
      return (
        <>
          <path d="M74 34V22H26L52 55L26 88H74V76" {...line} strokeWidth={2.6} />
          <circle cx={52} cy={55} r={4} fill={accent} />
        </>
      );
    case "e-growth":
      return (
        <>
          <path d="M14 88C50 86 70 70 86 18V92H14Z" fill={accent} fillOpacity={0.3} />
          <path d="M14 14V92H92" {...line} />
          <path d="M14 88C50 86 70 70 86 18" {...line} />
          <circle cx={86} cy={18} r={3.6} {...gold} />
        </>
      );
    case "e-spiral":
      return (
        <>
          <path d="M9 29H91.500V80H9ZM60 29V80M60 60.500H91.500M72 60.500V80M60 68H72M67.5 60.500V68" {...line} strokeWidth={0.9} />
          <path
            d="M9 80A51 51 0 0 1 60 29A31.5 31.5 0 0 1 91.5 60.500A19.5 19.5 0 0 1 72 80A12 12 0 0 1 60 68A7.5 7.5 0 0 1 67.5 60.5"
            fill="none"
            stroke={accent}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </>
      );
    case "e-tree": {
      const nodes: [number, number, boolean][] = [
        [50, 20, true],
        [28, 50, false],
        [72, 50, true],
        [16, 84, false],
        [40, 84, false],
        [60, 84, true],
        [84, 84, false],
      ];
      return (
        <>
          <path d="M50 20L28 50L16 84M28 50L40 84M72 50L84 84" {...line} strokeWidth={1.1} />
          <path d="M50 20L72 50L60 84" fill="none" stroke={accent} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          {nodes.map(([x, y, on]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={on ? 5 : 4.2} fill={on ? accent : PAPER} stroke={INK} strokeWidth={1.2} />
          ))}
        </>
      );
    }
    case "e-pendulum":
      return (
        <>
          <path d="M50 16V92" {...hair} strokeDasharray="2 3" strokeOpacity={0.9} />
          <path d="M26 80A68.4 68.4 0 0 0 74 80" {...hair} strokeDasharray="2 3" strokeOpacity={0.9} />
          <circle cx={26} cy={80} r={8} {...hair} strokeOpacity={0.7} />
          <path d="M28 16H72" {...line} strokeWidth={2.2} />
          <path d="M50 16L74 80" {...line} />
          <circle cx={74} cy={80} r={8.5} {...gold} />
        </>
      );
    case "e-vectors": {
      const arrow = (x1: number, y1: number, x2: number, y2: number) => {
        const a = Math.atan2(y2 - y1, x2 - x1);
        const wing = (da: number) => `${(x2 - 7 * Math.cos(a + da)).toFixed(1)} ${(y2 - 7 * Math.sin(a + da)).toFixed(1)}`;
        return `M${x1} ${y1}L${x2} ${y2}M${wing(0.42)}L${x2} ${y2}L${wing(-0.42)}`;
      };
      return (
        <>
          <path d={arrow(16, 92, 84, 20)} fill="none" stroke={accent} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          <path d={arrow(16, 92, 50, 82) + arrow(50, 82, 60, 46) + arrow(60, 46, 84, 20)} {...line} />
        </>
      );
    }
    case "e-riemann": {
      const f = (x: number) => 84 - 62 * ((x - 14) / 74) ** 2;
      const curve = Array.from({ length: 38 }, (_, i) => `${14 + i * 2} ${f(14 + i * 2).toFixed(1)}`).join("L");
      return (
        <>
          {[26, 38, 50, 62, 74].map((x) => (
            <rect key={x} x={x} y={f(x)} width={12} height={92 - f(x)} fill={accent} fillOpacity={0.32} stroke={INK} strokeWidth={1} />
          ))}
          <path d={`M${curve}`} {...line} />
          <path d="M10 92H92" {...line} />
        </>
      );
    }
    case "e-orbit":
      return (
        <g transform="rotate(-20 50 55)">
          <ellipse cx={50} cy={55} rx={41} ry={29} {...line} />
          <path d="M9 55H91" {...hair} strokeDasharray="2 3" strokeOpacity={0.8} />
          <circle cx={79} cy={55} r={7} {...gold} />
          <circle cx={9} cy={55} r={3.4} fill={INK} />
        </g>
      );

    // ── The Projects ────────────────────────────────────────────
    case "b-term":
      return (
        <>
          <rect x={12} y={24} width={76} height={62} rx={5} {...line} />
          <path d="M12 38H88" {...line} strokeWidth={1} />
          {[20, 27, 34].map((x) => (
            <circle key={x} cx={x} cy={31} r={1.7} fill={INK} fillOpacity={0.6} />
          ))}
          <path d="M24 50L35 59L24 68" {...line} strokeWidth={1.8} />
          <rect x={41} y={65} width={16} height={3.6} fill={accent} />
        </>
      );
    case "b-braces":
      return (
        <>
          <text x={27} y={80} textAnchor="middle" fontSize={78} fill={INK} style={SERIF}>
            {"{"}
          </text>
          <text x={73} y={80} textAnchor="middle" fontSize={78} fill={INK} style={SERIF}>
            {"}"}
          </text>
          <circle cx={50} cy={55} r={5} fill={accent} />
        </>
      );
    case "b-graph": {
      const nodes: [number, number][] = [
        [50, 18],
        [18, 44],
        [82, 40],
        [32, 88],
        [74, 86],
      ];
      const hub = [52, 57];
      const ring = [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 4],
        [3, 4],
      ];
      return (
        <>
          <path d={ring.map(([a, b]) => `M${nodes[a].join(" ")}L${nodes[b].join(" ")}`).join("")} {...hair} strokeOpacity={0.9} />
          <path d={nodes.map((n) => `M${hub.join(" ")}L${n.join(" ")}`).join("")} {...line} strokeWidth={1.1} />
          {nodes.map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={4} {...solid} strokeWidth={1.2} />
          ))}
          <circle cx={hub[0]} cy={hub[1]} r={6} {...gold} />
        </>
      );
    }
    case "b-chip":
      return (
        <>
          <path
            d={[38, 46, 54, 62].map((v) => `M${v} 31V21M${v} 79V89M26 ${v + 5}H16M74 ${v + 5}H84`).join("")}
            {...line}
            strokeWidth={1.2}
          />
          <rect x={26} y={31} width={48} height={48} rx={4} {...solid} />
          <rect x={39} y={44} width={22} height={22} rx={1.5} {...gold} />
        </>
      );
    case "b-hyper":
      return (
        <>
          <path d="M18 23L36 41M82 23L64 41M18 87L36 69M82 87L64 69" {...line} strokeWidth={1} />
          <rect x={18} y={23} width={64} height={64} {...line} />
          <rect x={36} y={41} width={28} height={28} {...gold} />
        </>
      );
    case "b-neural": {
      const layers: [number, number[]][] = [
        [18, [30, 55, 80]],
        [50, [22, 44, 66, 88]],
        [82, [42, 68]],
      ];
      const edges: string[] = [];
      for (let l = 0; l < 2; l += 1)
        for (const y1 of layers[l][1]) for (const y2 of layers[l + 1][1]) edges.push(`M${layers[l][0]} ${y1}L${layers[l + 1][0]} ${y2}`);
      return (
        <>
          <path d={edges.join("")} {...hair} strokeOpacity={0.75} />
          {layers.flatMap(([x, ys], l) =>
            ys.map((y, i) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={4.6} fill={l === 2 && i === 0 ? accent : PAPER} stroke={INK} strokeWidth={1.2} />
            )),
          )}
        </>
      );
    }
    case "b-gate":
      return (
        <>
          <path d="M12 43H36M12 67H36M76 55H88" {...line} />
          <path d="M36 31H52a24 24 0 0 1 0 48H36Z" {...solid} />
          <circle cx={12} cy={43} r={2.4} fill={INK} />
          <circle cx={12} cy={67} r={2.4} fill={INK} />
          <circle cx={90} cy={55} r={4} {...gold} />
        </>
      );
    case "b-matrix":
      return (
        <>
          <path d="M25 20H15V90H25M75 20H85V90H75" {...line} strokeWidth={2} />
          {[0, 1, 2].flatMap((r) =>
            [0, 1, 2].map((c) => (
              <circle key={`${r}-${c}`} cx={32 + c * 18} cy={37 + r * 18} r={r === c ? 4.6 : 2.6} fill={r === c ? accent : INK} />
            )),
          )}
        </>
      );
    case "b-automaton": {
      const cell = 5.5;
      const cells: [number, number][] = [];
      for (let r = 0; r < 8; r += 1) for (let k = 0; k <= r; k += 1) if ((k & (r - k)) === 0) cells.push([7 - r + 2 * k, r]);
      return (
        <>
          {cells.map(([c, r]) => (
            <rect key={`${c}-${r}`} x={8.75 + c * cell} y={30 + r * cell * 1.25} width={cell} height={cell * 1.25} fill={r === 0 ? accent : INK} />
          ))}
        </>
      );
    }
    // ── Awards ──────────────────────────────────────────────────
    case "a-max":
      return (
        <>
          <path d="M28 28H76M52 28V90" {...hair} strokeDasharray="2 3" strokeOpacity={0.9} />
          <path d="M10 86C30 86 36 28 52 28S74 62 90 72" {...line} />
          <path d="M8 90H92" {...line} />
          <circle cx={52} cy={28} r={4.4} {...gold} />
        </>
      );
    case "a-rank":
      return (
        <>
          {[62, 46, 34, 24, 16].map((h, i) => (
            <rect key={h} x={15 + i * 15} y={90 - h} width={11} height={h} fill={i === 0 ? accent : PAPER} stroke={INK} strokeWidth={1.2} />
          ))}
          <path d="M8 90H92" {...line} />
        </>
      );
    case "a-star": {
      const at = (r: number, deg: number) => `${(50 + r * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(55 + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
      const tips = [0, 2, 4, 1, 3].map((k) => at(37, -90 + 72 * k));
      const core = [0, 1, 2, 3, 4].map((k) => at(37 * 0.382, -54 + 72 * k));
      return (
        <>
          <circle cx={50} cy={55} r={37} {...hair} strokeOpacity={0.9} />
          <path d={`M${core.join("L")}Z`} fill={accent} />
          <path d={`M${tips.join("L")}Z`} {...line} />
        </>
      );
    }
    case "a-box":
      return (
        <>
          <path d="M8 84H92M20 84v4M38 84v4M56 84v4M74 84v4" {...hair} strokeOpacity={0.9} />
          <path d="M12 53H24M54 53H66M12 46V60M66 46V60" {...line} />
          <rect x={24} y={40} width={30} height={26} {...solid} />
          <path d="M37 40V66" {...line} />
          <circle cx={86} cy={53} r={4.6} {...gold} />
        </>
      );
    case "a-qed":
      return (
        <>
          <text x={62} y={63} textAnchor="end" fontSize={25} fontStyle="italic" fill={INK} style={SERIF}>
            Q.E.D.
          </text>
          <rect x={70} y={45} width={18} height={18} {...gold} />
        </>
      );
    case "a-pareto":
      return (
        <>
          <path d="M14 16V92H90" {...line} />
          {[
            [30, 60],
            [44, 54],
            [50, 74],
            [34, 78],
            [62, 68],
            [24, 46],
            [60, 84],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={2} fill={INK} fillOpacity={0.5} />
          ))}
          <path d="M20 28C50 30 78 50 84 86" {...line} />
          <circle cx={36} cy={30.5} r={2.6} fill={INK} />
          <circle cx={78} cy={64} r={2.6} fill={INK} />
          <circle cx={61} cy={41} r={4.6} {...gold} />
        </>
      );
    case "a-one":
      return (
        <>
          <circle cx={50} cy={55} r={35} {...line} />
          <circle cx={50} cy={55} r={29} fill="none" stroke={accent} strokeWidth={1.6} />
          <text x={50} y={73} textAnchor="middle" fontSize={52} fill={INK} style={SERIF}>
            1
          </text>
        </>
      );
    case "a-limit": {
      const points = Array.from({ length: 8 }, (_, i) => [14 + i * 10.4, 28 + 58 * 0.6 ** i] as const);
      return (
        <>
          <path d="M8 28H92" {...line} strokeDasharray="3 4" />
          <path d={`M${points.map((point) => point.join(" ")).join("L")}`} {...hair} strokeOpacity={0.9} />
          {points.map(([x, y], i) =>
            i === points.length - 1 ? <circle key={x} cx={x} cy={y} r={4.4} {...gold} /> : <circle key={x} cx={x} cy={y} r={2.6} fill={INK} />,
          )}
        </>
      );
    }

    // ── Interests ───────────────────────────────────────────────
    case "i-table":
      return (
        <>
          <rect x={10} y={25} width={80} height={60} rx={5} {...line} />
          <rect x={15} y={30} width={70} height={50} rx={2} {...hair} strokeOpacity={0.9} />
          <path d="M26 70L46 30L85 60L70 80L44 52" {...line} strokeWidth={1} strokeDasharray="3 3" />
          <circle cx={26} cy={70} r={3.4} {...solid} strokeWidth={1.2} />
          <circle cx={44} cy={52} r={4.6} {...gold} />
        </>
      );
    case "i-bounce":
      return (
        <>
          <path d="M10 90Q24 6 38 90Q50 34 62 90Q71 56 80 90Q86 72 92 90" {...line} strokeWidth={1} strokeDasharray="3 3" />
          <path d="M6 90H94" {...line} />
          <circle cx={24} cy={48} r={5} {...gold} />
        </>
      );
    case "i-payoff":
      return (
        <>
          <rect x={50} y={55} width={32} height={32} fill={accent} fillOpacity={0.45} />
          <path d="M18 23H82V87H18ZM50 23V87M18 55H82" {...line} />
          {[
            [34, 44, "3, 3"],
            [66, 44, "0, 5"],
            [34, 76, "5, 0"],
            [66, 76, "1, 1"],
          ].map(([x, y, label]) => (
            <text key={String(label)} x={x} y={y} textAnchor="middle" fontSize={13} fill={INK} style={SERIF}>
              {label}
            </text>
          ))}
        </>
      );
    case "i-twodice":
      return (
        <>
          {[1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map((n, i) => (
            <rect key={i} x={11.5 + i * 7} y={90 - n * 10.5} width={7} height={n * 10.5} fill={i === 5 ? accent : PAPER} stroke={INK} strokeWidth={1} />
          ))}
          <path d="M6 90H94" {...line} />
        </>
      );
    case "i-rack": {
      const balls: [number, number, boolean][] = [];
      for (let r = 0; r < 5; r += 1) for (let k = 0; k <= r; k += 1) balls.push([50 + (2 * k - r) * 7, 27 + r * 12.2, r === 2 && k === 1]);
      return (
        <>
          <path d="M50 11L92 85H8Z" {...hair} strokeOpacity={0.9} strokeLinejoin="round" />
          {balls.map(([x, y, eight]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={6} fill={eight ? accent : PAPER} stroke={INK} strokeWidth={1.2} />
          ))}
        </>
      );
    }
    case "i-cards":
      return (
        <>
          <g transform="rotate(-12 28 58)">
            <rect x={9} y={28} width={38} height={54} rx={4} {...solid} />
            <text x={25} y={64} textAnchor="middle" fontSize={26} fill={INK} style={SERIF}>
              A
            </text>
          </g>
          <g transform="rotate(9 68 58)">
            <rect x={49} y={30} width={38} height={54} rx={4} {...solid} />
            <text x={68} y={66} textAnchor="middle" fontSize={26} fill={INK} style={SERIF}>
              K
            </text>
            <circle cx={79} cy={39} r={3} fill={accent} />
          </g>
        </>
      );
    // ── Interests: poker chips, less tidy ───────────────────────
    case "c-lean":
      return (
        <>
          <path d="M12 92H88" {...hair} strokeOpacity={0.9} />
          {stack("s", 50, 82, [0, -4, 3, -2, 5, 1, 7], true)}
        </>
      );
    case "c-toppled":
      return (
        <>
          <path d="M10 94H90" {...hair} strokeOpacity={0.9} />
          {stack("s", 36, 84, [0, 3, -2, 2], true)}
          {chip("lean", 70, 70, { rot: 62, top: true, mark: true })}
          {chip("flat", 70, 89, { top: true, mark: true })}
        </>
      );
    case "c-two":
      return (
        <>
          <path d="M8 96H92" {...hair} strokeOpacity={0.9} />
          {stack("a", 32, 82, [0, 3, -2, 4, 0, 5], true)}
          {stack("b", 70, 82, [0, -3, 2])}
          {chip("loose", 52, 90, { rx: 17, top: true, rot: -6 })}
        </>
      );
    case "c-heap":
      return (
        <>
          <path d="M6 96H94" {...hair} strokeOpacity={0.9} />
          {chip("a", 28, 84, { rx: 20, top: true, rot: -5 })}
          {chip("b", 72, 85, { rx: 20, top: true, rot: 7 })}
          {chip("c", 50, 88, { rx: 20, top: true })}
          {chip("d", 38, 72, { rx: 20, top: true, rot: 12 })}
          {chip("e", 64, 70, { rx: 20, top: true, rot: -14 })}
          {chip("f", 50, 58, { rx: 20, top: true, rot: 4 })}
          {chip("g", 46, 44, { rx: 20, top: true, mark: true, rot: -18 })}
        </>
      );
    case "c-spill":
      return (
        <>
          <path d="M8 96H92" {...hair} strokeOpacity={0.9} />
          {stack("s", 28, 86, [0, 2, 5])}
          {chip("a", 38, 60, { rot: 8, top: true })}
          {chip("b", 50, 62, { rot: 22 })}
          {chip("c", 62, 70, { rot: 34 })}
          {chip("d", 70, 82, { rot: 20, top: true, mark: true })}
        </>
      );
    case "c-above":
      return (
        <>
          {chipFace("a", 30, 74, 17)}
          {chipFace("b", 68, 78, 17)}
          {chipFace("c", 74, 44, 17)}
          {chipFace("d", 30, 38, 17)}
          {chipFace("e", 50, 58, 19, true)}
        </>
      );
    case "c-face":
      return (
        <>
          <path d="M8 96H92" {...hair} strokeOpacity={0.9} />
          {stack("s", 66, 86, [0, -3, 2, -1])}
          {chipFace("f", 36, 60, 27, true)}
        </>
      );
    default:
      return null;
  }
}
