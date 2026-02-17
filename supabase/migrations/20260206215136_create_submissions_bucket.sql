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

CREATE POLICY "Admins have full access to submission files" ON storage.objects FOR ALL USING (
    bucket_id = 'submissions'
    AND public.is_admin ()
)
WITH
    CHECK (
        bucket_id = 'submissions'
        AND public.is_admin ()
    );

-- Note on RLS, no write or update policies since uploading is handled through the backend.
-- This is to ensure rate limiting apply and no bypass of the backend logic.
