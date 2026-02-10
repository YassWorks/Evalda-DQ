from fastapi import FastAPI
from app.src.routers import submissions

app = FastAPI()

app.include_router(submissions.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
