-- ============================================================================
-- Campaign links: festivaloftrust.com/campaign/[slug], forwarded elsewhere.
--
-- A festival raises money on someone else's platform (voordekunst.nl, a
-- Kickstarter, a bank page). The link people share should stay ours: short,
-- on the festival's own domain, and pointable at a new page when the first
-- round closes and a second one opens. So a campaign is an address here and
-- a destination there, and the destination may change while the address
-- people already printed keeps working.
--
-- A festival may hold several: one per round, or one per channel.
--
-- Reading the list is the festival's own business. Following a link is
-- everyone's, and goes through follow_campaign() below, which answers one
-- slug at a time: a stranger can use any link they were given without being
-- able to list the rest.
-- ============================================================================

create table if not exists public.festival_campaign (
  id          uuid primary key default gen_random_uuid(),
  festival_id uuid not null references public.festival(id) on delete cascade,
  -- The address under /campaign/. Unique across the site, not per festival:
  -- the URL has no festival in it.
  slug        text not null unique
                check (slug ~ '^[a-z0-9][a-z0-9-]{0,58}[a-z0-9]$'),
  -- Where it forwards. https only: an http or javascript: target would turn
  -- our own domain into a way of sending people somewhere unsafe.
  target_url  text not null
                check (target_url ~ '^https://[^\s/]+\.[^\s]+$'
                       and char_length(target_url) <= 2000),
  -- How often the link was followed. Counts every request, link previews
  -- included, so it reads as "reach", not as "people".
  visits      integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists festival_campaign_festival
  on public.festival_campaign (festival_id, created_at);

drop trigger if exists festival_campaign_touch on public.festival_campaign;
create trigger festival_campaign_touch
  before update on public.festival_campaign
  for each row execute function public.touch_updated_at();

alter table public.festival_campaign enable row level security;

drop policy if exists festival_campaign_read on public.festival_campaign;
create policy festival_campaign_read on public.festival_campaign
  for select using (public.can_edit_festival(festival_id));

drop policy if exists festival_campaign_insert on public.festival_campaign;
create policy festival_campaign_insert on public.festival_campaign
  for insert with check (public.can_edit_festival(festival_id));

drop policy if exists festival_campaign_update on public.festival_campaign;
create policy festival_campaign_update on public.festival_campaign
  for update using (public.can_edit_festival(festival_id))
  with check (public.can_edit_festival(festival_id));

drop policy if exists festival_campaign_delete on public.festival_campaign;
create policy festival_campaign_delete on public.festival_campaign
  for delete using (public.can_edit_festival(festival_id));

-- ---------------------------------------------------------------------------
-- Following a link: count it, hand back where it goes. One slug in, one URL
-- out, null when there is no such link.
-- ---------------------------------------------------------------------------
create or replace function public.follow_campaign(p_slug text)
returns text language sql volatile security definer set search_path = public as $$
  update public.festival_campaign
     set visits = visits + 1
   where slug = lower(p_slug)
  returning target_url;
$$;

revoke all on function public.follow_campaign(text) from public;
grant execute on function public.follow_campaign(text) to anon, authenticated;
