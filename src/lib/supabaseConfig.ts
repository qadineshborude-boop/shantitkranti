// =============================================================================
// SUPABASE CONFIGURATION (single file at the top)
// Paste your Supabase Project URL and Anon / Publishable Key below.
// Run supabase-setup.sql once in your Supabase SQL Editor first.
// =============================================================================

export const SUPABASE_URL = "https://dsmswnnmwdyehnwvsaew.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_qWCnyUcV5LJ448HyvPOnKw_h8IDRI-W";

export function isSupabaseConfigured(): boolean {
  const url = (SUPABASE_URL || "").trim();
  const key = (SUPABASE_ANON_KEY || "").trim();
  return (
    url.startsWith("https://") &&
    !url.includes("PASTE YOUR") &&
    key.length > 20 &&
    !key.includes("PASTE YOUR")
  );
}
