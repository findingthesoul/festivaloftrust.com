# Brief: The Thread as the one source for an event

_Written 2026-12-10, after putting the first festival (Lwandle, 16 June 2027)
live and testing registration end to end._

## The principle

An event and the people who come to it live in The Thread. festivaloftrust.com
is a window on it and a workflow around it: planning, organisers, hosts, the
public page. It should hold no second copy of anything The Thread already
holds.

Today it does, in four places. Each copy exists because The Thread had no door
for the app, not because the site wanted its own:

| Copy on the site | Why it exists | Door it waits for |
|---|---|---|
| `festival_attendee`, the guest book | the app key may not read a registrant's name, email or phone | §2 |
| `festival_agenda_item` | the app key cannot read or write a thread's agenda | §6 |
| event settings mirrored on `festival` | the thread does not exist until publishing | stays, see below |
| "registration open" on `festival` | `status` means both "visible" and "open" | §3 |

The event settings are the one honest copy: a festival is planned before it
has a thread. Once published, the site writes through and should read back from
The Thread rather than trust its own columns.

What the double bookkeeping already cost, found while testing:

1. Five test registrations, removable in neither place. The site's copy could
   be deleted by hand in SQL; The Thread's cannot be removed at all (§1).
2. Only two of the five existed on the site, because three registered outside
   its form. Two lists of the same guests, disagreeing.
3. The festival is live on the site and listed publicly, while The Thread shows
   it as a draft (§3).

## 1. Cancelling a registration

**Missing entirely.** Neither the thread's Registrations panel, the Enrolments
page, nor a single enrolment's detail offers it. Mark completed, certificates
and email are there; undo is not.

**The ask**

- In The Thread: a **Cancel registration** action on an enrolment, single and
  in bulk (the Enrolments page already has a selection bar).
- Status `cancelled`, kept rather than deleted, so the history and any payment
  record stay. A cancelled enrolment:
  - frees its place against `capacity`;
  - stops all scheduled messages for that person on that thread;
  - invalidates the ticket, so the QR fails at the door with "cancelled";
  - disappears from public and participant lists of who is coming.
- A choice when cancelling: notify the person or not, with an editable
  message. A test registration needs no email; a real one does.
- The person can cancel themselves, from the link in their ticket email.
- The same action for apps:
  `POST /apps/:slug/thread/enrolments/:id/cancel`, behind a scope
  (`manage:enrolments`), limited to threads the workspace owns.

**Open question:** does `decline` (already exposed to app keys) work on an
enrolment that was never pending? If it does, it is close to cancel but means
something else ("we turned you down"). Better a separate verb than overloading
it.

## 2. Registrations readable by the app that collected them

The data wall keeps registrant details from app keys. Right as a default. But
festivaloftrust.com receives name, email and phone first hand, in its own form,
under its own privacy statement. That is why it keeps the guest book: the
organiser's guest list and the door check need names.

**The ask:** an app key with a scope (`read:registrants`) may read name, email,
phone and status of enrolments **on threads its workspace owns**. Nothing
beyond those threads, nothing beyond those fields.

**Then the site:** reads the guest list, the door list and the public "who is
coming" from The Thread, drops `festival_attendee`, and stops writing it at
registration. One list, one place to cancel.

This is the real decision in this brief. The wall exists for a reason, so the
scope should be visible to the workspace admin when the key is minted, and the
privacy statement on festivaloftrust.com should name The Thread as the place
where registrations are held.

## 3. "Visible" and "open for registration" as two things

`status: 'active'` currently means both "the page is public" and "people may
register". A draft is a 404 for the public. So closing registration, or
scheduling it to open later, hides the event page on The Thread too. That is
what happened to Lwandle: live on festivaloftrust.com, a draft in The Thread.

The earlier brief (`brief-thread-event-settings.md`, §3) asked to document
`active` as "live and open". Practice says that is not enough: a festival is
public for months before registration opens.

**The ask**

- `status` keeps meaning visibility: `draft`, `active`, `past`.
- A separate `registration`: `closed`, `open`, `scheduled` with
  `registration_opens_at`. The scheduled opening runs on the platform, so the
  site can drop its own cron (`/api/cron/open-registration`).
- Both settable through `PatchThread`.

**Then the site:** publishing sets `status: active` once; the Registrations
tab sets `registration` only. The site's `registration_opens_at` goes.

## 4. Who owns a festival, visible in The Thread

The Thread shows the workspace ("Festival of Trust") as organiser of every
festival. Which person runs Lwandle and which runs De Werkhaven is known only
on the site (`festival.owner_id`, `festival_member`).

This is §1 of `brief-thread-event-settings.md`, still open: let a thread credit
a **person** rather than only a `thread_organiser` with a user.

**The ask**

- `POST /apps/:slug/thread/threads/:id/hosts` with
  `{ person_id, role: 'organiser' | 'host' }`, a person needing no Fibre
  account.
- The thread page and the Threads list show the organiser by name.
- A filter on the Threads list: by organiser.

The site already calls `creditOnThread` for hosts at publishing; it would
add the owner the same way.

## 5. Messages that do what their labels promise

Found on Lwandle's thread, which uses open registration:

1. **The ticket only travels with "On approval".** With open registration no
   one is approved, so no one receives a ticket. "On enrolment" needs the same
   "sends the ticket" option, or the ticket should go with whichever message
   confirms the place.
2. **"Thank you" will never send**: it is anchored to the Event engagement,
   which has no date. The thread itself has 16 June 2027. An engagement
   without its own date could inherit the thread's, or the editor could warn
   when saving, not only in small grey text on the timeline.
3. **Placeholders:** only `{title}` is visible in the editor. A list of what
   is available (`{name}`, date, place, ticket link) next to the text field
   would let organisers write a personal message.
4. **Approval and open registration paths side by side.** A thread shows the
   messages for both, even though only one can ever fire. Either grey out the
   path that does not apply, or label each with the setting it depends on.

## 6. The agenda (carried over)

As in `brief-enrolment-review.md`: a per item `public` flag and an app key
read and write for agenda items. The site then migrates
`festival_agenda_item` into The Thread and drops the table.

## Order

1. **§1 Cancel.** Blocking now: test and real registrations cannot be undone.
2. **§3 Visibility and registration apart.** Small schema change, removes a
   visible contradiction on every festival with scheduled registration.
3. **§5 Messages.** Mostly editor and template work; the ticket point first.
4. **§2 Registrants for the app.** The design decision; when it lands the
   guest book goes.
5. **§4 Organiser as a person.**
6. **§6 Agenda.**

## Done when

An organiser can run a festival from festivaloftrust.com, and the site's
database holds the plan, the people who organise, and nothing about the people
who come. Every guest, ticket, cancellation and message lives in The Thread
once.
