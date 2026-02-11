-------------------------------
-- Drops
-------------------------------
DROP TABLE IF EXISTS public.submissions;

DROP TYPE IF EXISTS public.submission_status;

-------------------------------
-- Types
-------------------------------
CREATE TYPE public.submission_status AS ENUM ('pending', 'processing', 'accepted', 'rejected');

-------------------------------
-- Tables
-------------------------------
CREATE TABLE public.submissions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    s3_key TEXT NOT NULL,
    status public.submission_status NOT NULL DEFAULT 'pending',
    size DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    latency DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    accuracy DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    final_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-------------------------------
-- Indexes
-------------------------------
CREATE INDEX idx_submissions_user_id ON public.submissions (user_id);

CREATE INDEX idx_submissions_team_id ON public.submissions (team_id);

CREATE INDEX idx_submissions_status ON public.submissions (status);

CREATE INDEX idx_submissions_created_at ON public.submissions (created_at DESC);

-------------------------------
-- RLS
-------------------------------
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- Team members can view their team's submissions
CREATE POLICY "Team members can view their team submissions" ON public.submissions FOR
SELECT USING (
    EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE
            profiles.team_id = submissions.team_id
            AND profiles.id = auth.uid ()
    )
);

-- Team members can create submissions for their team
CREATE POLICY "Team members can create team submissions" ON public.submissions FOR
INSERT
WITH
    CHECK (
        auth.role () = 'authenticated'
        AND team_id = (
            SELECT team_id
            FROM public.profiles
            WHERE id = auth.uid ()
            AND team_id IS NOT NULL
        )
        AND user_id = auth.uid ()
    );

CREATE POLICY "Admins have full access to submissions" ON public.submissions
    FOR ALL
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-------------------------------
-- Permissions
-------------------------------
GRANT SELECT, INSERT ON public.submissions TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.submissions TO service_role;
