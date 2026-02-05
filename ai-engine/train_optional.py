"""
Train optional advisory models (IsolationForest, One-Class SVM) and compute
time-series statistics for advisory outputs. Trained models are saved as
`optional_models.joblib` and loaded by the main service when available.
"""
import os
import random
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.svm import OneClassSVM
from sklearn.preprocessing import StandardScaler

MODEL_PATH = 'optional_models.joblib'
EVENTS_PATH = os.path.join('data', 'events.csv')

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


def _synthetic_samples(n: int = 5000):
    rows = []
    for _ in range(n):
        is_signup = 1 if random.random() < 0.25 else 0
        hour = random.randint(0, 23)
        dow = random.randint(0, 6)
        ip_octet = random.choice([127, 10, 172, 192]) if random.random() < 0.8 else random.randint(1, 255)
        failures = 0 if not is_signup and random.random() < 0.9 else random.randint(0, 6)
        password_strength = random.randint(15, 95) if is_signup else random.randint(40, 90)
        ua_length = random.randint(40, 160)
        is_mobile = 1 if random.random() < 0.35 else 0
        account_age_days = 0 if is_signup else random.randint(0, 3650)
        mfa_enabled = 0 if is_signup else (1 if random.random() < 0.2 else 0)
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
        })
    return pd.DataFrame(rows)


def _load_logged_events():
    if not os.path.exists(EVENTS_PATH):
        return None
    try:
        df = pd.read_csv(EVENTS_PATH)
        # Ensure feature columns present
        for col in FEATURE_COLUMNS:
            if col not in df.columns:
                df[col] = 0
        return df
    except Exception as e:
        print(f"Error loading events: {e}")
        return None


def train_optional():
    print('Preparing data for optional advisory models...')
    synth = _synthetic_samples(6000)
    logged = _load_logged_events()
    if logged is not None and len(logged) >= 50:
        data = pd.concat([synth, logged[FEATURE_COLUMNS]], ignore_index=True)
    else:
        data = synth

    X = data[FEATURE_COLUMNS].astype(float)
    scaler = StandardScaler().fit(X)
    Xs = scaler.transform(X)

    print('Training IsolationForest...')
    iso = IsolationForest(n_estimators=200, contamination=0.02, random_state=42)
    iso.fit(Xs)

    print('Training OneClassSVM...')
    oc = OneClassSVM(kernel='rbf', gamma='scale', nu=0.02)
    try:
        oc.fit(Xs)
    except Exception as e:
        print('OneClassSVM training failed, continuing without it:', e)
        oc = None

    # Compute simple time-series stats for advisory (global risk proxy using failures)
    time_stats = None
    if logged is not None and len(logged) > 0:
        # Use a proxy risk: compute rule-based base score aggregated as historical signal
        proxy = []
        for _, row in logged.iterrows():
            base = 10.0
            if int(row.get('hour', 0)) in [0,1,2,3,4,23]:
                base += 25
            if int(row.get('failures', 0)) >= 3:
                base += 35
            if int(row.get('ip_octet', 0)) not in [127,10,172,192]:
                base += 20
            if row.get('event_type','') == 'signup' and int(row.get('password_strength',50)) < 35:
                base += 40
            proxy.append(base)
        mean = float(np.mean(proxy))
        std = float(np.std(proxy))
        time_stats = {'mean': mean, 'std': std}

    optional = {
        'isolation': iso,
        'ocsvm': oc,
        'scaler': scaler,
        'feature_columns': FEATURE_COLUMNS,
        'time_stats': time_stats,
        'version': f'optional-{random.randint(100000,999999)}'
    }

    print(f'Saving optional models to {MODEL_PATH}...')
    joblib.dump(optional, MODEL_PATH)
    print('Done.')


if __name__ == '__main__':
    train_optional()
