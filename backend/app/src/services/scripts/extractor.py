#!/usr/bin/env python3
import zipfile
import sys
import os

SUBMISSION_ZIP = "{{submission_zip}}"
CODE_DIR = "{{code_dir}}"
REQ_FILE = "{{req_file}}"


def main():
    os.makedirs(CODE_DIR, exist_ok=True)

    try:
        zf = zipfile.ZipFile(SUBMISSION_ZIP, "r")
        zf.extractall(CODE_DIR)
        zf.close()
    except Exception as e:
        print(f"[JUDGE FAIL] Failed to extract ZIP: {{e}}", file=sys.stderr)
        sys.exit(1)

    if not os.path.exists(REQ_FILE):
        print("[JUDGE FAIL] requirements.txt not found in submission", file=sys.stderr)
        sys.exit(1)

    with open(REQ_FILE, "r") as f:
        print(f.read(), end="")


if __name__ == "__main__":
    main()
