# 🚀 All Features - Complete Guide

## Complete Feature List & Usage Instructions

This document lists **ALL features** in the AI-Enhanced Authentication System and provides detailed instructions on how to use and run each one.

---

## 📋 Table of Contents

1. [AI/ML Features](#aiml-features)
2. [Risk Scoring & Explanation](#risk-scoring--explanation)
3. [Hybrid Decision System](#hybrid-decision-system)
4. [Device Fingerprinting](#device-fingerprinting)
5. [Audit Logging](#audit-logging)
6. [Security Events](#security-events)
7. [Admin Analytics Dashboard](#admin-analytics-dashboard)
8. [User Risk Profiles](#user-risk-profiles)
9. [Pending Review Queue](#pending-review-queue)
10. [Advanced Authentication](#advanced-authentication)

---

## 🤖 AI/ML Features

### Feature: Ensemble ML Models

**What it is:**
- 4 different machine learning models working together
- Logistic Regression, Random Forest, Gradient Boosting, XGBoost
- Weighted combination for best accuracy

**How to Use:**

1. **Train the Models:**
```bash
cd ai-engine
python train_ensemble.py
```

**Expected Output:**
```
Training Advanced ML Ensemble System
[1/5] Generating synthetic training data...
[2/5] Loading logged events...
[3/5] Total training samples: 12000
[4/5] Training set: 9600, Test set: 2400
[5/5] Training individual models...
  → Training Logistic Regression...
     AUC: 0.8234
  → Training Random Forest...
     AUC: 0.8567
  → Training Gradient Boosting...
     AUC: 0.8512
  → Training XGBoost...
     AUC: 0.8634
Ensemble AUC: 0.8721
```

2. **Check Model Status:**
```bash
# Via API
curl http://127.0.0.1:8001/
```

**Response:**
```json
{
  "message": "AI Risk Engine Running",
  "models_loaded": {
    "single": true,
    "ensemble": true
  },
  "version": "ensemble-123456"
}
```

3. **Retrain Models (with new data):**
```bash
curl -X POST http://127.0.0.1:8001/train
```

---

## 📊 Risk Scoring & Explanation

### Feature: Detailed Risk Score Explanations

**What it is:**
- Every risk score includes a detailed breakdown
- Shows which factors contributed and why
- Provides security recommendations

**How to Use:**

1. **View Risk Explanation in Admin Dashboard:**
   - Login as admin
   - Go to `/admin/advanced`
   - Click "Risk Profile" on any user
   - See detailed explanation

2. **View Risk Explanation via API:**
```bash
curl -X POST http://127.0.0.1:8001/score \
  -H "Content-Type: application/json" \
  -d '{
    "event_type": "login",
    "hour": 3,
    "day_of_week": 1,
    "ip_octet": 8,
    "failures": 5,
    "password_strength": 20,
    "ua_length": 200,
    "is_mobile": 0,
    "account_age_days": 0,
    "mfa_enabled": 0
  }'
```

**Response includes:**
```json
{
  "risk_score": 89.5,
  "decision": "review",
  "reasons": ["unusual_login_time", "many_recent_failures", "weak_password"],
  "explanation": {
    "risk_score": 89.5,
    "risk_level": "high",
    "factors": [
      {
        "name": "Multiple Failed Attempts",
        "value": 5,
        "contribution": 50.0,
        "description": "5 consecutive failed login attempts detected...",
        "severity": "critical"
      },
      {
        "name": "Unusual Login Time",
        "value": 3,
        "contribution": 25.0,
        "description": "Login attempted at 3:00 (early morning hours)...",
        "severity": "high"
      }
    ],
    "top_contributors": [...],
    "recommendations": [
      "CRITICAL: Immediate manual review required",
      "Consider temporary account lockout"
    ],
    "explanation": "Risk Score: 89.5/100 (HIGH RISK)..."
  },
  "model_version": "ensemble-123456",
  "confidence": 0.92
}
```

3. **View Risk Explanation in User Dashboard:**
   - After login, check your profile
   - See your last risk score and explanation
   - Understand why certain actions were taken

---

## 🔄 Hybrid Decision System

### Feature: Smart Decision Making (Auto-Deny + Manual Review)

**What it is:**
- Auto-deny only extreme threats (≥90)
- Manual review for high-risk (70-89)
- MFA for medium-risk (50-69)
- Auto-allow for low-risk (<50)

**How to Use:**

1. **Test Auto-Deny (Extreme Risk):**
```bash
# Register with very weak password at suspicious time
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "123"
  }'
```

**Expected Response:**
```json
{
  "message": "Signup blocked due to extreme risk...",
  "risk": {
    "risk_score": 95.2,
    "decision": "deny",
    "reasons": ["weak_password", "unusual_ip_range"],
    "explanation": {...}
  }
}
```

2. **Test Manual Review (High Risk):**
```bash
# Login with multiple failures
# After 3+ failed attempts, next login will require review
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "wrongpassword"
  }'
# Repeat 3 times, then use correct password
```

**Expected Response:**
```json
{
  "message": "Login requires manual review...",
  "risk": {...},
  "explanation": {...},
  "reviewRequired": true
}
```

3. **Test MFA Requirement (Medium Risk):**
```bash
# Login from unusual location/time
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "correctpassword"
  }'
```

**Expected Response:**
```json
{
  "message": "MFA Required",
  "mfaRequired": true,
  "risk": {...},
  "explanation": {...}
}
```

4. **Test Auto-Allow (Low Risk):**
```bash
# Normal login during business hours
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "correctpassword"
  }'
```

**Expected Response:**
```json
{
  "message": "Logged in",
  "token": "jwt_token_here",
  "user": {
    "lastRiskScore": 12.5,
    "lastRiskDecision": "allow",
    "riskExplanation": {...}
  }
}
```

---

## 📱 Device Fingerprinting

### Feature: Unique Device Identification

**What it is:**
- Tracks and identifies devices
- Browser/OS detection
- Trust status management
- IP address history per device

**How to Use:**

1. **View Device Fingerprints (Admin):**
   - Login as admin
   - Go to `/admin/advanced`
   - Click "Risk Profile" on a user
   - Scroll to "Devices" section
   - See all devices associated with user

2. **View Device Info via API:**
```bash
curl http://localhost:5000/api/admin/users/{userId}/risk-profile \
  -H "Cookie: token=your_admin_token"
```

**Response includes:**
```json
{
  "devices": [
    {
      "id": "...",
      "deviceName": "Windows 10 - Chrome",
      "browser": "Chrome",
      "os": "Windows",
      "isTrusted": true,
      "isMobile": false,
      "firstSeen": "2024-01-15T10:00:00Z",
      "lastSeen": "2024-01-20T14:30:00Z",
      "loginCount": 25,
      "ipAddresses": [
        {
          "ip": "192.168.1.100",
          "firstSeen": "2024-01-15T10:00:00Z",
          "lastSeen": "2024-01-20T14:30:00Z",
          "count": 25
        }
      ]
    }
  ]
}
```

3. **How It Works Automatically:**
   - Every login automatically creates/updates device fingerprint
   - System tracks browser, OS, platform
   - Stores IP addresses per device
   - Updates last seen timestamp

**No manual action needed** - it works automatically on every login!

---

## 📝 Audit Logging

### Feature: Complete Event Tracking

**What it is:**
- Logs every authentication event
- Stores risk scores and decisions
- Tracks IP addresses and user agents
- Complete audit trail

**How to Use:**

1. **View Audit Logs (Admin):**
   - Login as admin
   - Go to `/admin/advanced`
   - Click "Risk Profile" on a user
   - See "Audit Logs" section

2. **Query Audit Logs via API:**
```bash
# Get all audit logs for a user
curl http://localhost:5000/api/admin/users/{userId}/risk-profile \
  -H "Cookie: token=your_admin_token"
```

**Response includes:**
```json
{
  "auditLogs": [
    {
      "eventType": "login",
      "email": "user@example.com",
      "ipAddress": "192.168.1.100",
      "userAgent": "Mozilla/5.0...",
      "riskScore": 15.3,
      "riskDecision": "allow",
      "riskReasons": [],
      "riskExplanation": {...},
      "success": true,
      "createdAt": "2024-01-20T14:30:00Z"
    }
  ]
}
```

3. **What Gets Logged Automatically:**
   - ✅ Every login attempt (success/failure)
   - ✅ Every signup attempt
   - ✅ Every logout
   - ✅ Password changes
   - ✅ MFA enable/disable
   - ✅ Account blocking/unblocking
   - ✅ Role changes
   - ✅ Admin actions

**No manual action needed** - automatic logging!

---

## 🚨 Security Events

### Feature: Security Incident Tracking

**What it is:**
- Tracks security incidents automatically
- Severity levels (low/medium/high/critical)
- Resolution tracking
- Admin assignment

**How to Use:**

1. **View Security Events (Admin):**
   - Login as admin
   - Go to `/admin/advanced`
   - Click "Security Events" tab
   - See all unresolved events

2. **Filter Security Events:**
```bash
# Get only critical events
curl "http://localhost:5000/api/admin/security-events?severity=critical&resolved=false" \
  -H "Cookie: token=your_admin_token"
```

**Response:**
```json
[
  {
    "severity": "critical",
    "eventType": "brute_force",
    "email": "user@example.com",
    "ipAddress": "8.8.8.8",
    "description": "High risk login attempt detected. Risk factors: many_recent_failures...",
    "riskScore": 89.5,
    "actionTaken": "admin_notified",
    "resolved": false,
    "createdAt": "2024-01-20T14:30:00Z"
  }
]
```

3. **Resolve Security Event:**
   - In admin dashboard, click "Resolve" on any event
   - Or via API:
```bash
curl -X PUT http://localhost:5000/api/admin/security-events/{eventId}/resolve \
  -H "Cookie: token=your_admin_token"
```

4. **When Events Are Created:**
   - Automatically created when:
     - Risk score ≥ 70
     - Decision is "deny" or "review"
     - Multiple failed attempts detected
     - Suspicious IP detected
     - Unusual activity patterns

**No manual action needed** - automatic event creation!

---

## 📊 Admin Analytics Dashboard

### Feature: Comprehensive Security Analytics

**What it is:**
- Real-time security metrics
- Risk distribution charts
- Login pattern analysis
- Top risk factors
- IP address analysis

**How to Use:**

1. **Access Analytics Dashboard:**
   - Login as admin
   - Go to `/admin/advanced`
   - Click "Security Analytics" tab

2. **View Analytics via API:**
```bash
curl http://localhost:5000/api/admin/analytics \
  -H "Cookie: token=your_admin_token"
```

**Response includes:**
```json
{
  "overview": {
    "totalLogins": 1250,
    "failedLogins": 45,
    "logins24h": 120,
    "logins7d": 850,
    "successRate": "96.5"
  },
  "riskDistribution": [
    {"level": "low", "count": 800, "avgRisk": "15.2"},
    {"level": "medium", "count": 300, "avgRisk": "55.8"},
    {"level": "high", "count": 120, "avgRisk": "78.5"},
    {"level": "critical", "count": 30, "avgRisk": "92.3"}
  ],
  "decisionBreakdown": [
    {"decision": "allow", "count": 1000},
    {"decision": "mfa", "count": 200},
    {"decision": "review", "count": 40},
    {"decision": "deny", "count": 10}
  ],
  "topRiskFactors": [
    {"factor": "many_recent_failures", "occurrences": 150},
    {"factor": "unusual_login_time", "occurrences": 120},
    {"factor": "unusual_ip_range", "occurrences": 80}
  ],
  "hourlyPattern": [
    {"hour": 0, "logins": 5, "avgRisk": "45.2"},
    {"hour": 9, "logins": 120, "avgRisk": "12.5"},
    {"hour": 14, "logins": 150, "avgRisk": "10.8"}
  ],
  "topIPs": [
    {
      "ipAddress": "192.168.1.100",
      "loginAttempts": 250,
      "avgRisk": "15.3",
      "uniqueUsers": 1
    }
  ],
  "deviceStats": {
    "totalDevices": 150,
    "trustedDevices": 120,
    "mobileDevices": 45
  }
}
```

3. **What You Can See:**
   - ✅ Total logins and success rate
   - ✅ Risk score distribution (pie chart)
   - ✅ Decision breakdown (bar chart)
   - ✅ Top risk factors (list)
   - ✅ Hourly login patterns (line chart)
   - ✅ Top IP addresses (table)
   - ✅ Device statistics

**All data updates in real-time!**

---

## 👤 User Risk Profiles

### Feature: Detailed User Risk Analysis

**What it is:**
- Complete risk history for each user
- Device fingerprint list
- Login history
- Security events
- Risk explanations

**How to Use:**

1. **View User Risk Profile (Admin):**
   - Login as admin
   - Go to `/admin/advanced`
   - Click "Users" tab
   - Click "Risk Profile" button on any user
   - Or click "View Details" on risk score

2. **View via API:**
```bash
curl http://localhost:5000/api/admin/users/{userId}/risk-profile \
  -H "Cookie: token=your_admin_token"
```

**Response includes:**
```json
{
  "user": {
    "id": "...",
    "email": "user@example.com",
    "lastRiskScore": 15.3,
    "lastRiskDecision": "allow",
    "lastRiskReasons": [],
    "riskExplanation": {
      "risk_score": 15.3,
      "risk_level": "low",
      "factors": [...],
      "recommendations": [...]
    },
    "suspiciousActivityCount": 0,
    "loginHistory": [
      {
        "ipAddress": "192.168.1.100",
        "userAgent": "Mozilla/5.0...",
        "riskScore": 15.3,
        "riskDecision": "allow",
        "timestamp": "2024-01-20T14:30:00Z",
        "success": true
      }
    ]
  },
  "auditLogs": [...],
  "securityEvents": [...],
  "devices": [...]
}
```

3. **What You Can See:**
   - ✅ Current risk score and decision
   - ✅ Detailed risk explanation
   - ✅ Last 20 login attempts
   - ✅ All associated devices
   - ✅ Security events history
   - ✅ Complete audit trail

---

## 🔍 Pending Review Queue

### Feature: Manual Review Management

**What it is:**
- Queue of high-risk requests (70-89 score)
- Admin can approve or reject
- Detailed risk explanations
- Complete context

**How to Use:**

1. **View Pending Reviews (Admin):**
   - Login as admin
   - Go to `/admin/advanced`
   - Click "Pending Reviews" tab
   - See all pending review requests

2. **View via API:**
```bash
curl http://localhost:5000/api/admin/reviews/pending \
  -H "Cookie: token=your_admin_token"
```

**Response:**
```json
[
  {
    "_id": "...",
    "eventType": "login",
    "email": "user@example.com",
    "ipAddress": "8.8.8.8",
    "riskScore": 85.3,
    "riskDecision": "review",
    "riskReasons": ["unusual_login_time", "many_recent_failures"],
    "riskExplanation": {
      "risk_score": 85.3,
      "risk_level": "high",
      "factors": [...],
      "recommendations": [
        "CRITICAL: Immediate manual review required"
      ]
    },
    "success": false,
    "createdAt": "2024-01-20T14:30:00Z"
  }
]
```

3. **Approve a Review:**
   - In admin dashboard, click "Approve" button
   - Or via API:
```bash
curl -X POST http://localhost:5000/api/admin/reviews/{reviewId} \
  -H "Content-Type: application/json" \
  -H "Cookie: token=your_admin_token" \
  -d '{"action": "approve"}'
```

4. **Reject a Review:**
   - In admin dashboard, click "Reject" button
   - Or via API:
```bash
curl -X POST http://localhost:5000/api/admin/reviews/{reviewId} \
  -H "Content-Type: application/json" \
  -H "Cookie: token=your_admin_token" \
  -d '{"action": "reject"}'
```

5. **What Happens:**
   - **Approve:** Creates new audit log with "allow" decision, user can login
   - **Reject:** Marks review as rejected, user remains blocked

---

## 🔐 Advanced Authentication

### Feature: Enhanced Login/Signup with AI Analysis

**What it is:**
- Real-time risk analysis on every login/signup
- Adaptive MFA based on risk
- Password strength validation
- Failure tracking

**How to Use:**

1. **Register with Risk Analysis:**
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newuser@example.com",
    "password": "StrongPass123!"
  }'
```

**Response includes:**
```json
{
  "message": "User registered. Check your email for OTP.",
  "userId": "...",
  "passwordStrength": 85,
  "risk": {
    "risk_score": 12.5,
    "decision": "allow",
    "reasons": [],
    "explanation": {...}
  }
}
```

2. **Login with Risk Analysis:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

**Possible Responses:**

**Low Risk (Allow):**
```json
{
  "message": "Logged in",
  "token": "jwt_token",
  "user": {
    "lastRiskScore": 12.5,
    "lastRiskDecision": "allow",
    "riskExplanation": {...}
  }
}
```

**Medium Risk (MFA Required):**
```json
{
  "message": "MFA Required",
  "mfaRequired": true,
  "risk": {...},
  "explanation": {...}
}
```

**High Risk (Review Required):**
```json
{
  "message": "Login requires manual review...",
  "risk": {...},
  "explanation": {...},
  "reviewRequired": true
}
```

**Critical Risk (Auto-Deny):**
```json
{
  "message": "Login blocked due to extreme risk...",
  "risk": {...},
  "explanation": {...}
}
```

3. **Complete Login with MFA:**
```bash
# Step 1: Login (gets MFA requirement)
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'

# Step 2: Provide MFA token
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "mfaToken": "123456"
  }'
```

---

## 🚀 Quick Start Guide

### 1. Start All Services

**Windows:**
```bash
.\run_full_app.bat
```

**Manual (3 terminals):**
```bash
# Terminal 1: Backend
cd backend
npm run server

# Terminal 2: AI Engine
cd ai-engine
uvicorn main:app --reload --port 8001

# Terminal 3: Frontend
cd frontend
npm run dev
```

### 2. Train ML Models (First Time)

```bash
cd ai-engine
python train_ensemble.py
```

### 3. Create Admin Account

```bash
cd backend
node create_admin.js
```

**Default Admin:**
- Email: `admin@example.com`
- Password: `adminpassword123`

### 4. Access Points

- **Frontend:** http://localhost:5173
- **Admin Dashboard:** http://localhost:5173/admin
- **Advanced Admin:** http://localhost:5173/admin/advanced
- **Backend API:** http://localhost:5000
- **AI Engine:** http://localhost:8001

---

## 📖 Feature Usage Examples

### Example 1: View Risk Explanation

1. Login as admin
2. Go to `/admin/advanced`
3. Click "Users" tab
4. Find a user with risk score
5. Click "View Details" or "Risk Profile"
6. See detailed explanation with factors

### Example 2: Review Pending Request

1. Login as admin
2. Go to `/admin/advanced`
3. Click "Pending Reviews" tab
4. See high-risk login attempts
5. Click "Approve" or "Reject"
6. System processes decision

### Example 3: View Security Analytics

1. Login as admin
2. Go to `/admin/advanced`
3. Click "Security Analytics" tab
4. See:
   - Total logins and success rate
   - Risk distribution chart
   - Decision breakdown
   - Top risk factors
   - Hourly patterns
   - Top IPs

### Example 4: Check User Risk Profile

1. Login as admin
2. Go to `/admin/advanced`
3. Click "Users" tab
4. Click "Risk Profile" on any user
5. See:
   - Current risk score
   - Risk explanation
   - Login history
   - Devices
   - Security events
   - Audit logs

### Example 5: Test Risk Scoring

1. Try to register with weak password:
   ```bash
   curl -X POST http://localhost:5000/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{"email": "test@example.com", "password": "123"}'
   ```
2. See auto-deny response with explanation

3. Try to login with multiple failures:
   ```bash
   # Fail 3+ times
   curl -X POST http://localhost:5000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email": "user@example.com", "password": "wrong"}'
   ```
4. See review required response

---

## 🔧 API Endpoints Reference

### Authentication
- `POST /api/auth/register` - Register with risk analysis
- `POST /api/auth/login` - Login with risk analysis
- `POST /api/auth/logout` - Logout
- `POST /api/auth/verify-email` - Verify OTP
- `GET /api/auth/me` - Get current user

### Admin
- `GET /api/admin/users` - List all users
- `PUT /api/admin/users/:id/block` - Block/unblock user
- `PUT /api/admin/users/:id/role` - Change user role
- `GET /api/admin/analytics` - Get security analytics
- `GET /api/admin/reviews/pending` - Get pending reviews
- `POST /api/admin/reviews/:reviewId` - Approve/reject review
- `GET /api/admin/security-events` - Get security events
- `PUT /api/admin/security-events/:id/resolve` - Resolve event
- `GET /api/admin/users/:userId/risk-profile` - Get user risk profile

### AI Engine
- `POST /score` - Score risk with explanation
- `POST /log-event` - Log event for training
- `POST /train` - Retrain models
- `POST /reload-model` - Reload models
- `GET /` - Check engine status

---

## 🎯 Testing Features

### Test Auto-Deny
```bash
# Register with very weak password
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "123"}'
```

### Test Manual Review
```bash
# Login with wrong password 3+ times, then correct password
# Will trigger review requirement
```

### Test MFA Requirement
```bash
# Login from unusual location/time
# Will trigger MFA requirement
```

### Test Risk Explanation
```bash
# Any login/signup returns risk explanation
# Check response.explanation field
```

---

## 📚 Additional Resources

- **README.md** - Quick start guide
- **PROJECT_DOCUMENTATION.md** - Complete technical docs
- **RISK_SCORING_EXPLAINED.md** - How risk scores work
- **COMPREHENSIVE_FEATURES.md** - Full feature list
- **IMPLEMENTATION_SUMMARY.md** - What was implemented

---

## ✅ Feature Checklist

- ✅ Ensemble ML Models (4 models)
- ✅ Risk Score Explanations (detailed breakdowns)
- ✅ Hybrid Decision System (auto-deny + review)
- ✅ Device Fingerprinting (automatic)
- ✅ Audit Logging (all events)
- ✅ Security Events (automatic tracking)
- ✅ Admin Analytics Dashboard (comprehensive)
- ✅ User Risk Profiles (detailed)
- ✅ Pending Review Queue (manual approval)
- ✅ Advanced Authentication (risk-based)

**All features are fully functional and ready to use!**

---

**Last Updated:** 2024
**Version:** 1.0.0
**Status:** Production Ready
