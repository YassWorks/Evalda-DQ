"""
#Custom exception hierarchy for the DO-judge builder and execution pipeline.

Design goals:
- Clear error categories
- Meaningful messages for users
- Easy mapping to submission status (FAILED / REJECTED)
"""


# -------------------------
# Base exceptions
# -------------------------

class DOJudgeError(Exception):
    """
    Base exception for all platform-related errors.
    Never raise this directly.
    """
    pass


class BuilderError(DOJudgeError):
    """
    Base exception for errors occurring during the build phase.
    """
    pass


class JudgeError(DOJudgeError):
    """
    Base exception for errors occurring during evaluation.
    """
    pass


# -------------------------
# Builder-specific errors
# -------------------------

class InvalidSubmissionError(BuilderError):
    """
    Submission structure or content is invalid.
    (missing files, wrong API, forbidden content, etc.)
    """
    pass


class SubmissionTooLargeError(BuilderError):
    """
    Submission exceeds size or file count limits.
    """
    pass


class DependencyError(BuilderError):
    """
    Dependency installation failed or violated policy.
    """
    pass


class DockerBuildError(BuilderError):
    """
    Docker image build failed.
    """
    pass


class DockerBuildTimeoutError(BuilderError):
    """
    Docker build exceeded time limits.
    """
    pass


# -------------------------
# Runtime / execution errors
# -------------------------

class RuntimeExecutionError(JudgeError):
    """
    Error while executing user code inside the container.
    """
    pass


class RuntimeTimeoutError(JudgeError):
    """
    Submission exceeded allowed runtime.
    """
    pass


class MemoryLimitExceededError(JudgeError):
    """
    Submission exceeded memory limits.
    """
    pass


class ForbiddenOperationError(JudgeError):
    """
    Submission attempted a forbidden operation
    (network access, filesystem abuse, etc.).
    """
    pass


# -------------------------
# Scoring / result errors
# -------------------------

class ScoringError(JudgeError):
    """
    Error while computing metrics or final score.
    """
    pass


class InvalidPredictionError(ScoringError):
    """
    Predictions are malformed or incompatible with evaluation.
    """
    pass


class MetricComputationError(ScoringError):
    """
    Accuracy / latency / size computation failed.
    """
    pass
