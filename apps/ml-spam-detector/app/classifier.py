import os
import pickle
import numpy as np
from app.features import extract

MODEL_PATH = os.path.join(os.path.dirname(__file__), 'model', 'classifier.pkl')
THRESHOLD = 0.5


class SpamClassifier:
    def __init__(self):
        self._model = None
        self._load()

    def _load(self):
        if os.path.exists(MODEL_PATH):
            with open(MODEL_PATH, 'rb') as f:
                self._model = pickle.load(f)

    def is_ready(self) -> bool:
        return self._model is not None

    def predict(self, url: str) -> dict:
        features = extract(url)
        feature_vector = np.array(list(features.values())).reshape(1, -1)

        if self._model is not None:
            score = float(self._model.predict_proba(feature_vector)[0][1])
        else:
            # Heuristic fallback when model not trained yet
            score = self._heuristic_score(features)

        return {
            'url': url,
            'score': round(score, 4),
            'label': 'spam' if score >= THRESHOLD else 'safe',
            'features': features,
        }

    @staticmethod
    def _heuristic_score(features: dict) -> float:
        score = 0.0
        if features['has_ip']:           score += 0.4
        if features['has_suspicious_tld']: score += 0.3
        if features['has_phishing_keyword']: score += 0.2
        if features['num_at'] > 0:       score += 0.3
        if features['url_length'] > 100: score += 0.1
        return min(score, 1.0)
