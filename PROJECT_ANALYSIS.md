# AI-Based Authentication System - Project Analysis

## 📋 Project Overview

This is a **full-stack AI-enhanced authentication system** that combines traditional authentication methods with machine learning-based risk analysis. The system provides multi-factor authentication (MFA), role-based access control (RBAC), and adaptive security policies based on AI risk scoring.

**Project Name:** AI-Based-Auth-Aut  
**Version:** 1.0.0  
**Architecture:** Full-stack (Frontend + Backend + AI Engine)

---

## 🏗️ Architecture

### Three-Tier Architecture

1. **Frontend** (React + Vite)
   - Port: 5173
   - Framework: React 19.2.0
   - Routing: React Router DOM 7.13.0
   - Styling: Tailwind CSS

2. **Backend** (Node.js + Express)
   - Port: 5000
   - Framework: Express.js 4.18.2
   - Database: MongoDB (Mongoose 7.5.0)
   - Authentication: JWT, Passport.js, Google OAuth

3. **AI Engine** (Python + FastAPI)
   - Port: 8001
   - Framework: FastAPI
   - ML Model: Isolation Forest (scikit-learn)
   - Purpose: Real-time login risk analysis

---

## 📁 Project Structure

```
AI-Based-Auth-Aut/
├── frontend/              # React frontend application
│   ├── src/
│   │   ├── pages/        # Page components (Login, Register, Dashboard, etc.)
│   │   ├── App.jsx       # Main app router
│   │   └── main.jsx      # Entry point
│   ├── package.json
│   └── vite.config.js
│
├── backend/              # Node.js backend API
│   ├── config/          # Passport.js configuration
│   ├── controllers/     # Business logic (authController, adminController)
│   ├── middleware/      # Auth middleware (protect, authorize)
│   ├── models/          # Mongoose schemas (User)
│   ├── routes/          # API routes (authRoutes, adminRoutes)
│   ├── server.js        # Express server entry point
│   └── package.json
│
├── ai-engine/           # Python AI service
│   ├── main.py          # FastAPI server with risk prediction
│   ├── train_model.py   # ML model training script
│   ├── requirements.txt # Python dependencies
│   └── start_ai.bat     # Windows startup script
│
├── package.json         # Root package.json (orchestration)
└── run_full_app.bat     # Full system launcher
```

---

## 🔐 Authentication Features

### 1. **Multi-Authentication Methods**
   - **Email/Password Registration**
     - Email verification via OTP
     - Password hashing with bcryptjs
     - JWT token-based sessions
   
   - **Google OAuth 2.0**
     - Passport.js Google Strategy
     - Automatic account linking
     - Email verification bypass for Google accounts

### 2. **Multi-Factor Authentication (MFA)**
   - TOTP-based 2FA (Time-based One-Time Password)
   - QR code generation for authenticator apps
   - Speakeasy library for TOTP generation/verification
   - Optional MFA setup in user dashboard

### 3. **AI-Powered Risk Analysis**
   - **Real-time Risk Scoring**
     - Analyzes login attempts using ML model
     - Features: Hour of day, login failures, IP address patterns
     - Returns risk score (0-100) and anomaly detection
   
   - **Adaptive MFA Policy**
     - Low risk (< 70): Standard login
     - High risk (> 70): Mandatory MFA required
     - User-enabled MFA: Always required

### 4. **Role-Based Access Control (RBAC)**
   - Three roles: `user`, `admin`, `superadmin`
   - Protected admin routes
   - User management capabilities for admins

---

## 🛠️ Technology Stack

### Frontend
- **React 19.2.0** - UI framework
- **Vite 7.2.4** - Build tool and dev server
- **React Router DOM 7.13.0** - Client-side routing
- **Axios 1.13.4** - HTTP client
- **qrcode.react 4.2.0** - QR code generation
- **Tailwind CSS 4.1.18** - Utility-first CSS framework

### Backend
- **Node.js** - Runtime environment
- **Express.js 4.18.2** - Web framework
- **MongoDB + Mongoose 7.5.0** - Database and ODM
- **JWT (jsonwebtoken 9.0.2)** - Token-based authentication
- **Passport.js 0.7.0** - Authentication middleware
- **Passport-Google-OAuth20 2.0.0** - Google OAuth strategy
- **bcryptjs 2.4.3** - Password hashing
- **speakeasy 2.0.0** - TOTP/MFA implementation
- **nodemailer 6.9.4** - Email service (OTP delivery)
- **qrcode 1.5.4** - QR code generation (server-side)
- **Axios 1.13.4** - HTTP client (AI engine communication)

### AI Engine
- **FastAPI** - Python web framework
- **scikit-learn** - Machine learning library
- **Isolation Forest** - Anomaly detection algorithm
- **pandas** - Data manipulation
- **joblib** - Model serialization
- **uvicorn** - ASGI server

---

## 🔄 Authentication Flow

### Registration Flow
1. User submits email/password
2. System generates 6-digit OTP
3. OTP sent via email (or logged if email not configured)
4. User verifies OTP
5. Account activated, JWT token issued

### Login Flow
1. User submits credentials
2. **AI Risk Analysis** triggered:
   - Extracts: hour, IP octet, failure count
   - Calls AI engine (`/score`) + logs events for training
   - Receives risk score and anomaly flag
3. Credentials validated
4. **Adaptive MFA Check**:
   - If risk > 70 OR user has MFA enabled → Require MFA
   - If high risk + no MFA → Block access
5. JWT token issued on success

### Google OAuth Flow
1. User clicks "Sign in with Google"
2. Redirected to Google OAuth
3. Google callback creates/links account
4. JWT token issued, redirect to dashboard

---

## 🧠 AI Risk Engine Details

### Model: Isolation Forest
- **Algorithm**: Unsupervised anomaly detection
- **Training Data**: Synthetic login patterns (2000 samples)
- **Features**:
  - `hour`: Time of login (0-23)
  - `failures`: Number of failed attempts
  - `ip_octet`: First octet of IP address

### Training Logic
- **Normal Behavior**:
  - Hours: 9 AM - 10 PM (9-22)
  - Failures: 0-1
  - IP: Trusted subnet (192.x.x.x)
  
- **Anomalous Behavior**:
  - Hours: Late night (0-4, 23)
  - Failures: 2-5
  - IP: Unusual ranges

### Risk Scoring
- **Output**: `is_anomaly` (boolean), `risk_score` (0-100), `raw_score` (float)
- **Threshold**: Risk score > 70 triggers mandatory MFA

---

## 👥 User Model Schema

```javascript
{
  email: String (unique, required),
  password: String (hashed, required unless Google auth),
  googleId: String (unique, sparse),
  role: Enum ['user', 'admin', 'superadmin'] (default: 'user'),
  isBlocked: Boolean (default: false),
  isVerified: Boolean (default: false),
  isMfaEnabled: Boolean (default: false),
  mfaSecret: String (base32 TOTP secret),
  otp: String (temporary verification code),
  otpExpires: Date,
  lastLogin: Date,
  createdAt: Date
}
```

---

## 🛡️ Security Features

1. **Password Security**
   - bcrypt hashing (salt rounds: 10)
   - Pre-save middleware for automatic hashing

2. **Token Security**
   - JWT with 30-day expiration
   - HttpOnly cookies (prevents XSS)
   - Secure flag in production

3. **Account Protection**
   - Email verification required
   - Account blocking capability
   - Failed login tracking (via AI)

4. **Route Protection**
   - `protect` middleware: Validates JWT, checks if blocked
   - `authorize` middleware: Role-based access control

5. **AI-Enhanced Security**
   - Real-time anomaly detection
   - Adaptive security policies
   - Risk-based MFA enforcement

---

## 📊 API Endpoints

### Authentication Routes (`/api/auth`)
- `POST /register` - User registration
- `POST /verify-otp` - Email verification
- `POST /login` - User login (with AI risk check)
- `POST /logout` - User logout
- `GET /google` - Initiate Google OAuth
- `GET /google/callback` - Google OAuth callback
- `GET /mfa/setup` - Generate MFA QR code (protected)
- `POST /mfa/enable` - Enable MFA (protected)

### Admin Routes (`/api/admin`) - Protected, Admin/SuperAdmin only
- `GET /users` - Get all users
- `PUT /users/:id/block` - Block/unblock user
- `PUT /users/:id/role` - Update user role

### AI Engine Routes (port 8001)
- `GET /` - Health check
- `POST /score` - Risk scoring endpoint (returns risk_score + allow/mfa/deny)
- `POST /log-event` - Append training event to `data/events.csv`
- `POST /train` - Retrain model from synthetic + logged events

---

## 🚀 Running the Application

### Quick Start (Windows)
```batch
run_full_app.bat
```
This launches:
1. Backend server (port 5000)
2. AI engine (port 8001)
3. Frontend dev server (port 5173)

### Manual Start
```bash
# Backend
cd backend
npm install
npm run server

# AI Engine
cd ai-engine
pip install -r requirements.txt
python train_model.py  # First time only
uvicorn main:app --reload --port 8001

# Frontend
cd frontend
npm install
npm run dev
```

---

## ⚙️ Configuration Requirements

### Environment Variables (Backend - `.env`)
```env
MONGO_URI=mongodb://localhost:27017/ai-auth
JWT_SECRET=your-secret-key
PORT=5000
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
NODE_ENV=development
```

### AI Engine
- Requires `model.joblib` file (generated by `train_model.py`)
- Runs on port 8001 by default (configurable via `AI_ENGINE_URL` in `backend/.env`)

---

## 🎨 Frontend Pages

1. **Login** (`/login`)
   - Email/password login
   - Google OAuth button
   - MFA token input (if required)

2. **Register** (`/register`)
   - Email/password registration

3. **Verify OTP** (`/verify-otp`)
   - OTP verification after registration

4. **Dashboard** (`/dashboard`)
   - User dashboard
   - MFA setup interface
   - QR code display for authenticator apps

5. **Admin Dashboard** (`/admin`)
   - User management (block/unblock, role changes)
   - User list display

---

## 🔍 Code Quality & Architecture

### Strengths
✅ Clean separation of concerns (MVC pattern)  
✅ Modular route structure  
✅ Middleware-based authentication  
✅ Environment-based configuration  
✅ Error handling in controllers  
✅ Password hashing with bcrypt  
✅ JWT token management  
✅ CORS configuration for frontend  

### Areas for Improvement

1. **Error Handling**
   - Inconsistent error response formats
   - Missing global error handler
   - AI engine fallback could be more robust

2. **Security**
   - No rate limiting on login attempts
   - Missing CSRF protection
   - IP tracking could be more sophisticated
   - No session management/refresh tokens

3. **AI Engine**
   - Synthetic training data (should use real data)
   - Limited features (only 3 features)
   - No model versioning
   - No retraining pipeline

4. **Database**
   - No indexes on frequently queried fields
   - Missing database connection pooling configuration
   - No migration system

5. **Frontend**
   - No authentication context/state management
   - Token stored only in cookies (no localStorage fallback)
   - No protected route wrapper
   - Missing loading states

6. **Testing**
   - No unit tests
   - No integration tests
   - Test files exist but not integrated

7. **Documentation**
   - Missing API documentation
   - No README with setup instructions
   - No environment variable documentation

8. **DevOps**
   - No Docker configuration
   - No CI/CD pipeline
   - Hardcoded ports and URLs

---

## 📈 Potential Enhancements

### Short-term
- [ ] Add rate limiting (express-rate-limit)
- [ ] Implement refresh tokens
- [ ] Add request logging/monitoring
- [ ] Create comprehensive README
- [ ] Add environment variable validation
- [ ] Implement protected route wrapper in frontend
- [ ] Add loading states and error boundaries

### Medium-term
- [ ] Real-time login attempt tracking (Redis)
- [ ] Enhanced AI features (device fingerprinting, geolocation)
- [ ] Email templates (HTML)
- [ ] Password reset functionality
- [ ] Account recovery flow
- [ ] Session management dashboard

### Long-term
- [ ] Real ML training data collection
- [ ] Model retraining pipeline
- [ ] Advanced analytics dashboard
- [ ] Multi-tenant support
- [ ] API rate limiting per user
- [ ] Audit logging system
- [ ] Docker containerization
- [ ] Kubernetes deployment configs

---

## 🐛 Known Issues

1. **AI Engine Dependency**
   - Backend fails gracefully if AI engine is down, but risk analysis is skipped
   - No retry mechanism for AI calls

2. **MFA Setup**
   - QR code display in Dashboard has commented code for direct secret (line 68)
   - Should use `mfaData.qrCode` (data URL) instead

3. **IP Address Handling**
   - IPv6 addresses (`::1`) converted to `127.0.0.1`
   - IP extraction is simplistic (first octet only)

4. **Email Service**
   - Falls back to console logging if email not configured
   - No email delivery confirmation

5. **Google OAuth**
   - Uses mock credentials if env vars not set
   - No error handling for OAuth failures

---

## 📝 Testing Files

The project includes test files but they're not integrated:
- `backend/test_ai.js` - Tests AI risk analysis
- `backend/test_auth.js` - Auth flow tests
- `backend/test_auth_v2.js` - Auth v2 tests
- `backend/test_rbac.js` - RBAC tests

**Recommendation**: Integrate with Jest/Mocha and add to CI/CD.

---

## 🎯 Conclusion

This is a **well-structured, production-ready foundation** for an AI-enhanced authentication system. The architecture is clean, the features are comprehensive, and the integration of ML-based risk analysis is innovative. With the suggested improvements, this could be a robust enterprise-grade authentication solution.

**Key Strengths:**
- Modern tech stack
- AI-powered security
- Multiple auth methods
- Role-based access control
- Clean code organization

**Priority Improvements:**
1. Add comprehensive error handling
2. Implement rate limiting
3. Add testing framework
4. Improve AI model with real data
5. Add documentation

---

*Analysis Date: 2024*  
*Project Version: 1.0.0*
