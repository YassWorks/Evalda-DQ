-------------------------------
-- Drops
-------------------------------
DROP TABLE IF EXISTS public.team_whitelist;

DROP TABLE IF EXISTS public.profiles;

DROP TABLE IF EXISTS public.teams;

DROP FUNCTION IF EXISTS public.increment_submission_count (UUID);

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP FUNCTION IF EXISTS public.handle_new_user ();

DROP FUNCTION IF EXISTS public.handle_updated_at ();

DROP FUNCTION IF EXISTS public.is_admin ();

DROP FUNCTION IF EXISTS public.protect_role_on_update ();

DROP FUNCTION IF EXISTS public.enforce_default_role_on_insert ();

DROP TYPE IF EXISTS public.user_role;

-------------------------------
-- Types
-------------------------------
CREATE TYPE public.user_role AS ENUM ('user', 'admin');

-------------------------------
-- Tables
-------------------------------
CREATE TABLE public.teams (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    submissions_count INTEGER NOT NULL DEFAULT 0,
    best_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    github_repo_link TEXT,
    creator_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    role public.user_role NOT NULL DEFAULT 'user',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.team_whitelist (
    email TEXT PRIMARY KEY,
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
    is_leader BOOLEAN NOT NULL DEFAULT FALSE
);

-------------------------------
-- Indexes
-------------------------------
CREATE INDEX idx_profiles_team_id ON public.profiles (team_id);

-------------------------------
-- Functions & Triggers
-------------------------------
create or replace function public.increment_submission_count(team_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
    update public.teams
    set submissions_count = submissions_count + 1
    where id = team_id;
$$;

--------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

CREATE TRIGGER handle_updated_at_profiles
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_updated_at();

CREATE TRIGGER handle_updated_at_teams
    BEFORE UPDATE ON public.teams
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_updated_at();

--------------------------------------------------------------

-- Auto-create profile on user signup (whitelist-gated)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    _whitelist RECORD;
BEGIN
    -- Allow service_role to create users without whitelist check (admin seeding)
    IF current_setting('role', true) = 'service_role' THEN
        INSERT INTO public.profiles (id, email, team_id)
        VALUES (NEW.id, NEW.email, NULL);
        RETURN NEW;
    END IF;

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

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_new_user();

--------------------------------------------------------------

-- Check if the current user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$;

-- Protect role column: block role changes unless caller is admin or service_role
CREATE OR REPLACE FUNCTION public.protect_role_on_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    -- If role isn't changing, allow the update
    IF NEW.role = OLD.role THEN
        RETURN NEW;
    END IF;

    -- Allow postgres superuser (Supabase dashboard) to change roles
    IF session_user = 'postgres' THEN
        RETURN NEW;
    END IF;

    -- Allow service_role (backend/admin SDK) to change roles
    IF current_setting('role', true) = 'service_role' THEN
        RETURN NEW;
    END IF;

    -- Allow existing admins to change roles
    IF public.is_admin() THEN
        RETURN NEW;
    END IF;

    -- Block everyone else
    RAISE EXCEPTION 'Only admins can change user roles';
END;
$$;

CREATE TRIGGER protect_role_on_update
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_role_on_update();

--------------------------------------------------------------

-- Defense-in-depth: force role = 'user' for non-service-role inserts
CREATE OR REPLACE FUNCTION public.enforce_default_role_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    -- Allow postgres superuser (Supabase dashboard) to set any role
    IF session_user = 'postgres' THEN
        RETURN NEW;
    END IF;

    -- Allow service_role (backend/admin SDK) to set any role
    IF current_setting('role', true) = 'service_role' THEN
        RETURN NEW;
    END IF;

    -- Force role to 'user' for everyone else
    NEW.role := 'user';
    RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_default_role_on_insert
    BEFORE INSERT ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_default_role_on_insert();

-------------------------------
-- RLS
-------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.team_whitelist ENABLE ROW LEVEL SECURITY;

-- Profiles: Viewable by everyone, editable by owner or team leader
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR
SELECT USING (
    true
    OR public.is_admin()
);

CREATE POLICY "Users and team leaders can update profiles" ON public.profiles FOR
UPDATE USING (
    (select auth.uid()) = id
    OR public.is_admin()
    OR EXISTS (
        SELECT 1
        FROM public.teams t
        WHERE
            t.id = profiles.team_id
            AND t.creator_id = (select auth.uid())
    )
)
WITH
    CHECK (
        public.is_admin()
        OR (
            (select auth.uid()) = id
            AND (
                role = (
                    SELECT p.role
                    FROM public.profiles p
                    WHERE p.id = (select auth.uid())
                )
                OR public.is_admin()
            )
        )
        OR (
            EXISTS (
                SELECT 1
                FROM public.teams t
                WHERE
                    t.id = profiles.team_id
                    AND t.creator_id = (select auth.uid())
            )
            AND (
                role = (
                    SELECT p.role
                    FROM public.profiles p
                    WHERE p.id = profiles.id
                )
                OR public.is_admin()
            )
        )
    );

-- Teams: visible to members, creators, and admins
CREATE POLICY "Team members and creator can view their team" ON public.teams FOR
SELECT USING (
    public.is_admin()
    OR (select auth.uid()) = creator_id
    OR EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE
            profiles.team_id = teams.id
            AND profiles.id = (select auth.uid())
    )
);

CREATE POLICY "Team members and creator can update their team" ON public.teams FOR
UPDATE USING (
    public.is_admin()
    OR (select auth.uid()) = creator_id
    OR EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE
            profiles.team_id = teams.id
            AND profiles.id = (select auth.uid())
    )
);

-- Whitelist: service_role full access, authenticated can see own entry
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

-------------------------------
-- Permissions
-------------------------------

-- Functions
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

GRANT
EXECUTE ON FUNCTION public.protect_role_on_update () TO authenticated;

GRANT
EXECUTE ON FUNCTION public.enforce_default_role_on_insert () TO authenticated;

-- Tables
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;

GRANT SELECT ON public.profiles TO anon;

GRANT SELECT, UPDATE ON public.teams TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO service_role;

GRANT SELECT ON public.team_whitelist TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_whitelist TO service_role;
