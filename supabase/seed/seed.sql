-- Local seed is intentionally minimal: catalogue data is loaded from
-- reviewed content migrations, never fabricated NESA text. This file exists so
-- `supabase db reset` has a deterministic, harmless seed step.
select 1;
