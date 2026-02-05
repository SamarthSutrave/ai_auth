import os
import joblib
import numpy as np
from typing import Optional, Dict, Any

MODEL_FILE = 'optional_models.joblib'


def load_optional_models(base_path: str = '.') -> Optional[Dict[str, Any]]:
    path = os.path.join(base_path, MODEL_FILE)
    if not os.path.exists(path):
        return None
    try:
        return joblib.load(path)
    except Exception:
        return None


def _sigmoid(x: float) -> float:
    try:
        return 1.0 / (1.0 + np.exp(-x))
    except Exception:
        return 0.0


def compute_advisory(optional_models: Dict[str, Any], features: np.ndarray, risk_score: float) -> Dict[str, Any]:
    """Compute advisory outputs using optional models.

    Returns a dict with per-model scores and a combined advisory metric. All
    outputs are advisory-only and must not replace the main `risk_score`.
    """
    if not optional_models:
        return {}

    adv = {}

    scaler = optional_models.get('scaler')
    X = features
    if scaler is not None:
        try:
            Xs = scaler.transform(features)
        except Exception:
            Xs = features
    else:
        Xs = features

    # Isolation Forest
    iso = optional_models.get('isolation')
    if iso is not None:
        try:
            # decision_function: higher means more normal; invert to get anomaly magnitude
            raw = -float(iso.decision_function(Xs)[0])
            iso_score = float(_sigmoid(raw))
            adv['isolation_forest'] = {'raw': raw, 'score': iso_score, 'model_version': optional_models.get('version')}
        except Exception:
            adv['isolation_forest'] = {'raw': None, 'score': None}

    # One-Class SVM
    ocsvm = optional_models.get('ocsvm')
    if ocsvm is not None:
        try:
            raw = -float(ocsvm.decision_function(Xs)[0])
            ocsvm_score = float(_sigmoid(raw))
            adv['one_class_svm'] = {'raw': raw, 'score': ocsvm_score, 'model_version': optional_models.get('version')}
        except Exception:
            adv['one_class_svm'] = {'raw': None, 'score': None}

    # Time-profile advisory: if historical stats exist compute z-score
    time_stats = optional_models.get('time_stats')
    if time_stats:
        mean = time_stats.get('mean')
        std = time_stats.get('std')
        if mean is not None and std is not None and std > 0:
            z = (risk_score - mean) / std
            adv['trend_zscore'] = {'mean': mean, 'std': std, 'z': float(z)}
        else:
            adv['trend_zscore'] = {'mean': mean, 'std': std, 'z': None}

    # Combined advisory score (weighted): do not change main decision logic.
    # We compute an advisory_score in range 0..100 for display.
    scores = [v.get('score') for v in adv.values() if isinstance(v, dict) and v.get('score') is not None]
    if scores:
        advisory_score = float(np.mean(scores)) * 100.0
        adv['advisory_score'] = advisory_score
    else:
        adv['advisory_score'] = None

    return adv
