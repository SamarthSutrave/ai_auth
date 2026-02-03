import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
import joblib
import random
from datetime import datetime

# Generate synthetic data for normal login behavior
def generate_data(n_samples=1000):
    data = []
    for _ in range(n_samples):
        # Normal behavior: 
        # Time: 9 AM (9) to 10 PM (22)
        # Failures: 0 or 1
        is_anomaly = random.random() < 0.05
        
        if not is_anomaly:
            hour = random.randint(9, 22)
            failures = 0 if random.random() < 0.9 else 1
            ip_oct = 192 # Trusted subnet
        else:
            # Anomaly: Late night, high failures, weird IP
            hour = random.choice([0, 1, 2, 3, 4, 23])
            failures = random.randint(2, 5)
            ip_oct = random.randint(10, 255)
            
        data.append([hour, failures, ip_oct])
    
    return np.array(data)

def train():
    print("Generating synthetic login data...")
    X = generate_data(2000)
    
    print("Training Isolation Forest...")
    # contamination=0.05 assumes ~5% of training data is anomalous
    clf = IsolationForest(contamination=0.05, random_state=42)
    clf.fit(X)
    
    print("Saving model to model.joblib...")
    joblib.dump(clf, 'model.joblib')
    print("Done.")

if __name__ == "__main__":
    train()
