
# -------------------------
# Submission archive limits
# -------------------------

# Maximum total size of the extracted submission (MB)
MAX_SUBMISSION_SIZE_MB: int = 50

# Maximum number of files after extraction
MAX_FILE_COUNT: int = 100

# Maximum depth of directories (protects against zip bombs)
MAX_DIRECTORY_DEPTH: int = 5


# -------------------------
# Allowed file types
# -------------------------

# Only these file extensions are allowed in submissions
ALLOWED_EXTENSIONS = {
    ".py",        # source code
    ".txt",       # requirements, README, metadata
    ".pkl",       # serialized models
    ".joblib",    # serialized models
    ".onnx",      # portable model format
    ".json",      # configs
    ".yaml",      # configs
    ".yml",       # configs
    ".csv",       #(optional)
}


# -------------------------
# Docker build limits
# -------------------------

# Max time allowed for docker build (seconds)
MAX_DOCKER_BUILD_TIME_SEC: int = 300  # 5 minutes

# Max allowed Docker image size (MB)
MAX_DOCKER_IMAGE_SIZE_MB: int = 2000  # 2 GB


# -------------------------
# Runtime (judge) limits
# -------------------------

# Max wall-clock execution time for evaluation (seconds)
MAX_RUNTIME_SEC: int = 30

# CPU limit (Docker --cpus)
MAX_CPU_CORES: float = 1.0

# Memory limit (Docker --memory)
MAX_MEMORY_MB: int = 4096  # 4 GB


# -------------------------
# Scoring constraints
# -------------------------

# Hard cutoffs (submissions exceeding these are rejected)
MAX_ALLOWED_LATENCY_SEC: float = 5.0
MAX_MODEL_SIZE_MB: float = 500.0


# -------------------------
# Dependency limits
# -------------------------

# Max number of dependencies allowed in requirements.txt
MAX_DEPENDENCY_COUNT: int = 30

# Optional: block extremely heavy packages (string match)
FORBIDDEN_PACKAGES = {
    "torchvision",
    "tensorflow-datasets",
    "apache-beam",
}


# -------------------------
# Internal safety flags
# -------------------------

# Whether to allow notebooks (.ipynb)
#ALLOW_NOTEBOOK_SUBMISSIONS: bool = False

# Whether symbolic links are allowed inside submissions
ALLOW_SYMLINKS: bool = False
