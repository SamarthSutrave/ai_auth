import os
import random
from dataclasses import dataclass

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_auc_score


MODEL_PATH = "model.joblib"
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


def _synthetic_samples(n: int = 5000) -> pd.DataFrame:
    rows = []
    for _ in range(n):
        is_signup = 1 if random.random() < 0.25 else 0
        hour = random.randint(0, 23)
        dow = random.randint(0, 6)

        # Most traffic from "local-ish" nets; some from odd ranges
        ip_octet = random.choice([127, 10, 172, 192]) if random.random() < 0.8 else random.randint(1, 255)

        failures = 0
        if not is_signup:
            failures = 0 if random.random() < 0.9 else random.randint(1, 6)

        # Password strength only matters for signup realistically
        password_strength = random.randint(15, 95) if is_signup else random.randint(40, 90)

        ua_length = random.randint(40, 160)
        is_mobile = 1 if random.random() < 0.35 else 0
        account_age_days = 0 if is_signup else random.randint(0, 3650)
        mfa_enabled = 0 if is_signup else (1 if random.random() < 0.2 else 0)

        # Pseudo-label: "risky" if multiple risk factors
        risky = 0
        if hour in [0, 1, 2, 3, 4, 23]:
            risky += 1
        if failures >= 3:
            risky += 2
        if ip_octet not in [127, 10, 172, 192]:
            risky += 1
        if is_signup and password_strength < 35:
            risky += 2
        if not is_signup and account_age_days == 0:
            risky += 1

        y = 1 if risky >= 2 else 0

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
    if not os.path.exists(EVENTS_PATH):
        return None

    df = pd.read_csv(EVENTS_PATH)
    # Convert outcome to a risk label: deny/mfa => risky (1), allow => not risky (0)
    df["y_risky"] = df["outcome"].apply(lambda x: 0 if str(x).lower() == "allow" else 1)
    # Ensure required columns exist
    for col in FEATURE_COLUMNS:
        if col not in df.columns:
            df[col] = 0
    return df


def train():
    print("Generating synthetic training data...")
    synth = _synthetic_samples(6000)

    logged = _load_logged_events()
    if logged is not None and len(logged) >= 50:
        print(f"Loading logged events from {EVENTS_PATH} ({len(logged)} rows)...")
        data = pd.concat([synth, logged], ignore_index=True)
    else:
        data = synth

    X = data[FEATURE_COLUMNS].astype(float)
    y = data["y_risky"].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    model = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", LogisticRegression(max_iter=200, class_weight="balanced", n_jobs=None)),
    ])

    print("Training Logistic Regression classifier...")
    model.fit(X_train, y_train)

    # Basic evaluation
    try:
        proba = model.predict_proba(X_test)[:, 1]
        auc = roc_auc_score(y_test, proba)
        print(f"Validation ROC-AUC: {auc:.3f}")
    except Exception as e:
        print(f"Validation scoring skipped: {e}")

    # Attach a cheap version marker
    model.model_version_ = f"lr-{random.randint(100000, 999999)}"

    print(f"Saving model to {MODEL_PATH}...")
    joblib.dump(model, MODEL_PATH)
    print("Done.")


if __name__ == "__main__":
    train()
