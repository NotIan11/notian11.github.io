import clsx from "clsx";
import type { ReactNode } from "react";
import { suitCategory, type CareerCard, type Suit } from "@/data/cards";
import styles from "./poker.module.css";

// The \uFE0E selector keeps suits as text glyphs instead of emoji.
export const SUIT_GLYPH: Record<Suit, string> = {
  spades: "\u2660\uFE0E",
  hearts: "\u2665\uFE0E",
  diamonds: "\u2666\uFE0E",
  clubs: "\u2663\uFE0E",
};

export const suitInk = (suit: Suit) => (suit === "hearts" || suit === "diamonds" ? "#B3202A" : "#17130F");

const SIZES = {
  lg: { width: 220, height: 316, radius: 14, border: 9, rank: 32, suit: 20, inset: 14, shadow: "0 22px 34px -14px rgba(0,0,0,0.65)" },
  md: { width: 124, height: 176, radius: 10, border: 6, rank: 24, suit: 15, inset: 9, shadow: "0 12px 18px -8px rgba(0,0,0,0.7)" },
} as const;

export type CardSize = keyof typeof SIZES;
export const cardSize = (size: CardSize) => ({ width: SIZES[size].width, height: SIZES[size].height });

function Corner({ card, size, flipped }: { card: CareerCard; size: CardSize; flipped?: boolean }) {
  const s = SIZES[size];
  return (
    <span
      className={clsx(styles.serif, "absolute flex flex-col items-center font-semibold")}
      style={{
        ...(flipped ? { right: s.inset, bottom: s.inset - 2, transform: "rotate(180deg)" } : { left: s.inset, top: s.inset - 2 }),
        fontSize: s.rank,
        lineHeight: 0.95,
        color: suitInk(card.suit),
      }}
    >
      {card.rank}
      <span style={{ fontSize: s.suit, marginTop: 3 }}>{SUIT_GLYPH[card.suit]}</span>
    </span>
  );
}

// The two-sided card. Put it inside a positioned element of cardSize(size)
// with `perspective` set; it fills that element and flips in 3D.
export function PlayingCard({
  card,
  size,
  faceUp,
  ring = false,
  children,
}: {
  card?: CareerCard;
  children?: ReactNode; // a custom face, drawn instead of the card's own
  size: CardSize;
  faceUp: boolean;
  ring?: boolean;
}) {
  const s = SIZES[size];
  return (
    <span className={styles.flip} style={{ transform: faceUp ? "rotateY(180deg)" : "rotateY(0deg)" }}>
      <span
        className={clsx(styles.side, styles.back)}
        style={{ borderRadius: s.radius, borderWidth: s.border, boxShadow: s.shadow }}
      />
      <span
        className={clsx(styles.side, styles.face)}
        style={{ borderRadius: s.radius, boxShadow: `${s.shadow}, 0 0 0 ${ring ? 3 : 0}px #E2C478` }}
      >
        {children ?? (card ? <CardFace card={card} size={size} /> : null)}
      </span>
    </span>
  );
}

function CardFace({ card, size }: { card: CareerCard; size: CardSize }) {
  return (
    <>
        <Corner card={card} size={size} />
        <Corner card={card} size={size} flipped />
        {size === "lg" ? (
          <>
            <span className="absolute inset-x-[18px] top-[82px] block">
              <span
                className={clsx(styles.mono, "block text-[10px] uppercase tracking-[0.14em]")}
                style={{ color: suitInk(card.suit) }}
              >
                {suitCategory[card.suit]}
              </span>
              <span className={clsx(styles.serif, "mt-2 block text-[23px] leading-[1.08]")}>{card.title}</span>
              <span className="mt-[9px] line-clamp-3 text-[12.5px] leading-[1.4] text-[#4A4338]">{card.body}</span>
            </span>
            <span className={clsx(styles.mono, "absolute bottom-4 left-[18px] max-w-[140px] text-[10.5px] leading-[1.4] text-[#4A4338]")}>
              {card.meta}
            </span>
          </>
        ) : (
          <span className={clsx(styles.serif, "absolute inset-x-[11px] top-[64px] block text-base leading-[1.1]")}>
            {card.short}
          </span>
        )}
    </>
  );
}
