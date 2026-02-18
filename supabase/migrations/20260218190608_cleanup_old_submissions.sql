-- create a secure function to list old submission files
CREATE OR REPLACE FUNCTION public.get_expired_submissions()
RETURNS TABLE (name TEXT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, storage, pg_catalog
AS $$
    SELECT name
    FROM storage.objects
    WHERE bucket_id = 'submissions'
        AND created_at < (NOW() - INTERVAL '1 hour');
$$;

-- Grant access to your backend
GRANT EXECUTE ON FUNCTION public.get_expired_submissions TO service_role;
