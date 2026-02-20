-- Fix Issue #1: Restrict UPDATE grant on teams to only user-editable columns.
-- Previously a blanket UPDATE allowed authenticated users to write best_score,
-- submissions_count, creator_id, etc.
REVOKE UPDATE ON public.teams FROM authenticated;
GRANT UPDATE (name, github_repo_link) ON public.teams TO authenticated;

-- Fix Issue #2: Restrict increment_submission_count to service_role only.
-- It is SECURITY DEFINER and was callable by any authenticated user (PUBLIC default).
REVOKE EXECUTE ON FUNCTION public.increment_submission_count(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_submission_count(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_submission_count(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.increment_submission_count(uuid) TO service_role;

-- Belt-and-suspenders: also lock down update_best_score the same way
-- (it was already granted only to service_role, but revoke PUBLIC default)
REVOKE EXECUTE ON FUNCTION public.update_best_score(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_best_score(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.update_best_score(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_best_score(uuid) TO service_role;
