"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { BoardCard } from "@/data/holdem";
import { optionArt } from "@/components/poker/icon-options";
import styles from "./forecast.module.css";

export const PLATE = 300; // the plate is drawn at this size and scaled, on the chart and when lifted
const LIFT_MS = 700;
const EASE = "cubic-bezier(0.22, 0.9, 0.24, 1)";
const MONO_INK = { ink: "#f2f2f2", paper: "#0a0a0a" };

export type TileRect = { x: number; y: number; width: number }; // centre and width, in viewport px

// One figure, white on black. The same drawing is the small tile on the line
// and the large plate beside the text, so it never changes shape in between.
export function Plate({ art }: { art: string }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 100 110" className="absolute inset-[10%] block h-[80%] w-[80%]" aria-hidden="true">
      {optionArt(art, "#ffffff", clip, MONO_INK)}
    </svg>
  );
}

// A tile lifted off the chart: it travels from its place on the line, grows,
// and its section opens beside it while the chart dims behind.
export function ForecastDetail({
  card,
  art,
  index,
  total,
  label,
  from,
  onDone,
}: {
  card: BoardCard;
  art: string;
  index: number;
  total: number;
  label: string;
  from: TileRect;
  onDone: () => void;
}) {
  const plateRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  // Only ever rendered after a click, so the window is there to measure.
  const [zoom] = useState(() =>
    Math.max(0.7, Math.min(1.5, (window.innerHeight * 0.5) / PLATE, (window.innerWidth * 0.28) / PLATE)),
  );

  const flight = () => {
    const el = plateRef.current;
    if (!el) return null;
    el.getAnimations().forEach((animation) => animation.cancel());
    const rect = el.getBoundingClientRect();
    const dx = from.x - (rect.left + rect.width / 2);
    const dy = from.y - (rect.top + rect.height / 2);
    return `translate(${dx}px, ${dy}px) scale(${from.width / PLATE})`;
  };

  useLayoutEffect(() => {
    const el = plateRef.current;
    const start = flight();
    if (!el || !start || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ transform: start }, { transform: `scale(${zoom})` }], { duration: LIFT_MS, easing: EASE });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    if (closing) return;
    const el = plateRef.current;
    const end = flight();
    if (!el || !end || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onDone();
      return;
    }
    setClosing(true);
    el.animate([{ transform: `scale(${zoom})` }, { transform: end }], {
      duration: 480,
      easing: "cubic-bezier(0.45, 0, 0.2, 1)",
      fill: "forwards",
    }).onfinish = onDone;
  };

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);

  const number = String(index + 1).padStart(2, "0");
  const fade = closing && "opacity-0 transition-opacity duration-200";

  return (
    <div
      className={clsx(styles.prose, "fixed inset-0 z-50 overflow-y-auto text-[#f2f2f2]")}
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
      onClick={close}
    >
      {/* Only this layer fades. The plate itself never does: it travels. */}
      <div aria-hidden="true" className={clsx(styles.veil, closing && styles.veilOut)} />
      <div className="relative mx-auto flex min-h-full max-w-[1280px] flex-wrap items-center justify-center gap-x-16 gap-y-8 px-8 py-12">
        <div className="flex flex-none flex-col items-center">
          <div className="flex items-center justify-center" style={{ width: PLATE * zoom, height: PLATE * zoom }}>
            <div ref={plateRef} className={clsx(styles.plate, styles.held, "relative flex-none")} style={{ width: PLATE, height: PLATE, transform: `scale(${zoom})` }}>
              <Plate art={art} />
            </div>
          </div>
          <div className={clsx(styles.mono, styles.panel, fade, "mt-4 flex w-full justify-between text-[11px] tracking-[0.08em] text-[#9a9a9a]")}>
            <span>FIG. {number}</span>
            <span>{label}</span>
          </div>
        </div>

        <div className={clsx(styles.panel, fade, "w-full max-w-[620px] flex-[1_1_420px]")} onClick={(event) => event.stopPropagation()}>
          <div className={clsx(styles.mono, "text-[11px] tracking-[0.08em] text-[#b8b8b8]")}>
            OBSERVATION {number} OF {String(total).padStart(2, "0")} · {label}
          </div>
          <h2 className="mt-3 text-[clamp(2.25rem,4vw,3.5rem)] font-normal leading-[1.02] tracking-[-0.035em]">{card.title}</h2>
          <p className="mt-4 max-w-[52ch] text-base leading-[1.55] text-[#b8b8b8]">{card.lede}</p>

          {card.facts ? (
            <dl className="mt-7 grid grid-cols-2 gap-x-8 border-t border-white/40 sm:grid-cols-3">
              {card.facts.map((fact) => (
                <div key={fact.label} className="border-b border-white/15 py-3">
                  <dt className={clsx(styles.mono, "text-[11px] uppercase tracking-[0.08em] text-[#9a9a9a]")}>{fact.label}</dt>
                  <dd className="mt-1 text-lg leading-[1.2] tracking-[-0.01em]">{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {card.lists?.map((list) => (
            <div key={list.label} className="mt-6">
              <div className={clsx(styles.mono, "text-[11px] uppercase tracking-[0.08em] text-[#9a9a9a]")}>{list.label}</div>
              <ul className={clsx(styles.mono, "mt-2.5 flex flex-wrap gap-1.5 text-xs")}>
                {list.items.map((item) => (
                  <li key={item} className="rounded-[3px] border border-white/25 px-2.5 py-1.5">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {card.entries ? (
            <ol className="mt-7 border-t border-white/40">
              {card.entries.map((entry, i) => (
                <li
                  key={entry.title}
                  className={clsx(styles.panelRow, "grid gap-x-6 gap-y-2 border-b border-white/15 py-4 sm:grid-cols-[minmax(0,1fr)_auto]")}
                  style={{ animationDelay: `${0.35 + i * 0.07}s` }}
                >
                  <div>
                    <h3 className="text-xl font-normal leading-[1.15] tracking-[-0.02em]">{entry.title}</h3>
                    {entry.meta ? (
                      <div className={clsx(styles.mono, "mt-1.5 text-[11px] uppercase tracking-[0.06em] text-[#9a9a9a]")}>{entry.meta}</div>
                    ) : null}
                    {entry.body ? <p className="mt-2 text-[15px] leading-[1.5] text-[#b8b8b8]">{entry.body}</p> : null}
                  </div>
                  {entry.stats ? (
                    <div className="max-w-[150px] sm:text-right">
                      <div className="text-[38px] leading-none tracking-[-0.04em]">{entry.stats[0].value}</div>
                      <div className={clsx(styles.mono, "mt-1.5 text-[10.5px] uppercase leading-[1.4] tracking-[0.05em] text-[#9a9a9a]")}>
                        {entry.stats[0].label}
                      </div>
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center gap-2">
            <button
              ref={closeRef}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                close();
              }}
              className="min-h-11 rounded-[3px] border border-[#f2f2f2] bg-[#f2f2f2] px-5 text-sm font-medium text-[#0a0a0a] transition-colors hover:bg-white"
            >
              ← Back to the chart
            </button>
            {card.link ? (
              <a
                href={card.link.href}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center rounded-[3px] border border-white/40 px-5 text-sm transition-colors hover:border-white"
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
