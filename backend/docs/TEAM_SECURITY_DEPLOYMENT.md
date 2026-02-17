# Team Security System - Deployment Guide

## 📋 Pre-Deployment Checklist

### 1. Backup Current Database
```bash
# Create backup before migration
supabase db dump -f backup_pre_security_$(date +%Y%m%d).sql

# Or via pg_dump if using direct PostgreSQL
pg_dump -h your-db-host -U postgres -d postgres > backup.sql
```

### 2. Review Migration File
- [ ] File exists: `supabase/migrations/20260217000000_add_team_abuse_prevention.sql`
- [ ] File size: ~500 lines
- [ ] Contains: Tables, Functions, Triggers, RLS policies

### 3. Verify Dependencies
- [ ] Supabase CLI installed and authenticated
- [ ] Database accessible
- [ ] Admin access available
- [ ] Existing tables: `teams`, `profiles`, `auth.users`

---

## 🚀 Deployment Steps

### Step 1: Apply Database Migration

#### Option A: Using Supabase CLI (Recommended)
```bash
cd /home/fantazy/Dataoverflow/Dojudge

# Preview changes
supabase db diff

# Apply migration
supabase db push

# Verify migration
supabase db pull
```

#### Option B: Manual SQL Execution
```bash
# Connect to database
psql -h your-db-host -U postgres -d postgres

# Run migration
\i supabase/migrations/20260217000000_add_team_abuse_prevention.sql

# Verify
\dt team_history
\df secure_join_team
```

### Step 2: Verify Migration Success

```sql
-- Check if team_history table exists
SELECT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'team_history'
);
-- Should return true

-- Check if triggers are active
SELECT 
    trigger_name, 
    event_manipulation, 
    event_object_table
FROM information_schema.triggers
WHERE event_object_table IN ('teams', 'profiles')
ORDER BY event_object_table, trigger_name;
-- Should show 5+ triggers

-- Check if functions exist
SELECT 
    routine_name,
    routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name LIKE '%team%'
OR routine_name LIKE '%secure%';
-- Should show 8+ functions
```

### Step 3: Test Core Functionality

```bash
# Run automated tests
psql -h your-db-host -U postgres -d postgres < backend/docs/test_migration.sql

# Or run manual test
# See: backend/docs/TEAM_SECURITY_TEST_PLAN.md
```

### Step 4: Deploy Frontend Changes

```bash
cd frontend

# Install dependencies (if needed)
npm install

# Build production bundle
npm run build

# Check build includes new component
ls -la .next/static/chunks/*team-security-monitor*

# Deploy to production
# (method depends on your deployment platform)
```

### Step 5: Verify Admin Dashboard

1. Navigate to `/admin`
2. Login as admin user
3. Check Team Security Monitor displays
4. Verify all statistics load
5. Check auto-refresh (30s interval)

---

## 🔍 Post-Deployment Verification

### Functional Tests

#### Test 1: Try to Create Second Team (Should Fail)
```bash
curl -X POST https://your-app.com/api/teams \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Second Team",
    "join_code": "TEST2"
  }'

# Expected: 400 error with "Security: You can only create ONE team"
```

#### Test 2: Try Team Hopping (Should Fail)
1. Join a team
2. Leave the team
3. Try to join another team
4. Should get security error

#### Test 3: Check History Logging
```sql
-- Perform any team action (create/join/leave)
-- Then verify it's logged
SELECT * FROM team_history 
ORDER BY created_at DESC 
LIMIT 5;
```

### Performance Tests

```sql
-- Test join_team performance
EXPLAIN ANALYZE 
SELECT public.join_team('TESTCODE');

-- Should complete in < 100ms

-- Test history query performance
EXPLAIN ANALYZE
SELECT * FROM team_history 
WHERE user_id = 'some-uuid'
ORDER BY created_at DESC;

-- Should use indexes efficiently
```

---

## 🎛️ Configuration

### Environment Variables (if needed)

No additional environment variables required. System uses existing:
- `SUPABASE_URL`
- `SUPABASE_KEY` / `SUPABASE_SERVICE_ROLE_KEY`

### Database Settings (Optional Tuning)

```sql
-- For high-traffic competitions, increase:
ALTER SYSTEM SET max_connections = 200;  -- from default 100
ALTER SYSTEM SET shared_buffers = '256MB';  -- from default 128MB

-- Reload configuration
SELECT pg_reload_conf();
```

---

## 📊 Monitoring Setup

### Enable Query Logging (Optional)

```sql
-- Log slow queries for monitoring
ALTER DATABASE postgres SET log_min_duration_statement = '1000';  -- 1 second

-- Log all team-related queries (development only)
ALTER DATABASE postgres SET log_statement = 'mod';
```

### CloudWatch/Monitoring Integration

If using AWS RDS or similar:
1. Enable Enhanced Monitoring
2. Set up CloudWatch alarms for:
   - High connection count
   - Long-running queries
   - Error rate spikes

### Application Monitoring

Add to your monitoring dashboard:
- `/admin` endpoint response time
- Team operation error rates
- History table growth rate

---

## 🚨 Troubleshooting

### Issue: Migration Fails with "Relation Already Exists"

**Solution**:
```sql
-- Drop existing objects first
DROP TABLE IF EXISTS public.team_history CASCADE;
DROP FUNCTION IF EXISTS public.check_team_creation_limit() CASCADE;
-- etc...

-- Then re-run migration
```

### Issue: Triggers Not Firing

**Check**:
```sql
-- Verify triggers are enabled
SELECT 
    tgname, 
    tgenabled,
    tgrelid::regclass
FROM pg_trigger
WHERE tgname LIKE '%team%';

-- Re-enable if needed
ALTER TABLE teams ENABLE TRIGGER ALL;
ALTER TABLE profiles ENABLE TRIGGER ALL;
```

### Issue: RLS Blocking Admin Access

**Solution**:
```sql
-- Ensure admin user has correct role
UPDATE profiles 
SET role = 'admin' 
WHERE email = 'admin@yourcompany.com';

-- Verify
SELECT email, role FROM profiles WHERE role = 'admin';
```

### Issue: High Database Load

**Investigation**:
```sql
-- Check for long-running queries
SELECT 
    pid, 
    usename, 
    query, 
    state,
    age(clock_timestamp(), query_start) as age
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY age DESC;

-- Check table sizes
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

---

## 🔄 Rollback Procedure

### If Critical Issues Occur:

#### 1. Disable Security Temporarily
```sql
-- Disable triggers (allows normal operation without security)
ALTER TABLE teams DISABLE TRIGGER prevent_multiple_team_creation;
ALTER TABLE profiles DISABLE TRIGGER prevent_team_hopping;

-- Note: History logging continues
```

#### 2. Full Rollback
```sql
-- Restore from backup
psql -h your-db-host -U postgres -d postgres < backup_pre_security.sql

-- Or use Supabase restore
supabase db reset --db-url "postgres://..."
```

#### 3. Partial Rollback (Keep History, Remove Restrictions)
```sql
-- Drop only the restriction triggers
DROP TRIGGER IF EXISTS prevent_multiple_team_creation ON teams;
DROP TRIGGER IF EXISTS prevent_team_hopping ON profiles;

-- Keep history logging and admin functions
-- System continues to work, just without abuse prevention
```

---

## 📱 User Communication

### Announcement Template

```
🎮 Team System Update

We've enhanced team security for fair competition:

✅ Create ONE team per competition
✅ Join ONE team per competition  
⚠️ Once you leave a team, you cannot join another

Choose your team wisely! This ensures fair play for everyone.

Questions? Contact support or see our documentation.
```

### FAQ for Users

**Q: I created a team, can I create another?**  
A: No, one team per competition. You can invite others to your team.

**Q: I left my team, can I join another?**  
A: No, team decisions are final to prevent advantage-seeking.

**Q: What if I was kicked unfairly?**  
A: Contact support with details. Admins can review the history.

**Q: Can I see who's on other teams?**  
A: No, teams are private for security.

---

## 📅 Production Deployment Timeline

### Recommended Schedule

**Day -7**: Deploy to staging
- Apply migration
- Run all tests
- Train admins

**Day -3**: Deploy to production (off-peak)
- Apply migration
- Monitor for 24 hours
- Fix any issues

**Day -1**: Final verification
- Run admin checks
- Confirm monitoring
- Brief support team

**Day 0**: Competition starts
- Monitor dashboard throughout
- Have rollback plan ready
- Support team on standby

---

## ✅ Final Checklist

Before declaring deployment complete:

- [ ] Migration applied successfully
- [ ] All tests pass (see TEST_PLAN.md)
- [ ] Admin dashboard functional
- [ ] Monitoring configured
- [ ] Rollback plan tested
- [ ] Team briefed
- [ ] Documentation accessible
- [ ] Support contacts ready
- [ ] No critical errors in logs
- [ ] Performance acceptable (< 100ms queries)

---

## 📞 Support Contacts

**Database Issues**: DBA team  
**Application Issues**: Backend team  
**Frontend Issues**: Frontend team  
**Security Questions**: Security team  

**Emergency Rollback Authority**: Lead Developer + Competition Organizer

---

## 📚 Related Documentation

- `TEAM_SECURITY.md` - Full security documentation
- `TEAM_SECURITY_ADMIN_GUIDE.md` - Admin commands
- `TEAM_SECURITY_TEST_PLAN.md` - Testing procedures
- `TEAM_SECURITY_SUMMARY.md` - Quick reference

---

**Deployment Date**: _________________  
**Deployed By**: _________________  
**Verification**: _________________  
**Sign-off**: _________________
