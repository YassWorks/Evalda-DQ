# Team Anti-Abuse Security System

## Overview

This system implements maximum security for team management during the 12-hour competition period. It prevents all forms of team abuse including team hopping, multiple team creation, and exploitation of team mechanics.

## Core Security Rules

### 1. One Team Creation Per User
- Each user can only **create ONE team** during the entire competition
- Once a team is created, the user cannot create another team
- This prevents users from creating multiple teams to gain advantages

### 2. No Team Hopping
- Once a user joins a team (either by creating or joining), they are **committed to that team**
- Users can leave their team, but **CANNOT join a different team afterward**
- This is a **one-time commitment** rule
- Prevents users from hopping between teams to see multiple solutions

### 3. Team Size Limit
- Maximum **4 members per team**
- Enforced at join time

### 4. Complete Audit Trail
- All team operations are logged in `team_history` table
- Tracks: create, join, leave, kick, disbanded
- Includes metadata: timestamps, IP addresses, user agents
- **Append-only** - history cannot be modified or deleted

## Security Mechanisms

### Database-Level Protections

#### 1. Triggers
- `prevent_multiple_team_creation`: Blocks second team creation attempt
- `prevent_team_hopping`: Blocks team switching
- `log_team_*`: Automatic audit logging

#### 2. Secure Functions
All team operations use security-hardened functions:

- `secure_join_team(code)` - Join with abuse checks
- `secure_leave_team()` - Leave with proper cleanup
- `secure_kick_member(user_id)` - Remove member (leader only)

#### 3. Row-Level Security (RLS)
- Users can only see their own team
- Users can only view their own history
- Admins have full visibility

### Error Messages

The system provides clear security feedback:

```
"Security: You can only create ONE team per competition. Please join an existing team instead."

"Security: You are already in a team. You must leave your current team first."

"Security: You cannot join another team after leaving one. This is a one-time commitment competition."

"Security: Team switching is not allowed. You must leave your current team before joining another."
```

## Monitoring & Admin Functions

### Get Abuse Statistics
```sql
SELECT * FROM public.get_team_abuse_stats();
```

Returns:
- Total teams created
- Total joins
- Total leaves
- Total kicks
- Users who left teams

### Get Suspicious Activity
```sql
SELECT * FROM public.get_suspicious_team_activity();
```

Flags users with:
- More than 3 team actions
- Shows full action history
- Sorted by activity count

### Query Team History
```sql
SELECT 
    user_id,
    action,
    team_name,
    created_at,
    metadata
FROM public.team_history
WHERE user_id = '<user_id>'
ORDER BY created_at DESC;
```

## Attack Prevention

### Prevented Attack Vectors

1. **Multi-Team Farming**
   - ❌ User creates multiple teams to submit multiple times
   - ✅ Blocked: One team creation per user

2. **Team Hopping**
   - ❌ User joins Team A, sees their solution, leaves, joins Team B
   - ✅ Blocked: Cannot join another team after leaving

3. **Team Switching**
   - ❌ User switches between teams to compare solutions
   - ✅ Blocked: Direct team switches prevented

4. **Submission Spam**
   - ❌ User creates/joins many teams to spam submissions
   - ✅ Blocked: One team commitment rule

5. **History Tampering**
   - ❌ User tries to delete abuse evidence
   - ✅ Blocked: Append-only audit log with RLS

## Implementation in Frontend

### Update Error Handling

The frontend components should handle new error messages:

```tsx
if (error.message.includes("Security:")) {
  // Show security violation message prominently
  setError(error.message);
  // Optionally: log to admin monitoring
}
```

### Show User Commitment Status

Add indicator showing:
- "✓ Team Created" - User has created a team
- "✓ Team Joined" - User has joined a team
- "⚠️ Cannot Join Another Team" - After leaving

## Database Migration

Applied via: `20260217000000_add_team_abuse_prevention.sql`

This migration:
1. Creates `team_history` audit table
2. Adds abuse prevention triggers
3. Replaces functions with secure versions
4. Adds admin monitoring functions
5. Maintains backward compatibility

## Recovery Procedures

### If User Needs Team Change (Admin Only)

In exceptional cases, admins can manually intervene:

```sql
-- As service_role or admin
BEGIN;

-- Remove user from current team
UPDATE public.profiles 
SET team_id = NULL 
WHERE id = '<user_id>';

-- Clear restriction (DO NOT DO THIS unless absolutely necessary)
-- DELETE FROM public.team_history 
-- WHERE user_id = '<user_id>' AND action = 'leave';

COMMIT;
```

⚠️ **Only use in verified legitimate cases** (e.g., team leader kicked everyone maliciously)

## Testing

### Test Abuse Prevention

```sql
-- Test 1: Try to create second team (should fail)
INSERT INTO teams (name, join_code, creator_id) 
VALUES ('Team2', 'CODE2', auth.uid());

-- Test 2: Try to join after leaving (should fail)
SELECT public.leave_team();
SELECT public.join_team('OTHERCODE');

-- Test 3: Try direct team switch (should fail)
UPDATE profiles SET team_id = '<different_team_id>' WHERE id = auth.uid();
```

All should raise exceptions.

## Performance Considerations

- Indexes on `team_history` for fast queries
- Triggers are lightweight (single row checks)
- RLS policies use efficient queries
- History table should be maintained (can archive post-competition)

## Post-Competition Cleanup

After the 12-hour competition:

```sql
-- Archive team history
CREATE TABLE team_history_archive AS SELECT * FROM team_history;

-- Optionally clear team data
-- TRUNCATE teams, profiles (or keep for records)
```

## Compliance

- Maintains complete audit trail for disputes
- All actions are traceable to users
- IP addresses logged for security analysis
- Metadata includes timestamps for verification

## Support

For security issues or questions:
1. Check `team_history` table for audit trail
2. Run `get_suspicious_team_activity()` for patterns
3. Review error messages in application logs
4. Contact system administrator for manual interventions
