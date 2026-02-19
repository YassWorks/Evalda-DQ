-------------------------------
-- Migration: Whitelist-based registration
--
-- 1. Drop old functions, triggers, and cron job
-- 2. Create team_whitelist table
-- 3. Alter teams & profiles (drop columns, make creator_id nullable)
-- 4. Replace handle_new_user() to enforce whitelist
-- 5. Permissions & RLS for team_whitelist
-------------------------------

-------------------------------
-- 1. Drop old functions, triggers, cron job
-------------------------------

-- Drop triggers first (before their functions)
DROP TRIGGER IF EXISTS enforce_single_team_creation ON public.teams;

-- Drop functions (CASCADE drops dependent triggers/grants)
DROP FUNCTION IF EXISTS public.join_team(TEXT);
DROP FUNCTION IF EXISTS public.leave_team();
DROP FUNCTION IF EXISTS public.kick_member(UUID);
DROP FUNCTION IF EXISTS public.enforce_single_team_creation();

-- Drop the cron job
SELECT cron.unschedule('cleanup-unverified');

-------------------------------
-- 2. Create team_whitelist table
-------------------------------

CREATE TABLE IF NOT EXISTS public.team_whitelist (
    email TEXT PRIMARY KEY,
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
    is_leader BOOLEAN NOT NULL DEFAULT FALSE
);

-------------------------------
-- 3. Schema alterations
-------------------------------

-- Drop join_code from teams
ALTER TABLE public.teams DROP COLUMN IF EXISTS join_code;

-- Drop last_join_attempt from profiles
ALTER TABLE public.profiles DROP COLUMN IF EXISTS last_join_attempt;

-- Make creator_id nullable (allows pre-seeding teams before leaders sign up)
ALTER TABLE public.teams ALTER COLUMN creator_id DROP NOT NULL;

-------------------------------
-- 4. Replace handle_new_user()
-------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    _whitelist RECORD;
BEGIN
    -- Look up the new user's email in the whitelist
    SELECT team_id, is_leader
      INTO _whitelist
      FROM public.team_whitelist
     WHERE LOWER(email) = LOWER(NEW.email);

    -- Block registration for non-whitelisted emails
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Registration is restricted to whitelisted participants only.';
    END IF;

    -- Create profile linked to the whitelisted team
    INSERT INTO public.profiles (id, email, team_id)
    VALUES (NEW.id, NEW.email, _whitelist.team_id);

    -- If this user is the team leader, claim the creator_id slot
    IF _whitelist.is_leader = TRUE THEN
        UPDATE public.teams
           SET creator_id = NEW.id
         WHERE id = _whitelist.team_id;
    END IF;

    RETURN NEW;
END;
$$;

-- Recreate trigger defensively
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_new_user();

-------------------------------
-- 5. Permissions for team_whitelist
-------------------------------

GRANT SELECT ON public.team_whitelist TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_whitelist TO service_role;

-------------------------------
-- 6. RLS for team_whitelist
-------------------------------

ALTER TABLE public.team_whitelist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role has full access to team_whitelist"
    ON public.team_whitelist
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Users can view their own whitelist entry"
    ON public.team_whitelist
    FOR SELECT
    TO authenticated
    USING (LOWER(email) = LOWER((SELECT auth.email())));
