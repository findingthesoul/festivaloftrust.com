-- ============================================================================
-- The campaign becomes a property of the festival.
--
-- 0024 gave campaign links their own table, several per festival. In use a
-- festival has one crowdfunding campaign, set with the rest of the event and
-- shown on its page. So it moves onto the festival row: an address under
-- /campaign/ and the page it forwards to. Readable exactly as the festival
-- is, which is what showing it on the event page needs.
--
-- Any link already made is carried over (the oldest one per festival), then
-- the table goes.
-- ============================================================================

alter table public.festival
  add column if not exists campaign_slug text
    check (campaign_slug is null or campaign_slug ~ '^[a-z0-9][a-z0-9-]{0,58}[a-z0-9]$'),
  add column if not exists campaign_url text
    check (campaign_url is null
           or (campaign_url ~ '^https://[^\s/]+\.[^\s]+$' and char_length(campaign_url) <= 2000)),
  -- Both or neither: an address with nowhere to go is a broken link.
  add constraint festival_campaign_both
    check ((campaign_slug is null) = (campaign_url is null));

create unique index if not exists festival_campaign_slug_unique
  on public.festival (campaign_slug) where campaign_slug is not null;

do $$
begin
  if to_regclass('public.festival_campaign') is not null then
    update public.festival f
       set campaign_slug = c.slug, campaign_url = c.target_url
      from (select distinct on (festival_id) festival_id, slug, target_url
              from public.festival_campaign
             order by festival_id, created_at) c
     where f.id = c.festival_id and f.campaign_slug is null;
  end if;
end $$;

drop function if exists public.follow_campaign(text);
drop table if exists public.festival_campaign;

-- Following a link stays public and one slug at a time.
create or replace function public.follow_campaign(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select campaign_url from public.festival where campaign_slug = lower(p_slug);
$$;

revoke all on function public.follow_campaign(text) from public;
grant execute on function public.follow_campaign(text) to anon, authenticated;
