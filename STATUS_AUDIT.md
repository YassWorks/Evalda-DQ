# Status Values Audit — Full Codebase

## 1. Canonical Status Enum (Backend)

**File:** `backend/app/src/models/submission.py`
```python
class SubmissionStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
```

## 2. Frontend Type Definition

**File:** `frontend/lib/types.ts`
```typescript
export type SubmissionStatus = "pending" | "processing" | "accepted" | "rejected";
```
✅ **Matches backend enum exactly.**

## 3. WebSocket Stream Status Values

**File:** `frontend/hooks/use-verdict-stream.ts`
```typescript
export interface VerdictUpdate {
  status: "processing" | "accepted" | "rejected";  // NOTE: no "pending" — correct, stream only runs after queuing
}
const TERMINAL_STATUSES = new Set(["accepted", "rejected"]);
```
✅ **Correct** — the stream only carries `processing`, `accepted`, `rejected`.

## 4. Backend: Status Values Written to DB

| File | Line | Status Written | Context |
|------|------|----------------|--------|
| `submissions_service.py:185` | `"status": "pending"` | `_create_starter_submission_record` — initial DB insert |
| `submissions_service.py:172` | `"status": "rejected"` | `_mark_as_rejected` — on upload/security failure |
| `worker/tasks.py:126` | `"status": "accepted"` | DB update on successful scoring |
| `worker/tasks.py:181` | `"status": "rejected"` | DB update on `JudgeContainerError` |
| `worker/tasks.py:197` | `"status": "rejected"` | DB update on unexpected exception |

⚠️ **Note:** `"processing"` is NEVER written to the DB. It only exists in the Redis stream.
The DB transitions are: `pending` → `accepted` OR `pending` → `rejected`.

## 5. Backend: Status Values Written to Redis Stream

| File | Line | Status | Message | Context |
|------|------|--------|---------|--------|
| `worker/tasks.py:72` | `"processing"` | "Downloading submission..." | Start of pipeline |
| `worker/tasks.py:85` | `"processing"` | "Validating submission..." | Extractor phase |
| `worker/tasks.py:95` | `"processing"` | "Installing your dependencies..." | Builder phase |
| `worker/tasks.py:104` | `"processing"` | "Running evaluation..." | Runner phase |
| `worker/tasks.py:164` | `"accepted"` | "Evaluation complete." | Success (with verdict data) |
| `worker/tasks.py:189` | `"rejected"` | "Submission processing failed." | JudgeContainerError |
| `worker/tasks.py:206` | `"rejected"` | "Submission processing failed." | Unexpected exception |

✅ Stream only emits: `processing`, `accepted`, `rejected` — matches frontend VerdictUpdate type.

## 6. Backend: Stream Termination Check

**File:** `backend/app/src/services/stream_service.py:83`
```python
if payload.get("status") in ["accepted", "rejected", "completed", "failed", "error"]:
```

⚠️ **ISSUE:** This checks for 5 statuses: `accepted`, `rejected`, `completed`, `failed`, `error`.
But the worker ONLY ever emits `accepted` or `rejected` as terminal statuses.
- `"completed"`, `"failed"`, `"error"` are **never emitted** by any code path.
- The extra values are dead code — harmless but misleading.
- The Celery task return dict uses `"status": "error"` (line 152) and `"status": "success"` (line 175),
  but these are Celery return values, NOT streamed to Redis.

## 7. Frontend: Status Reads

| File | Line | Check | Context |
|------|------|-------|--------|
| `use-verdict-stream.ts:23` | `TERMINAL_STATUSES = ["accepted", "rejected"]` | Determines when to stop streaming |
| `submit-form.tsx:153` | `verdictData?.status === "accepted"` | Triggers file clear after success |
| `verdict-progress.tsx:30` | `verdictData?.status === "accepted"` | Green success UI |
| `verdict-progress.tsx:31` | `verdictData?.status === "rejected"` | Red failure UI |
| `team-submissions-history.tsx` | `STATUS_STYLES[sub.status]` | Badge styling (all 4 statuses) |
| `team-submissions-history.tsx` | `STATUS_LABELS[sub.status]` | Badge text (all 4 statuses) |

## 8. Team Submissions History — Status Display

**File:** `frontend/components/team/team-submissions-history.tsx`
```typescript
const STATUS_STYLES: Record<SubmissionStatus, string> = {
  pending: "bg-muted text-muted-foreground border-border",
  processing: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  accepted: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
  rejected: "bg-destructive/10 text-destructive border-destructive/20",
};

const STATUS_LABELS: Record<SubmissionStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  accepted: "Accepted",
  rejected: "Rejected",
};
```
✅ Covers all 4 statuses from the SubmissionStatus type.

## 9. Full Status Lifecycle

```
┌─────────────────────────────────────────────────────────────────┐
│                      SUBMISSION LIFECYCLE                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. User uploads file                                           │
│     └─ submissions_service.handle_submission()                  │
│        └─ DB INSERT: status = "pending"                         │
│                                                                 │
│  2. Security checks run (sandbox container)                     │
│     └─ On FAIL: DB UPDATE: status = "rejected" (early exit)    │
│                                                                 │
│  3. File stored in S3, task queued via Celery                   │
│     └─ Frontend connects WebSocket to /verdict/stream/{id}      │
│                                                                 │
│  4. Celery worker picks up task                                 │
│     └─ Redis XADD: status = "processing" (4 progress updates)  │
│        • "Downloading submission..."     progress=5             │
│        • "Validating submission..."      progress=15            │
│        • "Installing your dependencies" progress=30             │
│        • "Running evaluation..."         progress=55            │
│                                                                 │
│  5a. SUCCESS:                                                   │
│      └─ DB UPDATE: status = "accepted", scores filled           │
│      └─ Redis XADD: status = "accepted", progress=100           │
│      └─ Frontend shows green checkmark + metrics                │
│                                                                 │
│  5b. FAILURE (JudgeContainerError or unexpected):               │
│      └─ DB UPDATE: status = "rejected"                          │
│      └─ Redis XADD: status = "rejected", progress=0             │
│      └─ Frontend shows red X + error message                    │
│                                                                 │
│  6. Stream closes, Redis key expires after 1 hour               │
└─────────────────────────────────────────────────────────────────┘
```

## 10. Summary of Issues Found

### ⚠️ Issue 1: Dead terminal statuses in stream_service.py
**File:** `backend/app/src/services/stream_service.py:83`
```python
if payload.get("status") in ["accepted", "rejected", "completed", "failed", "error"]:
```
`"completed"`, `"failed"`, and `"error"` are never emitted by any code path.
They should be removed to avoid confusion, or the list should just be `["accepted", "rejected"]`.

### ✅ No Mismatch Between Backend and Frontend
The 4 canonical statuses (`pending`, `processing`, `accepted`, `rejected`) are consistent
across all layers:
- Backend enum (submission.py)
- Frontend type (types.ts)
- DB writes (submissions_service.py, tasks.py)
- Redis stream writes (tasks.py)
- WebSocket stream reads (stream_service.py, use-verdict-stream.ts)
- UI rendering (verdict-progress.tsx, team-submissions-history.tsx)

### ℹ️ Note: "processing" Never Hits DB
The `processing` status exists in the type system and is displayed in the submissions
history table, but is never actually written to the database. A submission in the DB
is either `pending`, `accepted`, or `rejected`. If a user refreshes while a submission
is being processed, they'd see it as `pending` in the history table (not `processing`).
This is arguably fine but worth being aware of.

### ℹ️ Note: Celery Task Return Values
The Celery task returns dicts with `"status": "success"` and `"status": "error"`
(lines 152, 175 of tasks.py). These are internal Celery return values and do NOT
flow to the frontend or DB. They don't conflict with the submission status values.
