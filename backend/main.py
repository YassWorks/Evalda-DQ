from fastapi import FastAPI
from app.src.routers import submissions, verdict

app = FastAPI()

app.include_router(submissions)
app.include_router(verdict)


@app.get("/health")
def health_check():
    return {"status": "ok"}
