import json
import os
import sys
import zipfile

MAX_COMPRESSION_RATIO = 100  # -> max ratio
MAX_UNCOMPRESSED_SIZE = 500 * 1024 * 1024  # 500 mb

TEXT_EXTENSIONS = {".py", ".txt", ".json", ".md", ".csv"}

MODEL_EXTENSIONS = {
    ".joblib",
    ".onnx",
    ".pkl",
    ".h5",
    ".pb",
    ".pt",
    ".pth",
    ".safetensors",
    ".keras",
    ".tflite",
    ".bin",
}

ALLOWED_EXTENSIONS = TEXT_EXTENSIONS | MODEL_EXTENSIONS

REQUIRED_FILES = {"requirements.txt", "solution.py"}
MODEL_PREFIX = "model"

ZIP_HEADER = b"PK\x03\x04"


def fail(reason: str):
    """Writes failure reason to stderr and exits with code 1."""
    print(f"[SECURITY FAIL] {reason}", file=sys.stderr)
    sys.exit(1)


def succeed():
    """Writes success message to stdout and exits with code 0."""
    print("[SECURITY PASS] Verification successful", file=sys.stdout)
    sys.exit(0)


def check_outer_magic_bytes(file_path: str):
    """Ensure the container file is actually a ZIP."""
    if os.path.getsize(file_path) == 0:
        fail("File is empty.")

    with open(file_path, "rb") as f:
        header = f.read(4)

    if header != ZIP_HEADER:
        fail(f"Invalid file signature. Expected ZIP magic bytes, got {header!r}.")


def check_inner_file_is_text(zf: zipfile.ZipFile, info: zipfile.ZipInfo):
    """
    Ensure text files are not renamed binaries.
    Read the first 1 KB and reject null bytes.
    """
    try:
        with zf.open(info) as f:
            chunk = f.read(1024)
            if b"\0" in chunk:
                fail(
                    f"File '{info.filename}' has a text extension but contains binary data (Null bytes)."
                )
    except RuntimeError as e:
        if "encrypted" in str(e):
            fail(
                f"File '{info.filename}' is password protected. Encrypted zips are forbidden."
            )
        raise e


def validate_submission(file_path: str):
    """Performs all security checks on the uploaded ZIP file."""
    check_outer_magic_bytes(file_path)

    try:
        with zipfile.ZipFile(file_path, "r") as zf:

            total_uncompressed = 0
            found_files = set()
            found_model = False

            for info in zf.infolist():
                filename = info.filename

                # --1. Directory and path traversal checks --
                if info.is_dir():
                    continue

                if filename.startswith("/") or ".." in filename:
                    fail(f"Path traversal attempt detected: '{filename}'")

                path_parts = filename.split("/")
                for part in path_parts:
                    if part.startswith(".") and part not in [".", ".."]:
                        fail(f"Hidden file/directory detected: '{filename}'")

                # -------------------------------------------

                # --2. Zip bomb checks --
                total_uncompressed += info.file_size
                if total_uncompressed > MAX_UNCOMPRESSED_SIZE:
                    fail(
                        f"Total uncompressed size exceeds limit ({MAX_UNCOMPRESSED_SIZE/1024/1024}MB). Possible Zip Bomb."
                    )

                # Compression ratio check for files larger than 1 KB.
                if info.compress_size > 0 and info.file_size > 1024:
                    ratio = info.file_size / info.compress_size
                    if ratio > MAX_COMPRESSION_RATIO:
                        fail(
                            f"High compression ratio ({int(ratio)}x) detected in '{filename}'. Possible Zip Bomb."
                        )

                # -------------------------------------------

                # --3. Symlink check (Unix-specific) --
                # In Unix mode bits, 0xA000 marks a symlink.
                if (info.external_attr >> 16) & 0xA000 == 0xA000:
                    fail(
                        f"Symbolic link detected: '{filename}'. Symlinks are forbidden."
                    )

                # -------------------------------------------

                # --4. Allowed structure and extensions --
                if "/" in filename:
                    fail(
                        f"Nested directory structures are not allowed. File '{filename}' must be at root."
                    )

                _, ext = os.path.splitext(filename)
                ext = ext.lower()

                if ext not in ALLOWED_EXTENSIONS:
                    fail(f"File extension '{ext}' is not allowed in '{filename}'.")

                # -------------------------------------------

                # --5. Text content validation for text files --
                if ext in TEXT_EXTENSIONS:
                    check_inner_file_is_text(zf, info)

                # Required project files and single model file
                if filename in REQUIRED_FILES:
                    found_files.add(filename)
                elif filename.startswith(MODEL_PREFIX):
                    if found_model:
                        fail("Multiple model files found. Only one model is allowed.")
                    found_model = True

                # -------------------------------------------

            # --6. Final validation checks --
            missing = REQUIRED_FILES - found_files
            if missing:
                fail(f"Missing required files: {', '.join(missing)}")

            if not found_model:
                fail("Missing model file (e.g., model.pt, model.onnx).")

    except zipfile.BadZipFile:
        fail("File is not a valid ZIP archive or is corrupted.")
    except Exception as e:
        fail(f"Internal Verification Error: {str(e)}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        fail("Usage: python verify.py <input_zip>")

    input_path = sys.argv[1]
    if not os.path.exists(input_path):
        fail("Input file not found inside container.")

    validate_submission(input_path)
    succeed()
