"use client";

/**
 * Deployment-skew recovery.
 *
 * When a new version of Filmchin is deployed while a user still has the old
 * version open in a tab, that tab's JavaScript references Server Action IDs
 * and JS chunks from the previous deployment. Those no longer exist on the
 * new deployment, so clicking e.g. «یه فیلم دیگه» throws
 * "Server Action ... was not found on the server"
 * (https://nextjs.org/docs/messages/failed-to-find-server-action).
 *
 * The fix for the user is simply loading the fresh page. We detect these
 * stale-deployment errors and reload once automatically; a sessionStorage
 * timestamp guards against reload loops — if the error happens again right
 * after reloading, the Persian error UI is shown instead.
 */

const RELOAD_GUARD_KEY = "filmchin-stale-deployment-reload-at";
const RELOAD_GUARD_WINDOW_MS = 60_000;

const STALE_PATTERNS = [
  /Server Action .* was not found/i,
  /failed-to-find-server-action/i,
  /ChunkLoadError/i,
  /Loading chunk .* failed/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
];

export function isStaleDeploymentError(error: unknown): boolean {
  const message =
    error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return STALE_PATTERNS.some((pattern) => pattern.test(message));
}

/** Would reloadOnceForStaleDeployment() reload right now? (peek, no side effects) */
export function willReloadForStaleDeployment(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    return Date.now() - last >= RELOAD_GUARD_WINDOW_MS;
  } catch {
    return true;
  }
}

/**
 * Reload the page once to pick up the new deployment.
 * Returns true if a reload was triggered, false if we already reloaded
 * very recently (so the caller should show the error UI instead of looping).
 */
export function reloadOnceForStaleDeployment(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    if (Date.now() - last < RELOAD_GUARD_WINDOW_MS) {
      return false;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // sessionStorage unavailable (private mode etc.) — still reload once;
    // the fresh page will not throw the same stale error.
  }
  window.location.reload();
  return true;
}
