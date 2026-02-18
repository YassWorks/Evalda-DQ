-------------------------------
-- Drops
-------------------------------
DROP TABLE IF EXISTS public.profiles;

DROP TABLE IF EXISTS public.teams;

DROP FUNCTION IF EXISTS public.increment_submission_count (UUID);

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP FUNCTION IF EXISTS public.handle_new_user ();

DROP FUNCTION IF EXISTS public.handle_updated_at ();

DROP FUNCTION IF EXISTS public.is_admin ();

DROP FUNCTION IF EXISTS public.protect_role_on_update ();

DROP FUNCTION IF EXISTS public.enforce_default_role_on_insert ();

DROP FUNCTION IF EXISTS public.enforce_single_team_creation ();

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
    join_code TEXT NOT NULL UNIQUE,
    submissions_count INTEGER NOT NULL DEFAULT 0,
    best_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    github_repo_link TEXT,
    creator_id UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    role public.user_role NOT NULL DEFAULT 'user',
    last_join_attempt TIMESTAMP WITH TIME ZONE, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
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

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, team_id)
    VALUES (NEW.id, NEW.email, NULL);
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_new_user();

--------------------------------------------------------------

-- Enforce Single Team Creation Per User
CREATE OR REPLACE FUNCTION public.enforce_single_team_creation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
    -- Check if the creator already has a team where they are the creator
    IF EXISTS (
        SELECT 1 
        FROM public.teams 
        WHERE creator_id = NEW.creator_id
    ) THEN
        RAISE EXCEPTION 'Policy Violation: You have already created a team.';
    END IF;
    RETURN NEW;
END;
$$;

-- Trigger for Single Team Creation
CREATE TRIGGER enforce_single_team_creation
    BEFORE INSERT ON public.teams
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_single_team_creation();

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

--------------------------------------------------------------

-- Securely join a team with Rate Limiting and Brute Force Protection
CREATE OR REPLACE FUNCTION public.join_team(code TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    target_team_id UUID;
    member_count INTEGER;
    _last_attempt TIMESTAMP WITH TIME ZONE;
    _current_team_id UUID;
BEGIN
    -- 1. RATE LIMIT CHECK (Anti-Brute-Force)
    -- Check when the user last tried to join
    SELECT last_join_attempt, team_id INTO _last_attempt, _current_team_id 
    FROM public.profiles 
    WHERE id = auth.uid();

    -- Check if they are already in a team (fail fast)
    IF _current_team_id IS NOT NULL THEN
        RAISE EXCEPTION 'You are already in a team.';
    END IF;

    -- If < 10 seconds since last attempt, block
    IF _last_attempt IS NOT NULL AND (now() - _last_attempt) < interval '10 seconds' THEN
        RAISE EXCEPTION 'Rate limit exceeded. Please wait 10 seconds before trying again.';
    END IF;

    -- Update the timestamp immediately (consumes the "token" for this attempt)
    UPDATE public.profiles SET last_join_attempt = now() WHERE id = auth.uid();

    -- 2. VALIDATE CODE
    -- Find the team ID by join code (runs with service privileges via SECURITY DEFINER)
    SELECT id INTO target_team_id FROM public.teams WHERE join_code = UPPER(code);
    
    IF target_team_id IS NULL THEN
        RAISE EXCEPTION 'Invalid join code';
    END IF;

    -- 3. CHECK CAPACITY
    SELECT COUNT(*) INTO member_count FROM public.profiles WHERE team_id = target_team_id;

    IF member_count >= 4 THEN
        RAISE EXCEPTION 'Team is full (maximum 4 members)';
    END IF;

    -- 4. SUCCESS: Update the user's profile
    UPDATE public.profiles 
    SET team_id = target_team_id 
    WHERE id = auth.uid();
END;
$$;

-- Securely leave a team with ownership transfer or cleanup
CREATE OR REPLACE FUNCTION public.leave_team()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    current_team_id UUID;
    next_creator_id UUID;
BEGIN
    -- Get the user's current team
    SELECT team_id INTO current_team_id FROM public.profiles WHERE id = auth.uid();
    
    IF current_team_id IS NULL THEN
        RETURN;
    END IF;

    -- Remove user from team
    UPDATE public.profiles SET team_id = NULL WHERE id = auth.uid();

    -- Find the next oldest member to take over as creator
    SELECT id INTO next_creator_id FROM public.profiles 
    WHERE team_id = current_team_id 
    ORDER BY created_at ASC 
    LIMIT 1;

    IF next_creator_id IS NOT NULL THEN
        -- Transfer creator role if the leaving user was the current creator
        UPDATE public.teams 
        SET creator_id = next_creator_id 
        WHERE id = current_team_id AND creator_id = auth.uid();
    ELSE
        -- No members left, delete the team
        DELETE FROM public.teams WHERE id = current_team_id;
    END IF;
END;
$$;

--------------------------------------------------------------

-- Securely kick a member from a team (team leader only)
CREATE OR REPLACE FUNCTION public.kick_member(member_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
    leader_team_id UUID;
    member_team_id UUID;
    leader_creator_id UUID;
BEGIN
    -- Get the leader's team and verify they are the creator
    SELECT team_id INTO leader_team_id FROM public.profiles WHERE id = auth.uid();
    
    IF leader_team_id IS NULL THEN
        RAISE EXCEPTION 'You are not in a team';
    END IF;

    -- Verify the leader is the creator of their team
    SELECT creator_id INTO leader_creator_id FROM public.teams WHERE id = leader_team_id;
    
    IF leader_creator_id != auth.uid() THEN
        RAISE EXCEPTION 'Only the team leader can kick members';
    END IF;

    -- Get the member's team
    SELECT team_id INTO member_team_id FROM public.profiles WHERE id = member_id;

    -- Verify the member is in the same team
    IF member_team_id != leader_team_id THEN
        RAISE EXCEPTION 'Member is not in your team';
    END IF;

    -- Prevent kicking yourself
    IF member_id = auth.uid() THEN
        RAISE EXCEPTION 'Cannot kick yourself. Use leave team instead.';
    END IF;

    -- Remove the member from the team
    UPDATE public.profiles SET team_id = NULL WHERE id = member_id;
END;
$$;

-------------------------------
-- RLS
-------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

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

-- Teams: Strictly private - only members and creators can see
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

CREATE POLICY "Authenticated users can create teams" ON public.teams FOR
INSERT
WITH
    CHECK (
        public.is_admin()
        OR (
            (select auth.role()) = 'authenticated'
            AND creator_id = (select auth.uid())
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

-------------------------------
-- Permissions
-------------------------------

-- Functions
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

GRANT
EXECUTE ON FUNCTION public.protect_role_on_update () TO authenticated;

GRANT
EXECUTE ON FUNCTION public.enforce_default_role_on_insert () TO authenticated;

GRANT EXECUTE ON FUNCTION public.join_team (TEXT) TO authenticated;

GRANT EXECUTE ON FUNCTION public.leave_team () TO authenticated;

GRANT EXECUTE ON FUNCTION public.kick_member (UUID) TO authenticated;

-- Tables
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;

GRANT SELECT ON public.profiles TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO service_role;
