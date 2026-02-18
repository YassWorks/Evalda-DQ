## Current setup:

- Auth + Pg DB using Supabase
- Next.js 16 with shadcn UI
- FastAPI backend (see backend readme)

## 🛡️ Security Audit

The submission pipeline has been audited and hardened with the following controls:

- **Authentication**: JWT validation & Team membership enforcement.
- **Rate Limiting**: Atomic, Redis-backed 60s cooldown per team.
- **File Validation**: Strict type checking (magic bytes) & 50MB size limit.
- **Privacy**: IDOR protection on streaming endpoints.

👉 [View Full Security Report](SECURITY.md)

### Future Considerations

The next phase (Worker/Runner) must address:

1. **RCE**: Sandboxing user code execution (Docker/gVisor).
2. **Zip Slip**: Sanitizing paths during archive extraction.
3. **DoS**: Streaming uploads to prevent memory exhaustion.
