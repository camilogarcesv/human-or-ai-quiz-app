const loaded = new Set<string>();

/** Starts downloading images so they appear instantly when their question opens. */
export function preloadImages(urls: readonly string[]): void {
  for (const url of urls) {
    if (loaded.has(url)) continue;
    loaded.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}
