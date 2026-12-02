declare global {
  interface Window {
    /** Set only by scripts/package-preview.mjs in the portable HTML build. */
    __switchyardAssets?: Record<string, string>;
  }
}

/** Vite supplies a relative deployment base. The portable build embeds its media. */
export function campaignAsset(path: string): string {
  return window.__switchyardAssets?.[path] ?? import.meta.env.BASE_URL + path;
}
