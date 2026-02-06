-------------------------------
-- Drops
-------------------------------
DROP TABLE IF EXISTS public.profiles;

DROP TABLE IF EXISTS public.teams;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP FUNCTION IF EXISTS public.handle_new_user ();

DROP FUNCTION IF EXISTS public.handle_updated_at ();

-------------------------------
-- Tables
-------------------------------
CREATE TABLE public.teams (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    join_code TEXT NOT NULL UNIQUE,
    submissions_count INTEGER NOT NULL DEFAULT 0,
    best_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    github_repo_link TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    email TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-------------------------------
-- Indexes
-------------------------------
CREATE INDEX idx_profiles_team_id ON public.profiles (team_id);

CREATE UNIQUE INDEX idx_teams_join_code ON public.teams (join_code);

-------------------------------
-- Functions & Triggers
-------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER handle_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_updated_at();

CREATE TRIGGER handle_updated_at
    BEFORE UPDATE ON public.teams
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_updated_at();

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, team_id)
    VALUES (NEW.id, NEW.email, NULL);
    RETURN NEW;
END;
$$ language 'plpgsql' SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_new_user();

-------------------------------
-- RLS
-------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

-- Profiles: Viewable by everyone, editable by owner
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR
SELECT USING (true);

CREATE POLICY "Users can update own profile" ON public.profiles FOR
UPDATE USING (auth.uid () = id);

-- Teams: Private - only team members can see and edit
CREATE POLICY "Team members can view their team" ON public.teams FOR
SELECT USING (
    EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE
            profiles.team_id = teams.id
            AND profiles.id = auth.uid ()
    )
);

CREATE POLICY "Authenticated users can create teams" ON public.teams FOR
INSERT
WITH
    CHECK (
        auth.role () = 'authenticated'
    );

CREATE POLICY "Team members can update their team" ON public.teams FOR
UPDATE USING (
    EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE
            profiles.team_id = teams.id
            AND profiles.id = auth.uid ()
    )
);

-------------------------------
-- Permissions
-------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;

GRANT SELECT ON public.profiles TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO service_role;
