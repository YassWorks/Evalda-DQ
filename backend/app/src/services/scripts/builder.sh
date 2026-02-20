#!/bin/bash
set -e

LIBS_DIR="{{libs_dir}}"
REQ_FILE="{{req_file}}"

mkdir -p "$LIBS_DIR"

uv pip install -r "$REQ_FILE" --target "$LIBS_DIR" --system --no-cache --no-upgrade --only-binary :all:
