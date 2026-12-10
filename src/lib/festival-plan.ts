/**
 * The nine steps.
 *
 * Content follows the Festival of Trust Playbook, version 0.2 (November 2026):
 * purpose, what good looks like, the question to carry, the note to you
 * (readiness) and the beautiful failure (trap). Tasks are the step's five ways
 * of working plus its "Try this", shortened to fit a checklist. They are
 * editable defaults, not fixed.
 *
 * The Playbook writes one text for both variations ("this neighbourhood or this
 * organisation"), so the variation overrides are empty.
 *
 * The live planner reads these from the Flow seeded by
 * supabase/seed/fot_festival_flow.sql. Regenerate that, and the update for an
 * existing flow, with: node --experimental-strip-types scripts/flow-seed.mts
 */

export type Phase = "orientation" | "doing" | "culmination";
export type Variation = "communities" | "organisations";
export type StepStatus = "not_started" | "in_progress" | "done";

/**
 * Phase colours, confirmed by A2 and the Developer Briefing (§5, "Colour marks
 * phase, not step").
 *
 * Colour groups the nine steps into three phases of three. A step never gets
 * its own colour; both sources are explicit that doing so breaks the system.
 *
 * Why these differ from the site's palette: `globals.css` is sampled from the
 * shape artwork, which uses eight colours across the grid. That is an event
 * *composition* — "each festival may compose its own arrangement of the nine
 * forms" — not the phase system. The two are meant to differ.
 */
export const PHASES: Record<Phase, { label: string; color: string }> = {
  orientation: { label: "Orientation", color: "#E9C60F" },
  doing: { label: "Doing", color: "#F0921E" },
  culmination: { label: "Culmination", color: "#E6197F" },
};

/** Deep indigo — the wordmark and primary text on light (Developer Briefing §5). */
export const INK = "#3B3F8F";

/**
 * Colour per step mark, taken from the poster grid.
 *
 * Sampled from branding/website/shapes.png — the designer's own web export, so
 * sRGB with no conversion guesswork. Grid cell position is step number, so
 * cell 1 (four circles) is Listen and cell 9 (the pentagon) is Grow.
 *
 * Nine forms, eight colours: Align and Connect share the yellow, Listen and
 * Grow share the pink. Gather carries two teals within one form, so it is the
 * one mark that needs a second value.
 *
 * Phase is still carried — by the label and the progress gradient — but the
 * marks read as the poster does.
 */
export const STEP_COLORS: Record<number, string> = {
  1: "#f8b3a7", // Listen — four circles
  2: "#338fad", // Gather — quarter discs
  3: "#fbac18", // Align — two half discs
  4: "#fbac18", // Connect — two triangles
  5: "#077c4c", // Design — the centre star
  6: "#6e5889", // Invite — the turned square
  7: "#4e4c9b", // Host — the square
  8: "#ee364f", // Harvest — the circle
  9: "#f8b3a7", // Grow — the pentagon
};

/** Gather's semicircle is a second, greyer teal in the artwork. */
export const STEP_COLOR_ALT: Record<number, string> = { 2: "#4f8daa" };

export type StepSeed = {
  id: number;
  verb: string;
  phase: Phase;
  purpose: string;
  /** Optional to display; the standard the step is aiming at. */
  whatGoodLooksLike: string;
  tasks: string[];
  trap: string;
  /**
   * Only steps 1 and 2 carry one. It is not a task and not a separate step —
   * A2 asks for a quiet aside.
   */
  readiness?: string;
  reflection: string;
};

export const STEPS: StepSeed[] = [
  {
    id: 1,
    verb: "Listen",
    phase: "orientation",
    purpose:
      "Discover the need. Find out what trust looks like, and where it is thin, in this neighbourhood or this organisation, before planning anything.",
    whatGoodLooksLike:
      "You can describe the place in its own words, not yours. You know who is gathering and what holds them together. You have heard, from real people, where trust already lives and where it strains.",
    tasks: [
      "Walk and talk where daily life happens, say hello, ask one good question (weeks 1 and 2)",
      "Hold unhurried conversations, no pitch: who do you rely on here? (10 × 1 hour)",
      "Make a trust map: where I feel at home, where I never go (one evening)",
      "Ask appreciative questions: the best moment of living or working together (every talk)",
      "Keep a listening log: what I heard, what surprised me, who to talk to next",
      "Try the trust count: one hour in one place, write down every small act of trust",
    ],
    trap: "We arrived with the answer. We had a beautiful concept before the first conversation. Every talk became a pitch. People were polite and nobody came back. Listening that only confirms your plan is not listening.",
    readiness:
      "This step also tests you. Can you sit with someone's account without correcting it? If listening feels like a delay before the real work, pause. The listening is the real work.",
    reflection: "What surprised you about how trust lives here?",
  },
  {
    id: 2,
    verb: "Gather",
    phase: "orientation",
    purpose:
      "Form the core group. Bring together a small, diverse group who will steward the festival. Stewards, not staff.",
    whatGoodLooksLike:
      "A handful of people who care, from different backgrounds, generations and positions. They own the festival together. No single person carries it alone.",
    tasks: [
      "Draw the difference grid and invite into the empty squares (first week)",
      "Invite one unusual suspect from well outside your usual circle",
      "Agree how you work before what you do: decide, disagree, busy times. One page, signed",
      "Rotate the roles: chair, note taker, timekeeper, snack bringer",
      "Meet over food, and start with a round of how is everyone, really",
      "Try the empty chair at every core meeting, then go and find that person",
    ],
    trap: "We gathered our friends. It was so easy. Everyone agreed, every meeting was fun. Then the festival came and the room looked exactly like us. Comfort designs for comfort.",
    readiness:
      "Here you learn what you carry and what others must. If you cannot let others shape the festival, notice that now, while it is still small.",
    reflection: "Whose perspective is still missing from this group?",
  },
  {
    id: 3,
    verb: "Align",
    phase: "orientation",
    purpose:
      "Clarify purpose and vision. Agree why here, why now, and what people should carry home, or back to work. This becomes the test for every later choice.",
    whatGoodLooksLike:
      "The core group can say, in a sentence or two, why this festival exists and what it hopes people leave with. When a later decision is hard, you return to this and it helps.",
    tasks: [
      "Write one true sentence each, in silence, then merge until the room nods (45 minutes)",
      "Fill the carry home card: three things a guest takes home, or back to their desk (30 minutes)",
      "Run the no test: list five tempting ideas, check your purpose rules some out (20 minutes)",
      "Write tomorrow's headline, one year after the festival, and work backwards (30 minutes)",
      "Write it down: we make this festival because … People will carry home …",
      "Try explaining it to a child, until the third why",
    ],
    trap: "Our purpose said yes to everything. \"Build community through connection and joy.\" Everyone loved it. Nobody could use it. Every idea fit, so every meeting became a debate. A purpose that cannot say no is a slogan.",
    reflection: "Does our purpose help us say no to something?",
  },
  {
    id: 4,
    verb: "Connect",
    phase: "doing",
    purpose:
      "Build partnerships. Invite organisations, schools, artists, businesses, departments and local leaders to strengthen the social fabric with you.",
    whatGoodLooksLike:
      "You have partners, not sponsors. People and groups who see the festival as theirs too, who contribute more than money: space, reach, trust, hands.",
    tasks: [
      "Map the gifts: what each partner could give besides money (one session)",
      "Set the co design table: give partners the purpose and the dials, then step back (half a day)",
      "Match unlikely pairs: partners who never meet",
      "Sign a one page pact over coffee: what we share, what each brings, what happens when it gets hard",
      "Try changing one question for a week: what would you love to give?",
    ],
    trap: "We sold logos. We made a sponsor deck with three packages. We raised money and lost the spirit. Our partners sent a banner and nobody else. Sponsors buy visibility; partners join the work.",
    reflection: "Who did we invite to give, when we could have invited them to join?",
  },
  {
    id: 5,
    verb: "Design",
    phase: "doing",
    purpose:
      "Shape the festival journey. Choose the movements, formats and artistic elements that carry people from experience to their own sense of agency.",
    whatGoodLooksLike:
      "A day that moves. Not a stack of sessions but a sequence that deepens. The design fits these people, tuned to them, not copied from elsewhere.",
    tasks: [
      "Start from the five elements: Stories box, conversations, Pockets wall, two artists, good food",
      "Set the dimmers with the core group and choose the character of the day (one session)",
      "Walk the day as a shy teenager, a tired parent, a sceptical manager (two hours)",
      "Design the empty space first: the meal, the pause, the open hour",
      "Draw the energy curve on one sheet, and make it rise and fall",
      "Try removing one session and putting nothing in its place",
    ],
    trap: "We filled every minute. Sixteen sessions, four stages, a printed timetable. Guests ran from room to room and met nobody. A full programme is a nervous programme.",
    reflection: "Where in the day does a stranger first feel they belong?",
  },
  {
    id: 6,
    verb: "Invite",
    phase: "doing",
    purpose:
      "Bring the community or the organisation together. Reach people personally first, publicly second. Aim to gather people who would not usually meet.",
    whatGoodLooksLike:
      "The room holds a mix that does not happen by accident. People came because someone they trust asked them, not because they saw a poster.",
    tasks: [
      "Invite three: every core member and partner asks three people who would not otherwise come (six weeks out)",
      "Make invitation objects by hand: a card, a seed packet, a folded paper star",
      "Ask bridge people, the coach, the elder, the shop steward, to bring their people",
      "Run the inclusion check: time, cost, language, access, food, faith, family, shifts (one meeting)",
      "Go to those not signing up: visit, listen, adjust, ask again (last month)",
      "Try name ten: people you have never spoken to, and who could introduce you",
    ],
    trap: "We trusted the algorithm. A beautiful campaign online, thousands of views, ninety people. All of them already came to everything. Reach is not invitation.",
    reflection: "Who in the room would surprise the rest of the room?",
  },
  {
    id: 7,
    verb: "Host",
    phase: "culmination",
    purpose:
      "Facilitate meaningful encounters. Hold the space so that trust can grow. Do not control the outcome.",
    whatGoodLooksLike:
      "People relax. Strangers talk. The team is present but not central. The day belongs to the guests, and the hosts make that possible without making it about themselves.",
    tasks: [
      "Hold the threshold: every guest greeted by a person and given a small first thing to do",
      "Brief the hosting team ahead: welcomer, harvester, time guardian, quiet keeper",
      "Read the room every hour in a two minute huddle, and adjust boldly",
      "Open and close each session with a short round: one word, one sentence",
      "Guard the quiet: defend open hours and silences all day",
      "Try rehearsing the welcome the day before",
    ],
    trap: "We controlled everything. Every minute scripted, every facilitator on a microphone. It ran perfectly and felt like a conference. Control crowds out trust.",
    reflection: "What happened that we did not plan, and was better for it?",
  },
  {
    id: 8,
    verb: "Harvest",
    phase: "culmination",
    purpose:
      "Capture stories and learning. Turn one day into knowledge the community, or the organisation, can use.",
    whatGoodLooksLike:
      "The festival leaves a trace. Stories told, relationships named, commitments made, ideas surfaced. Not a report filed and forgotten, but something people can hold and use.",
    tasks: [
      "Close in story circles: one moment that touched you, one person you will see again (last hour)",
      "Invite a graphic harvest: a live illustrator draws the day on a long wall",
      "Put up the commitment wall: one thing each guest will do, with name and date",
      "Read the thank you list aloud, the invisible helpers included",
      "Build a shared archive people own and can add to",
      "Try three words: a card from every guest, read together the next morning",
    ],
    trap: "We measured attendance. Our report said 400 visitors and 8.2 out of 10. It told us nothing. Easy numbers say little about trust. Now we count new relationships, commitments, and the stories people still tell weeks later.",
    reflection: "What did we learn about ourselves today?",
  },
  {
    id: 9,
    verb: "Grow",
    phase: "culmination",
    purpose:
      "Sustain the web. Support people to keep going, start their own initiatives, and become hosts themselves.",
    whatGoodLooksLike:
      "Conversations continue. New pockets of trust form. Some participants become the next hosts. The web is denser than it was.",
    tasks: [
      "Open a next step market: everyone leaves with one next step in hand (last hour)",
      "Pair trust buddies: strangers who clicked, one coffee within thirty days",
      "Start learning circles that meet monthly around one question from the festival",
      "Hand over the torch: invite two or three guests into next year's core group",
      "Join the wider web: share your harvest with other Festival of Trust hosts",
      "Try the thirty day postcard to every guest",
    ],
    trap: "We stopped when the room emptied. A wonderful day, then silence. By spring the energy had gone and the new relationships had faded. Threads only hold if someone tends them. Now the planning for after starts on day one.",
    reflection: "What is now possible here that was not possible before?",
  },
];

/**
 * Per-variation copy. The Playbook speaks to both in one text, so nothing
 * overrides for now. The shape stays for when a variation needs its own words.
 */
export const VARIATION_OVERRIDES: Record<
  Variation,
  Partial<Record<number, Partial<Pick<StepSeed, "purpose" | "tasks">>>>
> = {
  communities: {},
  organisations: {},
};

export function stepsFor(variation: Variation): StepSeed[] {
  const overrides = VARIATION_OVERRIDES[variation];
  return STEPS.map((s) => ({ ...s, ...(overrides[s.id] ?? {}) }));
}

export function statusOf(checked: number, total: number): StepStatus {
  if (total === 0 || checked === 0) return "not_started";
  return checked >= total ? "done" : "in_progress";
}

/** Accent colours from the brand palette, one per domain. */
export const DOMAIN_ACCENTS = [
  "bg-pink",
  "bg-teal",
  "bg-yellow",
  "bg-green",
  "bg-purple",
  "bg-indigo",
  "bg-red",
  "bg-pink",
  "bg-teal",
] as const;
