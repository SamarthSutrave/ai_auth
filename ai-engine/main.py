from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import numpy as np
import os
import csv
from datetime import datetime
from typing import List, Optional, Dict, Any
import optional_models as optmod
from risk_explainer import RiskExplainer

MODEL_PATH = "model.joblib"
ENSEMBLE_PATH = "ensemble_models.joblib"
EVENTS_PATH = os.path.join("data", "events.csv")

app = FastAPI()

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def load_model():
    """Load single model (fallback)"""
    if os.path.exists(MODEL_PATH):
        return joblib.load(MODEL_PATH)
    return None

def load_ensemble():
    """Load ensemble models"""
    if os.path.exists(ENSEMBLE_PATH):
        return joblib.load(ENSEMBLE_PATH)
    return None

model = load_model()
ensemble = load_ensemble()
optional = optmod.load_optional_models('.')

class RiskRequest(BaseModel):
    event_type: str
    hour: int
    day_of_week: int
    ip_octet: int
    failures: int = 0
    password_strength: int = 50
    ua_length: int = 0
    is_mobile: int = 0
    account_age_days: int = 0
    mfa_enabled: int = 0

class RiskResponse(BaseModel):
    risk_score: float
    decision: str  # allow | review | mfa | deny
    reasons: List[str]
    explanation: Optional[Dict] = None
    model_version: Optional[str] = None
    confidence: Optional[float] = None
    advisory: Optional[Dict[str, Any]] = None

class LogEventRequest(BaseModel):
    features: RiskRequest
    outcome: str

@app.get("/")
def home():
    return {
        "message": "AI Risk Engine Running",
        "models_loaded": {
            "single": model is not None,
            "ensemble": ensemble is not None
        ,
            "optional_advisory": optional is not None
        },
        "version": ensemble.get("version", "single") if ensemble else "fallback",
        "optional_version": optional.get('version') if optional else None
    }

def _rule_reasons(d: RiskRequest) -> List[str]:
    """Generate rule-based reasons"""
    reasons = []
    if d.hour in [0, 1, 2, 3, 4, 23]:
        reasons.append("unusual_login_time")
    if d.password_strength < 35 and d.event_type == "signup":
        reasons.append("weak_password")
    if d.failures >= 3:
        reasons.append("many_recent_failures")
    if d.ip_octet not in [127, 10, 172, 192]:
        reasons.append("unusual_ip_range")
    if d.ua_length > 180:
        reasons.append("unusual_user_agent")
    if d.account_age_days == 0 and d.event_type == "login":
        reasons.append("new_account_first_login")
    return reasons

def _featurize(d: RiskRequest) -> np.ndarray:
    """Convert request to feature array"""
    is_signup = 1 if d.event_type == "signup" else 0
    return np.array([[
        d.hour,
        d.day_of_week,
        d.ip_octet,
        d.failures,
        d.password_strength,
        d.ua_length,
        d.is_mobile,
        d.account_age_days,
        d.mfa_enabled,
        is_signup,
    ]], dtype=float)

def _predict_ensemble(features: np.ndarray) -> tuple[float, float]:
    """Predict using ensemble models"""
    if not ensemble:
        return None, None
    
    models = ensemble['models']
    weights = ensemble['weights']
    scaler = ensemble.get('scaler')
    
    if scaler:
        features_scaled = scaler.transform(features)
    else:
        features_scaled = features
    
    predictions = []
    for name, model in models.items():
        try:
            if name == 'logistic':
                proba = model.predict_proba(features_scaled)[0][1]
            else:
                proba = model.predict_proba(features)[0][1]
            predictions.append(proba * weights[name])
        except:
            continue
    
    if not predictions:
        return None, None
    
    ensemble_proba = sum(predictions)
    # Calculate confidence as inverse of variance between models
    variance = np.var([p / weights.get(name, 1) for p, name in zip(predictions, models.keys())])
    confidence = max(0, min(1, 1 - variance))
    
    return ensemble_proba, confidence

def _hybrid_decision(risk_score: float, reasons: List[str], event_type: str, mfa_enabled: int) -> str:
    """
    Hybrid decision system:
    - Auto-deny only for extreme cases (>= 90)
    - Manual review for high risk (70-89)
    - MFA for medium-high risk (50-69)
    - Allow for low risk (< 50)
    """
    if risk_score >= 90:
        return "deny"  # Auto-reject extreme cases
    elif risk_score >= 70:
        return "review"  # Manual review required
    elif risk_score >= 50:
        if event_type == "signup":
            return "review"  # Review signups with medium-high risk
        else:
            return "mfa" if mfa_enabled else "review"  # MFA or review for logins
    else:
        return "allow"  # Low risk - allow

@app.post("/score", response_model=RiskResponse)
def score_risk(data: RiskRequest):
    """Score risk with detailed explanations"""
    global model, ensemble
    
    reasons = _rule_reasons(data)
    features = _featurize(data)
    
    # Try ensemble first, fallback to single model, then rules
    risk_score = 0.0
    confidence = None
    model_version = None
    
    # Try ensemble prediction
    ensemble_proba, ensemble_conf = _predict_ensemble(features)
    if ensemble_proba is not None:
        risk_score = ensemble_proba * 100.0
        confidence = ensemble_conf
        model_version = ensemble.get('version', 'ensemble')
    elif model:
        # Fallback to single model
        try:
            if hasattr(model, 'predict_proba'):
                proba = model.predict_proba(features)[0][1]
                risk_score = proba * 100.0
                confidence = 0.7
                model_version = getattr(model, 'model_version_', 'single')
            else:
                pred = model.predict(features)[0]
                risk_score = 85.0 if pred == 1 else 15.0
                confidence = 0.6
        except Exception as e:
            print(f"Model prediction error: {e}")
            risk_score = 50.0
    else:
        # Rule-based fallback
        base_score = 10.0
        if "unusual_login_time" in reasons:
            base_score += 25
        if "many_recent_failures" in reasons:
            base_score += 35
        if "unusual_ip_range" in reasons:
            base_score += 20
        if "weak_password" in reasons:
            base_score += 40
        risk_score = min(100.0, base_score)
        confidence = 0.5
        model_version = "rule-based"
    
    # Ensure risk score is in valid range
    risk_score = max(0.0, min(100.0, risk_score))
    
    # Make decision using hybrid system
    decision = _hybrid_decision(risk_score, reasons, data.event_type, data.mfa_enabled)
    
    # Generate detailed explanation
    features_dict = {
        'hour': data.hour,
        'day_of_week': data.day_of_week,
        'ip_octet': data.ip_octet,
        'failures': data.failures,
        'password_strength': data.password_strength,
        'ua_length': data.ua_length,
        'is_mobile': data.is_mobile,
        'account_age_days': data.account_age_days,
        'mfa_enabled': data.mfa_enabled,
        'event_type': data.event_type
    }
    
    explanation = RiskExplainer.explain_risk_score(features_dict, risk_score)
    # Compute advisory outputs if optional models are available.
    advisory = None
    try:
        if optional:
            advisory = optmod.compute_advisory(optional, features, risk_score)
    except Exception as e:
        print(f"Advisory computation error: {e}")

    return RiskResponse(
        risk_score=round(risk_score, 2),
        decision=decision,
        reasons=reasons,
        explanation=explanation,
        model_version=model_version,
        confidence=round(confidence, 3) if confidence else None,
        advisory=advisory
    )

# Backwards compatible endpoint
class LoginRequest(BaseModel):
    hour: int
    failures: int
    ip_octet: int

@app.post("/predict-risk")
def predict_risk_legacy(data: LoginRequest):
    """Legacy endpoint for backwards compatibility"""
    req = RiskRequest(
        event_type="login",
        hour=data.hour,
        day_of_week=datetime.utcnow().weekday(),
        ip_octet=data.ip_octet,
        failures=data.failures,
        password_strength=50,
        ua_length=0,
        is_mobile=0,
        account_age_days=0,
        mfa_enabled=0,
    )
    scored = score_risk(req)
    return {
        "is_anomaly": scored.decision in ["mfa", "review", "deny"],
        "risk_score": scored.risk_score,
        "raw_score": None
    }

@app.post("/log-event")
def log_event(data: LogEventRequest):
    """Log security event for training"""
    os.makedirs(os.path.dirname(EVENTS_PATH), exist_ok=True)

    row = {
        "ts": datetime.utcnow().isoformat(),
        "event_type": data.features.event_type,
        "hour": data.features.hour,
        "day_of_week": data.features.day_of_week,
        "ip_octet": data.features.ip_octet,
        "failures": data.features.failures,
        "password_strength": data.features.password_strength,
        "ua_length": data.features.ua_length,
        "is_mobile": data.features.is_mobile,
        "account_age_days": data.features.account_age_days,
        "mfa_enabled": data.features.mfa_enabled,
        "is_signup": 1 if data.features.event_type == "signup" else 0,
        "outcome": data.outcome,
    }

    file_exists = os.path.exists(EVENTS_PATH)
    with open(EVENTS_PATH, "a", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(row.keys()))
        if not file_exists:
            writer.writeheader()
        writer.writerow(row)

    return {"ok": True}

@app.post("/reload-model")
def reload_model():
    """Reload models"""
    global model, ensemble
    model = load_model()
    ensemble = load_ensemble()
    # reload optional advisory models as well
    global optional
    optional = optmod.load_optional_models('.')
    return {
        "ok": True,
        "single_loaded": model is not None,
        "ensemble_loaded": ensemble is not None
    }

@app.post("/train")
def train_and_reload():
    """Retrain models"""
    try:
        import train_ensemble
        train_ensemble.train_ensemble()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Training failed: {e}")
    return reload_model()
