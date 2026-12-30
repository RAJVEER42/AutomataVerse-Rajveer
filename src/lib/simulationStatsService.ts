const isBrowser = (): boolean => typeof window !== 'undefined';

const getStorageKey = (userId: string): string => `simulations_run_${userId}`;

/**
 * Read the number of simulations run by a user from localStorage.
 * Returns 0 during SSR or if storage is unavailable/corrupted.
 */
export const getSimulationCount = (userId: string): number => {
  if (!isBrowser() || !userId) return 0;
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch (error) {
    console.error('Error reading simulation count:', error);
    return 0;
  }
};

/**
 * Increment and persist the number of simulations run by a user.
 * Returns the updated count.
 */
export const incrementSimulationCount = (userId: string, by = 1): number => {
  if (!isBrowser() || !userId) return 0;
  const next = getSimulationCount(userId) + Math.max(0, Math.floor(by));
  try {
    localStorage.setItem(getStorageKey(userId), String(next));
  } catch (error) {
    console.error('Error saving simulation count:', error);
  }
  return next;
};
