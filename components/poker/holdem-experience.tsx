"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { pokerLinks } from "@/data/cards";
import { board, type BoardCard } from "@/data/holdem";
import { JokerFace } from "@/components/poker/jokers";
import { PlayingCard, cardSize } from "@/components/poker/playing-card";
import styles from "./poker.module.css";

// Streets: 0 preflop, 1 flop (three cards), 2 turn, 3 river.
const ACTIONS = ["DEAL THE FLOP", "DEAL THE TURN", "DEAL THE RIVER", "SEAT OPEN ↓"];
const STREETS = ["PREFLOP", "FLOP", "TURN", "RIVER"];
const DEALT = [0, 3, 4, 5];
const FLIP_S = 0.95; // how long one card takes to turn over
const FLOP_GAP = 0.38; // seconds between one flop card turning and the next
// The pot: five uneven stacks. `x` and `y` place a stack's bottom chip (y grows away from the player);
// `count` is how many chips it holds preflop, on the flop, on the turn and on the river.
const POT = [
  { x: 24, y: 0, color: "#B3202A", count: [1, 4, 5, 7] },
  { x: 1, y: 9, color: "#17130F", count: [2, 3, 5, 6] },
  { x: 47, y: 11, color: "#E2C478", count: [0, 2, 5, 6] },
  { x: 13, y: 25, color: "#E2C478", count: [0, 0, 3, 6] },
  { x: 37, y: 29, color: "#B3202A", count: [0, 0, 0, 5] },
];
const SEAT_CHIPS = [
  { fill: "#B3202A", edge: "#F3EAD3", stack: "0 3px 0 #6E1118, 0 6px 0 #B3202A, 0 9px 0 #6E1118, 0 12px 8px rgba(0,0,0,0.5)" },
  { fill: "#17130F", edge: "#F3EAD3", stack: "0 3px 0 #000, 0 6px 0 #2A241D, 0 9px 0 #000, 0 12px 8px rgba(0,0,0,0.5)" },
  { fill: "#E2C478", edge: "#17130F", stack: "0 3px 0 #8C7333, 0 6px 0 #E2C478, 0 9px 0 #8C7333, 0 12px 8px rgba(0,0,0,0.5)" },
];

// The table is drawn at this size and scaled as one piece to fill the screen.
const TABLE_W = 980;
const TABLE_H = 520;
// The picked-up card: drawn at this size, tilted to the left.
const HELD_W = 204;
const HELD_H = 290;
const TILT = -12;
const LIFT_MS = 700;
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

type Rect = { x: number; y: number; width: number };
// Where a card lies when nobody is pointing at it, and how far it rises when someone is.
type Rest = Rect & { height: number; lift: number };
type Point = { x: number; y: number };
const HOVER_LIFT = 12; // px in table units; matches .pick:hover

function HoleCard({ rank, name, tilt, overlap }: { rank: string; name: string; tilt: number; overlap?: boolean }) {
  const corner = (
    <>
      <span className="text-2xl leading-none">{rank}</span>
      <span className="mt-0.5 text-[15px] leading-none">{"\u2660\uFE0E"}</span>
    </>
  );
  return (
    <div
      className={clsx(styles.face, styles.serif, "relative h-[150px] w-[108px] rounded-[9px] shadow-[0_14px_20px_-8px_rgba(0,0,0,0.8)]")}
      style={{ transform: `rotate(${tilt}deg)`, marginLeft: overlap ? -18 : 0 }}
    >
      <span className="absolute left-2 top-2 flex w-6 flex-col items-center font-semibold">{corner}</span>
      <span className="absolute bottom-2 right-2 flex w-6 rotate-180 flex-col items-center font-semibold">{corner}</span>
      <span className="absolute inset-0 flex items-center justify-center text-3xl italic leading-none">{name}</span>
    </div>
  );
}

// A card picked up off the table: it flies from where it lay, grows, tilts to
// the left, and its section opens on the right while the table dims behind.
function HeldCard({
  card,
  from,
  rest,
  pointer,
  onDone,
}: {
  card: BoardCard;
  from: Rect; // where the card was when it was picked up
  rest: Rest; // where it lies on the table
  pointer: Point; // where the cursor was at the click
  onDone: (lit: boolean) => void; // lit: the card went back raised, under the cursor or keyboard focus
}) {
  const cursor = useRef(pointer);
  const cardRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  // Only ever rendered after a click, so the window is there to measure.
  const [zoom] = useState(() =>
    Math.max(0.9, Math.min(1.75, (window.innerHeight * 0.62) / HELD_H, (window.innerWidth * 0.3) / HELD_W)),
  );

  // How the card gets from its place on the table to its place in the hand.
  const flight = (to: Point = from) => {
    const el = cardRef.current;
    if (!el) return null;
    // Measure the resting place, not a frame of a flight already under way.
    el.getAnimations().forEach((animation) => animation.cancel());
    const rect = el.getBoundingClientRect(); // rotation and scale are about the centre, so the centre is exact
    const dx = to.x - (rect.left + rect.width / 2);
    const dy = to.y - (rect.top + rect.height / 2);
    return `translate(${dx}px, ${dy}px) rotate(0deg) scale(${from.width / HELD_W})`;
  };

  useLayoutEffect(() => {
    const el = cardRef.current;
    const start = flight();
    if (!el || !start || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ transform: start }, { transform: `rotate(${TILT}deg) scale(${zoom})` }], { duration: LIFT_MS, easing: EASE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Put the card back. It lands raised only if it will be raised once it is
  // there: the cursor is over its place, or the keyboard is about to focus it.
  const close = (viaKeyboard = false) => {
    if (closing) return;
    const { x, y } = cursor.current;
    const lit =
      viaKeyboard ||
      (Math.abs(x - rest.x) <= rest.width / 2 && y >= rest.y - rest.height / 2 - rest.lift && y <= rest.y + rest.height / 2);
    const el = cardRef.current;
    const end = flight({ x: rest.x, y: rest.y - (lit ? rest.lift : 0) });
    if (!el || !end || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onDone(lit);
      return;
    }
    setClosing(true);
    el.animate([{ transform: `rotate(${TILT}deg) scale(${zoom})` }, { transform: end }], {
      duration: 480,
      easing: "cubic-bezier(0.45, 0, 0.2, 1)",
      fill: "forwards",
    }).onfinish = () => onDone(lit);
  };

  useEffect(() => {
    const track = (event: PointerEvent) => {
      cursor.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener("pointermove", track);
    return () => window.removeEventListener("pointermove", track);
  }, []);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing, zoom]);

  return (
    <div
      className={clsx(styles.root, styles.below, "fixed inset-0 z-50 overflow-y-auto")}
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
      onClick={(event) => {
        cursor.current = { x: event.clientX, y: event.clientY };
        close();
      }}
    >
      {/* Only this layer fades. The card itself never does: it travels. */}
      <div aria-hidden="true" className={clsx(styles.veil, closing && styles.veilOut)} />
      <div className="relative mx-auto flex min-h-full max-w-[1320px] flex-wrap items-center justify-center gap-x-[6vw] gap-y-10 px-9 py-12">
        <div className="flex flex-none items-center justify-center" style={{ width: HELD_W * zoom * 1.12, height: HELD_H * zoom * 1.08 }}>
          <div
            ref={cardRef}
            className={clsx(styles.face, styles.held, "relative flex-none rounded-[13px]")}
            style={{ width: HELD_W, height: HELD_H, transform: `rotate(${TILT}deg) scale(${zoom})` }}
          >
            <JokerFace joker={card} size="lg" />
          </div>
        </div>

        <div
          className={clsx(styles.panel, "w-full max-w-[600px] flex-[1_1_420px]", closing && "opacity-0 transition-opacity duration-200")}
          onClick={(event) => event.stopPropagation()}
        >
          <div className={clsx(styles.mono, "text-xs uppercase tracking-[0.14em] text-[#E2C478]")}>{card.kicker}</div>
          <h2 className={clsx(styles.serif, "mt-3 text-[clamp(2.5rem,4.4vw,4rem)] font-normal leading-[0.98] tracking-[-0.02em]")}>
            {card.title}
          </h2>
          <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.5] text-[#D9D0BB]">{card.lede}</p>

          {card.facts ? (
            <dl className="mt-7 grid grid-cols-2 gap-x-8 border-t border-[#E2C478]/50 sm:grid-cols-3">
              {card.facts.map((fact) => (
                <div key={fact.label} className="border-b border-[#F3EAD3]/20 py-3">
                  <dt className={clsx(styles.mono, "text-[11px] uppercase tracking-[0.1em] text-[#A79F8C]")}>{fact.label}</dt>
                  <dd className={clsx(styles.serif, "mt-1 text-xl leading-[1.15]")}>{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {card.lists?.map((list) => (
            <div key={list.label} className="mt-6">
              <div className={clsx(styles.mono, "text-[11px] uppercase tracking-[0.1em] text-[#A79F8C]")}>{list.label}</div>
              <ul className={clsx(styles.mono, "mt-2.5 flex flex-wrap gap-1.5 text-xs")}>
                {list.items.map((item) => (
                  <li key={item} className="rounded-full border border-[#F3EAD3]/35 px-3 py-1.5">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {card.entries ? (
            <ol className="mt-7 border-t border-[#E2C478]/50">
              {card.entries.map((entry, index) => (
                <li
                  key={entry.title}
                  className={clsx(styles.panelRow, "grid gap-x-6 gap-y-2 border-b border-[#F3EAD3]/20 py-4 sm:grid-cols-[minmax(0,1fr)_auto]")}
                  style={{ animationDelay: `${0.2 + index * 0.07}s` }}
                >
                  <div>
                    <h3 className={clsx(styles.serif, "text-[23px] font-normal leading-[1.12]")}>{entry.title}</h3>
                    {entry.meta ? (
                      <div className={clsx(styles.mono, "mt-1.5 text-[11px] uppercase tracking-[0.08em] text-[#A79F8C]")}>{entry.meta}</div>
                    ) : null}
                    {entry.body ? <p className="mt-2 text-[15px] leading-[1.45] text-[#D9D0BB]">{entry.body}</p> : null}
                  </div>
                  {entry.stats ? (
                    <div className="max-w-[150px] sm:text-right">
                      <div className={clsx(styles.serif, "text-[38px] leading-none text-[#E2C478]")}>{entry.stats[0].value}</div>
                      <div className={clsx(styles.mono, "mt-1.5 text-[10.5px] uppercase leading-[1.4] tracking-[0.06em] text-[#C9D3C2]")}>
                        {entry.stats[0].label}
                      </div>
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              ref={closeRef}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                // A click with no pointer position came from the keyboard.
                if (event.detail === 0) close(true);
                else {
                  cursor.current = { x: event.clientX, y: event.clientY };
                  close();
                }
              }}
              className={clsx(styles.pill, "min-h-[50px] border border-[#F3EAD3]/70 bg-transparent px-7 text-[#F3EAD3]")}
            >
              ← PUT IT BACK
            </button>
            {card.link ? (
              <a
                href={card.link.href}
                target="_blank"
                rel="noreferrer"
                className={clsx(styles.pill, "flex min-h-[50px] items-center border border-[#E2C478] px-7 text-[#E2C478]")}
              >
                {card.link.label}
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HoldemExperience() {
  const [street, setStreet] = useState(0); // the page opens preflop: only the hole cards are out
  const [held, setHeld] = useState<{ card: BoardCard; from: Rect; rest: Rest; pointer: Point } | null>(null);
  // A card that was put back raised: it keeps the hover look, without a jump, until the cursor leaves it.
  const [lit, setLit] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const lastButton = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => {
      const next = Math.min(stage.clientWidth / TABLE_W, stage.clientHeight / TABLE_H);
      setScale(Math.max(0.5, Math.min(1.7, next)));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const [dealing, setDealing] = useState(false);
  const dealt = DEALT[street];

  const advance = () => {
    if (dealing) return;
    if (street < 3) {
      // Hold further input until the cards of this street have finished turning.
      const turning = FLIP_S + (street === 0 ? 2 * FLOP_GAP : 0);
      setDealing(true);
      window.setTimeout(() => setDealing(false), turning * 1000);
      setStreet(street + 1);
    } else document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
  };

  const pickUp = (card: BoardCard, button: HTMLButtonElement, pointer: Point) => {
    const rect = button.getBoundingClientRect();
    const lift = HOVER_LIFT * scale;
    const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width };
    // How far the card is raised right now (it may be partway through rising), in screen pixels.
    const raisedBy = -new DOMMatrix(getComputedStyle(button).transform).m42 * scale;
    lastButton.current = button;
    setLit(null);
    setHeld({ card, from, pointer, rest: { ...from, y: from.y + raisedBy, height: rect.height, lift } });
  };

  useEffect(() => {
    if (!lit) return;
    // Drop the raised look as soon as the cursor is somewhere else.
    const check = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !lastButton.current?.contains(event.target)) setLit(null);
    };
    window.addEventListener("pointermove", check);
    return () => window.removeEventListener("pointermove", check);
  }, [lit]);

  return (
    <>
      <section className={clsx(styles.root, styles.room, "flex h-dvh min-h-[680px] flex-col px-9 pb-5 pt-4")}>
        <header className="flex min-h-12 flex-none flex-wrap items-center justify-between gap-3">
          <h1 className={clsx(styles.serif, "text-[28px] font-normal italic")}>Ian Kim</h1>
          <span className={clsx(styles.mono, "text-xs tracking-[0.08em] text-[#D9D0BB]")}>
            NO-LIMIT · APPLIED &amp; COMPUTATIONAL MATH · CALTECH
          </span>
        </header>

        <div ref={stageRef} className="relative mt-2 min-h-0 flex-1">
          <div
            className="absolute left-1/2 top-1/2"
            style={{
              width: TABLE_W,
              height: TABLE_H,
              marginLeft: -TABLE_W / 2,
              marginTop: -TABLE_H / 2,
              transform: `scale(${scale})`,
            }}
          >
            <div className="absolute inset-0 rounded-[260px] bg-[linear-gradient(180deg,#3A2618_0%,#1C120B_100%)] shadow-[inset_0_3px_0_rgba(255,255,255,0.14),inset_0_-10px_18px_rgba(0,0,0,0.6),0_40px_60px_-20px_rgba(0,0,0,0.9)]" />
            <div className="absolute inset-7 rounded-[232px] bg-[radial-gradient(80%_90%_at_50%_40%,#1B6B52_0%,#0E4635_60%,#0A3327_100%)] shadow-[inset_0_0_0_2px_rgba(0,0,0,0.5),inset_0_12px_40px_rgba(0,0,0,0.55)]" />
            <div className="absolute inset-[62px] rounded-[198px] border border-[#E2C478]/40" />

            <nav className={clsx(styles.mono, "absolute inset-x-0 top-[78px] flex justify-center gap-[10%] text-xs uppercase tracking-[0.08em]")}>
              {pokerLinks.map((link, index) => (
                <a
                  key={link.label}
                  href={link.href}
                  target={link.href.startsWith("http") ? "_blank" : undefined}
                  rel={link.href.startsWith("http") ? "noreferrer" : undefined}
                  className="flex items-center gap-3 px-1.5 py-2 text-[#D9D0BB] transition-colors hover:text-[#F3EAD3]"
                >
                  <span
                    aria-hidden="true"
                    className="h-[30px] w-[30px] rounded-full border-4 border-dashed"
                    style={{
                      background: SEAT_CHIPS[index % 3].fill,
                      borderColor: SEAT_CHIPS[index % 3].edge,
                      boxShadow: SEAT_CHIPS[index % 3].stack,
                    }}
                  />
                  {link.label}
                </a>
              ))}
            </nav>

            <div aria-hidden="true" className="absolute left-[46px] top-[196px] h-[84px] w-20">
              {POT.flatMap((pile, p) =>
                Array.from({ length: pile.count[street] }, (_, level) => (
                  <span
                    key={`${p}-${level}`}
                    className={clsx(styles.potChip, "absolute h-3 w-[30px] rounded-[50%] border-2 border-dashed border-[#F3EAD3]/90 shadow-[0_3px_0_rgba(0,0,0,0.55)]")}
                    style={{
                      // Each stack leans a little, so it does not read as one neat column.
                      left: pile.x + ((level * (p + 2)) % 3) - 1,
                      bottom: pile.y + level * 5,
                      background: pile.color,
                      zIndex: 60 - pile.y * 2 + level,
                      animationDelay: `${(level + p) * 45}ms`,
                    }}
                  />
                )),
              )}
            </div>
            <div aria-hidden="true" className="absolute right-[64px] top-[190px] w-20 text-center">
              <div
                className={clsx(styles.back, "mx-auto h-[84px] w-[60px] rounded-md border-4 shadow-[2px_2px_0_#D9D0BB,4px_4px_0_#A79F8C,6px_6px_0_#D9D0BB,10px_14px_14px_rgba(0,0,0,0.6)]")}
              />
            </div>

            <div className="absolute inset-x-0 top-[152px] flex justify-center gap-3">
              {board.map((card, index) => {
                const up = index < dealt;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={(event) => (up ? pickUp(card, event.currentTarget, { x: event.clientX, y: event.clientY }) : advance())}
                    aria-label={up ? `${card.title} Pick up this card` : "Face-down card. Deal the next street"}
                    className={clsx(styles.cardButton, up && !dealing && styles.pick, lit === card.id && styles.pickLit)}
                    style={{
                      ...cardSize("md"),
                      // The flop turns one card after another; the turn and river turn at once.
                      ["--flip-ms" as string]: `${FLIP_S}s`,
                      ["--flip-delay" as string]: `${index < 3 ? index * FLOP_GAP : 0}s`,
                      pointerEvents: dealing ? "none" : undefined,
                      perspective: 900,
                      marginLeft: index >= 3 ? 10 : 0,
                      visibility: held?.card.id === card.id ? "hidden" : undefined,
                    }}
                  >
                    <PlayingCard size="md" faceUp={up}>
                      <span
                        className="absolute left-0 top-0 block origin-top-left"
                        style={{ width: HELD_W, height: HELD_H, transform: `scale(${cardSize("md").width / HELD_W})` }}
                      >
                        <JokerFace joker={card} size="lg" />
                      </span>
                    </PlayingCard>
                  </button>
                );
              })}
            </div>
            <div className={clsx(styles.mono, "absolute inset-x-0 top-[342px] flex justify-center gap-3 text-[11px] tracking-[0.14em] text-[#CFE0D2]")}>
              <span className="w-[396px] border-t border-[#E2C478]/50 pt-[7px] text-center">FLOP</span>
              <span className="ml-2.5 w-[124px] border-t border-[#E2C478]/50 pt-[7px] text-center">TURN</span>
              <span className="ml-2.5 w-[124px] border-t border-[#E2C478]/50 pt-[7px] text-center">RIVER</span>
            </div>

            <div className="absolute -bottom-[30px] left-1/2 flex -translate-x-1/2 items-end">
              <HoleCard rank="A" name="Ian" tilt={-6} />
              <HoleCard rank="K" name="Kim" tilt={6} overlap />
              <div
                aria-hidden="true"
                className={clsx(styles.mono, "mb-[46px] ml-[22px] flex h-11 w-11 items-center justify-center rounded-full bg-[#F6F0E1] text-[11px] font-medium text-[#17130F] shadow-[0_4px_0_#A79F8C,0_10px_10px_rgba(0,0,0,0.6)]")}
              >
                DEALER
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex min-h-[92px] flex-none flex-wrap items-end justify-end gap-x-10 gap-y-4 pt-3">
          <div className="flex flex-col items-end gap-3">
            <div className={clsx(styles.mono, "flex gap-3.5 text-xs tracking-[0.1em]")}>
              {STREETS.map((name, index) => (
                <span key={name} style={{ color: index === street ? "#E2C478" : index < street ? "#F3EAD3" : "#7D7566" }}>
                  {name}
                </span>
              ))}
            </div>
            {/* A light runs around the button's edge to say "press me"; brighter once the hand is dealt. */}
            <span className={clsx(styles.cta, street === 3 && styles.ctaDone, dealing && styles.ctaQuiet)}>
              <button
                type="button"
                onClick={advance}
                className={clsx(styles.pill, "relative min-h-[54px] min-w-[250px] border-0 bg-[#E2C478] px-[30px] text-[#1B1608] shadow-[inset_0_2px_0_rgba(255,255,255,0.5),0_10px_22px_-10px_rgba(0,0,0,0.8)]")}
              >
                {ACTIONS[street]}
              </button>
            </span>
          </div>
        </div>
      </section>

      {held ? (
        <HeldCard
          key={held.card.id}
          card={held.card}
          from={held.from}
          rest={held.rest}
          pointer={held.pointer}
          onDone={(raised) => {
            setLit(raised ? held.card.id : null);
            setHeld(null);
            lastButton.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </>
  );
}
