/**
 * Campaign links: festivaloftrust.com/campaign/[slug], forwarded to a
 * crowdfunding page elsewhere.
 *
 * A property of the festival: one address, one destination. The address is
 * ours and stays put; the destination may move.
 */
import { serverSupabase } from "@/lib/supabase/server";

const SLUG = /^[a-z0-9][a-z0-9-]{0,58}[a-z0-9]$/;

/** Lowercase, letters, digits and single hyphens. Same spirit as a marker. */
export function cleanSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return SLUG.test(slug);
}

/**
 * A destination, or the reason it is not one. https only: the link carries
 * our name, so it may not send anyone somewhere unencrypted or stranger.
 */
export function checkTarget(raw: string): { url: string } | { error: string } {
  let value = raw.trim();
  if (!value) return { error: "where should the link go?" };
  if (!/^[a-z]+:\/\//i.test(value)) value = `https://${value}`;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { error: "that does not look like a web address" };
  }
  if (parsed.protocol !== "https:") return { error: "only https addresses can be used" };
  if (!parsed.hostname.includes(".")) return { error: "that does not look like a web address" };
  const host = parsed.hostname.toLowerCase();
  if (host === "festivaloftrust.com" || host.endsWith(".festivaloftrust.com")) {
    return { error: "a campaign link forwards to another site" };
  }
  if (parsed.href.length > 2000) return { error: "that address is too long" };
  return { url: parsed.href };
}

/** A first suggestion: the festival's address, squeezed, plus the year. */
export function suggestSlug(marker: string, startsOn: string | null): string {
  const year = (startsOn ? new Date(startsOn) : new Date()).getFullYear() % 100;
  const base = marker.replace(/-/g, "").slice(0, 56) || "festival";
  return `${base}${String(year).padStart(2, "0")}`;
}

/** Where a campaign address forwards, or null for no such link. */
export async function followCampaign(slug: string): Promise<string | null> {
  if (!isValidSlug(slug)) return null;
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("follow_campaign", { p_slug: slug });
  if (error) {
    console.error("[campaigns] could not follow", error.message);
    return null;
  }
  return typeof data === "string" ? data : null;
}
