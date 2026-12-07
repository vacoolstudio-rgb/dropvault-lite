import { useSyncExternalStore } from 'react';

// The single ticking source of time in the SPA (CLAUDE.md §7). Every API response carries
// X-Server-Time; baseQuery feeds it here and all countdowns and open/closed states derive from it.
const SECOND = 1000;

interface ClockState {
  offsetMs: number;
  isSynced: boolean;
  timer: ReturnType<typeof setInterval> | undefined;
}

const clock: ClockState = { offsetMs: 0, isSynced: false, timer: undefined };
const listeners = new Set<() => void>();

const emit = (): void => {
  for (const listener of listeners) listener();
};

export function syncServerTime(isoOrHeader: string | null | undefined): void {
  if (isoOrHeader === null || isoOrHeader === undefined) return;
  const serverMs = Date.parse(isoOrHeader);
  if (Number.isNaN(serverMs)) return;
  clock.offsetMs = serverMs - Date.now();
  clock.isSynced = true;
  emit();
}

export const isServerTimeSynced = (): boolean => clock.isSynced;

// Server "now" in epoch milliseconds, rounded to the second so snapshots are stable between ticks.
export const serverNow = (): number => Math.floor((Date.now() + clock.offsetMs) / SECOND) * SECOND;

export const subscribeToTicks = (listener: () => void): (() => void) => {
  listeners.add(listener);
  clock.timer ??= setInterval(emit, SECOND);
  return () => {
    listeners.delete(listener);
    if (clock.timer === undefined || listeners.size > 0) return;
    clearInterval(clock.timer);
    clock.timer = undefined;
  };
};

// Re-renders the caller once per second.
export const useServerNow = (): number =>
  useSyncExternalStore(subscribeToTicks, serverNow, serverNow);

// Re-renders the caller only when the instant is crossed, not every second.
export function useHasPassed(iso: string): boolean {
  const target = Date.parse(iso);
  const hasPassedNow = (): boolean => target <= serverNow();
  return useSyncExternalStore(subscribeToTicks, hasPassedNow, hasPassedNow);
}

export const resetServerClockForTests = (): void => {
  clock.offsetMs = 0;
  clock.isSynced = false;
};
