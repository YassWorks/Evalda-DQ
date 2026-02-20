#!/usr/bin/env python3
import re
import zipfile
import sys
import os

SUBMISSION_ZIP = "{{submission_zip}}"
CODE_DIR = "{{code_dir}}"
REQ_FILE = "{{req_file}}"

# Dangerous pip options that can redirect installs or run arbitrary code.
# Matches both long flags and their short aliases.
_DANGEROUS_OPTIONS = re.compile(
    r"^\s*--(extra-index-url|index-url|find-links|trusted-host"
    r"|no-binary|pre|no-build-isolation|config-settings"
    r"|global-option|build-option|install-option)"
    r"|^\s*-(i|f)\s",
    re.IGNORECASE,
)


def sanitize_requirements(path: str) -> str:
    """
    Read requirements.txt, reject any file that contains dangerous pip options.
    Only plain package specifiers (with optional version pins) and comments
    are allowed.
    """
    clean_lines = []
    with open(path, "r") as f:
        for lineno, raw_line in enumerate(f, 1):
            line = raw_line.strip()
            if not line or line.startswith("#"):
                clean_lines.append(raw_line)
                continue
            if _DANGEROUS_OPTIONS.search(line):
                print(
                    f"[JUDGE FAIL] requirements.txt line {lineno} contains a "
                    f"forbidden pip option: {line!r}",
                    file=sys.stderr,
                )
                sys.exit(1)
            clean_lines.append(raw_line)

    sanitized = "".join(clean_lines)

    # Overwrite the file so downstream builder only sees clean content.
    with open(path, "w") as f:
        f.write(sanitized)

    return sanitized


def main():
    os.makedirs(CODE_DIR, exist_ok=True)

    try:
        zf = zipfile.ZipFile(SUBMISSION_ZIP, "r")
        zf.extractall(CODE_DIR)
        zf.close()
    except Exception as e:
        print(f"[JUDGE FAIL] Failed to extract ZIP: {e}", file=sys.stderr)
        sys.exit(1)

    if not os.path.exists(REQ_FILE):
        print("[JUDGE FAIL] requirements.txt not found in submission", file=sys.stderr)
        sys.exit(1)

    sanitized = sanitize_requirements(REQ_FILE)
    print(sanitized, end="")


if __name__ == "__main__":
    main()
