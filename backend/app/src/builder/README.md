# Build Phase

- `validator.py` - Static Validation
  Performs security checks without executing code:

* Verifies required files exist (`solution.py`, `requirements.txt`)
* Enforces size limits (50MB max submission size)
* Restricts file count (100 files maximum)
* Validates allowed file extensions only
* Checks API contract using AST parsing:
* Required functions: `preprocess()`, `load_model()`, `predict()`, `run(df)`
* Validates `run()` signature (must accept exactly one argument)

- `dockerfile_generator.py` - Secure Containerization
  Generates hardened Dockerfiles:

* Python 3.10-slim base image
* Non-root user execution (`judgeuser`)
* Security hardening flags (`PYTHONDONTWRITEBYTECODE`, etc.)
* Installs user dependencies from `requirements.txt`
* No shell access in final container

- `image_builder.py` - Docker Image Building
  Builds images with safety enforcement:

* 5-minute build timeout
* 2GB maximum image size
* Automatic cleanup of oversized images
* Detailed error reporting on failures

- `builder.py` - Build Orchestrator
  Coordinates the complete build pipeline:

Validation → Dockerfile Generation → Image Building → Tagged Image

Returns a ready-to-execute Docker image tag.

- Submission Constraints (`limits.py`)

| Resource            | Limit       |
| ------------------- | ----------- |
| Max submission size | 50 MB       |
| Max file count      | 100 files   |
| Max directory depth | 5 levels    |
| Max dependencies    | 30 packages |

- Build Constraints

| Resource       | Limit     |
| -------------- | --------- |
| Build timeout  | 5 minutes |
| Max image size | 2 GB      |

- Runtime Constraints

| Resource          | Limit      |
| ----------------- | ---------- |
| Execution timeout | 30 seconds |
| CPU cores         | 1.0        |
| Memory            | 4 GB       |

- Scoring Cutoffs

| Metric         | Hard Limit  |
| -------------- | ----------- |
| Max latency    | 5.0 seconds |
| Max model size | 500 MB      |

- Allowed File Extensions

```
.py .txt .pkl .joblib .onnx .json .yaml .yml .csv
```

- Security Features

* **No Code Execution During Validation**: Uses AST parsing only
* **Docker Isolation**: Each submission runs in isolated container
* **Non-Root User**: Containers execute as `judgeuser`
* **No Network Access**: Network disabled in containers
* **No Shell Access**: Only Python entrypoint available
* **File Type Restrictions**: Only whitelisted extensions allowed
* **Resource Limits**: CPU, memory, and time constraints enforced
* **Symlink Protection**: Symbolic links not allowed

- Submission Requirements

### Required Files

```
submission/
├── solution.py          # Main code
└── requirements.txt     # Dependencies
```

(need further work)
