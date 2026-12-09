"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Campaign } from "@/lib/campaigns";
import { input, primary, quiet } from "@/components/ui";
import { addCampaignLink, removeCampaignLink, saveCampaignLink } from "./actions";

/**
 * Campaign links: a short address on this site that forwards to a
 * crowdfunding page elsewhere. One form per link, like the agenda, so saving
 * one never resubmits the others.
 */
export function Campaigns({
  marker,
  campaigns,
  site,
  suggestion,
}: {
  marker: string;
  campaigns: Campaign[];
  /** The site's origin, e.g. https://festivaloftrust.com */
  site: string;
  /** A first address to offer, e.g. lwandle26. */
  suggestion: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const addForm = useRef<HTMLFormElement>(null);
  const host = site.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const taken = new Set(campaigns.map((c) => c.slug));
  const offered = taken.has(suggestion) ? "" : suggestion;

  const run = (work: () => Promise<{ error?: string }>) =>
    start(async () => {
      const r = await work();
      setError(r.error ?? null);
      if (!r.error) router.refresh();
    });

  const copy = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(`${site}/campaign/${slug}`);
      setCopied(slug);
      setTimeout(() => setCopied((c) => (c === slug ? null : c)), 2000);
    } catch {
      setError("could not copy; select the address and copy it by hand");
    }
  };

  const slugInput = (defaultValue: string, id: string) => (
    <div className="border-ink/20 focus-within:border-ink/40 focus-within:ring-ink/[0.06] flex items-center rounded-lg border bg-white pl-3.5 transition-colors focus-within:ring-4">
      <span className="text-ink/45 shrink-0 text-base">{host}/campaign/</span>
      <input
        id={id}
        name="slug"
        required
        defaultValue={defaultValue}
        placeholder="lwandle26"
        autoCapitalize="none"
        spellCheck={false}
        className="w-full bg-transparent py-2.5 pr-3.5 text-base outline-none"
      />
    </div>
  );

  return (
    <div>
      <h2 className="text-xl font-bold">Campaign links</h2>
      <p className="text-ink/55 mt-1 max-w-xl text-sm">
        A short address on this site that forwards to your crowdfunding page,
        for example on voordekunst.nl. Share this link, not the long one: when
        a new round opens, point it somewhere new and every flyer still works.
      </p>

      {campaigns.length > 0 && (
        <ul className="divide-ink/10 mt-6 divide-y">
          {campaigns.map((c) => (
            <li key={c.id} className="py-5 first:pt-0">
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                <a
                  href={`${site}/campaign/${c.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium underline decoration-ink/25 underline-offset-4 hover:decoration-ink"
                >
                  {host}/campaign/{c.slug}
                </a>
                <button type="button" onClick={() => copy(c.slug)} className={quiet}>
                  {copied === c.slug ? "Copied" : "Copy"}
                </button>
                <span className="text-ink/50 text-sm">
                  {c.visits === 1 ? "1 visit" : `${c.visits} visits`}
                </span>
              </div>
              <form action={(fd) => run(() => saveCampaignLink(marker, fd))}>
                <input type="hidden" name="id" value={c.id} />
                <label className="sr-only" htmlFor={`campaign-slug-${c.id}`}>
                  Address
                </label>
                {slugInput(c.slug, `campaign-slug-${c.id}`)}
                <label className="sr-only" htmlFor={`campaign-target-${c.id}`}>
                  Forwards to
                </label>
                <input
                  id={`campaign-target-${c.id}`}
                  name="target_url"
                  type="url"
                  required
                  defaultValue={c.target_url}
                  className={`${input} mt-2`}
                />
                <div className="mt-2 flex gap-3">
                  <button type="submit" disabled={pending} className={quiet}>
                    Save link
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      if (
                        confirm(
                          `Remove ${host}/campaign/${c.slug}? Anyone who has it will land on a page that does not exist.`,
                        )
                      ) {
                        run(() => removeCampaignLink(marker, c.id));
                      }
                    }}
                    className={quiet}
                  >
                    Remove
                  </button>
                </div>
              </form>
            </li>
          ))}
        </ul>
      )}

      <form
        ref={addForm}
        className={campaigns.length > 0 ? "border-ink/12 mt-6 border-t pt-6" : "mt-6"}
        action={(fd) =>
          run(async () => {
            const r = await addCampaignLink(marker, fd);
            if (!r.error) addForm.current?.reset();
            return r;
          })
        }
      >
        <label className="text-ink/80 block text-sm font-medium" htmlFor="campaign-slug-new">
          New link
        </label>
        <div className="mt-2">{slugInput(offered, "campaign-slug-new")}</div>
        <input
          name="target_url"
          type="url"
          required
          aria-label="Forwards to"
          placeholder="https://www.voordekunst.nl/projecten/..."
          className={`${input} mt-2`}
        />
        <div className="mt-3">
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "Saving…" : "Make the link"}
          </button>
        </div>
      </form>

      {error && <p className="mt-4 max-w-xl text-sm text-red-700">{error}</p>}
    </div>
  );
}
