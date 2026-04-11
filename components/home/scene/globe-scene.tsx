"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, PerspectiveCamera, Stars, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { latLngToVector } from "@/lib/geo";
import { EventItem, JourneyStop } from "@/types/content";

const GLOBE_RADIUS = 1.28;
const ATMOSPHERE_RADIUS = 1.42;
const MARKER_RADIUS = GLOBE_RADIUS + 0.12;
const LAND_DOT_STEP = 0.85;
const OCEAN_DOT_STEP = 2.4;

type RotationTarget = {
  latitude: number;
  longitude: number;
  distance: number;
};

type GlobeSceneProps = {
  rotation: RotationTarget;
  scale: number;
  reduceMotion: boolean;
  activeEvent: EventItem | null;
  mode: "hero" | "chronology" | "contact";
  isInteracting: boolean;
  travelTransition: {
    from: JourneyStop;
    to: JourneyStop;
    progress: number;
  } | null;
};

type DotCloud = {
  positions: Float32Array;
  colors: Float32Array;
};

type GlobePointCloud = {
  land: DotCloud;
  edges: DotCloud;
  ocean: DotCloud;
};

function buildEarthDotCloud(image: CanvasImageSource): GlobePointCloud {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext("2d");

  if (!context) {
    return {
      land: {
        positions: new Float32Array(),
        colors: new Float32Array(),
      },
      edges: {
        positions: new Float32Array(),
        colors: new Float32Array(),
      },
      ocean: {
        positions: new Float32Array(),
        colors: new Float32Array(),
      },
    };
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const landPositions: number[] = [];
  const landColors: number[] = [];
  const edgePositions: number[] = [];
  const edgeColors: number[] = [];
  const oceanPositions: number[] = [];
  const oceanColors: number[] = [];

  const getPixelData = (u: number, v: number) => {
    const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(u * (canvas.width - 1))));
    const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(v * (canvas.height - 1))));
    const index = (py * canvas.width + px) * 4;
    const red = pixels[index] / 255;
    const green = pixels[index + 1] / 255;
    const blue = pixels[index + 2] / 255;
    const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
    const warmth = red * 0.55 + green * 0.45;
    const oceanBias = blue - warmth;
    const saturationSpread = Math.max(red, green, blue) - Math.min(red, green, blue);
    const landSignal = warmth - blue + saturationSpread * 0.65 + luminance * 0.28;
    const isLand =
      oceanBias < 0.085 &&
      (luminance > 0.18 || saturationSpread > 0.03 || warmth > 0.24 || landSignal > 0.06);

    return {
      red,
      green,
      blue,
      luminance,
      warmth,
      oceanBias,
      saturationSpread,
      landSignal,
      isLand,
    };
  };

  for (let latitude = -88; latitude <= 88; latitude += LAND_DOT_STEP) {
    for (let longitude = -180; longitude < 180; longitude += LAND_DOT_STEP) {
      const u = (longitude + 180) / 360;
      const v = (90 - latitude) / 180;
      const sample = getPixelData(u, v);

      if (!sample.isLand) {
        continue;
      }

      const neighbors = [
        getPixelData(u + 0.0025, v),
        getPixelData(u - 0.0025, v),
        getPixelData(u, v + 0.0025),
        getPixelData(u, v - 0.0025),
      ];
      const edgeFactor = neighbors.filter((neighbor) => !neighbor.isLand).length / neighbors.length;

      const brightness = THREE.MathUtils.clamp(
        0.42 + sample.luminance * 0.82 + sample.saturationSpread * 0.2 + edgeFactor * 0.12,
        0.4,
        0.98,
      );
      const radialOffset = brightness * 0.024 + edgeFactor * 0.01;
      const { x, y, z } = latLngToVector(latitude, longitude, GLOBE_RADIUS + radialOffset);

      landPositions.push(x, y, z);
      landColors.push(brightness, brightness, brightness);

      if (edgeFactor > 0.24) {
        const outlineBrightness = THREE.MathUtils.clamp(brightness + 0.26 + edgeFactor * 0.22, 0.78, 1);
        const outlineVector = latLngToVector(latitude, longitude, GLOBE_RADIUS + radialOffset + 0.012);
        edgePositions.push(outlineVector.x, outlineVector.y, outlineVector.z);
        edgeColors.push(outlineBrightness, outlineBrightness, outlineBrightness);
      }
    }
  }

  for (let latitude = -88; latitude <= 88; latitude += OCEAN_DOT_STEP) {
    for (let longitude = -180; longitude < 180; longitude += OCEAN_DOT_STEP) {
      const u = (longitude + 180) / 360;
      const v = (90 - latitude) / 180;
      const sample = getPixelData(u, v);

      if (sample.isLand) {
        continue;
      }

      const oceanBrightness = THREE.MathUtils.clamp(
        0.1 + sample.luminance * 0.16 - sample.oceanBias * 0.05,
        0.07,
        0.22,
      );
      const radialOffset = oceanBrightness * 0.012;
      const { x, y, z } = latLngToVector(latitude, longitude, GLOBE_RADIUS - 0.008 + radialOffset);

      oceanPositions.push(x, y, z);
      oceanColors.push(oceanBrightness, oceanBrightness, oceanBrightness);
    }
  }

  return {
    land: {
      positions: new Float32Array(landPositions),
      colors: new Float32Array(landColors),
    },
    edges: {
      positions: new Float32Array(edgePositions),
      colors: new Float32Array(edgeColors),
    },
    ocean: {
      positions: new Float32Array(oceanPositions),
      colors: new Float32Array(oceanColors),
    },
  };
}

function createCirclePoints(radius: number, segments = 160) {
  const points: [number, number, number][] = [];
  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    points.push([Math.cos(angle) * radius, 0, Math.sin(angle) * radius]);
  }
  return points;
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

function buildFlightPathPoints(
  transition: GlobeSceneProps["travelTransition"],
  segments = 260,
): [number, number, number][] {
  if (!transition) {
    return [];
  }

  const clampedProgress = Math.max(0, Math.min(transition.progress, 1));
  const startVector = latLngToVector(transition.from.latitude, transition.from.longitude, MARKER_RADIUS);
  const endVector = latLngToVector(transition.to.latitude, transition.to.longitude, MARKER_RADIUS);
  const sampleCount = Math.max(2, Math.ceil(segments * clampedProgress) + 1);
  const points: [number, number, number][] = [];

  for (let index = 0; index < sampleCount; index += 1) {
    const t = sampleCount === 1 ? 0 : (clampedProgress * index) / (sampleCount - 1);
    const surfaceVector = sphericalInterpolate(startVector, endVector, t);
    const arcRadius = MARKER_RADIUS + Math.sin(t * Math.PI) * 0.28;

    points.push([
      surfaceVector.x * arcRadius,
      surfaceVector.y * arcRadius,
      surfaceVector.z * arcRadius,
    ]);
  }

  return points;
}

function GlobeMesh({
  rotation,
  scale,
  reduceMotion,
  activeEvent,
  mode,
  isInteracting,
  travelTransition,
}: GlobeSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const atmosphereRef = useRef<THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>>(null);
  const beaconRef = useRef<THREE.Group>(null);
  const earthTexture = useTexture("/textures/earth_atmos_2048.jpg");
  const pointsGeometryRef = useRef<THREE.BufferGeometry | null>(null);

  const dotCloud = useMemo<GlobePointCloud | null>(() => {
    if (typeof document === "undefined" || !earthTexture.image) {
      return null;
    }
    return buildEarthDotCloud(earthTexture.image as CanvasImageSource);
  }, [earthTexture.image]);

  const pointsGeometry = useMemo(() => {
    if (!dotCloud) {
      return null;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(dotCloud.land.positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(dotCloud.land.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }, [dotCloud]);

  const edgeGeometry = useMemo(() => {
    if (!dotCloud) {
      return null;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(dotCloud.edges.positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(dotCloud.edges.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }, [dotCloud]);

  const oceanGeometry = useMemo(() => {
    if (!dotCloud) {
      return null;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(dotCloud.ocean.positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(dotCloud.ocean.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }, [dotCloud]);

  useEffect(() => {
    const previousGeometry = pointsGeometryRef.current;
    pointsGeometryRef.current = pointsGeometry;

    return () => {
      previousGeometry?.dispose();
    };
  }, [pointsGeometry]);

  const orbitRings = useMemo(
    () => [
      { points: createCirclePoints(GLOBE_RADIUS + 0.24), rotation: [Math.PI * 0.22, 0.2, 0.18] as const },
      { points: createCirclePoints(GLOBE_RADIUS + 0.36), rotation: [-Math.PI * 0.28, 0.9, -0.12] as const },
      { points: createCirclePoints(GLOBE_RADIUS + 0.18), rotation: [Math.PI * 0.44, -0.5, 0.42] as const },
    ],
    [],
  );
  const flightPathPoints = useMemo(
    () => buildFlightPathPoints(travelTransition),
    [travelTransition],
  );

  const activeVector = activeEvent
    ? latLngToVector(activeEvent.latitude, activeEvent.longitude, MARKER_RADIUS)
    : null;

  useFrame((state, delta) => {
    const group = groupRef.current;
    const atmosphere = atmosphereRef.current;
    const beacon = beaconRef.current;

    if (!group || !atmosphere) {
      return;
    }

    const targetX = THREE.MathUtils.degToRad(rotation.latitude);
    const targetY = THREE.MathUtils.degToRad(-(rotation.longitude + 90));
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetX, 4.2, delta);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetY, 4.2, delta);
    group.scale.setScalar(THREE.MathUtils.damp(group.scale.x, scale, 4.5, delta));

    if (!reduceMotion && mode === "hero" && !isInteracting) {
      group.rotation.y += delta * 0.065;
    }

    atmosphere.scale.setScalar(
      THREE.MathUtils.damp(atmosphere.scale.x, scale * 1.08, 4.5, delta),
    );
    atmosphere.material.opacity = THREE.MathUtils.damp(
      atmosphere.material.opacity,
      mode === "contact" ? 0.05 : 0.09,
      4,
      delta,
    );

    if (beacon) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.8) * 0.12;
      beacon.scale.setScalar(pulse);
    }
  });

  return (
    <>
      <group ref={groupRef}>
        <mesh>
          <sphereGeometry args={[GLOBE_RADIUS - 0.018, 80, 80]} />
          <meshBasicMaterial color="#aab2bb" transparent opacity={0.045} />
        </mesh>

        {dotCloud ? (
          <>
            <points geometry={oceanGeometry ?? undefined}>
              <pointsMaterial
                size={0.017}
                sizeAttenuation
                transparent
                opacity={0.3}
                depthWrite={false}
                vertexColors
                blending={THREE.AdditiveBlending}
              />
            </points>
            <points geometry={pointsGeometry ?? undefined}>
              <pointsMaterial
                size={0.024}
                sizeAttenuation
                transparent={false}
                opacity={1}
                depthWrite={false}
                vertexColors
                blending={THREE.AdditiveBlending}
              />
            </points>
            <points geometry={edgeGeometry ?? undefined}>
              <pointsMaterial
                size={0.032}
                sizeAttenuation
                transparent
                opacity={0.96}
                depthWrite={false}
                vertexColors
                blending={THREE.AdditiveBlending}
              />
            </points>
          </>
        ) : null}

        {orbitRings.map((ring, index) => (
          <group key={index} rotation={ring.rotation}>
            <Line
              points={ring.points}
              color="#d9dee3"
              lineWidth={0.5}
              transparent
              opacity={0.16}
            />
          </group>
        ))}

        {flightPathPoints.length >= 2 ? (
          <>
            <Line
              points={flightPathPoints}
              color="#7fdcff"
              lineWidth={6.8}
              transparent
              opacity={0.24}
            />
            <Line
              points={flightPathPoints}
              color="#c8f4ff"
              lineWidth={4.1}
              transparent
              opacity={0.98}
            />
          </>
        ) : null}

        {activeVector ? (
          <group ref={beaconRef} position={[activeVector.x, activeVector.y, activeVector.z]}>
            <mesh>
              <sphereGeometry args={[0.04, 18, 18]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <Line
              points={[
                [0, 0, 0],
                [activeVector.x * 0.12, activeVector.y * 0.12, activeVector.z * 0.12],
              ]}
              color="#e9edf0"
              lineWidth={0.9}
              transparent
              opacity={0.75}
            />
          </group>
        ) : null}
      </group>

      <mesh ref={atmosphereRef}>
        <sphereGeometry args={[ATMOSPHERE_RADIUS, 96, 96]} />
        <meshBasicMaterial color="#d8dde2" transparent opacity={0.09} />
      </mesh>
    </>
  );
}

function CameraRig({
  distance,
  mode,
}: {
  distance: number;
  mode: GlobeSceneProps["mode"];
}) {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);

  useFrame((_, delta) => {
    const camera = cameraRef.current;
    if (!camera) {
      return;
    }
    const target = mode === "contact" ? distance + 0.85 : distance;
    camera.position.z = THREE.MathUtils.damp(camera.position.z, target, 4.8, delta);
  });

  return <PerspectiveCamera ref={cameraRef} makeDefault position={[0, 0, distance]} fov={22} />;
}

export function GlobeScene(props: GlobeSceneProps) {
  return (
    <Canvas dpr={[1, 1.8]} gl={{ antialias: true, alpha: true }}>
      <color attach="background" args={["#020304"]} />
      <fog attach="fog" args={["#020304", 6, 12]} />
      <ambientLight intensity={0.94} />
      <directionalLight position={[4, 2, 4]} intensity={1.9} color="#ffffff" />
      <directionalLight position={[-4, -1, -2]} intensity={0.55} color="#c6d0da" />
      <Stars
        radius={80}
        depth={22}
        count={props.reduceMotion ? 1200 : 1800}
        factor={3.2}
        saturation={0}
        fade
        speed={props.reduceMotion ? 0 : 0.08}
      />
      <CameraRig distance={props.rotation.distance} mode={props.mode} />
      <GlobeMesh {...props} />
    </Canvas>
  );
}
