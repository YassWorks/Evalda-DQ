# Team Security Quick Reference

## 🚨 Emergency Commands (Admin/Service Role Only)

### View Recent Team Activity
```sql
SELECT 
    user_id,
    action,
    team_name,
    created_at,
    metadata
FROM team_history
ORDER BY created_at DESC
LIMIT 50;
```

### Check Specific User's Team History
```sql
SELECT 
    action,
    team_name,
    created_at,
    metadata
FROM team_history
WHERE user_id = '<user_id>'
ORDER BY created_at DESC;
```

### Get Abuse Statistics
```sql
SELECT * FROM get_team_abuse_stats();
```

### Find Suspicious Users
```sql
SELECT * FROM get_suspicious_team_activity();
```

### Count Teams Per User
```sql
SELECT 
    p.email,
    COUNT(DISTINCT th.team_id) as team_count,
    ARRAY_AGG(th.action ORDER BY th.created_at) as actions
FROM team_history th
JOIN profiles p ON th.user_id = p.id
GROUP BY p.email
HAVING COUNT(DISTINCT th.team_id) > 1;
```

## 🛠️ Manual Interventions (When Absolutely Necessary)

### Reset User's Team Limit (Emergency Only)
```sql
-- ⚠️ USE WITH EXTREME CAUTION
-- Only for legitimate cases (e.g., bug, mistake)

BEGIN;

-- Check current history
SELECT * FROM team_history WHERE user_id = '<user_id>';

-- If verified legitimate case, clear specific history entry
DELETE FROM team_history 
WHERE user_id = '<user_id>' 
AND action = 'leave'
AND created_at = '<specific_timestamp>';

COMMIT;
```

### Force User to Leave Team
```sql
-- As service_role
UPDATE profiles 
SET team_id = NULL 
WHERE id = '<user_id>';

-- Manual history entry
INSERT INTO team_history (user_id, team_id, action, team_name, metadata)
SELECT 
    '<user_id>',
    t.id,
    'leave',
    t.name,
    '{"reason": "admin_intervention", "admin": "system"}'::jsonb
FROM teams t
WHERE t.id = (SELECT team_id FROM profiles WHERE id = '<user_id>');
```

### Disband a Team Completely
```sql
-- All members will be removed automatically
DELETE FROM teams WHERE id = '<team_id>';
```

## 📊 Monitoring Queries

### Top Active Users
```sql
SELECT 
    p.email,
    COUNT(*) as action_count,
    MAX(th.created_at) as last_action
FROM team_history th
JOIN profiles p ON th.user_id = p.id
GROUP BY p.email
ORDER BY action_count DESC
LIMIT 10;
```

### Teams with Most Member Changes
```sql
SELECT 
    team_name,
    COUNT(*) as change_count,
    ARRAY_AGG(DISTINCT action) as action_types
FROM team_history
GROUP BY team_name
ORDER BY change_count DESC
LIMIT 10;
```

### Users Who Left Teams
```sql
SELECT 
    p.email,
    th.team_name as left_team,
    th.created_at as left_at
FROM team_history th
JOIN profiles p ON th.user_id = p.id
WHERE th.action = 'leave'
ORDER BY th.created_at DESC;
```

### Kicked Users
```sql
SELECT 
    p.email,
    th.team_name,
    th.metadata->>'kicked_by' as kicked_by_id,
    th.created_at
FROM team_history th
JOIN profiles p ON th.user_id = p.id
WHERE th.action = 'kick'
ORDER BY th.created_at DESC;
```

## 🔍 Verification Queries

### Verify Team Size Limits
```sql
SELECT 
    t.name,
    t.join_code,
    COUNT(p.id) as member_count
FROM teams t
LEFT JOIN profiles p ON p.team_id = t.id
GROUP BY t.id, t.name, t.join_code
HAVING COUNT(p.id) > 4;
-- Should return 0 rows
```

### Verify No Team Hopping
```sql
SELECT 
    p.email,
    COUNT(DISTINCT CASE WHEN action IN ('join', 'create') THEN team_id END) as teams_joined,
    COUNT(CASE WHEN action = 'leave' THEN 1 END) as times_left
FROM team_history th
JOIN profiles p ON th.user_id = p.id
GROUP BY p.email
HAVING COUNT(DISTINCT CASE WHEN action IN ('join', 'create') THEN team_id END) > 1
   OR (COUNT(CASE WHEN action = 'leave' THEN 1 END) > 0 
       AND p.team_id IS NOT NULL);
-- Should return 0 rows in normal operation
```

### Verify Multiple Team Creation Prevention
```sql
SELECT 
    p.email,
    COUNT(*) as teams_created
FROM team_history th
JOIN profiles p ON th.user_id = p.id
WHERE th.action = 'create'
GROUP BY p.email
HAVING COUNT(*) > 1;
-- Should return 0 rows
```

## 📈 Performance Checks

### Check History Table Size
```sql
SELECT 
    pg_size_pretty(pg_total_relation_size('team_history')) as table_size,
    COUNT(*) as row_count
FROM team_history;
```

### Index Usage Stats
```sql
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes
WHERE tablename = 'team_history'
ORDER BY idx_scan DESC;
```

## 🎯 Common Scenarios

### Scenario: User Claims They Can't Join a Team

1. Check their history:
```sql
SELECT * FROM team_history WHERE user_id = '<user_id>';
```

2. Check if they've left before:
```sql
SELECT EXISTS(
    SELECT 1 FROM team_history 
    WHERE user_id = '<user_id>' AND action = 'leave'
) as has_left_team;
```

3. If has_left_team = true, they cannot join another per competition rules

### Scenario: User Says They Were Wrongly Kicked

1. Verify the kick:
```sql
SELECT 
    th.*,
    p.email as kicked_user,
    kicker.email as kicker_email
FROM team_history th
JOIN profiles p ON th.user_id = p.id
LEFT JOIN profiles kicker ON kicker.id = (th.metadata->>'kicked_by')::uuid
WHERE th.user_id = '<user_id>' AND th.action = 'kick';
```

2. Check if kicker was team leader at that time

### Scenario: Mass Reset (Post-Competition)

```sql
-- ONLY after competition ends
BEGIN;

-- Archive history
CREATE TABLE team_history_archive_2026 AS 
SELECT * FROM team_history;

-- Clear teams
TRUNCATE teams CASCADE;

-- Clear history
TRUNCATE team_history;

COMMIT;
```

## 🔐 Security Checklist

Before competition starts:
- [ ] Migration applied: `20260217000000_add_team_abuse_prevention.sql`
- [ ] Admin dashboard accessible at `/admin`
- [ ] Test user cannot create 2nd team
- [ ] Test user cannot join after leaving
- [ ] Monitor refresh working (30s intervals)

During competition:
- [ ] Monitor suspicious_activity every hour
- [ ] Check for teams > 4 members
- [ ] Review error logs for security exceptions
- [ ] Track leave/kick patterns

After competition:
- [ ] Export team_history for records
- [ ] Generate statistics report
- [ ] Archive data
- [ ] Clear tables for next event

## 📞 Contact

For security bypass requests:
1. User must provide valid reason
2. Check team_history for evidence
3. Verify with competition organizer
4. Document intervention in metadata
5. Only service_role can execute bypasses
