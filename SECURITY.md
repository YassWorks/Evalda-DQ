# Security Audit Report

This document outlines the security controls implemented in the submission pipeline and identifies potential vulnerabilities to address as development continues.

## ✅ Implemented & Verified Controls

| Threat                  | Control                                                 | Status                   |
| :---------------------- | :------------------------------------------------------ | :----------------------- |
| **Unauthorized Access** | JWT validation via `auth.py`, Team membership checks    | ✅ Verified (Test Suite) |
| **IDOR (Object Ref)**   | Submissions restricted by `team_id`                     | ✅ Verified (Test Suite) |
| **Rate Limiting**       | Redis-backed 60s cooldown per team (Atomic/Race-free)   | ✅ Verified (Test Suite) |
| **Malicious File Type** | Rejects non-zip files and fake zips (Magic Bytes check) | ✅ Verified (Test Suite) |
| **Oversized Uploads**   | 50MB hard limit on upload size                          | ✅ Verified (Test Suite) |

---

## ⚠️ Potential Vulnerabilities & Recommendations

### 1. Memory Exhaustion (DoS)

**Risk Level: Medium**
The current `POST /submit` endpoint reads the entire uploaded file into memory (`await file.read()`) before uploading to Supabase storage.

- **Impact**: Concurrent large uploads could consume all available server RAM, causing a crash (OOM).
- **Mitigation**:
  - Implement **streaming uploads** to Supabase Storage, bypassing server memory where possible.
  - Or rely on `UploadFile`'s `spool_max_size` (disk buffering) but ensure the reading logic streams chunks instead of `read()`.

### 2. Zip "Slip" & Compression Bombs

**Risk Level: High (Future Implementation)**
The current validation lists files but does not extract them. When the _Builder/Runner_ logic is implemented:

- **Zip Slip**: Malicious archives can contain paths like `../../etc/passwd`. Extracting blindly overwrites system files.
  - **Mitigation**: Sanitize all paths during extraction. Reject entries containing `..` or absolute paths.
- **Zip Bomb**: Archives with massive compression ratios (e.g., 42.zip).
  - **Mitigation**: Limit total extracted size and file count. Abort extraction if limits are exceeded.

### 3. Remote Code Execution (RCE)

**Risk Level: Critical (Future Implementation)**
The runner executes user-submitted code (`solution.py`).

- **Impact**: Full server compromise if not isolated.
- **Mitigation**:
  - **Sandboxing**: Run code strictly inside ephemeral Docker containers (or gVisor/Firecracker).
  - **Network Isolation**: Disable container network access (`network_mode="none"`).
  - **Resource Limits**: Enforce CPU/Memory caps (`--cpus=1 --memory=512m`).
  - **Timeouts**: Kill containers after X seconds (`timeout` command).

### 4. Supabase RLS Bypass

**Risk Level: Medium**
The backend uses the `service_role` key (admin access) to upload submissions.

- **Risk**: If the `submissions` storage bucket has `public` write access or overly permissive RLS, users could upload directly, bypassing the backend's rate limits and validation.
- **Mitigation**: Ensure `submissions` bucket RLS policies DENY all direct uploads from authenticated/anon users. Only the **Service Role** (backend) should have WRITE access.

### 5. Dependency Supply Chain

**Risk Level: Low**

- **Mitigation**: Regularly audit dependencies (`pip-audit`, `npm audit`). Pin versions in `pyproject.toml` (already done).

---

### 6. Team Hopping (Rate Limit Bypass)

**Risk Level: Low**
Users can leave a team and join/create another to bypass the per-team rate limit.

- **Mitigation**: Implement a "cooldown" period for joining new teams (e.g., 1 hour wait after leaving a team).

### 7. Infrastructure Security

**Risk Level: Medium**

- **Redis Auth**: The current Redis instance is unauthenticated. Ensure port 6379 is firewalled or configure a password in `redis.conf` + `REDIS_URL`.
- **CORS**: Currently allows `settings.frontend_url`. Ensure this env var is set to the exact frontend domain in production, not `*`.

### 8. Banned User Latency

**Risk Level: Low**
JWTs are stateless. A banned user can continue to submit until their current token expires (defaults to 1 hour).

- **Mitigation**: Implement a revocation list (blocklist) in Redis for banned user IDs, checked in `get_current_user`.

---

## Conclusion

The current implementation is secure for the implemented scope (api layer). The primary security focus must shift to the **Worker/Runner implementation**, where the highest risks (RCE, Zip attacks) reside.
