-- =============================================================================
-- TrollsTravel — server-side validation notes & suggested improvements
-- Run in Supabase SQL Editor AFTER the base schema.
-- =============================================================================

-- 1) Existing table (from original supabase-schema.sql) already has:
--    - RLS enabled
--    - select for anon + authenticated
--    - insert only for authenticated, own user_id, area 1000..5e6, points 3..2000
--    - delete only own rows

-- 2) RECOMMENDED: add a stricter check via a Postgres function that validates
--    geometry roughly (bounding box size, non-empty ring). Full geodesic area
--    and self-intersection are better done in an Edge Function.

create or replace function public.territory_bbox_ok(
  min_lat double precision,
  max_lat double precision,
  min_lon double precision,
  max_lon double precision
) returns boolean
language sql
immutable
as $$
  select
    min_lat between -90 and 90
    and max_lat between -90 and 90
    and min_lon between -180 and 180
    and max_lon between -180 and 180
    and max_lat >= min_lat
    and max_lon >= min_lon
    -- rough max span ~0.5 degree (~55 km) — city scale
    and (max_lat - min_lat) <= 0.5
    and (max_lon - min_lon) <= 0.5;
$$;

-- Optional: tighten insert policy with bbox check
drop policy if exists "Players can publish their own territories" on public.territories;
create policy "Players can publish their own territories"
  on public.territories for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and geometry_json is null
    and area_m2 between 1000 and 5000000
    and case
      when jsonb_typeof(points) = 'array'
        then jsonb_array_length(points) between 3 and 2000
      else false
    end
    and public.territory_bbox_ok(min_lat, max_lat, min_lon, max_lon)
  );

-- 3) EDGE FUNCTION (recommended next step)
-- Create `supabase/functions/validate-territory` that:
--   - receives points + claimed area
--   - recomputes area server-side
--   - rejects self-intersecting rings
--   - checks points lie inside Ivanovo urban boundary (preloaded polygon)
--   - then inserts via service role OR returns signed payload for client insert
--
-- Client flow becomes:
--   validateCapture() on client → call edge function → only then show success

-- 4) Rate limiting (simple approach)
-- Track inserts per user per hour with a small table or use Supabase rate limits.
