-- ============================================================================
-- Festival of Trust — the nine steps, as a Fibre Flow.
--
-- Run this in the Supabase SQL editor for The Fibre. It targets the Festival
-- of Trust workspace, found by slug. It exists as SQL rather than as clicks because `system_key` is not
-- settable from Flow's UI or its API — Pulse's pipeline got its own the same
-- way (20260708120000_pipeline_flow_in_flow.sql), and that is the precedent
-- this follows.
--
-- system_key is what the planner matches on. Without it the planner would have
-- to find the flow by name, and renaming the flow in Flow would break it.
--
-- Idempotent: re-running does nothing if the flow already exists.
-- ============================================================================

do $$
declare
  v_ws      uuid;
  v_owner   uuid;
  v_flow    uuid;
  v_version uuid;
  v_step    uuid;
  v_prev    uuid;
begin
  -- Looked up by slug rather than pasted: the Festival of Trust workspace, not
  -- Solidarity Lab. Festival registrants become persons in whichever workspace
  -- holds the festival, and they do not belong in Solidarity Lab's contact
  -- graph alongside its clients.
  select id into v_ws from public.workspace where slug = 'festival-of-trust-7va1';
  if v_ws is null then
    raise exception 'workspace festival-of-trust-7va1 not found';
  end if;

  if exists (select 1 from public.flow_definition
              where workspace_id = v_ws and system_key = 'fot_festival') then
    raise notice 'fot_festival already exists — nothing to do';
    return;
  end if;

  -- The flow's owner must be an admin *of this workspace*. Copying Pulse's
  -- migration here was wrong: it selects on user.is_super_admin, which is the
  -- platform-wide flag, and a workspace's own admin does not have it. Two
  -- different pivots wearing the same word.
  select wm.user_id into v_owner
    from public.workspace_member wm
   where wm.workspace_id = v_ws
     and wm.workspace_role in ('super_admin', 'admin')
   order by wm.joined_at asc
   limit 1;

  -- Fall back to the workspace's earliest user, so a workspace that predates
  -- the membership backfill can still be seeded.
  if v_owner is null then
    select u.id into v_owner
      from public."user" u
     where u.workspace_id = v_ws
     order by u.created_at asc
     limit 1;
  end if;

  if v_owner is null then
    raise exception 'no user found in workspace % to own the flow', v_ws;
  end if;

  insert into public.flow_definition
    (workspace_id, name, description, scope, owner_user_id, visibility,
     lifecycle, progression, created_by, system_key)
  values
    (v_ws,
     'Festival of Trust — the nine steps',
     'The method an organiser walks through to create a Festival of Trust. The Festival planner reads this flow; edit the steps, their tasks and their meta here.',
     'workspace', v_owner, 'org_wide', 'active', 'open', v_owner, 'fot_festival')
  returning id into v_flow;

  insert into public.flow_version (flow_id, version_number, published_at, created_by)
  values (v_flow, 1, now(), v_owner)
  returning id into v_version;

  update public.flow_definition set current_version_id = v_version where id = v_flow;


  -- 1 Listen
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'listen', 'Listen', 'Discover the need. Find out what trust looks like, and where it is thin, in this neighbourhood or this organisation, before planning anything.', 'entry', 0,
     'orientation', 'Orientation',
     '{"purpose":"Discover the need. Find out what trust looks like, and where it is thin, in this neighbourhood or this organisation, before planning anything.","trap":"We arrived with the answer. We had a beautiful concept before the first conversation. Every talk became a pitch. People were polite and nobody came back. Listening that only confirms your plan is not listening.","reflection":"What surprised you about how trust lives here?","what_good_looks_like":"You can describe the place in its own words, not yours. You know who is gathering and what holds them together. You have heard, from real people, where trust already lives and where it strains.","readiness":"This step also tests you. Can you sit with someone''s account without correcting it? If listening feels like a delay before the real work, pause. The listening is the real work."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Walk and talk where daily life happens, say hello, ask one good question (weeks 1 and 2)', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Hold unhurried conversations, no pitch: who do you rely on here? (10 × 1 hour)', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Make a trust map: where I feel at home, where I never go (one evening)', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Ask appreciative questions: the best moment of living or working together (every talk)', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Keep a listening log: what I heard, what surprised me, who to talk to next', 'personal', 4);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try the trust count: one hour in one place, write down every small act of trust', 'personal', 5);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  -- 2 Gather
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'gather', 'Gather', 'Form the core group. Bring together a small, diverse group who will steward the festival. Stewards, not staff.', 'normal', 1,
     'orientation', 'Orientation',
     '{"purpose":"Form the core group. Bring together a small, diverse group who will steward the festival. Stewards, not staff.","trap":"We gathered our friends. It was so easy. Everyone agreed, every meeting was fun. Then the festival came and the room looked exactly like us. Comfort designs for comfort.","reflection":"Whose perspective is still missing from this group?","what_good_looks_like":"A handful of people who care, from different backgrounds, generations and positions. They own the festival together. No single person carries it alone.","readiness":"Here you learn what you carry and what others must. If you cannot let others shape the festival, notice that now, while it is still small."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Draw the difference grid and invite into the empty squares (first week)', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Invite one unusual suspect from well outside your usual circle', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Agree how you work before what you do: decide, disagree, busy times. One page, signed', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Rotate the roles: chair, note taker, timekeeper, snack bringer', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Meet over food, and start with a round of how is everyone, really', 'personal', 4);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try the empty chair at every core meeting, then go and find that person', 'personal', 5);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  -- 3 Align
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'align', 'Align', 'Clarify purpose and vision. Agree why here, why now, and what people should carry home, or back to work. This becomes the test for every later choice.', 'normal', 2,
     'orientation', 'Orientation',
     '{"purpose":"Clarify purpose and vision. Agree why here, why now, and what people should carry home, or back to work. This becomes the test for every later choice.","trap":"Our purpose said yes to everything. \"Build community through connection and joy.\" Everyone loved it. Nobody could use it. Every idea fit, so every meeting became a debate. A purpose that cannot say no is a slogan.","reflection":"Does our purpose help us say no to something?","what_good_looks_like":"The core group can say, in a sentence or two, why this festival exists and what it hopes people leave with. When a later decision is hard, you return to this and it helps."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Write one true sentence each, in silence, then merge until the room nods (45 minutes)', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Fill the carry home card: three things a guest takes home, or back to their desk (30 minutes)', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Run the no test: list five tempting ideas, check your purpose rules some out (20 minutes)', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Write tomorrow''s headline, one year after the festival, and work backwards (30 minutes)', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Write it down: we make this festival because … People will carry home …', 'personal', 4);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try explaining it to a child, until the third why', 'personal', 5);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  -- 4 Connect
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'connect', 'Connect', 'Build partnerships. Invite organisations, schools, artists, businesses, departments and local leaders to strengthen the social fabric with you.', 'normal', 3,
     'doing', 'Doing',
     '{"purpose":"Build partnerships. Invite organisations, schools, artists, businesses, departments and local leaders to strengthen the social fabric with you.","trap":"We sold logos. We made a sponsor deck with three packages. We raised money and lost the spirit. Our partners sent a banner and nobody else. Sponsors buy visibility; partners join the work.","reflection":"Who did we invite to give, when we could have invited them to join?","what_good_looks_like":"You have partners, not sponsors. People and groups who see the festival as theirs too, who contribute more than money: space, reach, trust, hands."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Map the gifts: what each partner could give besides money (one session)', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Set the co design table: give partners the purpose and the dials, then step back (half a day)', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Match unlikely pairs: partners who never meet', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Sign a one page pact over coffee: what we share, what each brings, what happens when it gets hard', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try changing one question for a week: what would you love to give?', 'personal', 4);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  -- 5 Design
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'design', 'Design', 'Shape the festival journey. Choose the movements, formats and artistic elements that carry people from experience to their own sense of agency.', 'normal', 4,
     'doing', 'Doing',
     '{"purpose":"Shape the festival journey. Choose the movements, formats and artistic elements that carry people from experience to their own sense of agency.","trap":"We filled every minute. Sixteen sessions, four stages, a printed timetable. Guests ran from room to room and met nobody. A full programme is a nervous programme.","reflection":"Where in the day does a stranger first feel they belong?","what_good_looks_like":"A day that moves. Not a stack of sessions but a sequence that deepens. The design fits these people, tuned to them, not copied from elsewhere."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Start from the five elements: Stories box, conversations, Pockets wall, two artists, good food', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Set the dimmers with the core group and choose the character of the day (one session)', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Walk the day as a shy teenager, a tired parent, a sceptical manager (two hours)', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Design the empty space first: the meal, the pause, the open hour', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Draw the energy curve on one sheet, and make it rise and fall', 'personal', 4);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try removing one session and putting nothing in its place', 'personal', 5);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  -- 6 Invite
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'invite', 'Invite', 'Bring the community or the organisation together. Reach people personally first, publicly second. Aim to gather people who would not usually meet.', 'normal', 5,
     'doing', 'Doing',
     '{"purpose":"Bring the community or the organisation together. Reach people personally first, publicly second. Aim to gather people who would not usually meet.","trap":"We trusted the algorithm. A beautiful campaign online, thousands of views, ninety people. All of them already came to everything. Reach is not invitation.","reflection":"Who in the room would surprise the rest of the room?","what_good_looks_like":"The room holds a mix that does not happen by accident. People came because someone they trust asked them, not because they saw a poster."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Invite three: every core member and partner asks three people who would not otherwise come (six weeks out)', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Make invitation objects by hand: a card, a seed packet, a folded paper star', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Ask bridge people, the coach, the elder, the shop steward, to bring their people', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Run the inclusion check: time, cost, language, access, food, faith, family, shifts (one meeting)', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Go to those not signing up: visit, listen, adjust, ask again (last month)', 'personal', 4);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try name ten: people you have never spoken to, and who could introduce you', 'personal', 5);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  -- 7 Host
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'host', 'Host', 'Facilitate meaningful encounters. Hold the space so that trust can grow. Do not control the outcome.', 'normal', 6,
     'culmination', 'Culmination',
     '{"purpose":"Facilitate meaningful encounters. Hold the space so that trust can grow. Do not control the outcome.","trap":"We controlled everything. Every minute scripted, every facilitator on a microphone. It ran perfectly and felt like a conference. Control crowds out trust.","reflection":"What happened that we did not plan, and was better for it?","what_good_looks_like":"People relax. Strangers talk. The team is present but not central. The day belongs to the guests, and the hosts make that possible without making it about themselves."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Hold the threshold: every guest greeted by a person and given a small first thing to do', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Brief the hosting team ahead: welcomer, harvester, time guardian, quiet keeper', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Read the room every hour in a two minute huddle, and adjust boldly', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Open and close each session with a short round: one word, one sentence', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Guard the quiet: defend open hours and silences all day', 'personal', 4);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try rehearsing the welcome the day before', 'personal', 5);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  -- 8 Harvest
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'harvest', 'Harvest', 'Capture stories and learning. Turn one day into knowledge the community, or the organisation, can use.', 'normal', 7,
     'culmination', 'Culmination',
     '{"purpose":"Capture stories and learning. Turn one day into knowledge the community, or the organisation, can use.","trap":"We measured attendance. Our report said 400 visitors and 8.2 out of 10. It told us nothing. Easy numbers say little about trust. Now we count new relationships, commitments, and the stories people still tell weeks later.","reflection":"What did we learn about ourselves today?","what_good_looks_like":"The festival leaves a trace. Stories told, relationships named, commitments made, ideas surfaced. Not a report filed and forgotten, but something people can hold and use."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Close in story circles: one moment that touched you, one person you will see again (last hour)', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Invite a graphic harvest: a live illustrator draws the day on a long wall', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Put up the commitment wall: one thing each guest will do, with name and date', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Read the thank you list aloud, the invisible helpers included', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Build a shared archive people own and can add to', 'personal', 4);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try three words: a card from every guest, read together the next morning', 'personal', 5);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  -- 9 Grow
  insert into public.flow_step
    (flow_version_id, key, name, description, kind, ordinal, group_key, group_label, meta)
  values
    (v_version, 'grow', 'Grow', 'Sustain the web. Support people to keep going, start their own initiatives, and become hosts themselves.', 'end_positive', 8,
     'culmination', 'Culmination',
     '{"purpose":"Sustain the web. Support people to keep going, start their own initiatives, and become hosts themselves.","trap":"We stopped when the room emptied. A wonderful day, then silence. By spring the energy had gone and the new relationships had faded. Threads only hold if someone tends them. Now the planning for after starts on day one.","reflection":"What is now possible here that was not possible before?","what_good_looks_like":"Conversations continue. New pockets of trust form. Some participants become the next hosts. The web is denser than it was."}'::jsonb)
  returning id into v_step;

  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Open a next step market: everyone leaves with one next step in hand (last hour)', 'personal', 0);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Pair trust buddies: strangers who clicked, one coffee within thirty days', 'personal', 1);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Start learning circles that meet monthly around one question from the festival', 'personal', 2);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Hand over the torch: invite two or three guests into next year''s core group', 'personal', 3);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Join the wider web: share your harvest with other Festival of Trust hosts', 'personal', 4);
  insert into public.flow_step_default_task
    (step_id, title, actor_type, ordinal)
  values (v_step, 'Try the thirty day postcard to every guest', 'personal', 5);

  if v_prev is not null then
    insert into public.flow_transition (flow_version_id, from_step_id, to_step_id, label, ordinal)
    values (v_version, v_prev, v_step, 'Next', 0);
  end if;
  v_prev := v_step;


  raise notice 'seeded fot_festival: flow %, version %', v_flow, v_version;
end $$;
