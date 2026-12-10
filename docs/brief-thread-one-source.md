# Brief: The Thread as the one source for events and the people who come

_Written 2026-12-10. Festival of Trust is the worked example throughout: the
first app built on The Thread from outside, and the first event (Lwandle,
16 June 2027) put live through it. Every ask below is meant for every
workspace and every app; the example only shows where it hurt first._

## The principle

An event, its registrations, its tickets and its messages live in The Thread,
once. Anything else, a workspace's own site or an app built on the platform,
is a window and a workflow around it. It should never need its own copy of
what The Thread holds.

Whenever an app keeps a copy, it is because The Thread had no door for it.
The two copies then drift, and the person who registered falls between them.

> **Example.** festivaloftrust.com keeps four copies today: its own guest book
> (registrant names, emails, phones), its own agenda, a mirror of the event
> settings, and its own "registration open" switch with a cron job to flip it.
> In the first live test, five test registrations could be removed in neither
> place, and the two guest lists disagreed: two registrations in one, five in
> the other.

## 1. Cancelling a registration

**Today:** an enrolment can be completed and certified, never undone. Not in
the thread's registrations panel, not on the Enrolments page, not in a single
enrolment's detail.

**For The Thread, any workspace:**

- **Cancel registration** on an enrolment, single and in bulk (the Enrolments
  page already has a selection bar).
- Status `cancelled`, kept, not deleted: history and payment records stay.
- A cancelled enrolment:
  - frees its place against `capacity`;
  - stops every scheduled message to that person on that thread;
  - invalidates the ticket, so the door scan says "cancelled";
  - drops out of public and participant lists of who is coming.
- When cancelling, the organiser chooses: notify the person or not, with an
  editable message. A test or a duplicate needs no email; a real person does.
- The person can cancel themselves from the link in their confirmation or
  ticket email.
- On a paid thread: cancelling opens the refund decision rather than making
  it, under the workspace's refund policy.

**For apps:** `POST /apps/:slug/thread/enrolments/:id/cancel`, behind a scope
(`manage:enrolments`), limited to threads the workspace owns.

**Decision to make:** keep `decline` ("we turned you down") and `cancel`
("this registration ends") as separate verbs. They read differently to the
person receiving the email.

## 2. Registrations readable by the app that collected them

**Today:** the data wall keeps registrant details from app keys. Right as a
default. But an app with its own registration form receives name, email and
phone first hand, under its own privacy statement, and then cannot read back
what it sent. So it keeps a copy.

**For The Thread:**

- A scope (`read:registrants`): name, email, phone, status and check in of
  enrolments, on threads the workspace owns. Nothing beyond those threads,
  nothing beyond those fields.
- The scope is shown to the workspace admin when the key is minted, in plain
  words: "this app can see who registered for your events".
- The registration form, wherever it is rendered, says that registrations are
  held in The Thread.

**Decision to make:** this widens the wall on purpose. The question is not
technical but one of trust: may an app see the people it brought in? The
proposal says yes, for its own workspace's threads, visibly granted.

> **Example.** With this, festivaloftrust.com drops its guest book entirely:
> the guest list, the door list and the public "who is coming" all read from
> The Thread. One list, one place to cancel.

## 3. Visible and open for registration, as two settings

**Today:** `status: 'active'` means both "the page is public" and "people may
register". A draft is a 404 for the public. So any event that is announced
before registration opens has to be either hidden or open.

**For The Thread, any workspace:**

- `status` means visibility only: `draft`, `active`, `past`.
- A separate `registration`: `closed`, `open`, or `scheduled` with an
  `opens_at`. The platform opens it at that moment.
- A public page with registration closed says so, and when it opens if known.
- Both in the editor and in `PatchThread`.

> **Example.** Lwandle is live and listed on festivaloftrust.com while
> The Thread shows it as a draft, because the site sets the thread back to
> draft whenever registration is closed. With this split the site sets
> `status` once at publishing, and drops its own cron job.

This replaces §3 of `brief-thread-event-settings.md`, which asked only to
document `active` as "live and open". Practice showed the two need to move
independently.

## 4. Organisers and hosts as people on a thread

**Today:** a thread credits a `thread_organiser`, which requires a Fibre user.
In practice the Threads list shows the workspace as organiser of everything,
and which person runs which event is invisible.

**For The Thread, any workspace:**

- A thread credits **persons**, with a role (`organiser`, `host`,
  `facilitator`), whether or not they have a Fibre account.
- The thread page, the public page and the Threads list show them by name.
- The Threads list filters by person: "my threads", "threads Ana hosts".
- Messages can be signed by the thread's organiser rather than the workspace.

**For apps:** `POST /apps/:slug/thread/threads/:id/hosts` with
`{ person_id, role }`.

This is §1 of `brief-thread-event-settings.md`, still open. Option 2 there
(credit a person directly) remains the right one.

> **Example.** Festival of Trust has organisers in several countries, none of
> them workspace members. Today the only record of who owns which festival is
> in the site's own database.

## 5. Messages that do what their labels promise

Found by reading one real thread's message timeline. Each applies to every
thread.

1. **The ticket only travels with "On approval".** On a thread with open
   registration nobody is approved, so nobody receives a ticket. The ticket
   should go with whichever message confirms the place: "On approval" with
   admission, "On enrolment" without.
2. **Messages anchored to an undated engagement never send**, and the only
   warning is small grey text on the timeline. Either an engagement inherits
   the thread's date, or saving warns clearly.
3. **Placeholders are invisible.** Only `{title}` can be seen in use. A list
   next to the text field (`{name}`, date, place, ticket link, cancel link)
   makes personal messages possible.
4. **Both registration paths show at once.** A thread shows the admission
   messages and the open registration message side by side, though only one
   path can fire. Grey out or label the path that does not apply.

## 6. The agenda, readable and writable by apps

**For The Thread:** a per item `public` flag on agenda items, and app key
read and write for a thread's agenda. **For apps:** the public page renders
the thread's own agenda.

> **Example.** festivaloftrust.com keeps its own agenda table
> (`festival_agenda_item`) only because this door is missing, as noted in
> `brief-enrolment-review.md`.

## Order

1. **§1 Cancel.** Blocking for every organiser now.
2. **§3 Visible and open apart.** Small schema change, removes a visible
   contradiction for every announced event.
3. **§5 Messages.** Editor and template work; the ticket first.
4. **§2 Registrants for apps.** The design decision.
5. **§4 Organisers as people.**
6. **§6 Agenda.**

## Done when

Any app on The Thread can run events without storing a single registrant,
ticket or message of its own. For festivaloftrust.com that means its database
holds the plan and the people who organise, and nothing about the people who
come.
