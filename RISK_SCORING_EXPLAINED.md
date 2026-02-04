# Risk Scoring System - Complete Explanation

## 🎯 Overview

This document explains **exactly how risk scores are calculated**, **why scores reach certain levels**, and **why the hybrid decision system is superior** to pure auto-reject.

---

## 📊 How Risk Scores Are Calculated

### Step 1: Feature Extraction

When a user attempts to login or signup, the system extracts **10 features**:

| # | Feature | Example Value | How It's Used |
|---|---------|---------------|---------------|
| 1 | **Hour of Day** | 14 (2 PM) | Normal: 9-18, Suspicious: 0-4, 22-23 |
| 2 | **Day of Week** | 2 (Wednesday) | Weekdays normal, weekends slightly higher risk |
| 3 | **IP Octet** | 192 | Trusted: 127,10,172,192 | Suspicious: Others |
| 4 | **Login Failures** | 0 | 0-1: Normal | 3+: High risk |
| 5 | **Password Strength** | 75/100 | <30: Critical | 30-50: High | 50+: Low |
| 6 | **User Agent Length** | 120 chars | Normal: 40-160 | Suspicious: <20 or >200 |
| 7 | **Is Mobile** | 0 (No) | Mobile: Slightly higher risk |
| 8 | **Account Age** | 365 days | New (<7 days): Higher risk | Old (>365): Lower risk |
| 9 | **MFA Enabled** | 1 (Yes) | Reduces risk by 20 points |
| 10 | **Event Type** | "login" | Signup: Higher scrutiny |

### Step 2: ML Model Prediction

**Ensemble Approach:**
1. **Logistic Regression** predicts: `P(risky) = 0.15`
2. **Random Forest** predicts: `P(risky) = 0.18`
3. **Gradient Boosting** predicts: `P(risky) = 0.16`
4. **XGBoost** predicts: `P(risky) = 0.17`

**Weighted Combination:**
```
Final Probability = (0.15 × 0.25) + (0.18 × 0.30) + (0.16 × 0.25) + (0.17 × 0.20)
                  = 0.0375 + 0.054 + 0.04 + 0.034
                  = 0.1655
```

**Risk Score:**
```
Risk Score = Final Probability × 100
           = 0.1655 × 100
           = 16.55/100
```

### Step 3: Factor Analysis

The system also calculates **rule-based contributions** for transparency:

| Factor | Condition | Contribution | Example |
|--------|-----------|--------------|---------|
| Unusual Time | Hour in [0,1,2,3,4,23] | +25 points | Login at 3 AM |
| Weak Password | Strength < 30 | +40 points | "password123" |
| Multiple Failures | Failures ≥ 3 | +35-50 points | 5 failed attempts |
| Unusual IP | IP not in [127,10,172,192] | +15-20 points | External IP |
| New Account | Age < 7 days | +5-15 points | First week |
| MFA Enabled | MFA = 1 | -20 points | Reduces risk |

### Step 4: Final Score Calculation

The ML model prediction is **primary**, but factor analysis provides:
- **Transparency:** Users/admins see why score is high
- **Fallback:** If models fail, rules provide baseline
- **Explanation:** Detailed breakdown for each factor

---

## 🔍 Detailed Risk Factor Explanations

### 1. Time-Based Risk

**Why it matters:**
- Legitimate users typically login during business hours (9 AM - 6 PM)
- Logins at 2-4 AM are suspicious (could be compromised account or attacker)

**Scoring:**
- **Normal Hours (9-18):** 0 points
- **Late Night (22-23):** +15 points
- **Early Morning (0-4):** +25 points
- **Weekend:** +5 points (additional)

**Example:**
```
Login at 3:00 AM
→ +25 points (unusual_login_time)
→ "Login attempted at 3:00 (early morning hours). Legitimate users 
   typically login during business hours (9 AM - 6 PM)."
```

### 2. Password Strength Risk

**Why it matters:**
- Weak passwords are easily cracked
- Common passwords are in attacker dictionaries
- Password reuse increases breach risk

**Scoring:**
- **Very Weak (<30):** +40 points
- **Weak (30-50):** +25 points
- **Moderate (50-70):** +10 points
- **Strong (70+):** 0 points

**Calculation Factors:**
- Length: 8+ (10pts), 10+ (10pts), 12+ (10pts), 16+ (10pts)
- Character variety: Lower (10pts), Upper (10pts), Digit (10pts), Symbol (10pts)
- Penalties: Common passwords (-30), email in password (-10), repeated chars (-10)

**Example:**
```
Password: "password123"
→ Length: 11 chars (+20)
→ Has lowercase: Yes (+10)
→ Has digits: Yes (+10)
→ Common password: Yes (-30)
→ Final Score: 10/100
→ +40 points risk contribution
```

### 3. Login Failure Risk

**Why it matters:**
- Multiple failures indicate brute force attack
- Legitimate users rarely fail 3+ times
- Pattern suggests automated attack

**Scoring:**
- **0 failures:** 0 points
- **1 failure:** +10 points (typo)
- **3 failures:** +35 points (suspicious)
- **5+ failures:** +50 points (critical)

**Example:**
```
5 failed login attempts in 15 minutes
→ +50 points (many_recent_failures)
→ "5 consecutive failed login attempts detected. This strongly 
   indicates brute force attack or compromised credentials."
```

### 4. IP Address Risk

**Why it matters:**
- Sudden IP changes may indicate account takeover
- Unusual IP ranges could be VPN/proxy (legitimate or malicious)
- Trusted IPs (local networks) are lower risk

**Scoring:**
- **Trusted IPs (127,10,172,192):** 0 points
- **External IPs:** +15 points
- **Suspicious ranges (1-5):** +20 points

**Example:**
```
IP: 8.8.8.8 (Google DNS, unusual for user login)
→ +20 points (unusual_ip_range)
→ "IP address from unusual range (8.x.x.x). Could indicate VPN, 
   proxy, or suspicious origin."
```

### 5. Account Age Risk

**Why it matters:**
- New accounts have no history (can't verify patterns)
- Established accounts have usage patterns to compare
- First-time logins require extra verification

**Scoring:**
- **New Account (0 days):** +15 points
- **Very New (<7 days):** +10 points
- **Normal (7-365 days):** 0 points
- **Established (>365 days):** -5 points (reduces risk)

**Example:**
```
Account created today, first login
→ +15 points (new_account_first_login)
→ "Account created today. First-time login requires extra verification."
```

### 6. User Agent Risk

**Why it matters:**
- Bots/scripts have unusual user agent strings
- Very short/long strings indicate automation
- Normal browsers have consistent patterns

**Scoring:**
- **Normal (40-160 chars):** 0 points
- **Unusual (>200 chars):** +10 points
- **Suspicious (<20 chars):** +15 points

**Example:**
```
User Agent: "bot" (5 chars)
→ +15 points (unusual_user_agent)
→ "User agent string is unusually short (5 chars). May indicate 
   scripted access."
```

### 7. MFA Status

**Why it matters:**
- MFA significantly reduces account takeover risk
- Even if password compromised, attacker needs MFA token
- Strong security indicator

**Scoring:**
- **MFA Enabled:** -20 points (reduces risk)
- **MFA Not Enabled:** +10 points (increases risk)

**Example:**
```
User has MFA enabled
→ -20 points (MFA Enabled)
→ "Multi-factor authentication is enabled. This significantly 
   reduces risk."
```

---

## 🎯 Why Risk Scores Reach Certain Levels

### Low Risk (0-39)

**Typical Scenario:**
- Login at 2 PM (business hours)
- No recent failures
- Trusted IP address (192.x.x.x)
- Established account (1 year old)
- MFA enabled

**Calculation:**
```
ML Model: 0.12 probability
Factor Analysis:
  - Normal Time: 0 points
  - No Failures: 0 points
  - Trusted IP: 0 points
  - Established Account: -5 points
  - MFA Enabled: -20 points
Total: -25 points (reduces risk)

Final Score: ~12/100 (LOW RISK)
Decision: ✅ ALLOW
```

### Medium Risk (40-69)

**Typical Scenario:**
- Login at 10 PM (late night)
- 1 failed attempt earlier
- External IP address
- Account 30 days old
- No MFA

**Calculation:**
```
ML Model: 0.55 probability
Factor Analysis:
  - Late Night: +15 points
  - 1 Failure: +10 points
  - External IP: +15 points
  - Normal Account: 0 points
  - No MFA: +10 points
Total: +50 points

Final Score: ~55/100 (MEDIUM RISK)
Decision: 🔒 MFA REQUIRED
```

### High Risk (70-89)

**Typical Scenario:**
- Login at 3 AM (early morning)
- 3 failed attempts
- Suspicious IP range
- New account (2 days old)
- No MFA

**Calculation:**
```
ML Model: 0.78 probability
Factor Analysis:
  - Early Morning: +25 points
  - 3 Failures: +35 points
  - Suspicious IP: +20 points
  - New Account: +10 points
  - No MFA: +10 points
Total: +100 points (capped at 100)

Final Score: ~85/100 (HIGH RISK)
Decision: 🔍 MANUAL REVIEW REQUIRED
```

### Critical Risk (90-100)

**Typical Scenario:**
- Login at 2 AM
- 5+ failed attempts
- Very weak password (if signup)
- Suspicious IP
- Brand new account

**Calculation:**
```
ML Model: 0.92 probability
Factor Analysis:
  - Early Morning: +25 points
  - 5+ Failures: +50 points
  - Weak Password: +40 points (if signup)
  - Suspicious IP: +20 points
Total: +135 points (capped at 100)

Final Score: ~95/100 (CRITICAL RISK)
Decision: 🚫 AUTO-DENY
```

---

## 🤔 Auto-Reject vs Manual Review: Which is Better?

### Pure Auto-Reject System

**How it works:**
- Set threshold (e.g., risk ≥ 70)
- Automatically block all requests above threshold
- No human oversight

**Problems:**
1. ❌ **High False Positives**
   - Legitimate users traveling get blocked
   - New devices trigger false alarms
   - Time zone differences cause issues

2. ❌ **Poor User Experience**
   - Users can't explain their situation
   - No appeal process
   - Frustrating for legitimate users

3. ❌ **No Adaptability**
   - Can't handle edge cases
   - No learning from mistakes
   - Rigid rules

4. ❌ **Security Gaps**
   - May miss sophisticated attacks
   - Can't adapt to new threats
   - Binary decision (block/allow)

**Example Problem:**
```
User traveling for work:
- Login at 2 AM (different timezone) → +25 points
- New IP address → +15 points
- First login from new location → +10 points
Total: +50 points → Risk Score: 65

Pure Auto-Reject (threshold 70):
→ Would allow (below threshold)
But if threshold was 60:
→ Would block legitimate user ❌
```

### Hybrid System (Implemented)

**How it works:**
- **Auto-deny:** Only extreme cases (≥90) - clear threats
- **Manual review:** High risk (70-89) - human judgment
- **MFA:** Medium risk (50-69) - additional verification
- **Allow:** Low risk (<50) - normal flow

**Benefits:**
1. ✅ **Lower False Positives**
   - Only auto-deny clear threats
   - Human judgment for ambiguous cases
   - Better user experience

2. ✅ **Adaptability**
   - Admins can approve legitimate cases
   - Learn from reviews
   - Handle edge cases

3. ✅ **Better Security**
   - Clear threats blocked immediately
   - Suspicious cases reviewed
   - Continuous improvement

4. ✅ **Transparency**
   - Users see why review needed
   - Admins see detailed explanations
   - Better decision-making

**Example Success:**
```
User traveling for work:
- Login at 2 AM → +25 points
- New IP → +15 points
- First login from location → +10 points
Total: +50 points → Risk Score: 65

Hybrid System:
→ Risk 65 = MFA Required
→ User provides MFA token
→ ✅ Login successful
→ System learns: This IP + MFA = legitimate
```

---

## 📈 Decision Matrix

| Risk Score | Decision | Action | Reasoning |
|------------|----------|--------|-----------|
| **0-19** | ✅ Allow | Immediate login | Very low risk, normal behavior |
| **20-39** | ✅ Allow | Immediate login | Low risk, standard flow |
| **40-49** | ✅ Allow | Login + Monitor | Slight concerns, but allow |
| **50-69** | 🔒 MFA | Require 2FA token | Medium risk, extra verification |
| **70-89** | 🔍 Review | Queue for admin | High risk, needs human judgment |
| **90-100** | 🚫 Deny | Auto-block | Extreme risk, clear threat |

---

## 🎓 Why This Approach is Superior

### 1. **Balanced Security**
- Blocks clear threats immediately
- Allows legitimate users smoothly
- Reviews ambiguous cases

### 2. **User Experience**
- Low-risk users: No friction
- Medium-risk users: Quick MFA
- High-risk users: Transparent review process

### 3. **Continuous Improvement**
- Admins learn from reviews
- Models improve from logged events
- System adapts to new patterns

### 4. **Transparency**
- Users see why review needed
- Admins see detailed explanations
- Builds trust

### 5. **Scalability**
- Auto-handles 95% of cases
- Manual review for 5% edge cases
- Efficient use of resources

---

## 🔬 Technical Deep Dive

### Model Ensemble Mathematics

**Individual Model Predictions:**
```
P₁ = Logistic Regression probability
P₂ = Random Forest probability
P₃ = Gradient Boosting probability
P₄ = XGBoost probability
```

**Performance-Based Weights:**
```
W₁ = AUC₁ / (AUC₁ + AUC₂ + AUC₃ + AUC₄)
W₂ = AUC₂ / (AUC₁ + AUC₂ + AUC₃ + AUC₄)
W₃ = AUC₃ / (AUC₁ + AUC₂ + AUC₃ + AUC₄)
W₄ = AUC₄ / (AUC₁ + AUC₂ + AUC₃ + AUC₄)
```

**Final Probability:**
```
P_final = (P₁ × W₁) + (P₂ × W₂) + (P₃ × W₃) + (P₄ × W₄)
```

**Risk Score:**
```
Risk Score = P_final × 100
```

### Confidence Calculation

**Model Agreement:**
```
Variance = Var([P₁, P₂, P₃, P₄])
Confidence = 1 - Variance
```

**High Confidence:** All models agree (low variance)  
**Low Confidence:** Models disagree (high variance)

---

## 📊 Real-World Examples

### Example 1: Legitimate User Login

**Scenario:**
- Time: 2:00 PM (business hours)
- IP: 192.168.1.100 (trusted)
- Failures: 0
- Account Age: 1 year
- MFA: Enabled

**Risk Calculation:**
```
ML Models: [0.08, 0.10, 0.09, 0.08] → Average: 0.0875
Risk Score: 8.75/100

Factors:
- Normal Time: 0 points
- No Failures: 0 points
- Trusted IP: 0 points
- Established Account: -5 points
- MFA Enabled: -20 points

Decision: ✅ ALLOW (8.75/100 - LOW RISK)
```

### Example 2: Suspicious Login Attempt

**Scenario:**
- Time: 3:00 AM (early morning)
- IP: 8.8.8.8 (unusual)
- Failures: 5 (multiple attempts)
- Account Age: 1 day
- MFA: Not enabled

**Risk Calculation:**
```
ML Models: [0.88, 0.92, 0.90, 0.89] → Average: 0.8975
Risk Score: 89.75/100

Factors:
- Early Morning: +25 points
- 5 Failures: +50 points
- Unusual IP: +20 points
- New Account: +15 points
- No MFA: +10 points
Total: +120 points (capped)

Decision: 🔍 MANUAL REVIEW (89.75/100 - HIGH RISK)
```

### Example 3: Extreme Threat

**Scenario:**
- Time: 1:00 AM
- IP: 1.2.3.4 (suspicious)
- Failures: 8 (brute force)
- Password: "123456" (if signup)
- Account Age: 0 days

**Risk Calculation:**
```
ML Models: [0.95, 0.97, 0.96, 0.95] → Average: 0.9575
Risk Score: 95.75/100

Factors:
- Early Morning: +25 points
- 8 Failures: +50 points
- Very Weak Password: +40 points
- Suspicious IP: +20 points
- Brand New: +15 points
Total: +150 points (capped at 100)

Decision: 🚫 AUTO-DENY (95.75/100 - CRITICAL RISK)
```

---

## 🎯 Conclusion

### Why Hybrid System is Better

1. **Auto-Deny Extreme Cases (≥90):**
   - Clear threats blocked immediately
   - No delay for obvious attacks
   - Protects system instantly

2. **Manual Review High Risk (70-89):**
   - Human judgment for ambiguous cases
   - Prevents false positives
   - Better user experience

3. **MFA for Medium Risk (50-69):**
   - Additional verification without blocking
   - Balances security and usability
   - Users can proceed with 2FA

4. **Allow Low Risk (<50):**
   - Smooth experience for legitimate users
   - No unnecessary friction
   - High user satisfaction

### Key Advantages

✅ **Lower False Positives:** Human review prevents blocking legitimate users  
✅ **Better Security:** Clear threats blocked immediately  
✅ **User-Friendly:** Transparent process, can appeal  
✅ **Adaptable:** Learns from reviews and improves  
✅ **Scalable:** Auto-handles most cases efficiently  

---

**This hybrid approach provides the best balance between security and user experience, making it superior to pure auto-reject systems.**
