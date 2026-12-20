"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import clsx from "clsx";
import { forecastCopy, forecastLinks, forecastMarks, forecastOutcomes, forecastTiles } from "@/data/forecast";
import { board, type BoardCard } from "@/data/holdem";
import { ForecastDetail, Plate, type TileRect } from "@/components/forecast/forecast-detail";
import {
  DRIFT,
  H,
  PATHS,
  STEPS,
  STEP_PX,
  T0,
  W,
  X0,
  bandD,
  buildFan,
  buildTruth,
  buildWorld,
  clampStep,
  outcomeOf,
  pathD,
  stepX,
  stepYear,
  yearToStep,
} from "@/components/forecast/model";
import styles from "./forecast.module.css";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const HOVER_RADIUS = 16; // chart units
const DRAG_THRESHOLD = 4; // px

const pctX = (x: number) => `${((x / W) * 100).toFixed(3)}%`;
const pctY = (y: number) => `${((y / H) * 100).toFixed(3)}%`;

function stepLabel(step: number) {
  const t = stepYear(step) + 1e-6;
  const year = Math.floor(t);
  return `${MONTHS[Math.min(11, Math.floor((t - year) * 12))]} ${year}`;
}

type Mark = { id: string; step: number; when: string; tag: string; title: string };

// The dated events, plus today.
function buildMarks(nowStep: number): Mark[] {
  const marks: Mark[] = forecastMarks.map((mark) => {
    const [year, month = "1"] = mark.date.split("-");
    return { id: mark.id, step: yearToStep(Number(year) + (Number(month) - 1) / 12), when: mark.when, tag: mark.tag, title: mark.title };
  });
  marks.push({ id: "today", step: nowStep, when: "TODAY", tag: stepLabel(nowStep), title: forecastCopy.todayTitle });
  return marks.sort((a, b) => a.step - b.step);
}

type Tile = { id: string; label: string; art: string; card: BoardCard };

// What is known today: the five sections, matched to their content.
const tiles: Tile[] = forecastTiles.flatMap((tile) => {
  const card = board.find((entry) => entry.id === tile.id);
  return card ? [{ ...tile, card }] : [];
});

export function ForecastExperience() {
  // "Today" depends on the visitor's clock, so the chart only renders after mount.
  const [nowStep, setNowStep] = useState<number | null>(null);
  const [cursor, setCursor] = useState(0); // the step the visitor has scrubbed to
  const [seed, setSeed] = useState(1);
  const [followed, setFollowed] = useState(0);
  const [zone, setZone] = useState<number | null>(null);
  const [hover, setHover] = useState<{ k: number; x: number; y: number } | null>(null);
  const [open, setOpen] = useState<{ index: number; from: TileRect } | null>(null);
  const lastTile = useRef<HTMLButtonElement | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; moved: boolean } | null>(null);

  useEffect(() => {
    const today = new Date();
    const year = today.getFullYear() + (today.getMonth() + today.getDate() / 31) / 12;
    const step = clampStep(yearToStep(year));
    setNowStep(step);
    setCursor(step);
  }, []);

  const world = useMemo(() => (nowStep === null ? null : buildWorld(seed, nowStep)), [seed, nowStep]);
  const truth = useMemo(() => (world ? buildTruth(world, followed) : null), [world, followed]);
  const fan = useMemo(
    () => (world && truth ? buildFan(world, truth, cursor) : null),
    [world, truth, cursor],
  );
  const marks = useMemo(() => (nowStep === null ? [] : buildMarks(nowStep)), [nowStep]);

  const fanPaths = useMemo(() => {
    if (!world || !fan) return [];
    return fan.map((ys) => ({ d: pathD(ys, cursor, 2), outcome: outcomeOf(world, ys[ys.length - 1]) }));
  }, [world, fan, cursor]);

  if (nowStep === null || !world || !truth || !fan) {
    return <section className={styles.root} aria-busy="true" />;
  }

  const baseY = truth[cursor];
  const inFuture = cursor > nowStep;
  const lookingBack = cursor < nowStep;
  const followingVisible = cursor >= nowStep;
  const expectedEnd = baseY + DRIFT * (STEPS - cursor);
  const counts = [0, 0, 0];
  fanPaths.forEach((path) => {
    counts[path.outcome] += 1;
  });

  const toChart = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  };

  const nearestPath = (point: { x: number; y: number }) => {
    const step = Math.round((point.x - X0) / STEP_PX);
    if (step <= cursor + 1 || step > STEPS) return null;
    let best = -1;
    let bestDistance = HOVER_RADIUS;
    for (let k = 0; k < PATHS; k += 1) {
      const distance = Math.abs(fan[k][step - cursor] - point.y);
      if (distance < bestDistance) {
        best = k;
        bestDistance = distance;
      }
    }
    return best >= 0 ? best : null;
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const point = toChart(event.clientX, event.clientY);
    if (!point) return;
    const drag = dragRef.current;

    if (drag && drag.pointerId === event.pointerId) {
      if (Math.abs(event.clientX - drag.startX) > DRAG_THRESHOLD) drag.moved = true;
      if (drag.moved) {
        setHover(null);
        setCursor(clampStep((point.x - X0) / STEP_PX));
      }
      return;
    }

    const k = nearestPath(point);
    setHover(k === null ? null : { k, x: point.x, y: point.y });
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.pointerId !== event.pointerId || drag.moved) return;
    const point = toChart(event.clientX, event.clientY);
    const k = point ? nearestPath(point) : null;
    // Following a future only means something from today onward.
    if (k !== null && followingVisible) setFollowed(k);
  };

  // The caption follows the scrub line: the latest dated event at or before it.
  const current = marks.reduce((latest, mark) => (mark.step <= cursor ? mark : latest), marks[0]);
  const detail =
    inFuture && current.step <= nowStep
      ? { meta: `ONE POSSIBLE FUTURE · ${stepLabel(cursor)}`, title: `${forecastCopy.futureTitle} ${forecastCopy.futureBody}` }
      : current.id === "today"
        ? { meta: `TODAY · ${stepLabel(nowStep)}`, title: `${forecastCopy.todayTitle} ${forecastCopy.todayBody}` }
        : { meta: `${current.when} · ${current.tag}`, title: current.title };

  const mode = inFuture ? "ONE POSSIBLE FUTURE" : lookingBack ? "LOOKING BACK" : "TODAY";
  const midCut = (world.cutA + world.cutB) / 2;
  const zoneTops = [world.cutA - 104, midCut - 32, world.cutB + 40];

  const strokeOpacity = (k: number, outcome: number) => {
    if (hover?.k === k) return 1;
    if (zone !== null) return zone === outcome ? 0.55 : 0.04;
    return hover ? 0.08 : 0.14;
  };

  return (
    <section className={styles.root}>
      <svg
        className={clsx(styles.layer, styles.fan)}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {fanPaths.map((path, k) => {
          const isFollowed = followingVisible && k === followed;
          const isHovered = hover?.k === k;
          return (
            <path
              key={k}
              d={path.d}
              fill="none"
              stroke="#fff"
              strokeOpacity={isFollowed && !isHovered ? 0.95 : strokeOpacity(k, path.outcome)}
              strokeWidth={isHovered ? 1.8 : isFollowed ? 1.6 : 1}
              strokeDasharray={isFollowed ? "1 5" : undefined}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        <path
          d={bandD(baseY, cursor)}
          fill="none"
          stroke="#fff"
          strokeOpacity={0.45}
          strokeWidth={1}
          strokeDasharray="2 6"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={`M${stepX(cursor)} ${baseY.toFixed(1)}L${stepX(STEPS)} ${expectedEnd.toFixed(1)}`}
          fill="none"
          stroke="#fff"
          strokeOpacity={0.9}
          strokeWidth={1.2}
          strokeDasharray="7 7"
          vectorEffect="non-scaling-stroke"
        />
        {lookingBack ? (
          <path
            d={pathD(truth.slice(cursor, nowStep + 1), cursor)}
            fill="none"
            stroke="#fff"
            strokeOpacity={0.95}
            strokeWidth={1.1}
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
        {inFuture ? (
          <path
            d={pathD(truth.slice(nowStep, cursor + 1), nowStep)}
            fill="none"
            stroke="#fff"
            strokeWidth={1.8}
            strokeDasharray="1 5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
      </svg>

      <div className={clsx(styles.layer, styles.reveal)}>
        <svg className={styles.layer} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path
            d={pathD(truth.slice(0, Math.min(cursor, nowStep) + 1), 0)}
            fill="none"
            stroke="#fff"
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      {/* Scrub line and its date */}
      <div
        aria-hidden="true"
        className="absolute w-0 border-l border-white/30"
        style={{ left: pctX(stepX(cursor)), top: "13.5%", bottom: "7%" }}
      />
      <div
        className={clsx(styles.mono, "absolute -translate-x-1/2 whitespace-nowrap bg-[#0a0a0a] px-2 py-0.5 text-[11px] tracking-[0.08em]")}
        style={{ left: pctX(stepX(cursor)), top: "10.6%" }}
      >
        {stepLabel(cursor)} · {mode}
      </div>

      {/* Outcome thresholds on the right edge */}
      {[world.cutA, world.cutB].map((cut) => (
        <div
          key={cut}
          aria-hidden="true"
          className="absolute w-3.5 border-t border-white/60"
          style={{ left: pctX(stepX(STEPS)), top: pctY(cut) }}
        />
      ))}

      {/* Drag anywhere to scrub; hover or click a faint line to pick a future */}
      <div
        ref={stageRef}
        className={clsx(styles.layer, styles.stage, hover && styles.stageHover)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        onPointerLeave={() => setHover(null)}
        aria-hidden="true"
      />

      <header className="absolute inset-x-5 top-5 flex flex-wrap items-center justify-between gap-2 rounded border border-white/15 bg-[#141414]/60 py-1 pl-5 pr-2 backdrop-blur-md">
        <span className="flex flex-wrap items-baseline gap-x-3 text-base tracking-[-0.01em]">
          <span className="font-medium">Ian Kim</span>
          <span className="text-sm text-[#b8b8b8]">{forecastCopy.tagline}</span>
        </span>
        <nav className="flex items-center gap-0.5 text-sm">
          {forecastLinks.map((link) => (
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
          {cursor !== nowStep ? (
            <button
              type="button"
              onClick={() => setCursor(nowStep)}
              className="ml-2 min-h-10 rounded-[3px] border border-white/50 px-4 text-sm text-white transition-colors hover:border-white"
            >
              Back to today
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setHover(null);
              setSeed((value) => value + 1);
            }}
            className="ml-2 min-h-10 rounded-[3px] border border-[#f2f2f2] bg-[#f2f2f2] px-4 text-sm font-medium text-[#0a0a0a] transition-colors hover:bg-white"
          >
            Resample the future
          </button>
        </nav>
      </header>

      <div className="pointer-events-none absolute left-[5.55%] top-[16.5%] max-w-[800px]">
        <h1 className="text-[clamp(2rem,3.75vw,3.375rem)] font-normal leading-[1.04] tracking-[-0.035em]">
          {forecastCopy.headline[0]}
          <br />
          {forecastCopy.headline[1]}
        </h1>

        {/* What the forecast is conditioned on: five sections, not events, so they sit off the line */}
        <div className={clsx(styles.mono, "mt-8 text-[11px] tracking-[0.08em] text-[#b8b8b8]")}>{forecastCopy.known}</div>
        <ul className="pointer-events-auto mt-3 flex flex-wrap gap-x-7 gap-y-5">
          {tiles.map((tile, index) => (
            <li key={tile.id}>
              <button
                type="button"
                aria-label={`Open ${tile.label.toLowerCase()}: ${tile.card.title}`}
                onClick={(event) => {
                  const rect = (event.currentTarget.firstElementChild ?? event.currentTarget).getBoundingClientRect();
                  lastTile.current = event.currentTarget;
                  setHover(null);
                  setOpen({ index, from: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width } });
                }}
                className={clsx(styles.tileButton, "block text-left")}
                style={{ animationDelay: `${0.5 + index * 0.1}s` }}
              >
                <span className={clsx(styles.tile, styles.plate, "relative block")} style={{ visibility: open?.index === index ? "hidden" : undefined }}>
                  <Plate art={tile.art} />
                </span>
                <span className={clsx(styles.mono, styles.tileLabel, "mt-2 block whitespace-nowrap text-[11px] tracking-[0.08em]")}>
                  {String(index + 1).padStart(2, "0")} {tile.label}
                </span>
              </button>
            </li>
          ))}
        </ul>

      </div>

      {/* A caption for wherever the scrub line is */}
      <div className="pointer-events-none absolute bottom-[13.5%] left-[5.55%] max-w-[60ch]" aria-live="polite">
        <div className={clsx(styles.mono, "text-[11px] tracking-[0.08em] text-[#b8b8b8]")}>{detail.meta}</div>
        <p className="mt-1.5 text-[15px] leading-[1.45]">{detail.title}</p>
      </div>

      {marks.map((mark, index) => {
        const known = mark.step <= cursor;
        const y =
          mark.step > nowStep && mark.step > cursor ? baseY + DRIFT * (mark.step - cursor) : truth[mark.step];
        const below = index % 2 === 0;
        const size = mark.step === cursor ? 13 : 9;
        return (
          <button
            key={mark.id}
            type="button"
            onClick={() => setCursor(clampStep(mark.step))}
            aria-label={`Go to ${mark.tag.toLowerCase()}, ${mark.when.toLowerCase()}`}
            className={clsx(styles.mark, "absolute -ml-[22px] -mt-[22px] h-11 w-11")}
            style={{ left: pctX(stepX(mark.step)), top: pctY(y) }}
          >
            <span
              className={clsx(styles.dot, "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px]")}
              style={{ width: size, height: size, borderColor: known ? "#fff" : "#9a9a9a", background: known ? "#fff" : "#0a0a0a" }}
            />
            <span
              className={clsx(styles.mono, "absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-center text-[11px] leading-[1.45] tracking-[0.06em]")}
              style={{ top: below ? 36 : -34, color: known ? "#f2f2f2" : "#9a9a9a" }}
            >
              {mark.when}
              <br />
              {mark.tag}
            </span>
          </button>
        );
      })}

      {cursor < 92 ? (
        <div
          aria-hidden="true"
          className={clsx(styles.mono, "pointer-events-none absolute -mt-6 text-[11px]")}
          style={{ left: "62%", top: pctY(baseY + DRIFT * (101.6 - cursor)) }}
        >
          E[X<sub>T</sub> | what&rsquo;s known]
        </div>
      ) : null}

      {forecastOutcomes.map((name, index) => {
        const active = zone === index;
        return (
          <button
            key={name}
            type="button"
            onClick={() => setZone(active ? null : index)}
            aria-pressed={active}
            className={clsx(styles.zone, "absolute min-h-16 w-[8.6%] min-w-[112px] border-l-2 px-2.5 py-2 text-left")}
            style={{
              left: "90.3%",
              top: pctY(zoneTops[index]),
              borderColor: active ? "#fff" : "rgba(255,255,255,0.3)",
            }}
          >
            <span className="block text-[28px] leading-none tracking-[-0.03em]">
              {Math.round((counts[index] / PATHS) * 100)}%
            </span>
            <span className={clsx(styles.mono, "mt-1.5 block text-[10.5px] uppercase leading-[1.35] tracking-[0.05em] text-[#b8b8b8]")}>
              {name}
            </span>
          </button>
        );
      })}

      {hover ? (
        <div
          className={clsx(styles.mono, "pointer-events-none absolute z-10 whitespace-nowrap rounded-[3px] border border-white/25 bg-[#0a0a0a]/90 px-2.5 py-1.5 text-[11px] leading-[1.5] tracking-[0.06em]")}
          style={{ left: pctX(hover.x), top: pctY(hover.y), transform: hover.x > W * 0.6 ? "translate(calc(-100% - 14px), -120%)" : "translate(14px, -120%)",
          }}
        >
          FUTURE {String(hover.k + 1).padStart(2, "0")} OF {PATHS} · ENDS IN {forecastOutcomes[fanPaths[hover.k].outcome].toUpperCase()}
          {followingVisible ? (
            <>
              <br />
              <span className="text-[#b8b8b8]">{hover.k === followed ? "THE ONE YOU ARE FOLLOWING" : "CLICK TO FOLLOW"}</span>
            </>
          ) : null}
        </div>
      ) : null}

      <p className={clsx(styles.mono, "pointer-events-none absolute bottom-[9.5%] left-[5.55%] text-[11px] tracking-[0.08em] text-[#9a9a9a]")}>
        {forecastCopy.hint}
      </p>

      <input
        type="range"
        min={0}
        max={STEPS}
        step={1}
        value={cursor}
        onChange={(event) => setCursor(clampStep(Number(event.target.value)))}
        aria-label="Move through time"
        aria-valuetext={`${stepLabel(cursor)}, ${mode.toLowerCase()}`}
        className={clsx(styles.scrub, "absolute bottom-[4.6%]")}
        style={{
          left: `calc(${pctX(X0)} - 11px)`,
          width: `calc(${pctX(STEPS * STEP_PX)} + 22px)`,
        }}
      />
      <div aria-hidden="true" className={clsx(styles.mono, "pointer-events-none absolute inset-x-0 bottom-[2.6%] h-4 text-[11px] text-[#9a9a9a]")}>
        {[2025, 2026, 2027, 2028, 2029, 2030].map((year) => (
          <span key={year} className="absolute -translate-x-1/2" style={{ left: pctX(stepX(yearToStep(year))) }}>
            {year}
          </span>
        ))}
      </div>

      {open ? (
        <ForecastDetail
          card={tiles[open.index].card}
          art={tiles[open.index].art}
          label={tiles[open.index].label}
          index={open.index}
          total={tiles.length}
          from={open.from}
          onDone={() => {
            setOpen(null);
            lastTile.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </section>
  );
}
