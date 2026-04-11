export type Coordinate = {
  latitude: number;
  longitude: number;
};

export function clampLatitude(latitude: number) {
  return Math.max(-85, Math.min(85, latitude));
}

export function wrapLongitude(longitude: number) {
  if (longitude > 180) {
    return ((longitude + 180) % 360) - 180;
  }

  if (longitude < -180) {
    return ((longitude - 180) % 360) + 180;
  }

  return longitude;
}

export function normalizeCoordinate({ latitude, longitude }: Coordinate): Coordinate {
  return {
    latitude: clampLatitude(latitude),
    longitude: wrapLongitude(longitude),
  };
}

export function latLngToVector(latitude: number, longitude: number, radius = 1) {
  const lat = latitude * (Math.PI / 180);
  const lon = longitude * (Math.PI / 180);

  const x = radius * Math.cos(lat) * Math.cos(lon);
  const y = radius * Math.sin(lat);
  const z = -radius * Math.cos(lat) * Math.sin(lon);

  return { x, y, z };
}
