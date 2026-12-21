import type { Metadata } from "next";
import Link from "next/link";
import { Doc } from "@/components/doc";

// Kept TRUE the same way the privacy statement is: if the site ever sets a
// cookie this page does not name, this page is the bug — and a consent
// banner becomes legally required the moment a non-essential one appears.

export const metadata: Metadata = {
  title: "Cookie policy",
  description: "The cookies festivaloftrust.com sets, and why there is no banner about them.",
};

export default function Page() {
  return (
    <Doc
      title="Cookie policy"
      standfirst="The cookies this site sets, and why there is no banner about them."
      updated="21 December 2026"
    >
      <h2>1. What we set</h2>
      <p>
        One kind of cookie, and only for people who sign in: the cookie that
        keeps an organiser signed in to the planner, set by Supabase, our
        sign-in provider. It exists so you do not have to ask for a new email
        link on every page.
      </p>
      <p>
        One more, only if you use the{" "}
        {/* A static page outside the app: a plain link, not next/link. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/budget">budget calculator</a>: a cookie named{" "}
        <code>fot_budget_v1</code> remembers the choices you made there, such
        as country, group size and any prices you changed, so they are still
        there when you come back. It lasts one year. Your browser&rsquo;s own
        storage holds the same choices if cookies are off. Your name, company,
        email and event place are never stored: they only go onto the PDF,
        made in your browser. Nothing from the calculator is sent to us.
      </p>
      <p>
        A visitor who only reads the other pages gets no cookies at all.
      </p>

      <h2>2. What we do not set</h2>
      <p>
        No advertising cookies, no analytics cookies, no social media pixels,
        and no third party sets a cookie through us. That is why the site
        shows no cookie banner: consent is only required for cookies beyond
        the strictly necessary, and we have none.
      </p>

      <h2>3. If this changes</h2>
      <p>
        Should the site ever need a cookie beyond the strictly necessary, we
        will ask before setting it, and this page will say what it is for.
      </p>

      <h2>4. Contact</h2>
      <p>
        Questions about cookies or data:{" "}
        <a href="mailto:hello@festivaloftrust.com">hello@festivaloftrust.com</a>
        . More in the <Link href="/privacy">privacy statement</Link> and the{" "}
        <Link href="/terms">general terms</Link>.
      </p>
    </Doc>
  );
}
