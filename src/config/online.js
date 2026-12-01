/**
 * Online (Supabase) configuration.
 *
 * IMPORTANT: Do not commit real keys to public repos in production.
 * Prefer injecting via build-time env or a non-committed local file.
 *
 * Only the publishable (anon) key belongs on the client.
 */

const FALLBACK = {
  projectUrl: "",
  publishableKey: "",
};

/**
 * Reads config from window (legacy) or returns empty.
 * In modular build you can replace this with import.meta.env.
 */
export function getOnlineConfig() {
  if (typeof window !== "undefined" && window.TROLLS_TRAVEL_ONLINE_CONFIG) {
    const cfg = window.TROLLS_TRAVEL_ONLINE_CONFIG;
    return {
      projectUrl: String(cfg.projectUrl || "").trim(),
      publishableKey: String(cfg.publishableKey || "").trim(),
    };
  }
  return { ...FALLBACK };
}

export function isOnlineConfigured() {
  const { projectUrl, publishableKey } = getOnlineConfig();
  return Boolean(projectUrl && publishableKey);
}
