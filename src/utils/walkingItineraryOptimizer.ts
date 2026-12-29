import type { Activity } from '../types';
import { formatMinutes, parseActivityTimeRange } from './itineraryScheduling';

const WALKING_SPEED_KM_PER_HOUR = 5;
const WALKING_DISTANCE_FACTOR = 1.3;

export interface WalkingOptimizationResult {
  activities: Activity[];
  originalDistanceKm: number;
  optimizedDistanceKm: number;
  originalWalkingMinutes: number;
  optimizedWalkingMinutes: number;
  optimizedStopCount: number;
  skippedStopCount: number;
}

interface Coordinate {
  latitude: number;
  longitude: number;
}

interface WalkingSegment {
  startIndex: number;
  endIndex: number;
  activities: Activity[];
  previousAnchor?: Activity;
  nextAnchor?: Activity;
}

export type WalkingOptimizationBlocker =
  | 'need-more-flexible-stops'
  | 'need-coordinates'
  | 'stops-separated-by-anchors';

function getCoordinate(activity?: Activity): Coordinate | null {
  if (
    !activity
    || !Number.isFinite(activity.latitude)
    || !Number.isFinite(activity.longitude)
    || activity.latitude! < -90
    || activity.latitude! > 90
    || activity.longitude! < -180
    || activity.longitude! > 180
  ) return null;
  return { latitude: activity.latitude!, longitude: activity.longitude! };
}

function distanceKm(first: Coordinate, second: Coordinate): number {
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(second.latitude - first.latitude);
  const longitudeDelta = toRadians(second.longitude - first.longitude);
  const firstLatitude = toRadians(first.latitude);
  const secondLatitude = toRadians(second.latitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function estimatedWalkingMinutes(kilometers: number): number {
  if (kilometers <= 0) return 0;
  return Math.ceil(kilometers * WALKING_DISTANCE_FACTOR / WALKING_SPEED_KM_PER_HOUR * 60);
}

function walkingDistanceForOrder(
  activities: Activity[],
  previousAnchor?: Activity,
  nextAnchor?: Activity,
): number {
  const routeCoordinates = [
    ...(getCoordinate(previousAnchor) ? [getCoordinate(previousAnchor)!] : []),
    ...activities.map((activity) => getCoordinate(activity)!),
    ...(getCoordinate(nextAnchor) ? [getCoordinate(nextAnchor)!] : []),
  ];
  return routeCoordinates.slice(1).reduce(
    (total, coordinate, index) => total + distanceKm(routeCoordinates[index], coordinate),
    0,
  );
}

function walkingMinutesForOrder(
  activities: Activity[],
  previousAnchor?: Activity,
  nextAnchor?: Activity,
): number {
  const routeCoordinates = [
    ...(getCoordinate(previousAnchor) ? [getCoordinate(previousAnchor)!] : []),
    ...activities.map((activity) => getCoordinate(activity)!),
    ...(getCoordinate(nextAnchor) ? [getCoordinate(nextAnchor)!] : []),
  ];
  return routeCoordinates.slice(1).reduce(
    (total, coordinate, index) =>
      total + estimatedWalkingMinutes(distanceKm(routeCoordinates[index], coordinate)),
    0,
  );
}

function nearestInsertion(
  activities: Activity[],
  previousAnchor?: Activity,
  nextAnchor?: Activity,
): Activity[] {
  if (activities.length < 2) return [...activities];

  const left = getCoordinate(previousAnchor);
  const right = getCoordinate(nextAnchor);
  let seedIndex = 0;
  if (left || right) {
    const boundary = left ?? right!;
    seedIndex = activities.reduce((nearest, activity, index) => {
      const currentDistance = distanceKm(boundary, getCoordinate(activity)!);
      const nearestDistance = distanceKm(boundary, getCoordinate(activities[nearest])!);
      return currentDistance < nearestDistance ? index : nearest;
    }, 0);
  }

  const route = [activities[seedIndex]];
  const remaining = activities.filter((_, index) => index !== seedIndex);

  while (remaining.length > 0) {
    let selectedCandidateIndex = 0;
    let selectedInsertionIndex = 0;
    let closestRouteDistance = Number.POSITIVE_INFINITY;
    let smallestInsertionCost = Number.POSITIVE_INFINITY;

    remaining.forEach((candidate, candidateIndex) => {
      const candidateCoordinate = getCoordinate(candidate)!;
      const routeCoordinates = [
        ...(left ? [left] : []),
        ...route.map((activity) => getCoordinate(activity)!),
        ...(right ? [right] : []),
      ];
      const candidateDistance = Math.min(...routeCoordinates.map((coordinate) =>
        distanceKm(coordinate, candidateCoordinate),
      ));

      for (let insertionIndex = 0; insertionIndex <= route.length; insertionIndex += 1) {
        const previous = insertionIndex === 0
          ? left
          : getCoordinate(route[insertionIndex - 1])!;
        const next = insertionIndex === route.length
          ? right
          : getCoordinate(route[insertionIndex])!;
        const insertionCost = (previous ? distanceKm(previous, candidateCoordinate) : 0)
          + (next ? distanceKm(candidateCoordinate, next) : 0)
          - (previous && next ? distanceKm(previous, next) : 0);
        if (
          candidateDistance < closestRouteDistance
          || (candidateDistance === closestRouteDistance && insertionCost < smallestInsertionCost)
        ) {
          closestRouteDistance = candidateDistance;
          smallestInsertionCost = insertionCost;
          selectedCandidateIndex = candidateIndex;
          selectedInsertionIndex = insertionIndex;
        }
      }
    });

    route.splice(selectedInsertionIndex, 0, remaining.splice(selectedCandidateIndex, 1)[0]);
  }

  let improved = true;
  while (improved) {
    improved = false;
    const currentDistance = walkingDistanceForOrder(route, previousAnchor, nextAnchor);
    for (let start = 0; start < route.length - 1 && !improved; start += 1) {
      for (let end = start + 1; end < route.length; end += 1) {
        const candidate = [
          ...route.slice(0, start),
          ...route.slice(start, end + 1).reverse(),
          ...route.slice(end + 1),
        ];
        if (walkingDistanceForOrder(candidate, previousAnchor, nextAnchor) + 1e-9 < currentDistance) {
          route.splice(0, route.length, ...candidate);
          improved = true;
          break;
        }
      }
    }
  }

  return route;
}

function isFlexibleActivity(activity: Activity): boolean {
  return (activity.category === 'Sightseeing'
    || activity.category === 'Dining'
    || activity.category === 'Halal Food'
    || activity.category === 'Shopping')
    && activity.fixedTime !== true
    && parseActivityTimeRange(activity.timeRange) !== null;
}

function isFlexibleStop(activity: Activity): boolean {
  return isFlexibleActivity(activity) && getCoordinate(activity) !== null;
}

function getWalkingSegments(activities: Activity[]): WalkingSegment[] {
  const segments: WalkingSegment[] = [];
  let startIndex = -1;

  const closeSegment = (endIndex: number) => {
    if (startIndex < 0) return;
    const start = startIndex;
    const end = endIndex;
    const flexibleActivities = activities.slice(start, end);
    if (flexibleActivities.length > 0) {
      segments.push({
        startIndex: start,
        endIndex: end,
        activities: flexibleActivities,
        previousAnchor: activities[start - 1],
        nextAnchor: activities[end],
      });
    }
    startIndex = -1;
  };

  activities.forEach((activity, index) => {
    if (isFlexibleStop(activity)) {
      if (startIndex < 0) startIndex = index;
    } else {
      closeSegment(index);
    }
  });
  closeSegment(activities.length);
  return segments;
}

function scheduleSegment(
  ordered: Activity[],
  segment: WalkingSegment,
): Activity[] | null {
  const ranges = new Map(ordered.map((activity) => [
    activity.id,
    parseActivityTimeRange(activity.timeRange)!,
  ]));
  const firstStart = Math.min(...segment.activities.map((activity) =>
    parseActivityTimeRange(activity.timeRange)!.start,
  ));
  const previousRange = segment.previousAnchor
    ? parseActivityTimeRange(segment.previousAnchor.timeRange)
    : null;
  const nextRange = segment.nextAnchor
    ? parseActivityTimeRange(segment.nextAnchor.timeRange)
    : null;
  if ((segment.previousAnchor && !previousRange) || (segment.nextAnchor && !nextRange)) return null;
  const previousDistance = getCoordinate(segment.previousAnchor)
    ? distanceKm(getCoordinate(segment.previousAnchor)!, getCoordinate(ordered[0])!)
    : 0;
  let cursor = previousRange
    ? Math.max(firstStart, previousRange.end + estimatedWalkingMinutes(previousDistance))
    : firstStart;
  const scheduled: Activity[] = [];

  for (let index = 0; index < ordered.length; index += 1) {
    const activity = ordered[index];
    const duration = ranges.get(activity.id)!.end - ranges.get(activity.id)!.start;
    const end = cursor + duration;
    if (end >= 24 * 60) return null;
    scheduled.push({
      ...activity,
      timeRange: `${formatMinutes(cursor)} - ${formatMinutes(end)}`,
    });
    cursor = end;
    if (index < ordered.length - 1) {
      cursor += estimatedWalkingMinutes(distanceKm(getCoordinate(activity)!, getCoordinate(ordered[index + 1])!));
    }
  }

  const last = ordered[ordered.length - 1];
  const nextDistance = getCoordinate(segment.nextAnchor)
    ? distanceKm(getCoordinate(last)!, getCoordinate(segment.nextAnchor)!)
    : 0;
  const estimatedArrival = cursor + estimatedWalkingMinutes(nextDistance);
  const latestAllowedEnd = nextRange?.start
    ?? Math.max(...segment.activities.map((activity) => parseActivityTimeRange(activity.timeRange)!.end));
  if (estimatedArrival > latestAllowedEnd) return null;
  return scheduled;
}

export function getWalkingOptimizationBlocker(
  activities: Activity[],
): WalkingOptimizationBlocker | null {
  const flexibleActivities = activities.filter(isFlexibleActivity);
  if (flexibleActivities.length < 2) return 'need-more-flexible-stops';

  const locatedActivities = flexibleActivities.filter((activity) => getCoordinate(activity) !== null);
  if (locatedActivities.length < 2) return 'need-coordinates';

  return getWalkingSegments(activities).some((segment) => segment.activities.length >= 2)
    ? null
    : 'stops-separated-by-anchors';
}

export function optimizeDayForWalking(activities: Activity[]): WalkingOptimizationResult | null {
  if (getWalkingOptimizationBlocker(activities)) return null;

  const segments = getWalkingSegments(activities);
  const optimizableSegments = segments.filter((segment) => segment.activities.length >= 2);
  if (optimizableSegments.length === 0) return null;

  const optimizedActivities = [...activities];
  let originalDistanceKm = 0;
  let optimizedDistanceKm = 0;
  let originalWalkingMinutes = 0;
  let optimizedWalkingMinutes = 0;
  let optimizedStopCount = 0;

  for (const segment of optimizableSegments) {
    const ordered = nearestInsertion(
      segment.activities,
      segment.previousAnchor,
      segment.nextAnchor,
    );
    const originalDistance = walkingDistanceForOrder(
      segment.activities,
      segment.previousAnchor,
      segment.nextAnchor,
    );
    const optimizedDistance = walkingDistanceForOrder(
      ordered,
      segment.previousAnchor,
      segment.nextAnchor,
    );
    const scheduledActivities = scheduleSegment(ordered, segment);
    if (!scheduledActivities) return null;

    originalDistanceKm += originalDistance;
    optimizedDistanceKm += optimizedDistance;
    originalWalkingMinutes += walkingMinutesForOrder(
      segment.activities,
      segment.previousAnchor,
      segment.nextAnchor,
    );
    optimizedWalkingMinutes += walkingMinutesForOrder(
      ordered,
      segment.previousAnchor,
      segment.nextAnchor,
    );
    if (ordered.some((activity, index) => activity.id !== segment.activities[index].id)) {
      optimizedStopCount += ordered.length;
    }
    optimizedActivities.splice(segment.startIndex, segment.activities.length, ...scheduledActivities);
  }

  return {
    activities: optimizedActivities.sort((first, second) =>
      (parseActivityTimeRange(first.timeRange)?.start ?? Number.MAX_SAFE_INTEGER)
      - (parseActivityTimeRange(second.timeRange)?.start ?? Number.MAX_SAFE_INTEGER),
    ),
    originalDistanceKm: Number(originalDistanceKm.toFixed(2)),
    optimizedDistanceKm: Number(optimizedDistanceKm.toFixed(2)),
    originalWalkingMinutes,
    optimizedWalkingMinutes,
    optimizedStopCount,
    skippedStopCount: activities.filter((activity) =>
      !optimizableSegments.some((segment) => segment.activities.some((stop) => stop.id === activity.id)),
    ).length,
  };
}
