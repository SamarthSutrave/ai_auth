# AI Risk Analysis System - How It Works

## 🎯 Overview

The AI system doesn't "verify" users in the traditional sense. Instead, it **analyzes login attempts in real-time** to detect suspicious or anomalous behavior and assigns a **risk score**. Based on this risk score, the system adaptively enforces security measures like Multi-Factor Authentication (MFA).

---

## 🔄 Complete Login Flow with AI

```
1. User enters email/password
   ↓
2. Backend extracts login features:
   - Current hour (0-23)
   - IP address (first octet)
   - Login failure count
   ↓
3. Backend calls AI Engine API
   POST http://localhost:8001/score
   {
     "event_type": "login",
     "hour": 14,
     "day_of_week": 2,
     "ip_octet": 192,
     "failures": 0,
     "password_strength": 50,
     "ua_length": 120,
     "is_mobile": 0,
     "account_age_days": 42,
     "mfa_enabled": 0
   }
   ↓
4. AI Engine analyzes features using ML model
   ↓
5. AI returns risk assessment:
   {
     "risk_score": 10,
     "decision": "allow",
     "reasons": []
   }
   ↓
6. Backend makes security decision:
   - Risk < 70: Normal login
   - Risk > 70: Require MFA or block
   ↓
7. User proceeds with login (or MFA challenge)
```

---

## 🤖 AI Model: Isolation Forest

### What is Isolation Forest?

**Isolation Forest** is an **unsupervised machine learning algorithm** designed for **anomaly detection**. It works by:

1. **Isolating anomalies**: It identifies data points that are "different" from the norm
2. **No labeled data needed**: It learns patterns from normal behavior
3. **Fast detection**: Efficient for real-time analysis

### How It Works

```
Normal Behavior Pattern:
├── Login during business hours (9 AM - 10 PM)
├── From trusted IP ranges (192.x.x.x)
└── Low failure count (0-1 attempts)

Anomalous Behavior Pattern:
├── Login at unusual times (midnight - 4 AM)
├── From suspicious IP ranges
└── High failure count (2+ attempts)
```

---

## 📊 Features Analyzed

The AI model analyzes **3 key features** for each login attempt:

### 1. **Hour of Day** (0-23)
- **Normal**: 9 AM - 10 PM (hours 9-22)
- **Suspicious**: Late night/early morning (0-4, 23)
- **Why**: Legitimate users typically login during business hours

### 2. **Login Failures** (0+)
- **Normal**: 0-1 failed attempts
- **Suspicious**: 2+ failed attempts
- **Why**: Multiple failures suggest brute force or compromised credentials

### 3. **IP Address Octet** (0-255)
- **Normal**: 192.x.x.x (trusted subnet)
- **Suspicious**: Unusual IP ranges
- **Why**: Sudden IP changes may indicate account takeover

---

## 🧮 Risk Scoring System

### Model Output

The AI model returns:
- **`is_anomaly`**: Boolean (true = suspicious, false = normal)
- **`risk_score`**: 0-100 (higher = more risky)
- **`raw_score`**: Internal ML score

### Risk Score Calculation

```python
if is_anomaly:
    risk_score = 80 + abs(raw_score) * 10  # High risk: 80-100
else:
    risk_score = 10  # Low risk: ~10
```

### Risk Thresholds

| Risk Score | Action | Description |
|------------|--------|-------------|
| **0-70** | ✅ Normal Login | Standard authentication |
| **71-100** | 🔒 Require MFA | High risk detected |
| **>70 + No MFA** | 🚫 Block Access | Too risky without MFA |

---

## 🛡️ Adaptive Security Policy

The system uses **risk-based adaptive authentication**:

### Low Risk (Score ≤ 70)
```
✅ User can login normally
✅ No additional verification needed
✅ Standard session granted
```

### High Risk (Score > 70)
```
🔒 MFA Required (if user has MFA enabled)
   OR
🚫 Access Denied (if user doesn't have MFA)
```

### Example Scenarios

**Scenario 1: Normal Login**
- Time: 2:00 PM
- IP: 192.168.1.100
- Failures: 0
- **Risk Score: 10** → ✅ Normal login

**Scenario 2: Suspicious Login**
- Time: 3:00 AM
- IP: 10.0.0.50
- Failures: 3
- **Risk Score: 85** → 🔒 MFA Required

---

## 🔧 Technical Implementation

### 1. Model Training (`train_model.py`)

```python
# Generates 2000 synthetic login patterns
# 95% normal behavior, 5% anomalies
# Trains Isolation Forest model
# Saves model to model.joblib
```

**Training Data Distribution:**
- Normal: 1900 samples
- Anomalous: 100 samples
- Contamination rate: 5%

### 2. AI Engine API (`main.py`)

```python
# FastAPI server on port 8001
# Loads trained model
# Receives login features
# Returns risk assessment
```

**Endpoint:** `POST /score`

**Request:**
```json
{
  "event_type": "login",
  "hour": 14,
  "day_of_week": 2,
  "ip_octet": 192,
  "failures": 0,
  "password_strength": 50,
  "ua_length": 120,
  "is_mobile": 0,
  "account_age_days": 42,
  "mfa_enabled": 0
}
```

**Response:**
```json
{
  "risk_score": 10,
  "decision": "allow",
  "reasons": [],
  "model_version": "lr-xxxxxx"
}
```

### 3. Backend Integration (`authController.js`)

```javascript
// During login:
1. Extract features (hour, IP, failures)
2. Call AI Engine API
3. Receive risk score
4. Apply adaptive security policy
5. Log risk analysis
```

---

## 📈 Real-Time Analysis

### What Happens During Login

1. **Feature Extraction** (Backend)
   ```javascript
   const hour = new Date().getHours();  // Current hour
   const ip_octet = parseInt(ip.split('.')[0]);  // IP first octet
   const failures = 0;  // From login history (currently mocked)
   ```

2. **AI Analysis** (AI Engine)
   ```python
   features = [hour, failures, ip_octet]
   prediction = model.predict(features)  # -1 = anomaly, 1 = normal
   risk_score = calculate_risk(prediction)
   ```

3. **Security Decision** (Backend)
   ```javascript
   if (risk_score > 70) {
       requireMFA();  // Or block if no MFA
   } else {
       allowLogin();
   }
   ```

---

## 🔍 Example: How Anomaly Detection Works

### Normal Login Pattern
```
Features: [14, 0, 192]
├── Hour: 14 (2 PM) ✅ Normal time
├── Failures: 0 ✅ No previous failures
└── IP: 192 ✅ Trusted subnet

AI Analysis:
├── Prediction: 1 (Normal)
├── Risk Score: 10
└── Action: ✅ Allow login
```

### Anomalous Login Pattern
```
Features: [3, 4, 10]
├── Hour: 3 (3 AM) ⚠️ Unusual time
├── Failures: 4 ⚠️ Multiple failures
└── IP: 10 ⚠️ Unusual IP range

AI Analysis:
├── Prediction: -1 (Anomaly)
├── Risk Score: 85
└── Action: 🔒 Require MFA
```

---

## 🎓 Machine Learning Details

### Isolation Forest Algorithm

1. **Random Subsampling**: Creates random decision trees
2. **Isolation**: Anomalies are easier to isolate (fewer splits)
3. **Anomaly Score**: Based on average path length
4. **Threshold**: Contamination rate (5% in this case)

### Model Training Process

```python
# 1. Generate synthetic data
X = generate_data(2000)  # 2000 login patterns

# 2. Train Isolation Forest
clf = IsolationForest(
    contamination=0.05,  # Expect 5% anomalies
    random_state=42      # Reproducible results
)
clf.fit(X)

# 3. Save model
joblib.dump(clf, 'model.joblib')
```

### Model Inference (Prediction)

```python
# Load model
model = joblib.load('model.joblib')

# Predict
features = [[hour, failures, ip_octet]]
prediction = model.predict(features)  # -1 or 1
score = model.decision_function(features)  # Raw score
```

---

## 🔐 Security Benefits

### 1. **Real-Time Threat Detection**
- Analyzes every login attempt instantly
- No delay in security response

### 2. **Adaptive Security**
- Low risk = smooth user experience
- High risk = additional verification

### 3. **Zero-Day Attack Protection**
- Learns from patterns, not just rules
- Can detect new attack patterns

### 4. **User-Friendly**
- Legitimate users: Minimal friction
- Suspicious activity: Enhanced security

---

## 📊 Current Limitations & Future Improvements

### Current Limitations

1. **Synthetic Training Data**
   - Uses generated patterns, not real user data
   - **Improvement**: Collect real login data over time

2. **Limited Features**
   - Only 3 features analyzed
   - **Improvement**: Add device fingerprinting, geolocation, user behavior patterns

3. **Static Model**
   - Model doesn't retrain automatically
   - **Improvement**: Implement continuous learning

4. **Simple IP Analysis**
   - Only uses first octet
   - **Improvement**: Full IP analysis, geolocation, VPN detection

### Future Enhancements

1. **More Features**
   - Device fingerprint
   - Browser/OS information
   - Geolocation
   - User behavior patterns
   - Login frequency

2. **Real-Time Learning**
   - Continuous model updates
   - User-specific patterns
   - Adaptive thresholds

3. **Advanced ML Models**
   - Deep learning for complex patterns
   - Ensemble methods
   - Time-series analysis

---

## 🧪 Testing the AI System

### Test Normal Login
```bash
# Login during business hours
Time: 2:00 PM
IP: 192.168.1.100
Expected: Risk Score ~10, Normal login
```

### Test Anomalous Login
```bash
# Login at unusual time
Time: 3:00 AM
IP: 10.0.0.50
Failures: 3
Expected: Risk Score >70, MFA Required
```

### Check AI Engine
```bash
# Visit AI Engine health check
http://localhost:8001/

# Test scoring endpoint
POST http://localhost:8001/score
{
  "event_type": "login",
  "hour": 14,
  "day_of_week": 2,
  "ip_octet": 192,
  "failures": 0,
  "password_strength": 50,
  "ua_length": 120,
  "is_mobile": 0,
  "account_age_days": 42,
  "mfa_enabled": 0
}
```

### Retraining the model (optional)

The AI engine logs events to `ai-engine/data/events.csv` and can retrain using:

```bash
POST http://localhost:8001/train
```

---

## 📝 Summary

The AI system **doesn't verify users** - it **analyzes login behavior** to:

1. ✅ Detect suspicious patterns
2. ✅ Assign risk scores
3. ✅ Adaptively enforce security
4. ✅ Protect against attacks
5. ✅ Maintain user experience

**Key Point**: The AI enhances security by making intelligent decisions about when to require additional verification, creating a balance between security and user experience.

---

## 🔗 Related Files

- **AI Engine**: `ai-engine/main.py`
- **Model Training**: `ai-engine/train_model.py`
- **Backend Integration**: `backend/controllers/authController.js` (analyzeLoginRisk function)
- **Login Flow**: `backend/controllers/authController.js` (login function)

---

*Last Updated: 2024*
