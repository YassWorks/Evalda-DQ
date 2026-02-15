# Backend Security Docs

## Security service

File: `app/src/services/security_service.py`

Purpose:

- Streams uploaded ZIP files to a temporary file using bounded chunks.
- Enforces upload size limits before validation.
- Runs validation in an isolated Docker sandbox image.
- Converts sandbox failures into `SecurityCheckError` with readable reasons.
- Cleans up containers and temporary files in all outcomes.

Flow:

1. `run_security_checks(file, sub_id)` starts validation.
2. `_ensure_image()` ensures the sandbox image exists.
3. `handle_upload_stream()` writes the upload to disk with `CHUNK_SIZE` and `MAX_UPLOAD_SIZE` checks.
4. `_run_container_blocking()` executes `sandbox/verify.py` inside a restricted container.
5. Container exit code and logs are parsed by `_parse_failure_reason()`.
6. `_cleanup()` removes runtime artifacts.

Security controls:

- No network (`network_mode="none"`).
- Read-only filesystem (`read_only=True`).
- Capability drop (`cap_drop=["ALL"]`).
- No privilege escalation (`security_opt=["no-new-privileges"]`).
- Resource caps for memory, CPU, processes, and temporary storage.

## ZIP verifier

File: `sandbox/verify.py`

Purpose:

- Validates uploaded ZIP content before evaluation.

Checks:

- Valid ZIP header and non-empty input.
- Path traversal and hidden file rejection.
- Zip bomb protection by total uncompressed size and compression ratio.
- Symlink rejection.
- Root-only file structure (no nested directories).
- Extension allowlist validation.
- Text files must not contain null-byte binary content.
- Required files: `solution.py` and `requirements.txt`.
- Exactly one model file with prefix `model` and approved extension.

Output contract:

- Success writes `/tmp/result.json` and exits with code `0`.
- Failure writes `/tmp/result.json`, logs `[SECURITY FAIL] <reason>`, and exits with code `1`.
