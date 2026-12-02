/**
 * Build-time configuration. Every value is optional, and an empty value turns the
 * feature off. Nothing here is a secret: anything in a static site is public.
 *
 * VITE_GOATCOUNTER_CODE  The site code of a GoatCounter account, for visit counts.
 * VITE_ASK_ENDPOINT      A server-side route that answers guide questions with Claude.
 */
const env = import.meta.env as Record<string, string | undefined>;

export const CONFIG = {
  /** Set this, or the environment variable, to switch visit counting on. */
  goatcounterCode: (env.VITE_GOATCOUNTER_CODE ?? '').trim(),
  /** Set to the URL of a server route to switch live answers on. Never put an API key here. */
  askEndpoint: (env.VITE_ASK_ENDPOINT ?? '').trim(),
};
