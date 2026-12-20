"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { deck, openingHand, pokerLinks, suitCategory, type Suit } from "@/data/cards";
import { handName } from "@/components/poker/hand-name";
import { PlayingCard, SUIT_GLYPH, cardSize, suitInk } from "@/components/poker/playing-card";
import styles from "./poker.module.css";

const SLOTS = [0, 1, 2, 3, 4];
const FAN = [
  { rotate: -6, drop: 16 },
  { rotate: -3, drop: 4 },
  { rotate: 0, drop: 0 },
  { rotate: 3, drop: 4 },
  { rotate: 6, drop: 16 },
];
const ALL_UP = [true, true, true, true, true];
const FLIP_MS = 340;

function shuffle<T>(items: T[]) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const choose5 = (n: number) => (n * (n - 1) * (n - 2) * (n - 3) * (n - 4)) / 120;

export function DrawExperience() {
  const [hand, setHand] = useState(openingHand);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [faceUp, setFaceUp] = useState<boolean[]>(ALL_UP);
  const [seen, setSeen] = useState<Set<number>>(() => new Set(openingHand));
  // Cards waiting to be drawn, in order. Starts as the rest of the deck in file order.
  const [stock, setStock] = useState<number[]>(() => deck.map((_, id) => id).filter((id) => !openingHand.includes(id)));
  const busy = useRef(false);

  const openSlots = SLOTS.filter((slot) => !held[slot]);
  const cards = hand.map((id) => deck[id]);

  const redraw = (slots: number[]) => {
    if (!slots.length || busy.current) return;
    busy.current = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Turn the outgoing cards face down, swap them while hidden, then turn the new ones up.
    setFaceUp((current) => current.map((up, slot) => (slots.includes(slot) ? false : up)));
    window.setTimeout(
      () => {
        const nextHand = hand.slice();
        let nextStock = stock.slice();
        const nextSeen = new Set(seen);
        slots.forEach((slot) => {
          if (!nextStock.length) {
            nextStock = shuffle(deck.map((_, id) => id).filter((id) => !nextHand.includes(id)));
          }
          nextHand[slot] = nextStock.shift()!;
          nextSeen.add(nextHand[slot]);
        });
        setHand(nextHand);
        setStock(nextStock);
        setSeen(nextSeen);
        window.setTimeout(
          () => {
            setFaceUp(ALL_UP);
            busy.current = false;
          },
          reduce ? 0 : 60,
        );
      },
      reduce ? 0 : FLIP_MS,
    );
  };

  const bringBack = (id: number) => {
    if (busy.current || !seen.has(id) || hand.includes(id)) return;
    const slot = openSlots[0] ?? 0;
    const nextHand = hand.slice();
    setStock([...stock.filter((entry) => entry !== id), nextHand[slot]]);
    nextHand[slot] = id;
    setHand(nextHand);
  };

  return (
    <section className={clsx(styles.root, styles.felt)}>
      <div className="flex min-h-[calc(100dvh-36px)] flex-col rounded-[30px] border border-[#D4B15F]/50">
        <header className="flex flex-wrap items-center justify-between gap-3 px-9 pt-3.5">
          <span className={clsx(styles.serif, "text-[28px] italic")}>Ian Kim</span>
          <nav className={clsx(styles.mono, "flex gap-0.5 text-xs uppercase tracking-[0.06em]")}>
            {pokerLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target={link.href.startsWith("http") ? "_blank" : undefined}
                rel={link.href.startsWith("http") ? "noreferrer" : undefined}
                className={styles.link}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </header>

        <section className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 px-9 pt-2">
          <div>
            <h1 className={clsx(styles.serif, "text-[clamp(2.5rem,4.2vw,3.75rem)] font-normal leading-none tracking-[-0.02em]")}>
              Five-card draw.
            </h1>
            <p className="mt-3 max-w-[54ch] text-[15px] leading-[1.5] text-[#C9D3C2]">
              Applied &amp; computational mathematics at Caltech. Hold the cards you want to keep reading, draw to
              replace the rest.
            </p>
          </div>
          <div className="text-right" aria-live="polite">
            <div className={clsx(styles.mono, "text-[11px] tracking-[0.14em] text-[#C9D3C2]")}>YOU&rsquo;RE HOLDING</div>
            <div className={clsx(styles.serif, "mt-1.5 text-[34px] italic leading-[1.05] text-[#E2C478]")}>
              {handName(cards)}
            </div>
          </div>
        </section>

        <section className="flex flex-wrap justify-center gap-[26px] px-6 pb-[30px] pt-[50px]">
          {hand.map((id, slot) => {
            const card = deck[id];
            const isHeld = held[slot];
            return (
              <button
                key={slot}
                type="button"
                onClick={() => setHeld((current) => current.map((value, index) => (index === slot ? !value : value)))}
                aria-pressed={isHeld}
                aria-label={`${card.title}. ${isHeld ? "Held" : "Hold this card"}`}
                className={styles.cardButton}
                style={{
                  ...cardSize("lg"),
                  perspective: 1100,
                  transform: `rotate(${FAN[slot].rotate}deg) translateY(${FAN[slot].drop - (isHeld ? 20 : 0)}px)`,
                }}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    styles.mono,
                    "absolute -top-[30px] left-1/2 -translate-x-1/2 rounded-full bg-[#E2C478] px-2.5 py-[3px] text-[10.5px] font-medium tracking-[0.14em] text-[#1B1608] transition-opacity duration-200",
                    isHeld ? "opacity-100" : "opacity-0",
                  )}
                >
                  HELD
                </span>
                <PlayingCard card={card} size="lg" faceUp={faceUp[slot]} ring={isHeld} />
              </button>
            );
          })}
        </section>

        <section className="flex flex-wrap items-center justify-center gap-3.5 px-9">
          <button
            type="button"
            onClick={() => redraw(openSlots)}
            disabled={openSlots.length === 0}
            className={clsx(styles.pill, "min-h-[52px] border border-[#D4B15F] bg-[#D4B15F] px-[34px] text-[#1B1608] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_10px_22px_-10px_rgba(0,0,0,0.7)]")}
          >
            {openSlots.length === 0 ? "HOLDING ALL FIVE" : openSlots.length === 5 ? "DRAW FIVE" : `DRAW ${openSlots.length}`}
          </button>
          <button
            type="button"
            onClick={() => {
              setHeld([false, false, false, false, false]);
              redraw(SLOTS);
            }}
            className={clsx(styles.pill, "min-h-[52px] border border-[#F3EAD3]/70 bg-transparent px-7 text-[#F3EAD3]")}
          >
            NEW HAND
          </button>
        </section>

        <section className="mt-auto px-9 pb-6 pt-[22px]">
          <div className={clsx(styles.mono, "mb-2.5 flex flex-wrap justify-between gap-x-6 gap-y-1.5 text-xs text-[#C9D3C2]")}>
            <span className="tracking-[0.1em] text-[#F3EAD3]">
              THE DECK — SEEN {seen.size} OF {deck.length}
            </span>
            <span>
              {stock.length} left to draw · C({deck.length},5) = {choose5(deck.length).toLocaleString("en-US")} possible hands
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {deck.map((card, id) => {
              const isSeen = seen.has(id);
              const inHand = hand.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => bringBack(id)}
                  disabled={!isSeen || inHand}
                  aria-label={isSeen ? `Bring back ${card.title}` : "Not seen yet"}
                  className={clsx(styles.cardButton, "h-[62px] w-[78px] flex-none rounded-[7px] text-[#17130F] disabled:cursor-default")}
                  style={{
                    background: isSeen
                      ? "#F6F0E1"
                      : "repeating-linear-gradient(45deg, rgba(243,234,211,0.16) 0 2px, rgba(0,0,0,0) 2px 8px), #6A1A21",
                    boxShadow: `0 6px 10px -6px rgba(0,0,0,0.7), 0 0 0 ${inHand ? 2 : 0}px #E2C478`,
                  }}
                >
                  {isSeen ? (
                    <>
                      <span
                        className={clsx(styles.serif, "absolute left-[7px] top-[5px] text-base font-semibold leading-none")}
                        style={{ color: suitInk(card.suit) }}
                      >
                        {card.rank}
                        <span className="ml-0.5 text-[11px]">{SUIT_GLYPH[card.suit]}</span>
                      </span>
                      <span className="absolute left-[7px] right-[5px] top-[26px] text-[10.5px] leading-[1.15] text-[#4A4338]">
                        {card.short}
                      </span>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className={clsx(styles.mono, "mt-3 flex flex-wrap items-center gap-x-[18px] gap-y-1 text-xs text-[#C9D3C2]")}>
            {(Object.keys(suitCategory) as Suit[]).map((suit) => (
              <span key={suit}>
                {SUIT_GLYPH[suit]} {suitCategory[suit]}
              </span>
            ))}
            <a href="#deck" className="ml-auto py-1 tracking-[0.1em] text-[#E2C478] hover:text-[#F3EAD3]">
              OR SCROLL: THE WHOLE DECK, FACE UP ↓
            </a>
          </div>
        </section>
      </div>
    </section>
  );
}
