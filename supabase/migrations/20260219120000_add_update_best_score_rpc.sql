-- Recompute teams.best_score from accepted submissions.
-- Called by the backend after a submission is scored.
create or replace function public.update_best_score(p_team_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
    update public.teams
    set best_score = coalesce(
        (select max(final_score)
         from public.submissions
         where team_id = p_team_id
           and status = 'accepted'),
        0.0
    )
    where id = p_team_id;
$$;

-- Permissions: allow service_role (backend) to call it
grant execute on function public.update_best_score(uuid) to service_role;
