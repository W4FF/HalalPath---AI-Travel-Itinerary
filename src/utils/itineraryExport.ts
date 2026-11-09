import { Activity, TransitOrigin } from '../types';
import { addDaysToDate, getTodayDateString } from './itineraryDate';

export interface ItineraryExport {
  format: 'halalpath-itinerary';
  version: 1;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  activities: Activity[];
  transitOrigins: Record<number, TransitOrigin>;
}

export type ImportedItineraryMetadata = Pick<ItineraryExport, 'destination' | 'endDate' | 'transitOrigins'>;

export function createItineraryExport(
  name: string,
  destination: string,
  startDate: string,
  endDate: string,
  activities: Activity[],
  transitOrigins: Record<number, TransitOrigin>,
): ItineraryExport {
  const maxActivityDay = activities.reduce((maximum, activity) => Math.max(maximum, activity.dayNumber ?? 1), 1);
  const defaultEndDate = addDaysToDate(startDate || getTodayDateString(), maxActivityDay - 1);
  return {
    format: 'halalpath-itinerary',
    version: 1,
    name,
    destination,
    startDate: startDate || getTodayDateString(),
    endDate: endDate || defaultEndDate,
    activities: activities.map((activity) => ({ ...activity, dayNumber: activity.dayNumber ?? 1 })),
    transitOrigins,
  };
}

export function downloadItineraryFile(data: ItineraryExport, fileName: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function sanitizeItineraryFileName(name: string): string {
  const sanitized = name
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 100);
  return sanitized || 'halalpath-itinerary';
}
