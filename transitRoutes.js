const TRAIN_VEHICLE_TYPES = new Set([
  'COMMUTER_TRAIN',
  'HEAVY_RAIL',
  'HIGH_SPEED_TRAIN',
  'LONG_DISTANCE_TRAIN',
  'METRO_RAIL',
  'MONORAIL',
  'RAIL',
  'SUBWAY',
  'TRAIN',
]);

export function createGoogleDirectionsTransitUrl({
  from,
  to,
  fromName,
  toName,
  date,
  time,
  apiKey,
}) {
  const departureTime = new Date(`${date}T${time}:00+09:00`);
  const params = new URLSearchParams({
    origin: fromName?.trim() || `${from.latitude},${from.longitude}`,
    destination: toName?.trim() || `${to.latitude},${to.longitude}`,
    mode: 'transit',
    transit_mode: 'train|subway',
    transit_routing_preference: 'less_walking',
    departure_time: String(Math.floor(departureTime.getTime() / 1000)),
    alternatives: 'true',
    language: 'en',
    region: 'jp',
    key: apiKey,
  });
  return `https://maps.googleapis.com/maps/api/directions/json?${params}`;
}

export function convertGoogleDirectionsTransitRoutes(data) {
  if (data?.status === 'ZERO_RESULTS') return [];
  if (!data || data.status !== 'OK' || !Array.isArray(data.routes)) {
    throw new Error('Google Directions returned an unexpected transit response.');
  }

  return data.routes.flatMap((route) => {
    if (
      !Array.isArray(route.legs) ||
      route.legs.length === 0 ||
      route.legs.some((leg) =>
        !Array.isArray(leg.steps) ||
        !Number.isFinite(leg.duration?.value) ||
        leg.duration.value < 0 ||
        !Number.isFinite(leg.distance?.value) ||
        leg.distance.value < 0
      )
    ) {
      throw new Error('Google Directions returned an invalid route.');
    }

    const transitSteps = route.legs.flatMap((leg) => leg.steps)
      .filter((step) => step.travel_mode === 'TRANSIT');
    const supportedSteps = [];
    for (const step of transitSteps) {
      const details = step.transit_details;
      const vehicleType = details?.line?.vehicle?.type;
      if (!TRAIN_VEHICLE_TYPES.has(vehicleType)) return [];
      if (
        !Number.isFinite(step.duration?.value) ||
        step.duration.value < 0
      ) {
        throw new Error('Google Directions returned a transit step without a valid duration.');
      }

      const isSubway = vehicleType === 'SUBWAY' || vehicleType === 'METRO_RAIL';
      supportedSteps.push({
        line: details.line.short_name
          || details.line.name
          || (isSubway ? 'Subway' : 'Train'),
        from: details.departure_stop?.name || 'Boarding station',
        to: details.arrival_stop?.name || 'Alighting station',
        durationMinutes: Math.round(step.duration.value / 60),
        mode: isSubway ? 'Subway' : 'Train',
      });
    }

    if (supportedSteps.length === 0) return [];

    const durationSeconds = route.legs.reduce((sum, leg) => sum + leg.duration.value, 0);
    const distanceMeters = route.legs.reduce((sum, leg) => sum + leg.distance.value, 0);
    const fareAmount = route.fare?.currency === 'JPY'
      ? Number(route.fare.value)
      : undefined;
    if (fareAmount !== undefined && (!Number.isFinite(fareAmount) || fareAmount < 0)) {
      throw new Error('Google Directions returned an invalid transit fare.');
    }

    return [{
      durationMinutes: Math.round(durationSeconds / 60),
      distanceKm: Number((distanceMeters / 1000).toFixed(1)),
      ...(fareAmount === undefined ? {} : { fareAmount: Math.round(fareAmount) }),
      mode: [...new Set(supportedSteps.map((step) => step.mode))].join(' / '),
      transfers: Math.max(0, supportedSteps.length - 1),
      steps: supportedSteps.map(({ line, from, to, durationMinutes }) => ({
        line,
        from,
        to,
        durationMinutes,
      })),
    }];
  });
}
