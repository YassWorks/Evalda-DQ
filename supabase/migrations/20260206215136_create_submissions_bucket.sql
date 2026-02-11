-------------------------------
-- Storage Bucket
-------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'submissions',
    'submissions',
    false,
    52428800, -- 50MB limit
    ARRAY['application/zip']
) ON CONFLICT (id) DO NOTHING;

-------------------------------
-- RLS Policies
-------------------------------
-- Team members can upload files to their team's folder
CREATE POLICY "Team members can upload submissions" ON storage.objects FOR
INSERT
WITH
    CHECK (
        bucket_id = 'submissions'
        AND auth.role () = 'authenticated'
        AND (storage.foldername(name))[1] = (
            SELECT team_id::text
            FROM public.profiles
            WHERE id = auth.uid ()
            AND team_id IS NOT NULL
        )
    );

-- Team members can view their team's submissions
CREATE POLICY "Team members can view their submissions" ON storage.objects FOR
SELECT USING (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = (
        SELECT team_id::text
        FROM public.profiles
        WHERE id = auth.uid ()
        AND team_id IS NOT NULL
    )
);

-- Team members can update their team's submissions
CREATE POLICY "Team members can update their submissions" ON storage.objects FOR
UPDATE USING (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = (
        SELECT team_id::text
        FROM public.profiles
        WHERE id = auth.uid ()
        AND team_id IS NOT NULL
    )
);

-- Admins have full access to submission files
CREATE POLICY "Admins have full access to submission files" ON storage.objects
    FOR ALL
    USING (
        bucket_id = 'submissions'
        AND public.is_admin()
    )
    WITH CHECK (
        bucket_id = 'submissions'
        AND public.is_admin()
    );
