"use server";

/**
 * Festivals: the app's own record of which festival is at which address, who
 * owns it, and which Fibre run it is planned in.
 *
 * Reads and writes go through the signed-in organiser's Supabase session, so
 * RLS decides what they can see. Nothing here trusts a marker from the URL to
 * mean the caller is entitled to it — the policy does that.
 */

import { serverSupabase } from "@/lib/supabase/server";
import { bookSupabase } from "@/lib/supabase/service";
import {
  startRun,
  getThread,
  listFlows,
  listEnrolments,
  publicEnrol,
  publishThread,
  patchThread,
  FibreError,
} from "@/lib/fibre";
import {
  creditOnThread,
  joinOrganisation,
  linkHostOrganisation,
  linkOrganiser,
  noteActivity,
} from "@/lib/contact-graph";

export type FestivalStatus = "draft" | "submitted" | "live";

export type Festival = {
  id: string;
  marker: string;
  name: string;
  status: FestivalStatus;
  summary: string | null;
  place: string | null;
  starts_on: string | null;
  cover_url: string | null;
  fibre_run_id: string | null;
  host_org_id: string | null;
  thread_id: string | null;
  thread_slug: string | null;
  owner_id: string;
  created_at: string;

  // The event's own settings. Mirrored from The Thread's columns and pushed
  // there on save, because a festival is planned before it has a page to hold
  // them.
  timezone: string;
  language: "en" | "nl" | "es" | "pt" | "de";
  requires_approval: boolean;
  public_interaction: "page" | "popup";
  share_participants_public: boolean;
  share_participants_participants: boolean;
  capacity: number | null;
  is_public_listed: boolean;
  show_public_agenda: boolean;
  /** Who is behind it, in the organisers own words. Public. */
  organiser_note: string | null;
  /** Address, times, what to bring — the practical card on the page. */
  practical_info: string | null;

  /** The Thread structure this festival is built from. Applied at publish. */
  thread_template_id: string | null;

  /** festivaloftrust.com/campaign/[campaign_slug] forwards to campaign_url. */
  campaign_slug: string | null;
  campaign_url: string | null;

  /**
   * Bumped by the touch_updated_at trigger on every write. The settings form
   * keys off it so a save actually re-renders — see event-settings.tsx.
   */
  updated_at: string;
};

// One string literal, not a concatenation: supabase-js reads this at type
// level to shape the row, and it can only do that for a literal.
const COLUMNS =
  "id, marker, name, status, summary, place, starts_on, cover_url, fibre_run_id, host_org_id, thread_id, thread_slug, owner_id, created_at, timezone, language, requires_approval, public_interaction, share_participants_public, share_participants_participants, capacity, is_public_listed, show_public_agenda, thread_template_id, campaign_slug, campaign_url, updated_at";

/**
 * The festivals this person actually works on.
 *
 * Filtered here rather than left to RLS. `can_see_festival` is true for every
 * live festival, because the public page reads through the same policy — so
 * selecting the table plainly returns everybody's published festivals, and
 * "Your festivals" listed one you had no part in and could not open.
 */
export async function listFestivals(): Promise<Festival[]> {
  const supabase = await serverSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];

  const { data: memberships } = await supabase
    .from("festival_member")
    .select("festival_id")
    .eq("user_id", auth.user.id);
  const ids = (memberships ?? []).map((m: { festival_id: string }) => m.festival_id);

  let query = supabase.from("festival").select(COLUMNS);
  query = ids.length
    ? query.or(`owner_id.eq.${auth.user.id},id.in.(${ids.join(",")})`)
    : query.eq("owner_id", auth.user.id);

  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) return [];
  return (data ?? []) as Festival[];
}

/** One festival by its public marker. RLS returns nothing if it is not theirs. */
export async function festivalByMarker(marker: string): Promise<Festival | null> {
  const supabase = await serverSupabase();
  const { data } = await supabase
    .from("festival")
    .select(COLUMNS)
    .eq("marker", marker)
    .maybeSingle();
  return (data as Festival) ?? null;
}

/**
 * The first festival, made the moment an approved organiser has none.
 *
 * Approval is the answer to "may I run a Festival of Trust", so the next thing
 * they see should be their festival, not an empty page and a button. Created
 * as them rather than at approval time, because the insert policy requires
 * owner_id = auth.uid() — an admin cannot write a festival for someone else,
 * and should not be able to.
 *
 * Runs once: the moment they own one, this does nothing forever after.
 */
export async function ensureFirstFestival(profile: {
  fullName: string | null;
  organisation: string | null;
}): Promise<Festival | null> {
  const mine = await listFestivals();
  if (mine.length > 0) return null;

  const source = profile.organisation?.trim() || profile.fullName?.trim() || "";
  const base =
    source
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "festival-of-trust";
  // The check constraint wants at least three characters, first and last
  // alphanumeric.
  const seed = base.length >= 3 ? base : `${base}-festival`;

  const taken = new Set(await takenMarkers());
  let marker = seed;
  for (let n = 2; taken.has(marker); n++) marker = `${seed}-${n}`;

  const made = await createFestival({
    name: profile.organisation?.trim()
      ? `Festival of Trust — ${profile.organisation.trim()}`
      : "Festival of Trust",
    marker,
    ...(profile.organisation?.trim() ? { hostOrganisation: profile.organisation.trim() } : {}),
  });
  if ("error" in made) {
    // Silence here is how the first festival went missing without a trace.
    console.error("[festivals] could not create the first festival", made.error);
    return null;
  }
  return made.festival;
}

/** Markers already in use, so suggestions can avoid them. */
export async function takenMarkers(): Promise<string[]> {
  const supabase = await serverSupabase();
  const { data } = await supabase.from("festival").select("marker");
  return (data ?? []).map((r: { marker: string }) => r.marker);
}

/**
 * Create a festival and its Fibre run.
 *
 * Two systems, so two steps. The row is written first and carries the identity;
 * the run's source_ref is that id, which is what makes the marker free to
 * change later without spawning a second run. If the run cannot be started the
 * festival still exists and can be retried — creation is idempotent on
 * source_ref, so a retry attaches the same run rather than a second one.
 */
export async function createFestival(input: {
  name: string;
  marker: string;
  place?: string;
  hostOrganisation?: string;
  hostOrgId?: string;
}): Promise<{ festival: Festival } | { error: string }> {
  const supabase = await serverSupabase();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "not signed in" };

  const { data: row, error } = await supabase
    .from("festival")
    .insert({
      name: input.name,
      marker: input.marker,
      place: input.place ?? null,
      owner_id: user.user.id,
    })
    .select(COLUMNS)
    .single();

  if (error) {
    // 23505 is the unique index on marker.
    if (error.code === "23505") return { error: "that address is already taken" };

    // 42501 is the insert policy: owner_id = auth.uid() and an approved
    // organiser and status 'draft'. The message names none of them, so say
    // which one actually failed rather than making someone read the schema.
    if (error.code === "42501") {
      const { data: row } = await supabase
        .from("organiser")
        .select("id, status")
        .eq("id", user.user.id)
        .maybeSingle();
      const me = row as { id: string; status: string } | null;
      if (!me) {
        return {
          error: `signed in as ${user.user.email} (${user.user.id}) but there is no organiser record for that account — the approved one belongs to a different account with the same address`,
        };
      }
      if (me.status !== "approved") {
        return { error: `this account is ${me.status}, not approved` };
      }
      return { error: `refused by the database for ${user.user.email} (${user.user.id})` };
    }
    return { error: error.message };
  }
  const festival = row as Festival;

  // Put the people into the contact graph before the run, so the run can carry
  // the organisation and the timeline entry has someone to belong to. None of
  // this is allowed to stop a festival being created.
  const profile = await supabase
    .from("organiser")
    .select("full_name, organisation, fibre_person_id")
    .eq("id", user.user.id)
    .maybeSingle();
  if (profile.error) {
    // A missing column here used to fail silently and take the whole contact
    // link with it, leaving a festival with nobody attached.
    console.error("[festivals] could not read the organiser profile", profile.error.message);
  }
  const me = profile.data as
    | { full_name: string | null; organisation: string | null; fibre_person_id: string | null }
    | null;

  let personId = me?.fibre_person_id ?? null;
  if (!personId) {
    const linked = await linkOrganiser({
      userId: user.user.id,
      email: user.user.email ?? "",
      name: me?.full_name ?? null,
    });
    personId = linked.personId;
    if (personId) {
      await supabase
        .from("organiser")
        .update({ fibre_person_id: personId, fibre_linked_at: new Date().toISOString() })
        .eq("id", user.user.id);
    }
  }

  const orgName = input.hostOrganisation ?? me?.organisation ?? null;
  let hostOrgId = input.hostOrgId ?? null;
  if (!hostOrgId && orgName) {
    hostOrgId = (await linkHostOrganisation(festival.id, orgName)).personId;
  }

  // Both ends exist now, so draw the edge between them. Until this, the
  // workspace knew the organiser and knew the host organisation and could not
  // say the organiser was of that organisation.
  if (personId && hostOrgId) {
    await joinOrganisation({
      personRecordId: `organiser:${user.user.id}`,
      festivalId: festival.id,
      title: "Organiser",
    });
  }

  try {
    const { flows } = await listFlows();
    const flow = flows?.find((f) => f.system_key === "fot_festival");
    if (!flow) return { festival };

    const run = await startRun(flow.id, {
      subject_label: input.name,
      source_ref: festival.id,
      ...(hostOrgId ? { organisation_id: hostOrgId } : {}),
      ...(personId ? { person_id: personId } : {}),
    });

    await noteActivity({
      type: "fot_planner_plan_created",
      subject: `Started planning ${input.name}`,
      ...(personId ? { personId } : {}),
      ...(hostOrgId ? { organisationId: hostOrgId } : {}),
    });

    const { data: updated } = await supabase
      .from("festival")
      .update({ fibre_run_id: run.id, host_org_id: hostOrgId })
      .eq("id", festival.id)
      .select(COLUMNS)
      .single();
    return { festival: (updated as Festival) ?? festival };
  } catch (e) {
    // The festival exists; only the run is missing. Better to hand it back and
    // let the organiser retry than to delete a row they just made.
    console.error("[festivals] run creation failed", e instanceof FibreError ? e.detail : e);
    return { festival };
  }
}

/**
 * What the signed-in person may do on a festival.
 *
 * An organiser runs it; a host helps run it and does not see the money. That
 * distinction is the only reason this returns a role rather than a boolean.
 */
export type Access = { role: "organiser" | "host"; canSeeMoney: boolean };

export async function accessTo(festival: Festival): Promise<Access | null> {
  const supabase = await serverSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  if (festival.owner_id === auth.user.id) {
    return { role: "organiser", canSeeMoney: true };
  }
  const { data } = await supabase
    .from("festival_member")
    .select("role")
    .eq("festival_id", festival.id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!data) return null;

  const role = (data as { role: "organiser" | "host" }).role;
  return { role, canSeeMoney: role === "organiser" };
}

/**
 * Move a festival to a new address.
 *
 * The marker is an address, not an identity: the run, the thread and every
 * activity are keyed to the festival's id, so this changes where people find
 * it and nothing else.
 *
 * Two things it does not do. The old address stops working — there is no
 * redirect table, and inventing one for a festival nobody has linked to yet
 * would be building for a problem that has not happened. And The Thread's own
 * slug does not move: its PATCH does not accept one, so the public page there
 * keeps the address it was published under.
 */
export async function changeMarker(
  festival: Festival,
  marker: string,
): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { error } = await supabase.from("festival").update({ marker }).eq("id", festival.id);
  if (!error) return {};
  // 23505 is the unique index — someone else holds it, possibly on a draft
  // this organiser cannot see.
  return { error: error.code === "23505" ? "that address is already taken" : error.message };
}

export type EventSettings = {
  name: string;
  summary: string | null;
  place: string | null;
  starts_on: string | null;
  timezone: string;
  language: Festival["language"];
  requires_approval: boolean;
  public_interaction: Festival["public_interaction"];
  share_participants_public: boolean;
  share_participants_participants: boolean;
  capacity: number | null;
  is_public_listed: boolean;
  show_public_agenda: boolean;
  /** Stays here: The Thread has no seat for it. */
  organiser_note: string | null;
  practical_info: string | null;
  /**
   * Only settable while the festival is unpublished — a template seeds a
   * page's items when it is created, so choosing a different one afterwards
   * would either duplicate them or do nothing. The settings screen stops
   * offering it once the page exists.
   */
  thread_template_id: string | null;
  /** Stays here, like the note: the crowdfunding link and its address. */
  campaign_slug: string | null;
  campaign_url: string | null;
};

/**
 * What The Thread gets as the intention: the festival's own record lives
 * here, full length and with its formatting marks; the platform's column
 * caps at 2000 characters and renders plain text, so it receives a stripped,
 * capped preview rather than a refusal.
 */
function plainIntention(summary: string | null): string | null {
  if (!summary) return summary;
  const plain = summary
    .replace(/\[([^\]]+)\]\((?:https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,3} /gm, "");
  if (plain.length <= 2000) return plain;
  return plain.slice(0, 1999).replace(/\s+\S*$/, "") + "\u2026";
}

/**
 * Save the event's settings, here and on its public page.
 *
 * Written locally first, because the festival is the record and the thread is
 * a projection of it. If the push fails the settings are still saved and the
 * next save retries — better than refusing an edit because a second system was
 * briefly unhappy, and better than the silent version, which is how the whole
 * Thread integration went unnoticed for ten days.
 */
export async function saveEventSettings(
  festival: Festival,
  input: EventSettings,
): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  // .select() on purpose. Without it an update that matches NO ROWS returns
  // { error: null } — PostgREST does not treat "changed nothing" as a failure.
  // That is indistinguishable from a save that worked, which is exactly how a
  // setting can appear to revert with no error anywhere: the write silently
  // touched nothing. Asking for the row back turns that into something we can
  // say out loud.
  const { data, error } = await supabase
    .from("festival")
    .update(input)
    .eq("id", festival.id)
    .select("id");
  if (error) {
    // The marker has its own path; the only other unique field saved here is
    // the campaign address.
    if (error.code === "23505") return { error: "that campaign address is already taken" };
    return { error: error.message };
  }
  if (!data || data.length === 0) {
    return {
      error:
        "the save did not reach the database — nothing was changed. " +
        "This is usually a permission rule refusing the row rather than an error.",
    };
  }

  if (!festival.thread_id || !process.env.FIBRE_APP_KEY) return {};

  try {
    await patchThread(festival.thread_id, {
      title: input.name,
      intention: plainIntention(input.summary),
      starts_on: input.starts_on,
      // A Festival of Trust is one day. The Thread wants both ends, so the end
      // is the start rather than a second question nobody should be asked.
      ends_on: input.starts_on,
      timezone: input.timezone,
      language: input.language,
      requires_approval: input.requires_approval,
      public_interaction: input.public_interaction,
      share_participants_public: input.share_participants_public,
      share_participants_participants: input.share_participants_participants,
      capacity: input.capacity,
      is_public_listed: input.is_public_listed,
      // show_public_agenda stays here: The Thread's agenda is still being
      // built, so there is no column over there to mirror it into yet.
    });
  } catch (e) {
    const detail = e instanceof FibreError ? e.detail : String(e);
    return { error: `saved here, but the public page said: ${detail}` };
  }
  return {};
}

export type AgendaItem = {
  id: string;
  festival_id: string;
  title: string;
  description: string | null;
  position: number;
};

/**
 * The programme, in the organiser's order. Readable by whoever may see the
 * festival — which makes it public exactly when the festival is, previewable
 * by its own people before that.
 */
export async function agendaFor(festivalId: string): Promise<AgendaItem[]> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase
    .from("festival_agenda_item")
    .select("id, festival_id, title, description, position")
    .eq("festival_id", festivalId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) {
    // Empty is also what "no programme yet" returns, so log it or an outage
    // reads as a festival without a plan for the day.
    console.error("[festivals] could not read the agenda", error.message);
    return [];
  }
  return (data ?? []) as AgendaItem[];
}

/**
 * Who owns a festival, for showing above its title.
 *
 * Returns null when the row is not readable, which is not an error: the
 * `organiser` table is selectable only by the person themselves or an admin
 * (organiser_select_self), and that table also holds their email and the reason
 * they applied. A host working on somebody else's festival therefore sees no
 * name rather than being handed the row — and widening the policy to fix a
 * label would hand over the rest of it too.
 */
export async function organiserFor(
  ownerId: string,
): Promise<{
  full_name: string | null;
  organisation: string | null;
  email: string;
} | null> {
  const supabase = await serverSupabase();
  const { data } = await supabase
    .from("organiser")
    .select("full_name, organisation, email")
    .eq("id", ownerId)
    .maybeSingle();
  return (
    (data as {
      full_name: string | null;
      organisation: string | null;
      email: string;
    } | null) ?? null
  );
}

/** New items land at the end: one past the highest position there is. */
export async function addAgendaItem(
  festivalId: string,
  title: string,
  description: string | null,
): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { data: last } = await supabase
    .from("festival_agenda_item")
    .select("position")
    .eq("festival_id", festivalId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("festival_agenda_item").insert({
    festival_id: festivalId,
    title,
    description,
    position: ((last as { position: number } | null)?.position ?? -1) + 1,
  });
  return error ? { error: error.message } : {};
}

export async function updateAgendaItem(
  id: string,
  title: string,
  description: string | null,
): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { error } = await supabase
    .from("festival_agenda_item")
    .update({ title, description })
    .eq("id", id);
  return error ? { error: error.message } : {};
}

export async function deleteAgendaItem(id: string): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { error } = await supabase
    .from("festival_agenda_item")
    .delete()
    .eq("id", id);
  return error ? { error: error.message } : {};
}

/** Submit a draft for review. Going live is the admin's to grant. */
export async function submitForReview(id: string): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { error } = await supabase
    .from("festival")
    .update({ status: "submitted", submitted_at: new Date().toISOString() })
    .eq("id", id);
  return error ? { error: error.message } : {};
}

export type Member = {
  user_id: string;
  role: "organiser" | "host";
  email: string | null;
};

export type Invite = {
  id: string;
  email: string;
  role: "organiser" | "host";
  invited_at: string;
};

/** Who is on a festival, and who has been asked but not yet arrived. */
export async function collaborators(
  festivalId: string,
): Promise<{ members: Member[]; invites: Invite[] }> {
  const supabase = await serverSupabase();
  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase
      .from("festival_member")
      .select("user_id, role, organiser:organiser!inner(email)")
      .eq("festival_id", festivalId),
    supabase
      .from("festival_invite")
      .select("id, email, role, invited_at")
      .eq("festival_id", festivalId)
      .is("claimed_at", null)
      .order("invited_at"),
  ]);

  return {
    members: (members ?? []).map((m) => {
      const row = m as unknown as {
        user_id: string;
        role: "organiser" | "host";
        organiser: { email: string } | { email: string }[] | null;
      };
      const org = Array.isArray(row.organiser) ? row.organiser[0] : row.organiser;
      return { user_id: row.user_id, role: row.role, email: org?.email ?? null };
    }),
    invites: (invites ?? []) as Invite[],
  };
}

/**
 * Invite someone by email.
 *
 * Addressed to an address rather than a user, because the people worth inviting
 * are usually the ones who have not signed in yet. It becomes a membership the
 * first time that address does.
 */
export async function invite(
  festivalId: string,
  email: string,
  role: "organiser" | "host",
): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from("festival_invite").insert({
    festival_id: festivalId,
    email: email.trim().toLowerCase(),
    role,
    invited_by: auth.user?.id,
  });
  if (error) {
    if (error.code === "23505") return { error: "already invited" };
    return { error: error.message };
  }
  return {};
}

export async function withdrawInvite(id: string): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { error } = await supabase.from("festival_invite").delete().eq("id", id);
  return error ? { error: error.message } : {};
}

export async function removeMember(
  festivalId: string,
  userId: string,
): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { error } = await supabase
    .from("festival_member")
    .delete()
    .eq("festival_id", festivalId)
    .eq("user_id", userId);
  return error ? { error: error.message } : {};
}

/**
 * A festival's public face.
 *
 * Only live ones. A draft returns nothing, so an unpublished marker is
 * indistinguishable from one that was never taken — which is what stops the
 * public page being used to discover what is being planned.
 */
export async function liveFestival(marker: string): Promise<Festival | null> {
  const supabase = await serverSupabase();
  const { data } = await supabase
    .from("festival")
    .select(COLUMNS)
    .eq("marker", marker)
    .eq("status", "live")
    .maybeSingle();
  return (data as Festival) ?? null;
}

/**
 * The public calendar: live festivals that asked to be listed, still ahead of
 * today or not yet dated. Anyone may read these — RLS lets every live
 * festival through — so this is the same view each festival's own page gives,
 * just all of them at once, dated ones first.
 */
export async function upcomingFestivals(): Promise<Festival[]> {
  const supabase = await serverSupabase();
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("festival")
    .select(COLUMNS)
    .eq("status", "live")
    .eq("is_public_listed", true)
    .or(`starts_on.gte.${today},starts_on.is.null`)
    .order("starts_on", { ascending: true, nullsFirst: false });
  if (error) {
    // Empty is also what "none published yet" returns, so log it or an
    // outage reads as an empty calendar.
    console.error("[festivals] could not list upcoming festivals", error.message);
    return [];
  }
  return (data ?? []) as Festival[];
}

/**
 * The public page, or a preview of it.
 *
 * A draft stays nothing to everyone — that is what stops this page being used
 * to find out what is being planned. But its own organiser and hosts should be
 * able to look at what they are about to publish, and the only honest way to
 * check a public page is to see the public page.
 *
 * So: live for anyone, and otherwise whatever RLS already lets this caller
 * see. No new permission — accessTo decides, exactly as it does in the
 * planner.
 */
export async function publicFestival(
  marker: string,
): Promise<{ festival: Festival; preview: boolean } | null> {
  const live = await liveFestival(marker);
  if (live) return { festival: live, preview: false };

  const festival = await festivalByMarker(marker);
  if (!festival) return null;
  const access = await accessTo(festival);
  return access ? { festival, preview: true } : null;
}

/**
 * The festival's own guest book, written with the service role at the moment
 * of registration — the visitor has no session, and the table has no public
 * insert door on purpose. A failure here is logged, never surfaced: the
 * registration itself already landed on the platform.
 */
async function recordAttendee(
  festival: Festival,
  input: { name: string; email: string; phone?: string | null; requestId: string },
): Promise<string | null> {
  const admin = await bookSupabase();
  if (!admin) {
    console.error("[festivals] attendee book skipped — service credentials missing");
    return null;
  }
  const { data, error } = await admin
    .from("festival_attendee")
    .insert({
      festival_id: festival.id,
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      request_id: input.requestId,
    })
    .select("id")
    .single();
  // 23505 is the request_id unique index: the same registration retried —
  // the ticket is the existing row's.
  if (error && error.code === "23505") {
    const { data: existing } = await admin
      .from("festival_attendee")
      .select("id")
      .eq("request_id", input.requestId)
      .maybeSingle();
    return (existing as { id: string } | null)?.id ?? null;
  }
  if (error) {
    console.error("[festivals] attendee book write failed", error.message);
    return null;
  }
  return (data as { id: string } | null)?.id ?? null;
}

/**
 * The team's view of the book. RLS opens it to the festival's own people.
 */
export type Attendee = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  created_at: string;
  arrived_at: string | null;
};

export async function attendeesFor(festivalId: string): Promise<Attendee[]> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase
    .from("festival_attendee")
    .select("id, name, email, phone, created_at, arrived_at")
    .eq("festival_id", festivalId)
    .order("created_at", { ascending: true });
  if (error) {
    console.error("[festivals] could not read the attendee book", error.message);
    return [];
  }
  return (data ?? []) as Attendee[];
}

/**
 * Whether the doors are open.
 *
 * Asked of the platform at view time rather than stored, because the answer
 * moves without us: the thread goes active on the cron's clock or from The
 * Thread's own UI, and a stored copy would say "closed" while the doors stood
 * open. One request per view is what force-dynamic already costs.
 */
export async function registrationFor(
  festival: Festival,
): Promise<{ open: boolean } | null> {
  if (!festival.thread_id || !process.env.FIBRE_APP_KEY) return null;
  try {
    const thread = await getThread(festival.thread_id);
    return { open: thread.status === "active" };
  } catch (e) {
    // The page must render without the platform; the form just is not there.
    console.error("[festivals] could not read the thread for registration", {
      marker: festival.marker,
      detail: e instanceof FibreError ? e.detail : String(e),
    });
    return null;
  }
}

/**
 * Register someone, right here on the page. The submission goes to The
 * Thread's own public enrol endpoint — the visitor never leaves the site,
 * and the registration lands exactly where it always did. The storefront
 * slugs are resolved at submit time, so a renamed storefront keeps working.
 */
export async function registerAttendee(
  festival: Festival,
  input: { name: string; email: string; phone?: string | null; requestId: string },
): Promise<{ error?: string; ticket?: string }> {
  if (!festival.thread_id || !process.env.FIBRE_APP_KEY) {
    return { error: "Registration is not open yet." };
  }
  try {
    const thread = await getThread(festival.thread_id);
    if (!thread.organiser?.slug || !thread.slug) {
      return { error: "Registration is not open yet." };
    }
    await publicEnrol({
      organiser_slug: thread.organiser.slug,
      thread_slug: thread.slug,
      name: input.name,
      email: input.email,
      // The tick is checked before this is called; the platform requires it
      // and records which document was agreed to.
      policy_accepted: true,
      policy_version: "festivaloftrust.com/privacy 2026-08-29",
      request_id: input.requestId,
    });
    const ticket = await recordAttendee(festival, input);
    return ticket ? { ticket } : {};
  } catch (e) {
    const detail = e instanceof FibreError ? e.detail : String(e);
    console.error("[festivals] registration failed", {
      marker: festival.marker,
      detail,
    });
    if (detail.includes("full")) return { error: "This festival is full." };
    if (detail.includes("closed")) {
      return { error: "Registration is not open right now." };
    }
    return {
      error: "The registration did not go through — try again in a moment.",
    };
  }
}

/**
 * Publish the festival as a public page in The Thread.
 *
 * Created in draft: approval here means "this may exist publicly", not "open
 * the doors". Someone still decides when registration opens, in The Thread.
 *
 * Idempotent on `source_ref`, so a retried publish returns the page that
 * already exists rather than a second one.
 */
export async function publishToThread(
  festival: Festival,
): Promise<{ threadId: string } | { error: string }> {
  if (!process.env.FIBRE_APP_KEY) return { error: "not configured" };
  // Already has a page: this is a re-publish after a take-offline, so put the
  // listing back rather than returning a thread that is still hidden. Without
  // this, "Take offline" would be a one-way door.
  if (festival.thread_id) {
    try {
      // Re-listing is not enough: taking a festival offline may have left the
      // page as a draft, and a draft is a 404 to the public however it is
      // listed. Putting it back means both.
      await patchThread(festival.thread_id, { is_public_listed: true, status: "active" });
    } catch (e) {
      return { error: e instanceof FibreError ? e.detail : String(e) };
    }
    const db = await serverSupabase();
    await db
      .from("festival")
      .update({ published_at: new Date().toISOString() })
      .eq("id", festival.id);
    return { threadId: festival.thread_id };
  }

  const supabase = await serverSupabase();
  const { data: owner } = await supabase
    .from("organiser")
    .select("id, email, full_name, fibre_person_id")
    .eq("id", festival.owner_id)
    .maybeSingle();
  const org = owner as
    | { id: string; email: string; full_name: string | null; fibre_person_id: string | null }
    | null;
  if (!org) return { error: "the festival has no organiser record" };

  // Make sure the organiser is in the contact graph, so the activity below
  // lands on their timeline. Not a precondition of publishing: the page is the
  // workspace's, and refusing to publish because a contact could not be linked
  // would block the festival for a reason that has nothing to do with it.
  let personId = org.fibre_person_id;
  if (!personId) {
    const linked = await linkOrganiser({
      userId: org.id,
      email: org.email,
      name: org.full_name,
    });
    personId = linked.personId;
    if (personId) {
      await supabase
        .from("organiser")
        .update({ fibre_person_id: personId, fibre_linked_at: new Date().toISOString() })
        .eq("id", org.id);
    }
  }

  try {
    const thread = await publishThread({
      title: festival.name,
      format: "event",
      slug: festival.marker,
      intention: festival.summary,
      starts_on: festival.starts_on,
      source_ref: festival.id,
      // The structure the organiser chose. Only applies here, at creation:
      // a template seeds the page's items, so it cannot be re-applied later.
      template_id: festival.thread_template_id,
    });

    // Carry the settings the organiser chose while it was a draft. They are
    // held on the festival precisely because there was no thread to hold them
    // then; this is the moment there is one.
    //
    // status: "active" is the publish. program.status defaults to 'draft' and
    // nothing here was setting it, so every festival published from the planner
    // stayed a draft on the platform — and The Thread serves a draft as a 404
    // to anyone who is not a member of the owning workspace. The page existed
    // and the public could not open it.
    //
    // One act, not two: active means the page is live AND enrolment is open.
    // See §3 of docs/brief-thread-event-settings.md, which asks that the two
    // systems not drift on what "live" means.
    await patchThread(thread.id, {
      status: "active",
      ends_on: festival.starts_on,
      timezone: festival.timezone,
      language: festival.language,
      requires_approval: festival.requires_approval,
      public_interaction: festival.public_interaction,
      share_participants_public: festival.share_participants_public,
      share_participants_participants: festival.share_participants_participants,
      capacity: festival.capacity,
      is_public_listed: festival.is_public_listed,
    });

    await supabase
      .from("festival")
      .update({
        thread_id: thread.id,
        thread_slug: thread.slug,
        published_at: new Date().toISOString(),
      })
      .eq("id", festival.id);

    // Hosts who joined while this was a draft could not be named on a page
    // that did not exist. Now it does. Idempotent per (page, person), so the
    // next publish or claim repairs any that fail here.
    const { data: memberRows } = await supabase
      .from("festival_member")
      .select("user_id")
      .eq("festival_id", festival.id);
    for (const m of (memberRows ?? []) as { user_id: string }[]) {
      await creditOnThread({ personRecordId: `host:${m.user_id}`, threadId: thread.id });
    }

    await noteActivity({
      type: "fot_planner_festival_published",
      subject: `Published ${festival.name}`,
      ...(personId ? { personId } : {}),
      ...(festival.host_org_id ? { organisationId: festival.host_org_id } : {}),
    });

    return { threadId: thread.id };
  } catch (e) {
    return { error: e instanceof FibreError ? e.detail : String(e) };
  }
}

/**
 * Take a festival's public page back down.
 *
 * The thread is kept, not deleted: it holds the enrolments, and deleting it
 * would take real registrations with it. Draft + unlisted is the reversible
 * version of the same intent — and because `thread_id` stays, putting the
 * festival live again reuses the page people may already have linked to.
 */
export async function unpublishFromThread(
  festival: Pick<Festival, "id" | "thread_id">,
): Promise<{ ok: true } | { error: string }> {
  if (!festival.thread_id) return { ok: true };
  if (!process.env.FIBRE_APP_KEY) return { error: "not configured" };

  try {
    await patchThread(festival.thread_id, {
      status: "draft",
      is_public_listed: false,
    });
  } catch (e) {
    return { error: e instanceof FibreError ? e.detail : String(e) };
  }

  const supabase = await serverSupabase();
  const { error } = await supabase
    .from("festival")
    .update({ published_at: null })
    .eq("id", festival.id);
  if (error) console.error("[festivals] unpublish could not clear published_at", error.message);
  return { ok: true };
}

/**
 * When this festival's enrolment opens, or null.
 *
 * Its own query, apart from COLUMNS, so the column from 0010_registration can
 * be missing without taking every festival page down with it — which is
 * exactly what happened the night this was split out: the shared column list
 * asked for a column production did not have, and every festival 404'd.
 */
export async function registrationOpensAt(festivalId: string): Promise<string | null> {
  const supabase = await serverSupabase();
  const { data, error } = await supabase
    .from("festival")
    .select("registration_opens_at")
    .eq("id", festivalId)
    .maybeSingle();
  if (error) {
    // 42703: the migration has not run. The feature is off; the page is not.
    console.error("[festivals] registration_opens_at unreadable — run 0010_registration.sql?", error.message);
    return null;
  }
  return (data as { registration_opens_at: string | null } | null)?.registration_opens_at ?? null;
}

/**
 * Open enrolment, now or at a time.
 *
 * A thread going `active` is the one moment its page is live and people may
 * sign up. So opening now is that patch; opening later is a promise recorded
 * here, which the opener keeps.
 *
 * Refused before there is a page. Enrolment cannot open onto nothing, and an
 * organiser who pressed this and saw "opens Tuesday" would believe it.
 */
export async function openRegistration(
  festival: Festival,
  at: string | null,
): Promise<{ error?: string }> {
  if (!festival.thread_id) {
    return { error: "this festival has no public page yet — it has to be published first" };
  }

  const supabase = await serverSupabase();
  const now = new Date();
  const opensAt = at ? new Date(at) : now;
  const later = opensAt.getTime() > now.getTime();

  const { error } = await supabase
    .from("festival")
    .update({ registration_opens_at: opensAt.toISOString() })
    .eq("id", festival.id);
  if (error) {
    return {
      error: error.message.includes("registration_opens_at")
        ? "the database is missing 0010_registration.sql — run it, then try again"
        : error.message,
    };
  }

  if (later) return {};
  return activateThread(festival);
}

/** Stop taking registrations. The page stays; the doors close. */
export async function closeRegistration(festival: Festival): Promise<{ error?: string }> {
  const supabase = await serverSupabase();
  const { error } = await supabase
    .from("festival")
    .update({ registration_opens_at: null })
    .eq("id", festival.id);
  if (error) return { error: error.message };

  if (!festival.thread_id || !process.env.FIBRE_APP_KEY) return {};
  try {
    await patchThread(festival.thread_id, { status: "draft" });
  } catch (e) {
    return { error: e instanceof FibreError ? e.detail : String(e) };
  }
  return {};
}

/** The patch that opens the doors. Shared by the button and the opener. */
export async function activateThread(
  festival: Pick<Festival, "thread_id">,
): Promise<{ error?: string }> {
  if (!festival.thread_id || !process.env.FIBRE_APP_KEY) return {};
  try {
    await patchThread(festival.thread_id, { status: "active" });
  } catch (e) {
    return { error: e instanceof FibreError ? e.detail : String(e) };
  }
  return {};
}

/** Who has registered. Empty until The Thread's page is opened for enrolment. */
export async function registrations(festival: Festival) {
  if (!festival.thread_id || !process.env.FIBRE_APP_KEY) return [];
  try {
    const { enrolments } = await listEnrolments(festival.thread_id);
    return enrolments ?? [];
  } catch (e) {
    // Empty is also what "nobody yet" returns, so log it or an outage reads
    // as an empty guest list.
    console.error("[festivals] could not read enrolments", {
      marker: festival.marker,
      detail: e instanceof FibreError ? e.detail : String(e),
    });
    return [];
  }
}
