import clsx from "clsx";
import { useId } from "react";
import { portfolio, type Joker } from "@/data/portfolio";
import { optionArt } from "./icon-options";
import styles from "./poker.module.css";

const INK = "#17130F";
const ACCENT: Record<string, string> = { red: "#B3202A", gold: "#B08A2E" };

// One fine-line drawing per joker, on a 100 x 110 field: ink, plus one accent.
function Art({ kind, accent }: { kind: string; accent: string }) {
  const clip = useId();
  const line = { fill: "none", stroke: INK, strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const hair = { fill: "none", stroke: INK, strokeWidth: 0.6, strokeOpacity: 0.45 };
  const bell = "M8 84C32 84 36 24 50 24S68 84 92 84";
  // Drawings still being chosen between live in icon-options.tsx.
  const option = optionArt(kind, accent, clip);
  if (option) return option;
  switch (kind) {
    case "integral":
      return (
        <>
          <path d="M14 30H86M14 55H86M14 80H86M30 14V96M50 14V96M70 14V96" {...hair} />
          <text x={50} y={86} textAnchor="middle" fontSize={92} fontStyle="italic" fill={INK} style={{ fontFamily: "var(--font-bodoni), Didot, serif" }}>
            ∫
          </text>
        </>
      );
    case "curve":
      return (
        <>
          <clipPath id={clip}>
            <rect x={60} y={0} width={40} height={110} />
          </clipPath>
          {/* The tail: the bell's own outline, cut off at x = 60, so it meets the curve exactly. */}
          <path d={`${bell}Z`} fill={accent} clipPath={`url(#${clip})`} />
          <path d={bell} {...line} />
          <path d="M6 84H94" {...line} />
          <path d="M50 24V84" {...hair} strokeDasharray="2 3" />
          <path d="M22 84v4M36 84v4M50 84v4M64 84v4M78 84v4" {...hair} />
        </>
      );
    case "sun":
      return (
        <>
          {[0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5, 180].map((angle) => (
            <path key={angle} d="M22 62H10" {...line} strokeWidth={angle % 45 === 0 ? 1.4 : 0.7} transform={`rotate(${angle} 50 62)`} />
          ))}
          <path d="M28 62a22 22 0 0 1 44 0Z" fill={accent} stroke={INK} strokeWidth={1.4} />
          <path d="M6 62H94" {...line} />
          <path d="M14 72q6-4 12 0t12 0t12 0t12 0t12 0t12 0M22 82q6-4 12 0t12 0t12 0t12 0t12 0M34 92q6-4 12 0t12 0t12 0" {...hair} strokeOpacity={0.8} />
        </>
      );
    case "wave":
      return (
        <>
          <path d="M8 55H92M50 16V94" {...hair} />
          <path d="M8 55C18 20 29 20 39.5 55S61 90 71 55S84 26 92 40" {...line} />
        </>
      );
    case "candles":
      return (
        <>
          <path d="M10 92H90M10 68H90M10 44H90M10 20H90" {...hair} />
          {[
            [20, 58, 84, 64, 78, false],
            [34, 50, 76, 56, 70, false],
            [48, 36, 66, 42, 60, true],
            [62, 40, 62, 46, 56, false],
            [76, 18, 50, 24, 44, true],
          ].map(([x, top, bottom, open, close, up]) => (
            <g key={String(x)}>
              <path d={`M${x} ${top}V${bottom}`} {...line} strokeWidth={0.9} />
              <rect x={Number(x) - 4.5} y={Number(open)} width={9} height={Number(close) - Number(open)} fill={up ? accent : INK} />
            </g>
          ))}
        </>
      );
    case "play":
      return (
        <>
          <rect x={14} y={24} width={72} height={52} rx={3} {...line} />
          <path d="M43 38v24l20-12Z" fill={accent} stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
          <path d="M14 86H86" {...hair} strokeOpacity={0.8} />
          <path d="M14 86H46" {...line} />
          <circle cx={46} cy={86} r={2.6} fill={INK} />
        </>
      );
    case "lattice": {
      // The player: a binomial tree. Every branch is a decision; one path was taken.
      const node = (n: number, k: number) => [50 + (2 * k - n) * 10.5, 16 + n * 19.5] as const;
      const taken = [0, 1, 1, 2, 2]; // k at each level
      const edges: string[] = [];
      const nodes: (readonly [number, number, boolean])[] = [];
      for (let n = 0; n <= 4; n += 1) {
        for (let k = 0; k <= n; k += 1) {
          const [x, y] = node(n, k);
          nodes.push([x, y, taken[n] === k]);
          if (n < 4) {
            const [lx, ly] = node(n + 1, k);
            const [rx, ry] = node(n + 1, k + 1);
            edges.push(`M${x} ${y}L${lx} ${ly}M${x} ${y}L${rx} ${ry}`);
          }
        }
      }
      return (
        <>
          <path d={edges.join("")} {...hair} strokeOpacity={0.7} />
          <path d={taken.map((k, n) => `${n ? "L" : "M"}${node(n, k).join(" ")}`).join("")} {...line} stroke={accent} strokeWidth={2} />
          {nodes.map(([x, y, on]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={on ? 3.2 : 2.4} fill={on ? accent : "#F6F0E1"} stroke={INK} strokeWidth={1.1} />
          ))}
        </>
      );
    }
    case "chips":
      // Experience: a stack, built one chip at a time.
      return (
        <>
          <path d="M24 34V82a26 8 0 0 0 52 0V34" fill="#F6F0E1" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
          {[46, 58, 70].map((y) => (
            <path key={y} d={`M24 ${y}a26 8 0 0 0 52 0`} {...line} />
          ))}
          {[40, 52, 64, 76].map((y) => (
            <path key={y} d={`M33 ${y + 6}v7M50 ${y + 8}v7M67 ${y + 6}v7`} {...hair} strokeOpacity={0.8} />
          ))}
          <ellipse cx={50} cy={34} rx={26} ry={8} fill="#F6F0E1" stroke={INK} strokeWidth={1.4} />
          <ellipse cx={50} cy={34} rx={16} ry={4.8} fill={accent} />
        </>
      );
    case "cube":
      // Projects: something built.
      return (
        <>
          <path d="M50 54L80 37L50 20L20 37Z" fill={accent} />
          <path d="M50 20L80 37V72L50 90L20 72V37Z" {...line} />
          <path d="M20 37L50 54L80 37M50 54V90" {...line} />
        </>
      );
    case "monogram":
      // The player: initials in a seal.
      return (
        <>
          <circle cx={50} cy={55} r={38} {...line} />
          <circle cx={50} cy={55} r={33.5} {...hair} strokeDasharray="1 3" strokeOpacity={0.9} />
          <text x={50} y={70} textAnchor="middle" fontSize={44} fontStyle="italic" fill={INK} style={{ fontFamily: "var(--font-bodoni), Didot, serif" }}>
            I<tspan fill={accent}>K</tspan>
          </text>
        </>
      );
    case "triptych":
      // Experience, oldest to newest: a video channel, a map, a descent curve.
      return (
        <>
          <path d="M22 86L50 55L78 24" {...hair} strokeDasharray="2 3" strokeOpacity={0.9} />
          {[
            [22, 86],
            [50, 55],
            [78, 24],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={14} fill="#F6F0E1" stroke={INK} strokeWidth={1.4} />
          ))}
          <path d="M18.5 80v12l10-6Z" fill={accent} stroke={INK} strokeWidth={1} strokeLinejoin="round" />
          <path d="M50 63.500C43.5 56 44 48 50 48S56.5 56 50 63.500Z" {...line} strokeWidth={1.2} />
          <circle cx={50} cy={53.5} r={2} fill={accent} />
          <path d="M70 18C73 31 79 32 86 20" {...line} strokeWidth={1.2} />
          <circle cx={77.5} cy={28.6} r={2.2} fill={accent} />
        </>
      );
    case "quad":
      // Projects, one corner each: a trading bot, a patient monitor, a neural network, a ping-pong rating.
      return (
        <>
          <path d="M50 12V98M12 55H88" {...hair} />
          <path d="M22 22V46M32 18V42M42 16V36" {...line} strokeWidth={0.9} />
          <rect x={19} y={30} width={6} height={11} fill={INK} />
          <rect x={29} y={23} width={6} height={13} fill={accent} />
          <rect x={39} y={20} width={6} height={10} fill={INK} />
          <path d="M56 34H63L66.5 22L71 46L75 28L77.5 34H88" {...line} strokeWidth={1.2} />
          {[
            [18, 68, 30, 77],
            [18, 86, 30, 77],
            [30, 77, 42, 68],
            [30, 77, 42, 86],
            [18, 68, 42, 68],
            [18, 86, 42, 86],
          ].map(([x1, y1, x2, y2]) => (
            <path key={`${x1}-${y1}-${x2}-${y2}`} d={`M${x1} ${y1}L${x2} ${y2}`} {...hair} strokeOpacity={0.9} />
          ))}
          {[
            [18, 68],
            [18, 86],
            [42, 68],
            [42, 86],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} fill="#F6F0E1" stroke={INK} strokeWidth={1.1} />
          ))}
          <circle cx={30} cy={77} r={3} fill={accent} />
          <circle cx={68} cy={73} r={9.5} {...line} strokeWidth={1.2} />
          <path d="M75 80L82 88" {...line} strokeWidth={3} />
          <circle cx={84} cy={66} r={2.6} fill={accent} />
        </>
      );
    case "steps":
      return (
        <>
          <path d="M12 92H88" {...line} />
          <path d="M30 92V76M46 92V60M62 92V44M78 92V28" {...hair} />
          <path d="M14 76H30V60H46V44H62V28H78" {...line} />
          <circle cx={78} cy={28} r={3.4} fill={accent} stroke={INK} strokeWidth={1} />
        </>
      );
    case "compass":
      return (
        <>
          <path d="M20 84Q50 104 80 84" {...hair} strokeDasharray="2 3" strokeOpacity={0.9} />
          <path d="M50 22L32 88M50 22L68 88" {...line} />
          <path d="M41.5 54H58.5" {...line} />
          <path d="M50 10V22" {...line} />
          <circle cx={50} cy={22} r={4.2} fill={accent} stroke={INK} strokeWidth={1.2} />
          <path d="M30.5 94L32 88L35 93Z" fill={INK} />
        </>
      );
    case "medal":
      return (
        <>
          <path d="M34 12L45 44M66 12L55 44M42 12L50 34L58 12" {...line} />
          <path d="M30 12H70" {...line} />
          <circle cx={50} cy={68} r={24} {...line} />
          <circle cx={50} cy={68} r={18} fill={accent} />
          <circle cx={50} cy={68} r={18} {...hair} strokeOpacity={0.9} />
          <text x={50} y={77} textAnchor="middle" fontSize={26} fontStyle="italic" fill="#F6F0E1" style={{ fontFamily: "var(--font-bodoni), Didot, serif" }}>
            1
          </text>
        </>
      );
    case "spade":
      return (
        <>
          <circle cx={50} cy={54} r={38} {...hair} />
          <circle cx={50} cy={54} r={34} {...hair} strokeDasharray="1 3" />
          <path d="M50 22C39 37 26 44 26 57a12 12 0 0 0 21 8l-4 15h14l-4-15a12 12 0 0 0 21-8C74 44 61 37 50 22Z" fill={INK} />
        </>
      );
    default:
      return (
        <>
          <rect x={24} y={18} width={52} height={74} rx={4} {...hair} strokeDasharray="3 3" strokeOpacity={0.8} />
          <text x={50} y={74} textAnchor="middle" fontSize={54} fontStyle="italic" fill={accent} style={{ fontFamily: "var(--font-bodoni), Didot, serif" }}>
            ?
          </text>
        </>
      );
  }
}

const FACE = {
  lg: { inset: 9, corner: 8.5, art: "h-[186px] w-[150px]", pad: "px-3 pt-3", rule: "mx-5", name: "mt-2.5 text-[19px]" },
  md: { inset: 5, corner: 6, art: "h-[104px] w-[86px]", pad: "px-1.5 pt-2.5", rule: "mx-3", name: "mt-1.5 text-[12.5px]" },
} as const;

// The face of a joker card. It fills its parent, which supplies the cream card.
export function JokerFace({ joker, size }: { joker: Pick<Joker, "name" | "art" | "accent">; size: keyof typeof FACE }) {
  const f = FACE[size];
  const corner = clsx(styles.mono, "absolute font-medium leading-[1.25] tracking-[0.1em] text-[#17130F]");
  return (
    <span className="absolute block" style={{ inset: f.inset }}>
      <span className={clsx("relative block h-full rounded-[6px] border border-[#17130F]/70", f.pad)}>
        <span className={clsx(corner, "left-1 top-1.5")} style={{ writingMode: "vertical-rl", fontSize: f.corner }}>
          JOKER
        </span>
        <span className={clsx(corner, "bottom-1.5 right-1 rotate-180")} style={{ writingMode: "vertical-rl", fontSize: f.corner }}>
          JOKER
        </span>
        <svg viewBox="0 0 100 110" className={clsx("mx-auto block", f.art)} aria-hidden="true">
          <Art kind={joker.art} accent={ACCENT[joker.accent] ?? ACCENT.gold} />
        </svg>
        <span className={clsx("block border-t border-[#17130F]/60", f.rule)} />
        <span className={clsx(styles.serif, "block text-center italic leading-none text-[#17130F]", f.name)}>{joker.name}</span>
      </span>
    </span>
  );
}

// The player, as a row of joker cards: each one is a trait and the rule it adds.
export function JokerRack() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-x-7 gap-y-12">
      {portfolio.jokers.map((joker) => (
        <li key={joker.name} className="flex flex-col items-center">
          <div className={clsx(styles.joker, "relative h-[290px] w-[204px] flex-none rounded-[13px]")}>
            <JokerFace joker={joker} size="lg" />
          </div>
          <div className="mt-6 w-full flex-1 border-t border-[#E2C478]/50 px-1 pt-3.5 text-center">
            <div className={clsx(styles.mono, "text-[11px] uppercase tracking-[0.12em] text-[#A79F8C]")}>{joker.kicker}</div>
            <div className={clsx(styles.mono, "mt-1.5 text-xs leading-[1.4] tracking-[0.04em] text-[#E2C478]")}>{joker.effect}</div>
            <div className="mt-2 text-sm leading-[1.45] text-[#D9D0BB]">{joker.detail}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}
