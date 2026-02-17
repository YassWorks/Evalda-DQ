#!/bin/bash
set -e

LIBS_DIR="{{libs_dir}}"
REQ_FILE="{{req_file}}"

# Whitelist of allowed top-level package names (must match judge image packages).
# Users may only import from these -- no arbitrary PyPI packages allowed.
ALLOWED_PACKAGES="numpy scipy pandas scikit-learn xgboost lightgbm catboost torch torchvision torchaudio tensorflow joblib tqdm pyyaml click psutil cloudpickle"

# Validate every line in requirements.txt against the whitelist
while IFS= read -r line || [[ -n "$line" ]]; do
    # Strip whitespace, skip blanks and comments
    line="$(echo "$line" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
    [[ -z "$line" || "$line" == \#* ]] && continue

    # Extract package name (strip extras, version specifiers, options)
    pkg="$(echo "$line" | sed 's/\[.*\]//;s/[><=!~].*//' | tr '[:upper:]' '[:lower:]' | sed 's/[[:space:]]*$//' | tr '_' '-')"

    # Check against whitelist
    allowed=false
    for ap in $ALLOWED_PACKAGES; do
        if [[ "$pkg" == "$ap" ]]; then
            allowed=true
            break
        fi
    done

    if [[ "$allowed" == "false" ]]; then
        echo "[JUDGE FAIL] Package '$pkg' is not allowed. Only pre-approved data-science packages may be used." >&2
        exit 1
    fi
done < "$REQ_FILE"

mkdir -p "$LIBS_DIR"

# --no-deps prevents pulling unexpected transitive dependencies
uv pip install -r "$REQ_FILE" --target "$LIBS_DIR" --system --no-deps
