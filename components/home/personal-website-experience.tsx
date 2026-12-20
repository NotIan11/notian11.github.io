"use client";

import { useEffect, useMemo, useRef, useState, type SVGProps } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import clsx from "clsx";
import * as THREE from "three";
import { getJourneyStops } from "@/lib/events";
import { clampLatitude, latLngToVector } from "@/lib/geo";
import { JourneyStop } from "@/types/content";
import { GlobeScene } from "@/components/home/scene/globe-scene";

type ExperienceMode = "hero" | "chronology";

type RotationTarget = {
  latitude: number;
  longitude: number;
  distance: number;
};

type TravelTransition = {
  from: JourneyStop;
  to: JourneyStop;
  progress: number;
};

type ArcLeg = {
  id: string;
  from: { latitude: number; longitude: number };
  to: { latitude: number; longitude: number };
};

type TravelFrame = {
  distance: number;
  scale: number;
};

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

const LAYOUT = {
  heroScale: 0.82,
  journeyScale: 1.02,
  travelScale: 0.94,
  heroDistance: 6.0,
  stopDistance: 4.0,
  travelDistance: 5.0,
  travelDurationMs: 1000,
  travelPathHoldMs: 180,
} as const;

// Matches MARKER_RADIUS in globe-scene so the focus solver projects markers
// exactly where they render.
const FOCUS_MARKER_RADIUS = 1.294;

const JOURNEY_CARD_LAYOUT = {
  desktopBreakpoint: 768,
  desktopRightInset: 40,
  maxWidthRem: 32,
  widthRatio: 0.46,
} as const;

const FLIGHT_PATH_LAYOUT = {
  markerRadius: 1.4,
  arcHeight: 0.28,
  cameraFov: 22,
  fitTopMargin: 28,
  fitMaxDistanceBoost: 1.45,
  fitMaxScaleReduction: 0.16,
} as const;

const INITIAL_ROTATION: RotationTarget = {
  latitude: 16,
  longitude: -96,
  distance: LAYOUT.heroDistance,
};

const EASE = [0.22, 1, 0.36, 1] as const;

function formatDateRange(item: { startDate: string; endDate?: string; present?: boolean }) {
  const start = new Date(item.startDate).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  if (item.present) {
    return `${start} — Present`;
  }

  if (!item.endDate) {
    return start;
  }

  const end = new Date(item.endDate).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  return `${start} — ${end}`;
}

function formatCoordinate(value: number, positive: string, negative: string) {
  const direction = value >= 0 ? positive : negative;
  return `${Math.abs(value).toFixed(2)}° ${direction}`;
}

function cityOf(stop: JourneyStop) {
  return stop.locationName.split(",")[0].trim();
}

function getRotationForStop(stop: JourneyStop): RotationTarget {
  return {
    latitude: clampLatitude(stop.latitude),
    longitude: stop.longitude,
    distance: LAYOUT.stopDistance,
  };
}

function getJourneyCardLeftEdge(viewportWidth: number) {
  if (viewportWidth < JOURNEY_CARD_LAYOUT.desktopBreakpoint) {
    return null;
  }

  const rem = 16;
  const width = Math.min(
    JOURNEY_CARD_LAYOUT.maxWidthRem * rem,
    viewportWidth * JOURNEY_CARD_LAYOUT.widthRatio,
  );

  return viewportWidth - JOURNEY_CARD_LAYOUT.desktopRightInset - width;
}

// Projects a lat/long marker to screen space using the *same* perspective camera
// and group transform the renderer uses, so the focus solver lands the active
// stop exactly where the marker actually appears.
function getProjectedPointForRotation(
  latitude: number,
  longitude: number,
  rotationLatitude: number,
  rotationLongitude: number,
  distance: number,
  scale: number,
  size: { width: number; height: number },
) {
  const camera = new THREE.PerspectiveCamera(
    FLIGHT_PATH_LAYOUT.cameraFov,
    size.width / Math.max(size.height, 1),
    0.1,
    100,
  );
  camera.position.set(0, 0, distance);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const rotationEuler = new THREE.Euler(
    THREE.MathUtils.degToRad(rotationLatitude),
    THREE.MathUtils.degToRad(-(rotationLongitude + 90)),
    0,
    "XYZ",
  );
  const base = latLngToVector(latitude, longitude, FOCUS_MARKER_RADIUS);
  const world = new THREE.Vector3(base.x, base.y, base.z)
    .multiplyScalar(scale)
    .applyEuler(rotationEuler);
  const projected = world.clone().project(camera);

  return {
    x: ((projected.x + 1) / 2) * size.width,
    y: ((1 - projected.y) / 2) * size.height,
    visible: world.z > -0.2,
  };
}

function getRotationForStopFocus(
  stop: JourneyStop,
  size: { width: number; height: number },
): RotationTarget {
  const baseRotation = getRotationForStop(stop);
  const cardLeftEdge = getJourneyCardLeftEdge(size.width);

  if (!cardLeftEdge || size.height <= 0) {
    return baseRotation;
  }

  const targetX = cardLeftEdge / 2;
  const rotationLatitude = clampLatitude(stop.latitude);
  let solvedLongitude = stop.longitude;

  for (let iteration = 0; iteration < 10; iteration += 1) {
    const point = getProjectedPointForRotation(
      stop.latitude,
      stop.longitude,
      rotationLatitude,
      solvedLongitude,
      LAYOUT.stopDistance,
      LAYOUT.journeyScale,
      size,
    );
    const error = point.x - targetX;

    if (Math.abs(error) < 1) {
      break;
    }

    const samplePoint = getProjectedPointForRotation(
      stop.latitude,
      stop.longitude,
      rotationLatitude,
      solvedLongitude + 0.5,
      LAYOUT.stopDistance,
      LAYOUT.journeyScale,
      size,
    );
    const derivative = (samplePoint.x - point.x) / 0.5;

    if (Math.abs(derivative) < 0.001) {
      break;
    }

    const next = solvedLongitude - error / derivative;
    if (!Number.isFinite(next)) {
      break;
    }
    solvedLongitude = next;
  }

  return {
    latitude: rotationLatitude,
    longitude: solvedLongitude,
    distance: LAYOUT.stopDistance,
  };
}

function shortestLongitudeDelta(from: number, to: number) {
  let delta = to - from;
  while (delta > 180) {
    delta -= 360;
  }
  while (delta < -180) {
    delta += 360;
  }
  return delta;
}

function alignRotationTarget(reference: RotationTarget, target: RotationTarget): RotationTarget {
  return {
    ...target,
    longitude: reference.longitude + shortestLongitudeDelta(reference.longitude, target.longitude),
  };
}

function normalizeVector(vector: { x: number; y: number; z: number }) {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1;
  return {
    x: vector.x / length,
    y: vector.y / length,
    z: vector.z / length,
  };
}

function sphericalInterpolate(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  progress: number,
) {
  const start = normalizeVector(from);
  const end = normalizeVector(to);
  const dotProduct = Math.max(
    -1,
    Math.min(1, start.x * end.x + start.y * end.y + start.z * end.z),
  );

  if (dotProduct > 0.9995) {
    return normalizeVector({
      x: start.x + (end.x - start.x) * progress,
      y: start.y + (end.y - start.y) * progress,
      z: start.z + (end.z - start.z) * progress,
    });
  }

  const theta = Math.acos(dotProduct);
  const sinTheta = Math.sin(theta) || 1;
  const startWeight = Math.sin((1 - progress) * theta) / sinTheta;
  const endWeight = Math.sin(progress * theta) / sinTheta;

  return {
    x: start.x * startWeight + end.x * endWeight,
    y: start.y * startWeight + end.y * endWeight,
    z: start.z * startWeight + end.z * endWeight,
  };
}

function getAngularDistance(from: JourneyStop, to: JourneyStop) {
  const startVector = latLngToVector(from.latitude, from.longitude, 1);
  const endVector = latLngToVector(to.latitude, to.longitude, 1);
  const dotProduct = Math.max(
    -1,
    Math.min(1, startVector.x * endVector.x + startVector.y * endVector.y + startVector.z * endVector.z),
  );

  return Math.acos(dotProduct);
}

function buildFlightPathVectors(from: JourneyStop, to: JourneyStop, progress: number, segments = 90) {
  const clampedProgress = clamp01(progress);
  const startVector = latLngToVector(from.latitude, from.longitude, FLIGHT_PATH_LAYOUT.markerRadius);
  const endVector = latLngToVector(to.latitude, to.longitude, FLIGHT_PATH_LAYOUT.markerRadius);
  const sampleCount = Math.max(2, Math.ceil(segments * clampedProgress) + 1);
  const points: THREE.Vector3[] = [];

  for (let index = 0; index < sampleCount; index += 1) {
    const t = sampleCount === 1 ? 0 : (clampedProgress * index) / (sampleCount - 1);
    const surfaceVector = sphericalInterpolate(startVector, endVector, t);
    const arcRadius = FLIGHT_PATH_LAYOUT.markerRadius + Math.sin(t * Math.PI) * FLIGHT_PATH_LAYOUT.arcHeight;

    points.push(
      new THREE.Vector3(
        surfaceVector.x * arcRadius,
        surfaceVector.y * arcRadius,
        surfaceVector.z * arcRadius,
      ),
    );
  }

  return points;
}

function getFlightPathMinScreenY(
  from: JourneyStop,
  to: JourneyStop,
  startRotation: RotationTarget,
  endRotation: RotationTarget,
  travelFrame: TravelFrame,
  size: { width: number; height: number },
) {
  if (size.width <= 0 || size.height <= 0) {
    return Number.POSITIVE_INFINITY;
  }

  const camera = new THREE.PerspectiveCamera(
    FLIGHT_PATH_LAYOUT.cameraFov,
    size.width / size.height,
    0.1,
    100,
  );
  camera.position.set(0, 0, startRotation.distance);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();

  const progressSamples = [0.18, 0.32, 0.46, 0.6, 0.74, 0.88, 1];
  let minY = Number.POSITIVE_INFINITY;

  for (const progress of progressSamples) {
    const rotation = interpolateRotation(startRotation, endRotation, progress, travelFrame.distance);
    const scale =
      LAYOUT.journeyScale - Math.sin(progress * Math.PI) * (LAYOUT.journeyScale - travelFrame.scale);
    const rotationEuler = new THREE.Euler(
      THREE.MathUtils.degToRad(rotation.latitude),
      THREE.MathUtils.degToRad(-(rotation.longitude + 90)),
      0,
      "XYZ",
    );

    camera.position.z = rotation.distance;
    camera.updateMatrixWorld();

    for (const point of buildFlightPathVectors(from, to, progress)) {
      const worldPoint = point.clone().multiplyScalar(scale).applyEuler(rotationEuler);

      if (worldPoint.z < -0.24 * scale) {
        continue;
      }

      const projected = worldPoint.clone().project(camera);
      if (!Number.isFinite(projected.y) || projected.z < -1 || projected.z > 1) {
        continue;
      }

      const screenY = ((1 - projected.y) / 2) * size.height;
      minY = Math.min(minY, screenY);
    }
  }

  return minY;
}

function getTravelFrame(
  from: JourneyStop,
  to: JourneyStop,
  startRotation: RotationTarget,
  endRotation: RotationTarget,
  size: { width: number; height: number },
): TravelFrame {
  const angularDistance = getAngularDistance(from, to);
  if (angularDistance < 1.55 || size.width <= 0 || size.height <= 0) {
    return {
      distance: LAYOUT.travelDistance,
      scale: LAYOUT.travelScale,
    };
  }

  const baseFrame = {
    distance: LAYOUT.travelDistance,
    scale: LAYOUT.travelScale,
  };

  if (
    getFlightPathMinScreenY(from, to, startRotation, endRotation, baseFrame, size) >=
    FLIGHT_PATH_LAYOUT.fitTopMargin
  ) {
    return baseFrame;
  }

  for (let step = 1; step <= 8; step += 1) {
    const strength = step / 8;
    const candidate = {
      distance: LAYOUT.travelDistance + FLIGHT_PATH_LAYOUT.fitMaxDistanceBoost * strength,
      scale: Math.max(
        0.78,
        LAYOUT.travelScale - FLIGHT_PATH_LAYOUT.fitMaxScaleReduction * strength,
      ),
    };

    if (
      getFlightPathMinScreenY(from, to, startRotation, endRotation, candidate, size) >=
      FLIGHT_PATH_LAYOUT.fitTopMargin
    ) {
      return candidate;
    }
  }

  return {
    distance: LAYOUT.travelDistance + FLIGHT_PATH_LAYOUT.fitMaxDistanceBoost,
    scale: Math.max(0.78, LAYOUT.travelScale - FLIGHT_PATH_LAYOUT.fitMaxScaleReduction),
  };
}

function interpolateRotation(
  from: RotationTarget,
  to: RotationTarget,
  progress: number,
  travelDistance: number = LAYOUT.travelDistance,
): RotationTarget {
  const smoothProgress = 1 - Math.pow(1 - progress, 3);
  const distanceLift = Math.sin(progress * Math.PI) * (travelDistance - LAYOUT.stopDistance);

  return {
    latitude: from.latitude + (to.latitude - from.latitude) * smoothProgress,
    longitude: from.longitude + shortestLongitudeDelta(from.longitude, to.longitude) * smoothProgress,
    distance: from.distance + (to.distance - from.distance) * smoothProgress + distanceLift,
  };
}

function useViewportSize() {
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const update = () => {
      setSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return size;
}

function MailIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <path d="m3.5 6.5 8.5 6 8.5-6" />
    </svg>
  );
}

function LinkedInIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-11h4v1.5A4.5 4.5 0 0 1 16 8z" />
      <rect x="2" y="9" width="4" height="11" />
      <circle cx="4" cy="4.5" r="1.6" />
    </svg>
  );
}

function GitHubIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
    </svg>
  );
}

const SOCIAL_LINKS = [
  { label: "Email", href: "mailto:ikim3@caltech.edu", Icon: MailIcon },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/ian-kim-891188306/", Icon: LinkedInIcon },
  { label: "GitHub", href: "https://github.com/NotIan11", Icon: GitHubIcon },
];

function SocialLinks() {
  return (
    <div className="pointer-events-auto flex items-center gap-1">
      {SOCIAL_LINKS.map(({ label, href, Icon }) => {
        const external = href.startsWith("http");
        return (
          <a
            key={label}
            href={href}
            target={external ? "_blank" : undefined}
            rel={external ? "noreferrer" : undefined}
            aria-label={label}
            title={label}
            className="group inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors duration-200 hover:bg-white/[0.05] hover:text-ink"
          >
            <Icon className="h-[18px] w-[18px] transition-transform duration-200 group-hover:-translate-y-px" />
          </a>
        );
      })}
    </div>
  );
}

function TopBar({
  mode,
  onHome,
}: {
  mode: ExperienceMode;
  onHome: () => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between px-6 pt-5 md:px-12 md:pt-7">
      <AnimatePresence>
        {mode !== "hero" ? (
          <motion.button
            key="wordmark"
            type="button"
            onClick={onHome}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.32, ease: EASE }}
            className="pointer-events-auto font-serif text-2xl leading-none text-ink/90 transition-colors hover:text-ink"
          >
            Ian Kim
          </motion.button>
        ) : (
          <span key="spacer" />
        )}
      </AnimatePresence>

      <SocialLinks />
    </div>
  );
}

function ChronologyRail({
  stops,
  currentIndex,
  onSelect,
  visible,
}: {
  stops: JourneyStop[];
  currentIndex: number;
  onSelect: (index: number) => void;
  visible: boolean;
}) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.nav
          key="chronology-rail"
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="pointer-events-auto absolute left-8 top-1/2 z-30 hidden -translate-y-1/2 md:block"
        >
          <div className="relative flex flex-col gap-6">
            <span className="absolute left-[3.5px] top-1.5 bottom-1.5 w-px bg-line" />
            {stops.map((stop, idx) => {
              const isActive = idx === currentIndex;
              return (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => onSelect(idx)}
                  className="group relative flex items-center gap-3.5 text-left"
                  aria-label={`Go to ${cityOf(stop)}`}
                >
                  <span
                    className={clsx(
                      "relative z-10 h-2 w-2 rounded-full border transition-colors duration-200",
                      isActive
                        ? "border-accent bg-accent"
                        : "border-white/30 bg-canvas group-hover:border-white/60",
                    )}
                  />
                  <span className="flex items-baseline gap-2">
                    <span
                      className={clsx(
                        "font-mono text-[0.7rem] transition-colors",
                        isActive ? "text-accent" : "text-faint",
                      )}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={clsx(
                        "text-xs transition-colors",
                        isActive ? "text-ink" : "text-muted group-hover:text-ink",
                      )}
                    >
                      {cityOf(stop)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </motion.nav>
      ) : null}
    </AnimatePresence>
  );
}

// The card is anchored to the bottom of the screen and grows upward with its
// content. It's capped at the viewport height (minus room for the top bar); once
// it hits that cap the body — between the pinned header and footer — scrolls.
function JourneyCard({
  stop,
  index,
  total,
  onNext,
  onPrevious,
  onExit,
}: {
  stop: JourneyStop;
  index: number;
  total: number;
  onNext: () => void;
  onPrevious: () => void;
  onExit: () => void;
}) {
  return (
    <motion.aside
      key={stop.id}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.34, ease: EASE }}
      className="glass-panel absolute inset-x-4 bottom-4 z-40 flex max-h-[calc(100dvh-6rem)] flex-col overflow-hidden rounded-[20px] shadow-card md:inset-x-auto md:bottom-8 md:right-10 md:w-[32rem] md:max-h-[calc(100dvh-7rem)]"
    >
      <header className="flex flex-none items-start justify-between gap-5 px-7 pt-7">
        <div className="min-w-0">
          <h2 className="font-serif text-[clamp(2rem,4vw,3rem)] leading-[1.0] tracking-[-0.015em] text-ink">
            {stop.title}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted">
            <span>{stop.locationName}</span>
            <span className="text-faint">·</span>
            <span className="font-mono text-[0.78rem]">{formatDateRange(stop)}</span>
          </div>
          <div className="mt-1.5 font-mono text-[0.7rem] text-faint">
            {formatCoordinate(stop.latitude, "N", "S")} · {formatCoordinate(stop.longitude, "E", "W")}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-3">
          <span className="font-mono text-[0.7rem] text-faint">
            {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={onExit}
            className="link-underline text-xs text-muted transition-colors hover:text-ink"
          >
            Back
          </button>
        </div>
      </header>

      <div className="scrollbar-thin min-h-0 flex-1 space-y-6 overflow-y-auto px-7 pb-7 pt-6">
        <p className="text-[1rem] leading-[1.65] text-muted">{stop.summary}</p>

        {stop.items.length ? (
          <div className="divide-y divide-line border-t border-line">
            {stop.items.map((item) => (
              <div key={item.id} className="py-5">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-[1.0625rem] font-medium leading-snug text-ink">{item.title}</h3>
                  <span className="shrink-0 font-mono text-[0.72rem] text-faint">
                    {formatDateRange(item)}
                  </span>
                </div>
                {item.subtitle ? <p className="mt-1 text-sm text-faint">{item.subtitle}</p> : null}
                {item.description ? (
                  <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-muted">{item.description}</p>
                ) : null}
                {item.achievements?.length ? (
                  <p className="mt-2.5 text-sm text-faint">{item.achievements.join("  ·  ")}</p>
                ) : null}
                {item.externalLink ? (
                  <a
                    href={item.externalLink}
                    target="_blank"
                    rel="noreferrer"
                    className="link-underline mt-3 inline-flex items-center gap-1.5 text-xs text-accent"
                  >
                    Visit
                    <span aria-hidden="true">↗</span>
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <footer className="flex flex-none items-center justify-between gap-3 border-t border-line px-7 py-4">
        <button
          type="button"
          onClick={onPrevious}
          className="group inline-flex items-center gap-2 text-xs text-muted transition-colors hover:text-ink"
        >
          <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
            ←
          </span>
          Prev
        </button>
        <button
          type="button"
          onClick={onNext}
          className="group inline-flex items-center gap-2 text-xs text-ink"
        >
          Next
          <span aria-hidden="true" className="text-accent transition-transform group-hover:translate-x-0.5">
            →
          </span>
        </button>
      </footer>
    </motion.aside>
  );
}

export function PersonalWebsiteExperience() {
  const reduceMotion = useReducedMotion();
  const viewportSize = useViewportSize();
  const journeyStops = useMemo(() => getJourneyStops(), []);
  const journeyMarkers = useMemo(
    () =>
      journeyStops.map((stop) => ({
        id: stop.id,
        latitude: stop.latitude,
        longitude: stop.longitude,
      })),
    [journeyStops],
  );

  const [mode, setMode] = useState<ExperienceMode>("hero");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [rotation, setRotation] = useState<RotationTarget>(INITIAL_ROTATION);
  const [sceneScale, setSceneScale] = useState<number>(LAYOUT.heroScale);
  const [travelTransition, setTravelTransition] = useState<TravelTransition | null>(null);
  const [completedArcs, setCompletedArcs] = useState<ArcLeg[]>([]);
  const [isInteracting, setIsInteracting] = useState(false);
  const animationFrameRef = useRef<number | null>(null);
  const travelClearTimeoutRef = useRef<number | null>(null);
  const dragState = useRef<{ pointerId: number | null; x: number; y: number; moved: boolean }>({
    pointerId: null,
    x: 0,
    y: 0,
    moved: false,
  });

  const currentStop = mode === "chronology" ? journeyStops[currentIndex] ?? null : null;
  const activeMarkerId = currentStop?.id ?? null;

  const recordLeg = (from: JourneyStop, to: JourneyStop) => {
    setCompletedArcs((previous) => {
      const id = `${from.id}->${to.id}`;
      if (previous.some((leg) => leg.id === id)) {
        return previous;
      }
      return [
        ...previous,
        {
          id,
          from: { latitude: from.latitude, longitude: from.longitude },
          to: { latitude: to.latitude, longitude: to.longitude },
        },
      ];
    });
  };

  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        window.cancelAnimationFrame(animationFrameRef.current);
      }
      if (travelClearTimeoutRef.current) {
        window.clearTimeout(travelClearTimeoutRef.current);
      }
    };
  }, []);

  const animateRotationOnly = ({
    startRotation,
    endRotation,
    startScale,
    endScale,
    onComplete,
  }: {
    startRotation: RotationTarget;
    endRotation: RotationTarget;
    startScale: number;
    endScale: number;
    onComplete?: () => void;
  }) => {
    if (animationFrameRef.current) {
      window.cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (travelClearTimeoutRef.current) {
      window.clearTimeout(travelClearTimeoutRef.current);
      travelClearTimeoutRef.current = null;
    }

    if (reduceMotion) {
      setRotation(endRotation);
      setSceneScale(endScale);
      onComplete?.();
      return;
    }

    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / LAYOUT.travelDurationMs, 1);
      const nextRotation = interpolateRotation(startRotation, endRotation, progress);
      const nextScale = startScale + (endScale - startScale) * (1 - Math.pow(1 - progress, 3));

      setRotation(nextRotation);
      setSceneScale(nextScale);

      if (progress < 1) {
        animationFrameRef.current = window.requestAnimationFrame(step);
        return;
      }

      animationFrameRef.current = null;
      setRotation(endRotation);
      setSceneScale(endScale);
      onComplete?.();
    };

    animationFrameRef.current = window.requestAnimationFrame(step);
  };

  const returnToLanding = () => {
    setTravelTransition(null);
    setCompletedArcs([]);
    const startRotation = rotation;
    const startScale = sceneScale;
    const endRotation = alignRotationTarget(startRotation, INITIAL_ROTATION);

    animateRotationOnly({
      startRotation,
      endRotation,
      startScale,
      endScale: LAYOUT.heroScale,
      onComplete: () => {
        setMode("hero");
        setCurrentIndex(0);
      },
    });
  };

  const goToStopByIndex = (nextIndex: number) => {
    if (journeyStops.length === 0) {
      return;
    }
    if (nextIndex === currentIndex && mode === "chronology") {
      return;
    }

    const from = journeyStops[currentIndex];
    const to = journeyStops[nextIndex];
    if (!from || !to) {
      return;
    }
    const startRotation = rotation;
    const rawEndRotation =
      viewportSize.width > 0 && viewportSize.height > 0
        ? getRotationForStopFocus(to, viewportSize)
        : getRotationForStop(to);
    const endRotation = alignRotationTarget(startRotation, rawEndRotation);
    const travelFrame = getTravelFrame(from, to, startRotation, endRotation, viewportSize);

    if (animationFrameRef.current) {
      window.cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    // A prior leg's pending "clear arc" timeout would otherwise fire mid-travel
    // and wipe the new arc, so cancel it before starting another leg.
    if (travelClearTimeoutRef.current) {
      window.clearTimeout(travelClearTimeoutRef.current);
      travelClearTimeoutRef.current = null;
    }

    if (reduceMotion) {
      setCurrentIndex(nextIndex);
      setRotation(endRotation);
      setSceneScale(LAYOUT.journeyScale);
      setTravelTransition(null);
      recordLeg(from, to);
      return;
    }

    const startTime = performance.now();

    setTravelTransition({ from, to, progress: 0 });
    setSceneScale(travelFrame.scale);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / LAYOUT.travelDurationMs, 1);
      const nextRotation = interpolateRotation(startRotation, endRotation, progress, travelFrame.distance);
      const nextScale =
        LAYOUT.journeyScale -
        Math.sin(progress * Math.PI) * (LAYOUT.journeyScale - travelFrame.scale);

      setRotation(nextRotation);
      setSceneScale(nextScale);
      setTravelTransition({ from, to, progress });

      if (progress < 1) {
        animationFrameRef.current = window.requestAnimationFrame(step);
        return;
      }

      animationFrameRef.current = null;
      setCurrentIndex(nextIndex);
      setRotation(endRotation);
      setSceneScale(LAYOUT.journeyScale);
      setTravelTransition({ from, to, progress: 1 });
      recordLeg(from, to);
      travelClearTimeoutRef.current = window.setTimeout(() => {
        setTravelTransition(null);
        travelClearTimeoutRef.current = null;
      }, LAYOUT.travelPathHoldMs);
    };

    animationFrameRef.current = window.requestAnimationFrame(step);
  };

  const moveChronology = (direction: 1 | -1) => {
    if (journeyStops.length === 0) {
      return;
    }
    const nextIndex = (currentIndex + direction + journeyStops.length) % journeyStops.length;
    goToStopByIndex(nextIndex);
  };

  const handleStartJourney = () => {
    const first = journeyStops[0];
    if (!first) {
      return;
    }

    const startRotation = rotation;
    const startScale = sceneScale;
    const rawEndRotation =
      viewportSize.width > 0 && viewportSize.height > 0
        ? getRotationForStopFocus(first, viewportSize)
        : getRotationForStop(first);
    const endRotation = alignRotationTarget(startRotation, rawEndRotation);
    setTravelTransition(null);
    setCompletedArcs([]);

    animateRotationOnly({
      startRotation,
      endRotation,
      startScale,
      endScale: LAYOUT.journeyScale,
      onComplete: () => {
        setCurrentIndex(0);
        setMode("chronology");
      },
    });
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (mode === "chronology") {
        if (event.key === "ArrowRight") {
          moveChronology(1);
        } else if (event.key === "ArrowLeft") {
          moveChronology(-1);
        } else if (event.key === "Escape") {
          returnToLanding();
        }
      }

      if (mode === "hero" && (event.key === "Enter" || event.key === " ")) {
        const target = event.target as HTMLElement | null;
        if (target?.tagName === "BUTTON" || target?.tagName === "A") {
          return;
        }
        event.preventDefault();
        handleStartJourney();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, currentIndex, reduceMotion, journeyStops]);

  const beginDrag = (pointerId: number, clientX: number, clientY: number) => {
    dragState.current = {
      pointerId,
      x: clientX,
      y: clientY,
      moved: false,
    };
    setIsInteracting(true);
  };

  const updateDrag = (clientX: number, clientY: number) => {
    const previous = dragState.current;
    const deltaX = clientX - previous.x;
    const deltaY = clientY - previous.y;

    if (Math.abs(deltaX) + Math.abs(deltaY) > 2) {
      previous.moved = true;
    }

    dragState.current = {
      ...previous,
      x: clientX,
      y: clientY,
    };

    setRotation((current) => ({
      ...current,
      longitude: current.longitude + deltaX * 0.18,
      latitude: clampLatitude(current.latitude + deltaY * 0.12),
    }));
  };

  const endDrag = () => {
    dragState.current.pointerId = null;
    setIsInteracting(false);
  };

  return (
    <MotionConfig reducedMotion="user">
    <main className="relative min-h-screen overflow-hidden bg-canvas text-ink">
      {/* Soft "spotlight" pool behind the (transparent) globe canvas so the dark
          sphere reads against a framed glow rather than dissolving into the void. */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(115% 90% at 50% 44%, #131B29 0%, #0C111C 40%, #07090F 70%, #05070B 100%)",
        }}
        aria-hidden="true"
      />

      {/* Globe canvas */}
      <div className="absolute inset-0 z-10">
        <GlobeScene
          rotation={rotation}
          scale={sceneScale}
          reduceMotion={Boolean(reduceMotion)}
          mode={mode}
          isInteracting={isInteracting}
          travelTransition={travelTransition}
          completedArcs={completedArcs}
          journeyMarkers={journeyMarkers}
          activeMarkerId={activeMarkerId}
        />
      </div>

      {/* Drag-to-rotate overlay */}
      <div
        className="absolute inset-0 z-[15]"
        onPointerDown={(event) => {
          beginDrag(event.pointerId, event.clientX, event.clientY);
        }}
        onPointerMove={(event) => {
          if (dragState.current.pointerId !== event.pointerId) {
            return;
          }
          updateDrag(event.clientX, event.clientY);
        }}
        onPointerUp={(event) => {
          if (dragState.current.pointerId === event.pointerId) {
            endDrag();
          }
        }}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
        style={{
          touchAction: "none",
          cursor: isInteracting ? "grabbing" : "grab",
        }}
        aria-hidden="true"
      />

      <TopBar mode={mode} onHome={returnToLanding} />

      {/* Hero lockup */}
      <AnimatePresence>
        {mode === "hero" ? (
          <motion.div
            key="hero-lockup"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-6 px-6 pb-12 md:px-12 md:pb-16"
          >
            <div className="max-w-xl">
              <h1 className="font-serif text-[clamp(2.75rem,7vw,5.25rem)] font-normal leading-[0.95] tracking-[-0.02em] text-ink">
                Ian Kim
              </h1>
              <p className="mt-4 max-w-[44ch] text-[clamp(0.95rem,1.25vw,1.125rem)] leading-[1.55] text-muted">
                Applied &amp; computational mathematics at Caltech — a career traced, city by city, from
                Tampa to the future.
              </p>
              <button
                type="button"
                onClick={handleStartJourney}
                className="pointer-events-auto group mt-6 inline-flex items-center gap-2.5 text-sm font-medium text-ink"
              >
                <span className="link-underline">Begin the journey</span>
                <span aria-hidden="true" className="text-accent transition-transform group-hover:translate-x-1">
                  →
                </span>
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Chronology rail */}
      <ChronologyRail
        stops={journeyStops}
        currentIndex={currentIndex}
        onSelect={goToStopByIndex}
        visible={mode === "chronology"}
      />

      {/* Journey card */}
      <AnimatePresence mode="wait">
        {currentStop && mode === "chronology" && !travelTransition ? (
          <JourneyCard
            key={currentStop.id}
            stop={currentStop}
            index={currentIndex}
            total={journeyStops.length}
            onNext={() => moveChronology(1)}
            onPrevious={() => moveChronology(-1)}
            onExit={returnToLanding}
          />
        ) : null}
      </AnimatePresence>
    </main>
    </MotionConfig>
  );
}
