import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { followCampaign } from "@/lib/campaigns";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * festivaloftrust.com/campaign/[slug]: count the visit, then forward.
 *
 * A page rather than a route handler so an unknown link gets the site's own
 * not-found page instead of a bare 404.
 */
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const target = await followCampaign(slug.toLowerCase());
  if (!target) notFound();
  redirect(target);
}
