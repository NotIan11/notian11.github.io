"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import clsx from "clsx";
import * as THREE from "three";
import { events } from "@/data/events";
import { getJourneyStops } from "@/lib/events";
import { clampLatitude, latLngToVector, wrapLongitude } from "@/lib/geo";
import { EventItem, JourneyStop } from "@/types/content";
import { GlobeScene } from "@/components/home/scene/globe-scene";

type ExperienceMode = "hero" | "chronology" | "contact";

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

type TravelFrame = {
  distance: number;
  scale: number;
};

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

const LAYOUT = {
  heroScale: 0.78,
  journeyScale: 1.02,
  travelScale: 0.94,
  contactScale: 0.72,
  heroDistance: 6.4,
  stopDistance: 3.55,
  travelDistance: 4.45,
  projectionRadiusRatio: 0.78,
  travelDurationMs: 1280,
  travelPathHoldMs: 180,
  satelliteOrbitSpeed: 0.0018,
} as const;

const JOURNEY_CARD_LAYOUT = {
  desktopBreakpoint: 768,
  largeDesktopBreakpoint: 1024,
  desktopRightInset: 32,
  mediumMaxWidthRem: 48,
  mediumWidthRatio: 0.52,
  largeMaxWidthRem: 54,
  largeWidthRatio: 0.5,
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
  latitude: 18,
  longitude: -112,
  distance: LAYOUT.heroDistance,
};

const CONTACT_LINKS = [
  { label: "Email", value: "iankim@caltech.edu", href: "mailto:iankim@caltech.edu" },
  { label: "LinkedIn", value: "linkedin.com/in/ian-kim", href: "https://www.linkedin.com/in/ian-kim-891188306/" },
  { label: "GitHub", value: "github.com/iankim", href: "https://github.com/NotIan11" },
  { label: "Resume / CV", value: "Coming soon", href: "#" },
];

function formatDateRange(item: { startDate: string; endDate?: string; present?: boolean }) {
  const start = new Date(item.startDate).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  if (item.present) {
    return `${start} - Present`;
  }

  if (!item.endDate) {
    return start;
  }

  const end = new Date(item.endDate).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  return `${start} - ${end}`;
}

function formatCoordinate(value: number, positive: string, negative: string) {
  const direction = value >= 0 ? positive : negative;
  return `${Math.abs(value).toFixed(4)}° ${direction}`;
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
  const width =
    viewportWidth >= JOURNEY_CARD_LAYOUT.largeDesktopBreakpoint
      ? Math.min(JOURNEY_CARD_LAYOUT.largeMaxWidthRem * rem, viewportWidth * JOURNEY_CARD_LAYOUT.largeWidthRatio)
      : Math.min(
          JOURNEY_CARD_LAYOUT.mediumMaxWidthRem * rem,
          viewportWidth * JOURNEY_CARD_LAYOUT.mediumWidthRatio,
        );

  return viewportWidth - JOURNEY_CARD_LAYOUT.desktopRightInset - width;
}

function getProjectedPointForRotation(
  latitude: number,
  longitude: number,
  rotationLatitude: number,
  rotationLongitude: number,
  distance: number,
  scale: number,
  size: { width: number; height: number },
) {
  const projectionRadius =
    Math.min(size.width, size.height) *
    ((LAYOUT.projectionRadiusRatio * scale) / Math.max(distance, 0.001));
  const vector = latLngToVector(latitude, longitude, 1);
  const yaw = (-(rotationLongitude + 90) * Math.PI) / 180;
  const pitch = (rotationLatitude * Math.PI) / 180;

  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);

  const x1 = vector.x * cosYaw + vector.z * sinYaw;
  const z1 = -vector.x * sinYaw + vector.z * cosYaw;
  const y1 = vector.y;
  const y2 = y1 * cosPitch - z1 * sinPitch;
  const z2 = y1 * sinPitch + z1 * cosPitch;

  return {
    x: size.width / 2 + x1 * projectionRadius,
    y: size.height / 2 - y2 * projectionRadius,
    visible: z2 > -0.16,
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

    solvedLongitude -= error / derivative;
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
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-x-4 bottom-4 z-40 flex max-h-[calc(100vh-1.5rem)] flex-col overflow-hidden rounded-[2rem] border border-white/12 bg-black/55 shadow-card backdrop-blur-xl md:inset-x-auto md:bottom-8 md:right-8 md:w-[min(48rem,52vw)] md:max-h-[calc(100vh-4rem)] lg:w-[min(54rem,50vw)]"
    >
      <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-7 md:py-6">
        <div className="flex min-w-0 items-start gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
            <Image
              src={stop.institutionLogo}
              alt={stop.title}
              fill
              className="object-cover"
              sizes="64px"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[0.66rem] uppercase tracking-[0.28em] text-white/42">
              Journey Stop {index + 1} / {total}
            </div>
            <h2 className="mt-2 text-3xl font-semibold text-white md:text-4xl">{stop.title}</h2>
            <p className="mt-2 text-sm uppercase tracking-[0.2em] text-white/55">{stop.locationName}</p>
            <p className="mt-2 text-sm text-white/64">{formatDateRange(stop)}</p>
            <p className="mt-1 text-xs uppercase tracking-[0.18em] text-white/42">
              {formatCoordinate(stop.latitude, "N", "S")} · {formatCoordinate(stop.longitude, "E", "W")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="shrink-0 rounded-full border border-white/12 px-3 py-2 text-[0.62rem] uppercase tracking-[0.22em] text-white/70 transition hover:border-white/24 hover:text-white"
        >
          Back
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 md:px-7 md:py-6">
        <div>
          <div className="text-[0.66rem] uppercase tracking-[0.28em] text-white/42">Overview</div>
          <p className="mt-3 text-base leading-8 text-white/74 md:text-lg">{stop.summary}</p>
        </div>

        <div className="space-y-4">
          {stop.items.map((item) => (
            <section
              key={item.id}
              className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-4 md:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[0.62rem] uppercase tracking-[0.24em] text-white/42">
                    {item.category}
                  </div>
                  <h3 className="mt-2 text-xl font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-sm text-white/60">{item.subtitle}</p>
                </div>
                <div className="text-right text-sm text-white/55">{formatDateRange(item)}</div>
              </div>

              <p className="mt-4 text-sm leading-7 text-white/72 md:text-base">{item.description}</p>

              {item.achievements?.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {item.achievements.map((achievement) => (
                    <span
                      key={achievement}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs tracking-[0.16em] text-white/72"
                    >
                      {achievement}
                    </span>
                  ))}
                </div>
              ) : null}

              {item.externalLink ? (
                <a
                  href={item.externalLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/80"
                >
                  Visit link
                  <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </section>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 border-t border-white/10 pt-2">
          <button
            type="button"
            onClick={onPrevious}
            className="rounded-full border border-white/12 px-4 py-3 text-xs uppercase tracking-[0.22em] text-white/78 transition hover:border-white/24"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={onNext}
            className="rounded-full border border-white/12 bg-white/8 px-4 py-3 text-xs uppercase tracking-[0.22em] text-white transition hover:border-white/24"
          >
            Next
          </button>
        </div>
      </div>
    </motion.aside>
  );
}

function ContactPanel({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [canScroll, setCanScroll] = useState(false);
  const [atBottom, setAtBottom] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const syncScrollState = () => {
    const node = scrollRef.current;
    if (!node) {
      return;
    }

    const nextCanScroll = node.scrollHeight - node.clientHeight > 12;
    const nextAtBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 12;
    setCanScroll(nextCanScroll);
    setAtBottom(nextAtBottom);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("ian@example.com");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  useEffect(() => {
    syncScrollState();
    window.addEventListener("resize", syncScrollState);
    return () => window.removeEventListener("resize", syncScrollState);
  }, []);

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 18 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-x-4 bottom-5 z-40 rounded-[2rem] border border-white/12 bg-black/55 px-5 py-5 shadow-card backdrop-blur-xl md:inset-x-auto md:right-8 md:top-1/2 md:w-[min(26rem,34vw)] md:-translate-y-1/2 md:px-6 md:py-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-[0.68rem] uppercase tracking-[0.36em] text-white/45">
            Contact Channel
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-[0.04em] text-white">
            Reach Ian
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-white/12 px-3 py-2 text-xs uppercase tracking-[0.24em] text-white/70 transition hover:border-white/25"
        >
          Close
        </button>
      </div>

      <div
        ref={scrollRef}
        onScroll={syncScrollState}
        className="relative mt-5 max-h-[min(18rem,42vh)] space-y-6 overflow-y-auto pr-2"
      >
        <p className="max-w-xl text-[0.98rem] leading-7 text-white/72">
          Placeholder contact message. This panel is ready for a more personal note, collaboration
          invite, or recruiter-facing call to action once real content is added.
        </p>

        <div className="grid gap-3">
          {CONTACT_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target={link.href.startsWith("http") ? "_blank" : undefined}
              rel={link.href.startsWith("http") ? "noreferrer" : undefined}
              className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-4 transition hover:border-white/20 hover:bg-white/7"
            >
              <span className="text-sm uppercase tracking-[0.24em] text-white/45">{link.label}</span>
              <span className="text-sm text-white/82">{link.value}</span>
            </a>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="rounded-full border border-white/14 px-4 py-3 text-xs uppercase tracking-[0.3em] text-white/72 transition hover:border-white/24"
        >
          {copied ? "Email copied" : "Copy Email"}
        </button>
      </div>

      <AnimatePresence>
        {canScroll && !atBottom ? (
          <motion.button
            type="button"
            onClick={() =>
              scrollRef.current?.scrollBy({
                top: 180,
                behavior: "smooth",
              })
            }
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full border border-white/14 bg-black/70 px-3 py-2 text-[0.62rem] uppercase tracking-[0.22em] text-white/72 backdrop-blur-md transition hover:border-white/24"
          >
            Scroll
          </motion.button>
        ) : null}
      </AnimatePresence>
    </motion.section>
  );
}

export function PersonalWebsiteExperience() {
  const reduceMotion = useReducedMotion();
  const viewportSize = useViewportSize();
  const journeyStops = useMemo(() => getJourneyStops(), []);
  const [mode, setMode] = useState<ExperienceMode>("hero");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [rotation, setRotation] = useState<RotationTarget>(INITIAL_ROTATION);
  const [sceneScale, setSceneScale] = useState<number>(LAYOUT.heroScale);
  const [travelTransition, setTravelTransition] = useState<TravelTransition | null>(null);
  const [satelliteAngle, setSatelliteAngle] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);
  const [returnMode, setReturnMode] = useState<Exclude<ExperienceMode, "contact">>("hero");
  const animationFrameRef = useRef<number | null>(null);
  const travelClearTimeoutRef = useRef<number | null>(null);
  const dragState = useRef<{ pointerId: number | null; x: number; y: number }>({
    pointerId: null,
    x: 0,
    y: 0,
  });

  const currentStop = mode === "chronology" ? journeyStops[currentIndex] ?? null : null;
  const activeEventForScene = currentStop
    ? ({
        ...currentStop.items[0],
        latitude: currentStop.latitude,
        longitude: currentStop.longitude,
      } satisfies EventItem)
    : null;

  useEffect(() => {
    if (mode === "contact") {
      return;
    }

    let frame = 0;
    let animationFrame = 0;

    const tick = () => {
      frame += reduceMotion ? LAYOUT.satelliteOrbitSpeed * 0.6 : LAYOUT.satelliteOrbitSpeed;
      setSatelliteAngle(frame);
      animationFrame = window.requestAnimationFrame(tick);
    };

    animationFrame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [mode, reduceMotion]);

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

  const moveChronology = (direction: 1 | -1) => {
    if (journeyStops.length === 0) {
      return;
    }

    const nextIndex = (currentIndex + direction + journeyStops.length) % journeyStops.length;
    const from = journeyStops[currentIndex];
    const to = journeyStops[nextIndex];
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

    if (reduceMotion) {
      setCurrentIndex(nextIndex);
      setRotation(endRotation);
      setSceneScale(LAYOUT.journeyScale);
      setTravelTransition(null);
      return;
    }

    const startTime = performance.now();

    setTravelTransition({
      from,
      to,
      progress: 0,
    });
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
      setTravelTransition({
        from,
        to,
        progress,
      });

      if (progress < 1) {
        animationFrameRef.current = window.requestAnimationFrame(step);
        return;
      }

      animationFrameRef.current = null;
      setCurrentIndex(nextIndex);
      setRotation(endRotation);
      setSceneScale(LAYOUT.journeyScale);
      setTravelTransition({
        from,
        to,
        progress: 1,
      });
      travelClearTimeoutRef.current = window.setTimeout(() => {
        setTravelTransition(null);
        travelClearTimeoutRef.current = null;
      }, LAYOUT.travelPathHoldMs);
    };

    animationFrameRef.current = window.requestAnimationFrame(step);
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

      if (mode === "contact" && event.key === "Escape") {
        setMode(returnMode);
        setSceneScale(returnMode === "chronology" ? LAYOUT.journeyScale : LAYOUT.heroScale);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mode, currentIndex, reduceMotion, returnMode, journeyStops]);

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

  const beginDrag = (pointerId: number, clientX: number, clientY: number) => {
    dragState.current = {
      pointerId,
      x: clientX,
      y: clientY,
    };
    setIsInteracting(true);
  };

  const updateDrag = (clientX: number, clientY: number) => {
    const previous = dragState.current;
    const deltaX = clientX - previous.x;
    const deltaY = clientY - previous.y;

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

  const satelliteJourneyProgress = clamp01(
    (sceneScale - LAYOUT.heroScale) / (LAYOUT.journeyScale - LAYOUT.heroScale),
  );

  const satellitePosition = useMemo(() => {
    const orbitX = viewportSize.width >= 900 ? viewportSize.width * 0.12 : viewportSize.width * 0.19;
    const orbitY = viewportSize.width >= 900 ? viewportSize.height * 0.1 : viewportSize.height * 0.11;
    const baseX = Math.cos(satelliteAngle) * orbitX;
    const baseY = Math.sin(satelliteAngle) * orbitY - viewportSize.height * 0.01;
    const distance = Math.hypot(baseX, baseY) || 1;
    const directionX = baseX / distance;
    const directionY = baseY / distance;
    const radialExpansion = 1 + satelliteJourneyProgress * 0.95;
    const offscreenPush = Math.max(viewportSize.width, viewportSize.height) * 0.36 * satelliteJourneyProgress;

    return {
      left:
        viewportSize.width / 2 +
        baseX * radialExpansion +
        directionX * offscreenPush,
      top:
        viewportSize.height / 2 +
        baseY * radialExpansion +
        directionY * offscreenPush,
    };
  }, [satelliteAngle, satelliteJourneyProgress, viewportSize.height, viewportSize.width]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-canvas text-ink">
      <div className="absolute inset-0 bg-grain opacity-70" />
      <div className="mask-fade-bottom pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.06),transparent_0_32%),radial-gradient(circle_at_80%_10%,rgba(255,255,255,0.05),transparent_0_26%),radial-gradient(circle_at_50%_80%,rgba(255,255,255,0.05),transparent_0_28%)] opacity-90" />

      <motion.div
        animate={{
          opacity: mode === "contact" ? 0.16 : 1,
          scale: mode === "contact" ? 0.94 : 1,
        }}
        className="absolute inset-x-0 top-[7vh] z-0 text-center"
      >
        <p className="select-none px-4 text-[min(20vw,12rem)] font-black uppercase leading-[0.82] tracking-[-0.08em] text-white transition duration-700 md:px-10">
          Ian Kim
        </p>
      </motion.div>

      <div className="absolute inset-0 z-10">
        <GlobeScene
          rotation={rotation}
          scale={sceneScale}
          reduceMotion={Boolean(reduceMotion)}
          activeEvent={activeEventForScene}
          mode={mode}
          isInteracting={isInteracting}
          travelTransition={travelTransition}
        />
      </div>

      <div
        className="absolute inset-0 z-[15]"
        onPointerDown={(event) => {
          if (mode === "contact") {
            return;
          }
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
        style={{ touchAction: "none" }}
        aria-hidden="true"
      />

      <AnimatePresence>
        {mode !== "contact" ? (
          <motion.button
            key="contact-satellite"
            type="button"
            onClick={() => {
              setReturnMode(mode);
              setMode("contact");
              setSceneScale(LAYOUT.contactScale);
            }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{
              opacity: 1 - satelliteJourneyProgress,
              scale: 1 - satelliteJourneyProgress * 0.22,
              x: satellitePosition.left - viewportSize.width / 2,
              y: satellitePosition.top - viewportSize.height / 2,
            }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{
              opacity: { duration: 0.32 },
              scale: { duration: 0.32 },
              x: { duration: 0.16, ease: "linear" },
              y: { duration: 0.16, ease: "linear" },
            }}
            className={clsx(
              "absolute left-1/2 top-1/2 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-black/60 shadow-[0_0_30px_rgba(255,255,255,0.15)] backdrop-blur-sm",
              satelliteJourneyProgress > 0.88 && "pointer-events-none",
            )}
            aria-label="Open contact mode"
          >
            <span className="absolute inset-0 rounded-full border border-white/20 animate-pulseHalo" />
            <span className="relative h-4 w-4 rounded-full bg-white/90" />
            <span
              className="absolute left-14 whitespace-nowrap text-[0.68rem] uppercase tracking-[0.28em] text-white/72"
              style={{ opacity: Math.max(0, 1 - satelliteJourneyProgress * 1.35) }}
            >
              Contact Me
            </span>
          </motion.button>
        ) : null}
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-4 px-4 pb-5 pt-24 md:px-8 md:pb-8">
        <div className="pointer-events-auto flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="mt-3 max-w-3xl text-3xl font-semibold leading-tight text-white md:text-5xl">
              Ian Kim&apos;s career, as seen from space.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60 md:text-base">
              Start one guided journey and move stop by stop across the places that shaped the story.
            </p>
          </div>

          {mode === "hero" ? (
            <button
              type="button"
              onClick={handleStartJourney}
              className="rounded-full border border-white/12 bg-white/8 px-5 py-3 text-xs uppercase tracking-[0.24em] text-white/82 transition hover:border-white/22 hover:bg-white/10"
            >
              See Ian&apos;s Journey
            </button>
          ) : null}
        </div>
      </div>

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

      <AnimatePresence>{mode === "contact" ? <ContactPanel onClose={() => {
        setMode(returnMode);
        setSceneScale(returnMode === "chronology" ? LAYOUT.journeyScale : LAYOUT.heroScale);
      }} /> : null}</AnimatePresence>

      <AnimatePresence>
        {mode === "contact" ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.84 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute left-1/2 top-[32%] z-30 flex h-36 w-36 -translate-x-1/2 items-center justify-center md:left-[38%] md:top-1/2 md:h-44 md:w-44 md:-translate-y-1/2"
          >
            <div className="absolute inset-0 rounded-full border border-white/10 bg-[radial-gradient(circle_at_35%_35%,rgba(255,255,255,0.45),rgba(255,255,255,0.04)_55%,transparent_75%)] shadow-[0_0_80px_rgba(255,255,255,0.12)]" />
            <div className="absolute h-28 w-28 rounded-full border border-white/15 md:h-36 md:w-36" />
            <div className="absolute h-4 w-24 rounded-full border border-white/20 md:w-32" />
            <div className="absolute h-24 w-4 rounded-full border border-white/20 md:h-32" />
            <div className="h-7 w-7 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,0.7)]" />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-between px-4 pt-4 text-[0.68rem] uppercase tracking-[0.24em] text-white/35 md:px-8 md:pt-8">
        <span>Desktop-first interactive prototype</span>
        <span>{events.length} story nodes loaded</span>
      </div>
    </main>
  );
}
