from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import numpy as np
import os

app = FastAPI()

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Model
MODEL_PATH = 'model.joblib'
model = None

if os.path.exists(MODEL_PATH):
    model = joblib.load(MODEL_PATH)
else:
    print("Model not found. Please run train_model.py first.")

class LoginRequest(BaseModel):
    hour: int
    failures: int
    ip_octet: int # Simplified for demo: first octet of IP

@app.get("/")
def home():
    return {"message": "AI Risk Engine Running"}

@app.post("/predict-risk")
def predict_risk(data: LoginRequest):
    if not model:
        raise HTTPException(status_code=500, detail="Model not loaded")
    
    # Feature vector must match training: [hour, failures, ip_octet]
    features = np.array([[data.hour, data.failures, data.ip_octet]])
    
    # Predict: 1 = Normal, -1 = Anomaly
    prediction = model.predict(features)[0]
    
    # Score: Decision function (lower is more anomalous)
    # We invert it to make 0-1 Risk Score roughly
    score = model.decision_function(features)[0]
    
    # Normalize score roughly: negative score = anomaly
    # Simple mapping: if score < 0 -> High Risk
    
    is_anomaly = True if prediction == -1 else False
    
    # Construct a user-friendly risk score (0 to 100)
    # This is arbitrarily scaled for demo
    risk_score = 0
    if is_anomaly:
        risk_score = 80 + abs(score) * 10 
    else:
        risk_score = 10 

    return {
        "is_anomaly": is_anomaly,
        "risk_score": min(risk_score, 100), # Cap at 100
        "raw_score": float(score)
    }
