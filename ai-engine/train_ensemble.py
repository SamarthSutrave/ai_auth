"""
Advanced ML Ensemble Training System
Trains multiple models and combines them for better accuracy
"""

import os
import random
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_auc_score, classification_report, confusion_matrix
import xgboost as xgb

MODEL_PATH = "model.joblib"
ENSEMBLE_PATH = "ensemble_models.joblib"
EVENTS_PATH = os.path.join("data", "events.csv")

FEATURE_COLUMNS = [
    "hour",
    "day_of_week",
    "ip_octet",
    "failures",
    "password_strength",
    "ua_length",
    "is_mobile",
    "account_age_days",
    "mfa_enabled",
    "is_signup",
]


def _synthetic_samples(n: int = 10000) -> pd.DataFrame:
    """Generate comprehensive synthetic training data"""
    rows = []
    for _ in range(n):
        is_signup = 1 if random.random() < 0.25 else 0
        hour = random.randint(0, 23)
        dow = random.randint(0, 6)

        # Realistic IP distribution
        if random.random() < 0.7:
            ip_octet = random.choice([127, 10, 172, 192])
        elif random.random() < 0.9:
            ip_octet = random.randint(1, 255)
        else:
            ip_octet = random.choice([1, 2, 3, 4, 5, 8, 9])  # Suspicious ranges

        failures = 0
        if not is_signup:
            if random.random() < 0.85:
                failures = 0
            elif random.random() < 0.95:
                failures = random.randint(1, 2)
            else:
                failures = random.randint(3, 8)

        password_strength = random.randint(15, 95) if is_signup else random.randint(40, 90)

        ua_length = random.randint(40, 180)
        is_mobile = 1 if random.random() < 0.35 else 0
        account_age_days = 0 if is_signup else random.randint(0, 3650)
        mfa_enabled = 0 if is_signup else (1 if random.random() < 0.25 else 0)

        # Enhanced labeling logic
        risky_score = 0
        
        # Time factors
        if hour in [0, 1, 2, 3, 4]:
            risky_score += 2
        elif hour in [22, 23]:
            risky_score += 1
        
        # Failure factors
        if failures >= 5:
            risky_score += 4
        elif failures >= 3:
            risky_score += 2
        elif failures >= 1:
            risky_score += 1
        
        # IP factors
        if ip_octet not in [127, 10, 172, 192]:
            risky_score += 1
        
        # Password factors
        if is_signup and password_strength < 30:
            risky_score += 3
        elif is_signup and password_strength < 50:
            risky_score += 1
        
        # Account age
        if not is_signup and account_age_days == 0:
            risky_score += 1
        
        # UA factors
        if ua_length > 200 or ua_length < 20:
            risky_score += 1
        
        # MFA reduces risk
        if mfa_enabled:
            risky_score -= 1

        y = 1 if risky_score >= 3 else 0

        rows.append({
            "hour": hour,
            "day_of_week": dow,
            "ip_octet": ip_octet,
            "failures": failures,
            "password_strength": password_strength,
            "ua_length": ua_length,
            "is_mobile": is_mobile,
            "account_age_days": account_age_days,
            "mfa_enabled": mfa_enabled,
            "is_signup": is_signup,
            "y_risky": y,
        })
    return pd.DataFrame(rows)


def _load_logged_events() -> pd.DataFrame | None:
    """Load real events from CSV"""
    if not os.path.exists(EVENTS_PATH):
        return None

    try:
        df = pd.read_csv(EVENTS_PATH)
        df["y_risky"] = df["outcome"].apply(lambda x: 0 if str(x).lower() == "allow" else 1)
        for col in FEATURE_COLUMNS:
            if col not in df.columns:
                df[col] = 0
        return df
    except Exception as e:
        print(f"Error loading events: {e}")
        return None


def train_ensemble():
    """Train ensemble of multiple ML models"""
    print("=" * 60)
    print("Training Advanced ML Ensemble System")
    print("=" * 60)
    
    # Generate and load data
    print("\n[1/5] Generating synthetic training data...")
    synth = _synthetic_samples(12000)
    
    logged = _load_logged_events()
    if logged is not None and len(logged) >= 50:
        print(f"[2/5] Loading logged events from {EVENTS_PATH} ({len(logged)} rows)...")
        data = pd.concat([synth, logged], ignore_index=True)
    else:
        print("[2/5] No logged events found, using synthetic data only...")
        data = synth

    print(f"[3/5] Total training samples: {len(data)}")
    print(f"      Risky samples: {data['y_risky'].sum()} ({100*data['y_risky'].mean():.1f}%)")
    
    # Prepare features
    X = data[FEATURE_COLUMNS].astype(float)
    y = data["y_risky"].astype(int)
    
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    
    print(f"[4/5] Training set: {len(X_train)}, Test set: {len(X_test)}")
    
    # Train multiple models
    models = {}
    model_scores = {}
    
    print("\n[5/5] Training individual models...")
    
    # 1. Logistic Regression (baseline)
    print("  → Training Logistic Regression...")
    lr_model = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", LogisticRegression(max_iter=500, class_weight="balanced", n_jobs=-1)),
    ])
    lr_model.fit(X_train, y_train)
    lr_proba = lr_model.predict_proba(X_test)[:, 1]
    lr_auc = roc_auc_score(y_test, lr_proba)
    models['logistic'] = lr_model
    model_scores['logistic'] = lr_auc
    print(f"     AUC: {lr_auc:.4f}")
    
    # 2. Random Forest
    print("  → Training Random Forest...")
    rf_model = RandomForestClassifier(
        n_estimators=200,
        max_depth=15,
        min_samples_split=5,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1
    )
    rf_model.fit(X_train, y_train)
    rf_proba = rf_model.predict_proba(X_test)[:, 1]
    rf_auc = roc_auc_score(y_test, rf_proba)
    models['random_forest'] = rf_model
    model_scores['random_forest'] = rf_auc
    print(f"     AUC: {rf_auc:.4f}")
    
    # 3. Gradient Boosting
    print("  → Training Gradient Boosting...")
    gb_model = GradientBoostingClassifier(
        n_estimators=150,
        max_depth=8,
        learning_rate=0.1,
        random_state=42
    )
    gb_model.fit(X_train, y_train)
    gb_proba = gb_model.predict_proba(X_test)[:, 1]
    gb_auc = roc_auc_score(y_test, gb_proba)
    models['gradient_boosting'] = gb_model
    model_scores['gradient_boosting'] = gb_auc
    print(f"     AUC: {gb_auc:.4f}")
    
    # 4. XGBoost
    try:
        print("  → Training XGBoost...")
        xgb_model = xgb.XGBClassifier(
            n_estimators=150,
            max_depth=8,
            learning_rate=0.1,
            random_state=42,
            eval_metric='logloss',
            use_label_encoder=False
        )
        xgb_model.fit(X_train, y_train)
        xgb_proba = xgb_model.predict_proba(X_test)[:, 1]
        xgb_auc = roc_auc_score(y_test, xgb_proba)
        models['xgboost'] = xgb_model
        model_scores['xgboost'] = xgb_auc
        print(f"     AUC: {xgb_auc:.4f}")
    except Exception as e:
        print(f"     XGBoost skipped: {e}")
    
    # Calculate ensemble weights (based on performance)
    total_score = sum(model_scores.values())
    weights = {name: score / total_score for name, score in model_scores.items()}
    
    print("\n" + "=" * 60)
    print("Model Performance Summary:")
    print("=" * 60)
    for name, score in sorted(model_scores.items(), key=lambda x: x[1], reverse=True):
        print(f"  {name:20s}: AUC = {score:.4f} (weight: {weights[name]:.2%})")
    
    # Evaluate ensemble
    print("\nEvaluating ensemble...")
    ensemble_probas = []
    for name, model in models.items():
        if name == 'logistic':
            proba = model.predict_proba(X_test)[:, 1]
        else:
            proba = model.predict_proba(X_test)[:, 1]
        ensemble_probas.append(proba * weights[name])
    
    ensemble_proba = np.sum(ensemble_probas, axis=0)
    ensemble_auc = roc_auc_score(y_test, ensemble_proba)
    print(f"Ensemble AUC: {ensemble_auc:.4f}")
    
    # Save models
    ensemble_data = {
        'models': models,
        'weights': weights,
        'scaler': StandardScaler().fit(X_train),
        'feature_columns': FEATURE_COLUMNS,
        'model_scores': model_scores,
        'ensemble_auc': ensemble_auc,
        'version': f"ensemble-{random.randint(100000, 999999)}"
    }
    
    print(f"\nSaving ensemble to {ENSEMBLE_PATH}...")
    joblib.dump(ensemble_data, ENSEMBLE_PATH)
    
    # Also save single best model for fallback
    best_model_name = max(model_scores.items(), key=lambda x: x[1])[0]
    print(f"Saving best single model ({best_model_name}) to {MODEL_PATH}...")
    joblib.dump(models[best_model_name], MODEL_PATH)
    
    print("\n" + "=" * 60)
    print("Training Complete!")
    print("=" * 60)
    print(f"Best single model: {best_model_name} (AUC: {model_scores[best_model_name]:.4f})")
    print(f"Ensemble performance: AUC: {ensemble_auc:.4f}")
    print(f"Improvement: {ensemble_auc - model_scores[best_model_name]:.4f}")


if __name__ == "__main__":
    train_ensemble()
