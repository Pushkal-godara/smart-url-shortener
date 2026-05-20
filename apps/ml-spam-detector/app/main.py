from fastapi import FastAPI
from pydantic import BaseModel, HttpUrl
from app.classifier import SpamClassifier

app = FastAPI(title="URL Spam Detector", version="1.0.0")
classifier = SpamClassifier()


class ScoreRequest(BaseModel):
    url: str


class ScoreResponse(BaseModel):
    url: str
    score: float
    label: str
    features: dict


@app.post("/score", response_model=ScoreResponse)
async def score_url(req: ScoreRequest):
    result = classifier.predict(req.url)
    return result


@app.get("/health")
async def health():
    return {"status": "ok", "model_loaded": classifier.is_ready()}
