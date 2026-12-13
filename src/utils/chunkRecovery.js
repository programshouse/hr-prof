// A cached route chunk from a previous deployment can import exports which
// no longer exist in the new build. Retry the page at most once per route
// within a short window; never reload for normal application/data errors.
export function isChunkLoadError(error) {
  const message = String(error?.message ?? error ?? '');
  return /does not provide an export named|failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|loading chunk [\w-]+ failed|chunkloaderror|unable to preload css/i.test(message);
}

export function retryStaleChunk(error, browser = globalThis.window) {
  if (!isChunkLoadError(error) || !browser || browser.navigator?.onLine === false) return false;
  try {
    const key = `hr:chunk-retry:${browser.location.pathname}`;
    const previous = Number(browser.sessionStorage.getItem(key) || 0);
    if (previous && Date.now() - previous < 120000) return false;
    browser.sessionStorage.setItem(key, String(Date.now()));
    browser.location.reload();
    return true;
  } catch {
    // When storage is blocked, leave the manual Reload Page action available.
    return false;
  }
}
