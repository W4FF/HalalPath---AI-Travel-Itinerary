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

const TRANSIT_FIELD_MASK = [
  'routes.duration',
  'routes.distanceMeters',
  'routes.legs.steps.staticDuration',
  'routes.legs.steps.travelMode',
  'routes.legs.steps.transitDetails',
  'routes.travelAdvisory.transitFare',
].join(',');

function createWaypoint(coordinates, name) {
  if (
    Number.isFinite(coordinates?.latitude)
    && Number.isFinite(coordinates?.longitude)
  ) {
    return {
      location: {
        latLng: {
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
        },
      },
    };
  }
  return name?.trim() ? { address: name.trim() } : null;
}

export function createGoogleRoutesTransitRequest({
  from,
  to,
  fromName,
  toName,
  date,
  time,
  apiKey,
}) {
  const departureTime = new Date(`${date}T${time}:00+09:00`);

  return {
    url: 'https://routes.googleapis.com/directions/v2:computeRoutes',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': TRANSIT_FIELD_MASK,
    },
    body: {
      origin: createWaypoint(from, fromName),
      destination: createWaypoint(to, toName),
      travelMode: 'TRANSIT',
      departureTime: departureTime.toISOString(),
      computeAlternativeRoutes: true,
      transitPreferences: {
        allowedTravelModes: ['TRAIN', 'SUBWAY', 'RAIL'],
        routingPreference: 'LESS_WALKING',
      },
      languageCode: 'en',
      regionCode: 'JP',
    },
  };
}

export function formatGoogleRoutesError(error, apiKey) {
  const message = typeof error?.message === 'string' ? error.message : '';
  const violations = Array.isArray(error?.details)
    ? error.details.flatMap((detail) =>
      Array.isArray(detail?.fieldViolations)
        ? detail.fieldViolations.map((violation) => {
          const field = typeof violation?.field === 'string' ? `${violation.field}: ` : '';
          return typeof violation?.description === 'string'
            ? `${field}${violation.description}`
            : '';
        })
        : []
    )
    : [];
  const detail = [message, ...violations].filter(Boolean).join('; ');
  return detail.replaceAll(apiKey, '[redacted]').slice(0, 500);
}

export function describeGoogleRoutesResponse(result, rawBody, apiKey) {
  if (result?.error) {
    const status = typeof result.error.status === 'string' ? `${result.error.status}: ` : '';
    const detail = formatGoogleRoutesError(result.error, apiKey);
    return `Google Routes returned an error: ${status}${detail || 'No details provided.'}`;
  }
  if (result && typeof result === 'object' && !Array.isArray(result)) {
    const fields = Object.keys(result).slice(0, 12).join(', ');
    return `Google Routes response did not contain a routes array${fields ? ` (response fields: ${fields})` : ''}.`;
  }

  const bodyPreview = typeof rawBody === 'string'
    ? rawBody.replaceAll(apiKey, '[redacted]').replace(/\s+/g, ' ').trim().slice(0, 300)
    : '';
  return `Google Routes returned an unreadable response${bodyPreview ? `: ${bodyPreview}` : '.'}`;
}

function durationInSeconds(duration) {
  if (typeof duration !== 'string') return null;
  const match = duration.match(/^(\d+(?:\.\d+)?)s$/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function convertFare(fare) {
  if (fare?.currencyCode !== 'JPY') return undefined;
  const units = Number(fare.units ?? 0);
  const nanos = Number(fare.nanos ?? 0);
  if (
    !Number.isSafeInteger(units) ||
    !Number.isInteger(nanos) ||
    !Number.isFinite(units + nanos / 1_000_000_000) ||
    units + nanos / 1_000_000_000 < 0
  ) {
    throw new Error('Google Routes returned an invalid transit fare.');
  }

  const amount = Math.round(units + nanos / 1_000_000_000);
  if (!Number.isSafeInteger(amount)) {
    throw new Error('Google Routes returned an invalid transit fare.');
  }
  return amount;
}

export function convertGoogleRoutesTransitRoutes(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Google Routes returned an unexpected transit response.');
  }
  if (data.routes === undefined) return [];
  if (!Array.isArray(data.routes)) {
    throw new Error('Google Routes returned an unexpected transit response.');
  }

  return data.routes.flatMap((route) => {
    if (
      !route ||
      !Array.isArray(route.legs) ||
      route.legs.length === 0 ||
      route.legs.some((leg) => !leg || !Array.isArray(leg.steps))
    ) {
      throw new Error('Google Routes returned an invalid route.');
    }

    const transitSteps = route.legs.flatMap((leg) => leg.steps)
      .filter((step) => {
        if (!step || typeof step !== 'object') {
          throw new Error('Google Routes returned an invalid route step.');
        }
        return step.travelMode === 'TRANSIT';
      });
    const supportedSteps = [];
    for (const step of transitSteps) {
      const details = step.transitDetails;
      const vehicleType = details?.transitLine?.vehicle?.type;
      if (!TRAIN_VEHICLE_TYPES.has(vehicleType)) return [];

      const durationSeconds = durationInSeconds(step.staticDuration);
      if (durationSeconds === null) {
        throw new Error('Google Routes returned a transit step without a valid duration.');
      }

      const isSubway = vehicleType === 'SUBWAY' || vehicleType === 'METRO_RAIL';
      const shortName = details.transitLine.nameShort;
      const fullName = details.transitLine.name;
      const departureStop = details.stopDetails?.departureStop?.name;
      const arrivalStop = details.stopDetails?.arrivalStop?.name;
      const departureLocation = details.stopDetails?.departureStop?.location?.latLng
        ?? details.stopDetails?.departureStop?.location;
      const arrivalLocation = details.stopDetails?.arrivalStop?.location?.latLng
        ?? details.stopDetails?.arrivalStop?.location;
      const departureTime = details.stopDetails?.departureTime;
      const arrivalTime = details.stopDetails?.arrivalTime;
      supportedSteps.push({
        line: (typeof shortName === 'string' && shortName.trim())
          || (typeof fullName === 'string' && fullName.trim())
          || (isSubway ? 'Subway' : 'Train'),
        from: typeof departureStop === 'string' && departureStop.trim() ? departureStop : 'Boarding station',
        to: typeof arrivalStop === 'string' && arrivalStop.trim() ? arrivalStop : 'Alighting station',
        durationMinutes: Math.round(durationSeconds / 60),
        mode: isSubway ? 'Subway' : 'Train',
        ...(typeof departureTime === 'string' && Number.isFinite(Date.parse(departureTime))
          ? { departureTime }
          : {}),
        ...(typeof arrivalTime === 'string' && Number.isFinite(Date.parse(arrivalTime))
          ? { arrivalTime }
          : {}),
        ...(Number.isFinite(departureLocation?.latitude) && Number.isFinite(departureLocation?.longitude)
          ? {
            fromLatitude: departureLocation.latitude,
            fromLongitude: departureLocation.longitude,
          }
          : {}),
        ...(Number.isFinite(arrivalLocation?.latitude) && Number.isFinite(arrivalLocation?.longitude)
          ? {
            toLatitude: arrivalLocation.latitude,
            toLongitude: arrivalLocation.longitude,
          }
          : {}),
      });
    }

    if (supportedSteps.length === 0) return [];
    const durationSeconds = durationInSeconds(route.duration);
    if (durationSeconds === null || !Number.isFinite(route.distanceMeters) || route.distanceMeters < 0) {
      throw new Error('Google Routes returned an invalid route duration or distance.');
    }

    const fareAmount = convertFare(route.travelAdvisory?.transitFare);
    return [{
      durationMinutes: Math.round(durationSeconds / 60),
      distanceKm: Number((route.distanceMeters / 1000).toFixed(1)),
      ...(fareAmount === undefined ? {} : { fareAmount }),
      mode: [...new Set(supportedSteps.map((step) => step.mode))].join(' / '),
      transfers: Math.max(0, supportedSteps.length - 1),
      steps: supportedSteps.map(({
        line,
        from,
        to,
        durationMinutes,
        departureTime,
        arrivalTime,
        fromLatitude,
        fromLongitude,
        toLatitude,
        toLongitude,
      }) => ({
        line,
        from,
        to,
        durationMinutes,
        ...(departureTime ? { departureTime } : {}),
        ...(arrivalTime ? { arrivalTime } : {}),
        ...(fromLatitude === undefined || fromLongitude === undefined ? {} : { fromLatitude, fromLongitude }),
        ...(toLatitude === undefined || toLongitude === undefined ? {} : { toLatitude, toLongitude }),
      })),
    }];
  });
}
