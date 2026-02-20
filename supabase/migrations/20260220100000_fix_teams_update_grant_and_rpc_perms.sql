REVOKE UPDATE ON public.teams FROM authenticated;
GRANT UPDATE (name, github_repo_link) ON public.teams TO authenticated;


REVOKE EXECUTE ON FUNCTION public.increment_submission_count(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_submission_count(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_submission_count(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.increment_submission_count(uuid) TO service_role;


REVOKE EXECUTE ON FUNCTION public.update_best_score(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_best_score(uuid) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.update_best_score(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_best_score(uuid) TO service_role;
