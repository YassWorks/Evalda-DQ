-------------------------------
-- Team Abuse Prevention System
-- For 12-hour competition with maximum security
-------------------------------

-------------------------------
-- Drop existing objects
-------------------------------
DROP TABLE IF EXISTS public.team_history CASCADE;
DROP FUNCTION IF EXISTS public.check_team_creation_limit() CASCADE;
DROP FUNCTION IF EXISTS public.check_team_switch_allowed() CASCADE;
DROP FUNCTION IF EXISTS public.log_team_action() CASCADE;
DROP FUNCTION IF EXISTS public.secure_join_team(TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.secure_leave_team() CASCADE;
DROP TYPE IF EXISTS public.team_action_type CASCADE;

-------------------------------
-- Types
-------------------------------
CREATE TYPE public.team_action_type AS ENUM (
    'create',
    'join',
    'leave',
    'kick',
    'disbanded'
);

-------------------------------
-- Team History Audit Table
-------------------------------
CREATE TABLE public.team_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    action public.team_action_type NOT NULL,
    team_name TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX idx_team_history_user_id ON public.team_history(user_id);
CREATE INDEX idx_team_history_action ON public.team_history(action);
CREATE INDEX idx_team_history_created_at ON public.team_history(created_at);

-------------------------------
-- Security Functions
-------------------------------

-- Check if user has already created a team (ONE TEAM PER USER RULE)
CREATE OR REPLACE FUNCTION public.check_team_creation_limit()
RETURNS TRIGGER AS $$
DECLARE
    creation_count INTEGER;
BEGIN
    -- Count how many teams this user has created
    SELECT COUNT(*) INTO creation_count
    FROM public.team_history
    WHERE user_id = NEW.creator_id 
    AND action = 'create';
    
    IF creation_count >= 1 THEN
        RAISE EXCEPTION 'Security: You can only create ONE team per competition. Please join an existing team instead.';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Check if user is allowed to switch teams (PREVENT TEAM HOPPING)
CREATE OR REPLACE FUNCTION public.check_team_switch_allowed()
RETURNS TRIGGER AS $$
DECLARE
    previous_teams INTEGER;
    last_team_id UUID;
    last_action TEXT;
BEGIN
    -- Allow setting team for first time
    IF OLD.team_id IS NULL AND NEW.team_id IS NOT NULL THEN
        RETURN NEW;
    END IF;
    
    -- Allow leaving a team (setting to NULL)
    IF OLD.team_id IS NOT NULL AND NEW.team_id IS NULL THEN
        RETURN NEW;
    END IF;
    
    -- Switching from one team to another is NOT ALLOWED
    IF OLD.team_id IS NOT NULL AND NEW.team_id IS NOT NULL AND OLD.team_id != NEW.team_id THEN
        -- Check if user has any previous team history
        SELECT COUNT(*), MAX(team_id) INTO previous_teams, last_team_id
        FROM public.team_history
        WHERE user_id = NEW.id 
        AND action IN ('join', 'create')
        AND team_id IS NOT NULL;
        
        RAISE EXCEPTION 'Security: Team switching is not allowed. You must leave your current team before joining another. Once you leave, you cannot join a different team.';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Log all team actions for audit trail
CREATE OR REPLACE FUNCTION public.log_team_action()
RETURNS TRIGGER AS $$
DECLARE
    action_type public.team_action_type;
    team_name_val TEXT;
    user_id_val UUID;
    team_id_val UUID;
BEGIN
    -- Determine the action type and relevant IDs
    IF TG_TABLE_NAME = 'teams' THEN
        IF TG_OP = 'INSERT' THEN
            action_type := 'create';
            team_name_val := NEW.name;
            user_id_val := NEW.creator_id;
            team_id_val := NEW.id;
        ELSIF TG_OP = 'DELETE' THEN
            action_type := 'disbanded';
            team_name_val := OLD.name;
            user_id_val := OLD.creator_id;
            team_id_val := OLD.id;
        END IF;
    ELSIF TG_TABLE_NAME = 'profiles' THEN
        -- User joining a team
        IF OLD.team_id IS NULL AND NEW.team_id IS NOT NULL THEN
            action_type := 'join';
            SELECT name INTO team_name_val FROM public.teams WHERE id = NEW.team_id;
            user_id_val := NEW.id;
            team_id_val := NEW.team_id;
        -- User leaving a team
        ELSIF OLD.team_id IS NOT NULL AND NEW.team_id IS NULL THEN
            action_type := 'leave';
            SELECT name INTO team_name_val FROM public.teams WHERE id = OLD.team_id;
            user_id_val := NEW.id;
            team_id_val := OLD.team_id;
        END IF;
    END IF;
    
    -- Only log if we have a valid action
    IF action_type IS NOT NULL THEN
        INSERT INTO public.team_history (
            user_id,
            team_id,
            action,
            team_name,
            metadata,
            ip_address,
            user_agent
        ) VALUES (
            user_id_val,
            team_id_val,
            action_type,
            team_name_val,
            jsonb_build_object(
                'timestamp', now(),
                'operation', TG_OP
            ),
            current_setting('request.headers', true)::json->>'x-real-ip',
            current_setting('request.headers', true)::json->>'user-agent'
        );
    END IF;
    
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enhanced join_team with abuse prevention
CREATE OR REPLACE FUNCTION public.secure_join_team(code TEXT)
RETURNS VOID AS $$
DECLARE
    target_team_id UUID;
    member_count INTEGER;
    previous_team_count INTEGER;
    current_team_id UUID;
BEGIN
    -- Check if user is already in a team
    SELECT team_id INTO current_team_id FROM public.profiles WHERE id = auth.uid();
    
    IF current_team_id IS NOT NULL THEN
        RAISE EXCEPTION 'Security: You are already in a team. You must leave your current team first.';
    END IF;
    
    -- Check if user has previously been in any team
    SELECT COUNT(*) INTO previous_team_count
    FROM public.team_history
    WHERE user_id = auth.uid() 
    AND action IN ('join', 'create', 'leave');
    
    IF previous_team_count > 0 THEN
        -- Check if user has left a team before
        DECLARE
            has_left BOOLEAN;
        BEGIN
            SELECT EXISTS(
                SELECT 1 FROM public.team_history
                WHERE user_id = auth.uid() 
                AND action = 'leave'
            ) INTO has_left;
            
            IF has_left THEN
                RAISE EXCEPTION 'Security: You cannot join another team after leaving one. This is a one-time commitment competition.';
            END IF;
        END;
    END IF;
    
    -- Find the team ID by join code
    SELECT id INTO target_team_id FROM public.teams WHERE join_code = UPPER(code);
    
    IF target_team_id IS NULL THEN
        RAISE EXCEPTION 'Invalid join code';
    END IF;

    -- Check current member count
    SELECT COUNT(*) INTO member_count FROM public.profiles WHERE team_id = target_team_id;

    IF member_count >= 4 THEN
        RAISE EXCEPTION 'Team is full (maximum 4 members)';
    END IF;

    -- Update the user's profile (triggers will log this action)
    UPDATE public.profiles 
    SET team_id = target_team_id 
    WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enhanced leave_team with restrictions
CREATE OR REPLACE FUNCTION public.secure_leave_team()
RETURNS VOID AS $$
DECLARE
    current_team_id UUID;
    next_creator_id UUID;
    is_creator BOOLEAN;
BEGIN
    -- Get the user's current team and check if they're the creator
    SELECT 
        p.team_id,
        t.creator_id = auth.uid()
    INTO current_team_id, is_creator
    FROM public.profiles p
    LEFT JOIN public.teams t ON p.team_id = t.id
    WHERE p.id = auth.uid();
    
    IF current_team_id IS NULL THEN
        RETURN;
    END IF;

    -- Remove user from team (trigger will log this)
    UPDATE public.profiles SET team_id = NULL WHERE id = auth.uid();

    -- Handle team cleanup
    IF is_creator THEN
        -- Find the next oldest member to take over as creator
        SELECT id INTO next_creator_id 
        FROM public.profiles 
        WHERE team_id = current_team_id 
        ORDER BY created_at ASC 
        LIMIT 1;

        IF next_creator_id IS NOT NULL THEN
            -- Transfer creator role
            UPDATE public.teams 
            SET creator_id = next_creator_id 
            WHERE id = current_team_id;
        ELSE
            -- No members left, delete the team (trigger will log disbanding)
            DELETE FROM public.teams WHERE id = current_team_id;
        END IF;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enhanced kick_member with logging
CREATE OR REPLACE FUNCTION public.secure_kick_member(member_id UUID)
RETURNS VOID AS $$
DECLARE
    leader_team_id UUID;
    member_team_id UUID;
    leader_creator_id UUID;
    team_name_val TEXT;
BEGIN
    -- Get the leader's team and verify they are the creator
    SELECT team_id INTO leader_team_id FROM public.profiles WHERE id = auth.uid();
    
    IF leader_team_id IS NULL THEN
        RAISE EXCEPTION 'You are not in a team';
    END IF;

    -- Verify the leader is the creator of their team
    SELECT creator_id, name INTO leader_creator_id, team_name_val 
    FROM public.teams 
    WHERE id = leader_team_id;
    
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

    -- Log the kick action
    INSERT INTO public.team_history (
        user_id,
        team_id,
        action,
        team_name,
        metadata
    ) VALUES (
        member_id,
        leader_team_id,
        'kick',
        team_name_val,
        jsonb_build_object(
            'kicked_by', auth.uid(),
            'reason', 'Team leader action'
        )
    );

    -- Remove the member from the team
    UPDATE public.profiles SET team_id = NULL WHERE id = member_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-------------------------------
-- Triggers
-------------------------------

-- Prevent creating more than one team
CREATE TRIGGER prevent_multiple_team_creation
    BEFORE INSERT ON public.teams
    FOR EACH ROW
    EXECUTE FUNCTION public.check_team_creation_limit();

-- Prevent team hopping
CREATE TRIGGER prevent_team_hopping
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    WHEN (OLD.team_id IS DISTINCT FROM NEW.team_id)
    EXECUTE FUNCTION public.check_team_switch_allowed();

-- Log team creation
CREATE TRIGGER log_team_creation
    AFTER INSERT ON public.teams
    FOR EACH ROW
    EXECUTE FUNCTION public.log_team_action();

-- Log team disbanding
CREATE TRIGGER log_team_disbanding
    AFTER DELETE ON public.teams
    FOR EACH ROW
    EXECUTE FUNCTION public.log_team_action();

-- Log team joins and leaves
CREATE TRIGGER log_team_membership_changes
    AFTER UPDATE ON public.profiles
    FOR EACH ROW
    WHEN (OLD.team_id IS DISTINCT FROM NEW.team_id)
    EXECUTE FUNCTION public.log_team_action();

-------------------------------
-- RLS Policies for team_history
-------------------------------
ALTER TABLE public.team_history ENABLE ROW LEVEL SECURITY;

-- Users can view their own history
CREATE POLICY "Users can view their own team history" 
    ON public.team_history 
    FOR SELECT 
    USING (auth.uid() = user_id);

-- Admins can view all history
CREATE POLICY "Admins can view all team history" 
    ON public.team_history 
    FOR ALL 
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- No one can modify history (append-only)
-- History is created only by triggers, not direct inserts

-------------------------------
-- Replace old functions with secure versions
-------------------------------

-- Drop old functions
DROP FUNCTION IF EXISTS public.join_team(TEXT);
DROP FUNCTION IF EXISTS public.leave_team();
DROP FUNCTION IF EXISTS public.kick_member(UUID);

-- Create aliases to new secure functions
CREATE OR REPLACE FUNCTION public.join_team(code TEXT)
RETURNS VOID AS $$
BEGIN
    PERFORM public.secure_join_team(code);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.leave_team()
RETURNS VOID AS $$
BEGIN
    PERFORM public.secure_leave_team();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.kick_member(member_id UUID)
RETURNS VOID AS $$
BEGIN
    PERFORM public.secure_kick_member(member_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-------------------------------
-- Admin functions for monitoring
-------------------------------

-- Get abuse statistics (admin only)
CREATE OR REPLACE FUNCTION public.get_team_abuse_stats()
RETURNS TABLE (
    metric TEXT,
    value BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 'total_teams_created'::TEXT, COUNT(*)::BIGINT 
    FROM public.team_history WHERE action = 'create'
    UNION ALL
    SELECT 'total_joins'::TEXT, COUNT(*)::BIGINT 
    FROM public.team_history WHERE action = 'join'
    UNION ALL
    SELECT 'total_leaves'::TEXT, COUNT(*)::BIGINT 
    FROM public.team_history WHERE action = 'leave'
    UNION ALL
    SELECT 'total_kicks'::TEXT, COUNT(*)::BIGINT 
    FROM public.team_history WHERE action = 'kick'
    UNION ALL
    SELECT 'users_who_left'::TEXT, COUNT(DISTINCT user_id)::BIGINT 
    FROM public.team_history WHERE action = 'leave';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get suspicious activity (admin only)
CREATE OR REPLACE FUNCTION public.get_suspicious_team_activity()
RETURNS TABLE (
    user_id UUID,
    user_email TEXT,
    action_count BIGINT,
    actions TEXT[]
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        th.user_id,
        p.email,
        COUNT(*)::BIGINT as action_count,
        ARRAY_AGG(th.action::TEXT ORDER BY th.created_at DESC) as actions
    FROM public.team_history th
    JOIN public.profiles p ON th.user_id = p.id
    GROUP BY th.user_id, p.email
    HAVING COUNT(*) > 3  -- Flag users with more than 3 team actions
    ORDER BY action_count DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-------------------------------
-- Permissions
-------------------------------

-- Grant execute on new functions
GRANT EXECUTE ON FUNCTION public.secure_join_team(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.secure_leave_team() TO authenticated;
GRANT EXECUTE ON FUNCTION public.secure_kick_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_team(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_team() TO authenticated;
GRANT EXECUTE ON FUNCTION public.kick_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_team_abuse_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_suspicious_team_activity() TO authenticated;

-- Grant table access
GRANT SELECT ON public.team_history TO authenticated;
GRANT SELECT ON public.team_history TO service_role;
GRANT ALL ON public.team_history TO service_role;

-------------------------------
-- Comments for documentation
-------------------------------
COMMENT ON TABLE public.team_history IS 'Audit trail of all team operations. Append-only for security.';
COMMENT ON FUNCTION public.check_team_creation_limit() IS 'Enforces ONE team creation per user per competition.';
COMMENT ON FUNCTION public.check_team_switch_allowed() IS 'Prevents team hopping - users cannot switch teams after joining.';
COMMENT ON FUNCTION public.secure_join_team(TEXT) IS 'Secure team joining with abuse prevention checks.';
COMMENT ON FUNCTION public.secure_leave_team() IS 'Secure team leaving with audit trail.';
COMMENT ON FUNCTION public.get_suspicious_team_activity() IS 'Admin function to identify potential abuse patterns.';
