# Team Security System - Test Plan

## Pre-Deployment Testing

### Test Environment Setup
```bash
# 1. Apply migration
supabase db push

# 2. Create test users
# user1@test.com
# user2@test.com  
# user3@test.com
# admin@test.com (set role to 'admin')
```

## Test Cases

### ✅ Test 1: Normal Team Creation
**Objective**: Verify user can create their first team

**Steps**:
1. Login as user1@test.com
2. Navigate to /team
3. Click "Create Team"
4. Enter name: "Alpha Team"
5. Enter code: "ALPHA2026"
6. Click "Create Team"

**Expected Result**:
- ✓ Team created successfully
- ✓ User1 is the team creator
- ✓ team_history has entry with action='create'
- ✓ User redirected to team page showing team info

**SQL Verification**:
```sql
SELECT * FROM teams WHERE name = 'Alpha Team';
SELECT * FROM team_history WHERE action = 'create' AND team_name = 'Alpha Team';
```

---

### ❌ Test 2: Prevent Second Team Creation
**Objective**: Verify user cannot create a second team

**Steps**:
1. Still logged in as user1@test.com
2. Navigate to /team
3. Try to click "Create Team" (if available)
4. Enter name: "Beta Team"
5. Enter code: "BETA2026"
6. Click "Create Team"

**Expected Result**:
- ✗ Team creation fails
- ✗ Error message: "Security: You can only create ONE team per competition..."
- ✗ No second team created in database

**SQL Verification**:
```sql
-- Should return only 1 row
SELECT COUNT(*) FROM team_history 
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'user1@test.com')
AND action = 'create';
```

---

### ✅ Test 3: Normal Team Joining
**Objective**: Verify user can join an existing team

**Steps**:
1. Login as user2@test.com
2. Navigate to /team
3. Click "Join Team"
4. Enter code: "ALPHA2026"
5. Click "Join Team"

**Expected Result**:
- ✓ User2 joins Alpha Team
- ✓ team_history has entry with action='join'
- ✓ Team shows 2 members

**SQL Verification**:
```sql
SELECT COUNT(*) FROM profiles WHERE team_id = (SELECT id FROM teams WHERE name = 'Alpha Team');
-- Should return 2
```

---

### ✅ Test 4: Team Size Limit
**Objective**: Verify 4-member limit is enforced

**Steps**:
1. Login as user3@test.com, join Alpha Team
2. Login as user4@test.com, join Alpha Team  
3. Login as user5@test.com, try to join Alpha Team

**Expected Result**:
- ✓ Users 3 and 4 join successfully
- ✗ User 5 cannot join
- ✗ Error: "Team is full (maximum 4 members)"

---

### ✅ Test 5: User Leaves Team
**Objective**: Verify user can leave their team

**Steps**:
1. Login as user2@test.com (currently in Alpha Team)
2. Navigate to team page
3. Click "Leave Team"
4. Read warning message
5. Confirm leave action

**Expected Result**:
- ✓ User2 removed from team
- ✓ team_history has entry with action='leave'
- ✓ Team now has 3 members
- ⚠️ Warning shown about not being able to rejoin

**SQL Verification**:
```sql
SELECT team_id FROM profiles WHERE email = 'user2@test.com';
-- Should be NULL
```

---

### ❌ Test 6: Prevent Team Hopping
**Objective**: Verify user cannot join another team after leaving

**Steps**:
1. Still as user2@test.com (just left Alpha Team)
2. Try to join another team (or create new team)
3. Either:
   - Try "Join Team" with different code
   - Try "Create Team" with new details

**Expected Result**:
- ✗ Action blocked
- ✗ Error: "Security: You cannot join another team after leaving one..."
- ✗ User remains without a team

**SQL Verification**:
```sql
SELECT EXISTS(
    SELECT 1 FROM team_history 
    WHERE user_id = (SELECT id FROM auth.users WHERE email = 'user2@test.com')
    AND action = 'leave'
) as has_left;
-- Should return true

SELECT team_id FROM profiles WHERE email = 'user2@test.com';
-- Should still be NULL
```

---

### ❌ Test 7: Prevent Direct Team Switch
**Objective**: Verify database prevents direct team switching

**Steps**:
1. Create two teams: Team A and Team B
2. User joins Team A
3. Attempt SQL update to switch directly to Team B:

```sql
UPDATE profiles 
SET team_id = (SELECT id FROM teams WHERE name = 'Team B')
WHERE email = 'test@example.com';
```

**Expected Result**:
- ✗ Update blocked by trigger
- ✗ Error: "Security: Team switching is not allowed..."

---

### ✅ Test 8: Team Leader Can Kick Members
**Objective**: Verify kick functionality works

**Steps**:
1. Login as user1@test.com (team leader of Alpha Team)
2. Navigate to team page
3. Click kick icon next to user3
4. Confirm kick action

**Expected Result**:
- ✓ User3 removed from team
- ✓ team_history has entry with action='kick'
- ✓ Metadata includes kicked_by = user1's ID

**SQL Verification**:
```sql
SELECT * FROM team_history 
WHERE action = 'kick' 
AND user_id = (SELECT id FROM auth.users WHERE email = 'user3@test.com');
```

---

### ❌ Test 9: Kicked User Cannot Rejoin Different Team
**Objective**: Verify kicked users have same restrictions as users who left

**Steps**:
1. Login as user3@test.com (was just kicked)
2. Try to join a different team or create new team

**Expected Result**:
- This should work! Kicked users are different from users who left voluntarily
- ✓ Kicked users CAN join another team
- (Only users who LEAVE cannot rejoin)

---

### ✅ Test 10: Admin Monitoring Dashboard
**Objective**: Verify admin dashboard shows correct data

**Steps**:
1. Login as admin@test.com
2. Navigate to /admin
3. View Team Security Monitor section

**Expected Result**:
- ✓ Statistics cards show correct counts
- ✓ Recent activity table populated
- ✓ Suspicious users section (if any users with 3+ actions)
- ✓ Auto-refresh every 30 seconds

---

### ✅ Test 11: Audit Trail Integrity
**Objective**: Verify all actions are logged

**Steps**:
1. Perform various team actions (create, join, leave)
2. Query team_history table

**Expected Result**:
- ✓ Every action has corresponding history entry
- ✓ Timestamps are accurate
- ✓ User IDs and team IDs match
- ✓ Metadata contains relevant info

**SQL Verification**:
```sql
SELECT 
    action,
    COUNT(*) as count
FROM team_history
GROUP BY action
ORDER BY action;
```

---

### ❌ Test 12: Users Cannot Modify History
**Objective**: Verify history table is append-only

**Steps**:
1. As regular user, try to delete from team_history
2. Try to update team_history

```sql
DELETE FROM team_history WHERE id = '<some_id>';
UPDATE team_history SET action = 'create' WHERE id = '<some_id>';
```

**Expected Result**:
- ✗ Both operations blocked by RLS
- ✗ Permission denied errors

---

### ✅ Test 13: Team Disbanding on Last Member Leave
**Objective**: Verify team is deleted when last member leaves

**Steps**:
1. Create a new team with just 1 member
2. That member leaves the team

**Expected Result**:
- ✓ User removed from team
- ✓ Team deleted from database
- ✓ team_history has 'disbanded' entry

**SQL Verification**:
```sql
SELECT * FROM teams WHERE name = '<disbanded_team_name>';
-- Should return 0 rows
```

---

### ✅ Test 14: Leadership Transfer on Creator Leave
**Objective**: Verify leadership transfers to next oldest member

**Steps**:
1. Team has 3 members: user1 (creator), user2, user3
2. User1 leaves the team

**Expected Result**:
- ✓ User1 removed from team
- ✓ Creator_id updated to user2 (or user3, whoever joined first)
- ✓ Team still exists with 2 members

---

### ✅ Test 15: Invalid Join Code
**Objective**: Verify invalid codes are rejected

**Steps**:
1. Try to join team with code "INVALID123"

**Expected Result**:
- ✗ Join fails
- ✗ Error: "Invalid join code"

---

### ✅ Test 16: Admin Query Functions
**Objective**: Test admin monitoring functions

**SQL Tests**:
```sql
-- Test 1: Abuse stats
SELECT * FROM get_team_abuse_stats();
-- Should return metrics with counts

-- Test 2: Suspicious activity
SELECT * FROM get_suspicious_team_activity();
-- Should return users with 3+ actions
```

---

### ✅ Test 17: Concurrent Operations
**Objective**: Test race conditions

**Steps**:
1. Have 4 users try to join the same team simultaneously when it has 3 members
2. Only 1 should succeed

**Expected Result**:
- ✓ Exactly 1 user joins (team reaches 4 members)
- ✗ Other 3 get "Team is full" error
- ✓ Database consistency maintained

---

## Automated Test Script

```sql
-- Run this after manual tests to verify database state

DO $$
DECLARE
    test_results TEXT := '';
    test_count INT := 0;
    pass_count INT := 0;
BEGIN
    -- Test 1: No users with multiple team creations
    IF NOT EXISTS(
        SELECT 1 FROM team_history 
        GROUP BY user_id HAVING COUNT(*) FILTER (WHERE action = 'create') > 1
    ) THEN
        pass_count := pass_count + 1;
        test_results := test_results || '✓ No multiple team creations\n';
    ELSE
        test_results := test_results || '✗ FAIL: Multiple team creations detected\n';
    END IF;
    test_count := test_count + 1;

    -- Test 2: No teams with > 4 members
    IF NOT EXISTS(
        SELECT 1 FROM teams t
        LEFT JOIN profiles p ON p.team_id = t.id
        GROUP BY t.id
        HAVING COUNT(p.id) > 4
    ) THEN
        pass_count := pass_count + 1;
        test_results := test_results || '✓ No teams exceed 4 members\n';
    ELSE
        test_results := test_results || '✗ FAIL: Team size limit violated\n';
    END IF;
    test_count := test_count + 1;

    -- Test 3: History records exist for all teams
    IF (SELECT COUNT(*) FROM teams) <= (SELECT COUNT(*) FROM team_history WHERE action = 'create') THEN
        pass_count := pass_count + 1;
        test_results := test_results || '✓ History complete for all teams\n';
    ELSE
        test_results := test_results || '✗ FAIL: Missing history records\n';
    END IF;
    test_count := test_count + 1;

    -- Test 4: All team members have valid team_id
    IF NOT EXISTS(
        SELECT 1 FROM profiles 
        WHERE team_id IS NOT NULL 
        AND NOT EXISTS(SELECT 1 FROM teams WHERE id = profiles.team_id)
    ) THEN
        pass_count := pass_count + 1;
        test_results := test_results || '✓ All team references valid\n';
    ELSE
        test_results := test_results || '✗ FAIL: Orphaned team references\n';
    END IF;
    test_count := test_count + 1;

    -- Output results
    RAISE NOTICE E'\n========== TEST RESULTS ==========\n%\nPassed: %/%\n==================================', 
        test_results, pass_count, test_count;
END $$;
```

---

## Performance Tests

### Load Test Setup
```bash
# Create 1000 test users
# Have them create/join teams simultaneously
# Monitor database performance
```

**Metrics to Track**:
- Query execution time for join_team()
- Trigger execution time
- History table insert performance
- RLS policy evaluation time

**Acceptance Criteria**:
- join_team() < 100ms
- Trigger overhead < 10ms
- Support 100 concurrent operations

---

## Rollback Plan

If critical issues found:

```sql
-- Disable triggers temporarily
ALTER TABLE teams DISABLE TRIGGER prevent_multiple_team_creation;
ALTER TABLE profiles DISABLE TRIGGER prevent_team_hopping;

-- Restore old functions (backup required)
-- ... restore from backup ...

-- Re-enable after fix
ALTER TABLE teams ENABLE TRIGGER prevent_multiple_team_creation;
ALTER TABLE profiles ENABLE TRIGGER prevent_team_hopping;
```

---

## Sign-off Checklist

Before production deployment:

- [ ] All 17 test cases pass
- [ ] Automated test script passes
- [ ] Admin dashboard functional
- [ ] Performance tests acceptable
- [ ] Error messages clear and helpful
- [ ] Documentation complete
- [ ] Rollback plan tested
- [ ] Stakeholder approval obtained

---

**Test Date**: _________________  
**Tested By**: _________________  
**Build Version**: _________________  
**Sign-off**: _________________
