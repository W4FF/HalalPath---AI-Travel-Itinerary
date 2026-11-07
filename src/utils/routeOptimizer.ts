import { Activity, TransitRouteOption } from '../types';

export interface OptimizedRouteLeg {
  activityId: string;
  activityTitle: string;
  route: TransitRouteOption;
}

export interface OptimizedRoutePlan {
  legs: OptimizedRouteLeg[];
  totalFare: number;
  totalMinutes: number;
  withinBudget: boolean;
}

export interface RouteOptimization {
  cheapest: OptimizedRoutePlan | null;
  fastestOverall: OptimizedRoutePlan | null;
  fastestWithinBudget: OptimizedRoutePlan | null;
  availableLegCount: number;
  unpricedLegCount: number;
  missingRouteOptionsCount: number;
  complete: boolean;
}

interface KnapsackState {
  fare: number;
  minutes: number;
  legs: OptimizedRouteLeg[];
}

interface RouteLeg {
  activityId: string;
  activityTitle: string;
  options: TransitRouteOption[];
  hasRouteOptions: boolean;
  isUnpriced: boolean;
}

function isValidFare(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(value) && value >= 0;
}

function createPlan(state: KnapsackState, budget: number): OptimizedRoutePlan {
  return {
    legs: state.legs,
    totalFare: state.fare,
    totalMinutes: state.minutes,
    withinBudget: state.fare <= budget,
  };
}

function pruneDominatedStates(states: Map<number, KnapsackState>): KnapsackState[] {
  const sortedStates = [...states.values()].sort((first, second) =>
    first.fare - second.fare || first.minutes - second.minutes,
  );
  const frontier: KnapsackState[] = [];
  let quickestMinutes = Number.POSITIVE_INFINITY;
  for (const state of sortedStates) {
    if (state.minutes < quickestMinutes) {
      frontier.push(state);
      quickestMinutes = state.minutes;
    }
  }
  return frontier;
}

function findFastestRouteWithDijkstra(legs: RouteLeg[]): KnapsackState | null {
  if (legs.length === 0 || legs.some((leg) => leg.options.length === 0)) return null;

  // Each itinerary leg is a graph edge; OTP supplies the available edge choices.
  const distances = Array<number>(legs.length + 1).fill(Number.POSITIVE_INFINITY);
  const fares = Array<number>(legs.length + 1).fill(Number.POSITIVE_INFINITY);
  const previous = new Map<number, { node: number; route: TransitRouteOption }>();
  const visited = new Set<number>();
  distances[0] = 0;
  fares[0] = 0;

  for (let iteration = 0; iteration <= legs.length; iteration += 1) {
    let node = -1;
    for (let candidate = 0; candidate < distances.length; candidate += 1) {
      if (visited.has(candidate)) continue;
      if (node === -1
        || distances[candidate] < distances[node]
        || (distances[candidate] === distances[node] && fares[candidate] < fares[node])) {
        node = candidate;
      }
    }

    if (node === -1 || !Number.isFinite(distances[node])) break;
    if (node === legs.length) break;
    visited.add(node);

    for (const route of legs[node].options) {
      const nextNode = node + 1;
      const nextMinutes = distances[node] + route.durationMinutes;
      const nextFare = fares[node] + (route.fareAmount ?? 0);
      if (nextMinutes < distances[nextNode]
        || (nextMinutes === distances[nextNode] && nextFare < fares[nextNode])) {
        distances[nextNode] = nextMinutes;
        fares[nextNode] = nextFare;
        previous.set(nextNode, { node, route });
      }
    }
  }

  if (!Number.isFinite(distances[legs.length])) return null;

  const selectedLegs: OptimizedRouteLeg[] = [];
  for (let node = legs.length; node > 0; node -= 1) {
    const path = previous.get(node);
    if (!path) return null;
    const leg = legs[path.node];
    selectedLegs.push({
      activityId: leg.activityId,
      activityTitle: leg.activityTitle,
      route: path.route,
    });
  }

  return {
    fare: fares[legs.length],
    minutes: distances[legs.length],
    legs: selectedLegs.reverse(),
  };
}

export function optimizeItineraryRoutes(
  itinerary: Activity[],
  availableBudget: number,
): RouteOptimization {
  const budget = Number.isFinite(availableBudget) && availableBudget > 0
    ? Math.floor(availableBudget)
    : 0;
  const routeLegs = itinerary.map((activity) => {
    const options = activity.transportRouteOptions ?? [];
    const pricedOptions = options.filter((route) => isValidFare(route.fareAmount));
    return {
      activityId: activity.id,
      activityTitle: activity.title,
      options: pricedOptions,
      hasRouteOptions: options.length > 0,
      isUnpriced: options.length > 0 && pricedOptions.length === 0,
    };
  });
  const legs = routeLegs.filter((leg) => leg.options.length > 0);
  const cheapest = legs.map((leg) => {
    const route = [...leg.options].sort((first, second) =>
      (first.fareAmount ?? 0) - (second.fareAmount ?? 0)
      || first.durationMinutes - second.durationMinutes,
    )[0];
    return { activityId: leg.activityId, activityTitle: leg.activityTitle, route };
  });

  const cheapestState: KnapsackState = cheapest.reduce((state, leg) => ({
    fare: state.fare + (leg.route.fareAmount ?? 0),
    minutes: state.minutes + leg.route.durationMinutes,
    legs: [...state.legs, leg],
  }), { fare: 0, minutes: 0, legs: [] });
  const fastestOverall = findFastestRouteWithDijkstra(routeLegs);

  let states = new Map<number, KnapsackState>([[0, { fare: 0, minutes: 0, legs: [] }]]);
  for (const leg of legs) {
    const nextStates = new Map<number, KnapsackState>();
    for (const state of states.values()) {
      for (const route of leg.options) {
        const fare = state.fare + (route.fareAmount ?? 0);
        if (fare > budget) continue;
        const candidate: KnapsackState = {
          fare,
          minutes: state.minutes + route.durationMinutes,
          legs: [...state.legs, { activityId: leg.activityId, activityTitle: leg.activityTitle, route }],
        };
        const existing = nextStates.get(fare);
        if (!existing || candidate.minutes < existing.minutes) nextStates.set(fare, candidate);
      }
    }
    states = new Map(pruneDominatedStates(nextStates).map((state) => [state.fare, state]));
    if (states.size === 0) break;
  }

  const fastest = [...states.values()].sort((first, second) =>
    first.minutes - second.minutes || first.fare - second.fare,
  )[0];

  return {
    cheapest: cheapest.length > 0 ? createPlan(cheapestState, budget) : null,
    fastestOverall: fastestOverall ? createPlan(fastestOverall, budget) : null,
    fastestWithinBudget: fastest && legs.length > 0 ? createPlan(fastest, budget) : null,
    availableLegCount: legs.length,
    unpricedLegCount: routeLegs.filter((leg) => leg.isUnpriced).length,
    missingRouteOptionsCount: routeLegs.filter((leg) => !leg.hasRouteOptions).length,
    complete: routeLegs.length > 0
      && routeLegs.every((leg) => leg.options.length > 0 && !leg.isUnpriced),
  };
}
