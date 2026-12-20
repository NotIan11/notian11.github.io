"use client";

import { withBase } from "@/lib/base-path";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, PerspectiveCamera, Stars, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { latLngToVector } from "@/lib/geo";
import { JourneyStop } from "@/types/content";

const GLOBE_RADIUS = 1.28;
const BASE_RADIUS = GLOBE_RADIUS - 0.012;
const MARKER_RADIUS = GLOBE_RADIUS + 0.014;

// Land classification + dot sampling.
const LAND_LAT_LIMIT = 76; // drops polar ice/cloud crowding; nearest real stop is Boston (42°N)
const LAND_LUMINANCE_MAX = 0.5; // specular map: water is bright (~1), land/ice is dark (~0)
const DOT_LAT_STEP = 1.0;
const DOT_LNG_BASE_STEP = 1.0;

const DOT_COLOR = "#DCE3EC";
const ACCENT = "#5B9BFF";
const MARKER_IDLE = "#6A7382";
const ATMOSPHERE_COLOR = "#3568B0";

type GeoPoint = { latitude: number; longitude: number };

type ArcLeg = {
  id: string;
  from: GeoPoint;
  to: GeoPoint;
};

type JourneyMarker = {
  id: string;
  latitude: number;
  longitude: number;
};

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

type GlobeSceneProps = {
  rotation: RotationTarget;
  scale: number;
  reduceMotion: boolean;
  mode: "hero" | "chronology";
  isInteracting: boolean;
  travelTransition: TravelTransition | null;
  completedArcs: ArcLeg[];
  journeyMarkers: JourneyMarker[];
  activeMarkerId: string | null;
};

const atmosphereVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-worldPos.xyz);
    gl_Position = projectionMatrix * worldPos;
  }
`;

const atmosphereFragmentShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  uniform vec3 uGlowColor;
  uniform float uPower;
  uniform float uIntensity;

  void main() {
    float facing = max(dot(vNormal, vViewDir), 0.0);
    float fresnel = pow(1.0 - facing, uPower);
    // Premultiply: the renderer uses premultipliedAlpha, so additive blending is
    // blendFunc(ONE, ONE). Folding the fresnel/intensity into RGB (not just alpha)
    // is what makes the rim a graded falloff instead of a flat cobalt wash.
    float alpha = fresnel * uIntensity;
    gl_FragColor = vec4(uGlowColor * alpha, alpha);
  }
`;

/**
 * Sample the specular water-mask into an equal-area land point cloud.
 * Water is bright and land/ice is dark, so `luminance < 0.5` cleanly selects
 * landmass while rejecting the bright polar ice caps and cloud bands that the
 * old colour-based heuristic mistook for land.
 */
function buildLandDotPositions(image: CanvasImageSource): Float32Array {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    return new Float32Array();
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const positions: number[] = [];

  const sampleLuminance = (u: number, v: number) => {
    const px = Math.min(canvas.width - 1, Math.max(0, Math.round(u * (canvas.width - 1))));
    const py = Math.min(canvas.height - 1, Math.max(0, Math.round(v * (canvas.height - 1))));
    const index = (py * canvas.width + px) * 4;
    return (data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722) / 255;
  };

  for (let latitude = -LAND_LAT_LIMIT; latitude <= LAND_LAT_LIMIT; latitude += DOT_LAT_STEP) {
    const lngStep = DOT_LNG_BASE_STEP / Math.max(Math.cos((latitude * Math.PI) / 180), 0.2);
    for (let longitude = -180; longitude < 180; longitude += lngStep) {
      const u = (longitude + 180) / 360;
      const v = (90 - latitude) / 180;

      if (sampleLuminance(u, v) >= LAND_LUMINANCE_MAX) {
        continue;
      }

      const { x, y, z } = latLngToVector(latitude, longitude, GLOBE_RADIUS);
      positions.push(x, y, z);
    }
  }

  return new Float32Array(positions);
}

/** Soft round sprite so each point renders as a circle, not a GL square. */
function createDiscTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");

  if (context) {
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.5, "rgba(255,255,255,1)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function normalizeVector(vector: { x: number; y: number; z: number }) {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1;
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length };
}

function sphericalInterpolate(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  progress: number,
) {
  const start = normalizeVector(from);
  const end = normalizeVector(to);
  const dotProduct = Math.max(-1, Math.min(1, start.x * end.x + start.y * end.y + start.z * end.z));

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

function buildArcPoints(
  from: GeoPoint,
  to: GeoPoint,
  progress: number,
  segments = 220,
): [number, number, number][] {
  const clampedProgress = Math.max(0, Math.min(progress, 1));
  const startVector = latLngToVector(from.latitude, from.longitude, MARKER_RADIUS);
  const endVector = latLngToVector(to.latitude, to.longitude, MARKER_RADIUS);
  const sampleCount = Math.max(2, Math.ceil(segments * clampedProgress) + 1);
  const points: [number, number, number][] = [];

  for (let index = 0; index < sampleCount; index += 1) {
    const t = sampleCount === 1 ? 0 : (clampedProgress * index) / (sampleCount - 1);
    const surfaceVector = sphericalInterpolate(startVector, endVector, t);
    const arcRadius = MARKER_RADIUS + Math.sin(t * Math.PI) * 0.26;
    points.push([
      surfaceVector.x * arcRadius,
      surfaceVector.y * arcRadius,
      surfaceVector.z * arcRadius,
    ]);
  }

  return points;
}

function JourneyMarkerPip({
  marker,
  isActive,
  reduceMotion,
}: {
  marker: JourneyMarker;
  isActive: boolean;
  reduceMotion: boolean;
}) {
  const coreRef = useRef<THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>>(null);
  const ringRef = useRef<THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>(null);
  const pingStart = useRef<number | null>(null);

  const position = useMemo(() => {
    const v = latLngToVector(marker.latitude, marker.longitude, MARKER_RADIUS);
    return new THREE.Vector3(v.x, v.y, v.z);
  }, [marker.latitude, marker.longitude]);

  const orientation = useMemo(() => {
    const target = position.clone().normalize();
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), target);
    return quaternion;
  }, [position]);

  // Trigger a single radar ping when this marker becomes the active one.
  useEffect(() => {
    if (isActive && !reduceMotion) {
      pingStart.current = -1; // armed; stamped with clock time on the next frame
    } else {
      pingStart.current = null;
    }
  }, [isActive, reduceMotion]);

  useFrame((state, delta) => {
    const core = coreRef.current;
    const ring = ringRef.current;
    if (!core || !ring) {
      return;
    }

    const targetScale = isActive ? 1 : 0.78;
    core.scale.setScalar(THREE.MathUtils.damp(core.scale.x, targetScale, 8, delta));

    if (pingStart.current === -1) {
      pingStart.current = state.clock.elapsedTime;
    }

    if (pingStart.current !== null && pingStart.current >= 0) {
      const elapsed = state.clock.elapsedTime - pingStart.current;
      const duration = 1.6;
      if (elapsed <= duration) {
        const t = elapsed / duration;
        ring.scale.setScalar(1 + t * 2.6);
        ring.material.opacity = 0.55 * (1 - t);
      } else {
        ring.material.opacity = 0;
        pingStart.current = null;
      }
    } else {
      ring.material.opacity = THREE.MathUtils.damp(ring.material.opacity, 0, 8, delta);
    }
  });

  return (
    <group position={position} quaternion={orientation}>
      <mesh ref={coreRef}>
        <sphereGeometry args={[isActive ? 0.016 : 0.012, 16, 16]} />
        <meshBasicMaterial
          color={isActive ? ACCENT : MARKER_IDLE}
          transparent
          opacity={isActive ? 1 : 0.55}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ringRef} position={[0, 0, 0.001]}>
        <ringGeometry args={[0.03, 0.04, 56]} />
        <meshBasicMaterial
          color={ACCENT}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function AtmosphereGlow() {
  const uniforms = useMemo(
    () => ({
      uGlowColor: { value: new THREE.Color(ATMOSPHERE_COLOR) },
      uPower: { value: 3.4 },
      uIntensity: { value: 0.9 },
    }),
    [],
  );

  return (
    <mesh>
      <sphereGeometry args={[GLOBE_RADIUS * 1.06, 96, 96]} />
      <shaderMaterial
        vertexShader={atmosphereVertexShader}
        fragmentShader={atmosphereFragmentShader}
        uniforms={uniforms}
        transparent
        side={THREE.BackSide}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

function GlobeMesh({
  rotation,
  scale,
  reduceMotion,
  mode,
  isInteracting,
  travelTransition,
  completedArcs,
  journeyMarkers,
  activeMarkerId,
}: GlobeSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const specularTexture = useTexture(withBase("/textures/earth_specular_2048.jpg"));
  const geometryRef = useRef<THREE.BufferGeometry | null>(null);

  const discTexture = useMemo(() => {
    if (typeof document === "undefined") {
      return null;
    }
    return createDiscTexture();
  }, []);

  const landPositions = useMemo(() => {
    if (typeof document === "undefined" || !specularTexture.image) {
      return null;
    }
    return buildLandDotPositions(specularTexture.image as CanvasImageSource);
  }, [specularTexture.image]);

  const landGeometry = useMemo(() => {
    if (!landPositions) {
      return null;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(landPositions, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }, [landPositions]);

  useEffect(() => {
    const previous = geometryRef.current;
    geometryRef.current = landGeometry;
    return () => {
      previous?.dispose();
    };
  }, [landGeometry]);

  useEffect(() => () => discTexture?.dispose(), [discTexture]);

  const activeArcPoints = useMemo(() => {
    if (!travelTransition) {
      return [];
    }
    return buildArcPoints(travelTransition.from, travelTransition.to, travelTransition.progress);
  }, [travelTransition]);

  const cometHead = activeArcPoints.length >= 2 ? activeArcPoints[activeArcPoints.length - 1] : null;

  const persistentArcs = useMemo(
    () => completedArcs.map((leg) => ({ id: leg.id, points: buildArcPoints(leg.from, leg.to, 1) })),
    [completedArcs],
  );

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) {
      return;
    }

    const targetX = THREE.MathUtils.degToRad(rotation.latitude);
    const targetY = THREE.MathUtils.degToRad(-(rotation.longitude + 90));
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetX, 4.2, delta);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetY, 4.2, delta);
    group.scale.setScalar(THREE.MathUtils.damp(group.scale.x, scale, 4.5, delta));

    if (!reduceMotion && mode === "hero" && !isInteracting) {
      group.rotation.y += delta * 0.03;
    }
  });

  return (
    <>
      <group ref={groupRef}>
        {/* Opaque base sphere: gives a crisp silhouette and occludes back-facing dots.
            Lifted off near-black to a cool slate-navy with a low same-hue emissive
            floor, so the single key light rakes a quiet terminator across it and the
            unlit limb never collapses into the background void. */}
        <mesh>
          <sphereGeometry args={[BASE_RADIUS, 96, 96]} />
          <meshStandardMaterial
            color="#101B30"
            roughness={0.94}
            metalness={0}
            emissive="#0A1322"
            emissiveIntensity={0.5}
          />
        </mesh>

        {landGeometry ? (
          <points geometry={landGeometry}>
            <pointsMaterial
              color={DOT_COLOR}
              size={0.02}
              sizeAttenuation
              alphaMap={discTexture ?? undefined}
              transparent
              opacity={0.96}
              alphaTest={0.04}
              depthWrite={false}
              blending={THREE.NormalBlending}
            />
          </points>
        ) : null}

        {journeyMarkers.map((marker) => (
          <JourneyMarkerPip
            key={marker.id}
            marker={marker}
            isActive={activeMarkerId === marker.id}
            reduceMotion={reduceMotion}
          />
        ))}

        {/* Persistent route: each completed leg stays etched as a faint thread. */}
        {persistentArcs.map((arc) =>
          arc.points.length >= 2 ? (
            <Line key={arc.id} points={arc.points} color={ACCENT} lineWidth={1.1} transparent opacity={0.22} />
          ) : null,
        )}

        {/* Active leg: draws progressively with a comet head. */}
        {activeArcPoints.length >= 2 ? (
          <>
            <Line points={activeArcPoints} color={ACCENT} lineWidth={1.6} transparent opacity={0.9} />
            {cometHead ? (
              <mesh position={cometHead}>
                <sphereGeometry args={[0.012, 14, 14]} />
                <meshBasicMaterial color="#EAF2FF" transparent opacity={0.95} depthWrite={false} />
              </mesh>
            ) : null}
          </>
        ) : null}

        {/* Inside the group so the rim scales with the globe rather than floating free. */}
        <AtmosphereGlow />
      </group>
    </>
  );
}

function CameraRig({ distance }: { distance: number }) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);

  useFrame((_, delta) => {
    const camera = cameraRef.current;
    if (!camera) {
      return;
    }
    camera.position.z = THREE.MathUtils.damp(camera.position.z, distance, 4.8, delta);
  });

  return <PerspectiveCamera ref={cameraRef} makeDefault position={[0, 0, distance]} fov={22} />;
}

export function GlobeScene(props: GlobeSceneProps) {
  return (
    <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
      {/* No in-scene background color: the canvas clears transparent so the page's
          radial "spotlight" pool shows through behind the globe. */}
      <ambientLight intensity={0.34} color="#9FB6D8" />
      <directionalLight position={[4, 3, 4]} intensity={0.85} color="#F4F8FF" />
      <Stars
        radius={90}
        depth={28}
        count={props.reduceMotion ? 300 : 420}
        factor={1.6}
        saturation={0}
        fade
        speed={0}
      />
      <CameraRig distance={props.rotation.distance} />
      <Suspense fallback={null}>
        <GlobeMesh {...props} />
      </Suspense>
    </Canvas>
  );
}
