// Pendo Track Events. The Pendo agent attaches the visitor and account to each event,
// so the properties hold only the event's own context.
type TrackProperties = Record<string, string | number | boolean>;

declare global {
  interface Window {
    pendo?: {
      track: (name: string, properties?: TrackProperties) => void;
    };
  }
}

/** Sends a Pendo Track Event. Does nothing when the Pendo agent isn't loaded, and never throws. */
export function trackEvent(name: string, properties?: TrackProperties): void {
  try {
    window.pendo?.track(name, properties);
  } catch (e) {
    console.warn("Pendo track failed", e);
  }
}

/** The trip's length in days, counting the start and end dates. */
export function tripLengthDays(startDate: string, endDate: string): number {
  const days = Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1;
  return Number.isFinite(days) ? days : 0;
}
