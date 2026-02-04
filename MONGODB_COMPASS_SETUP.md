# MongoDB Compass Setup Guide

This guide will help you set up and connect to your MongoDB database using MongoDB Compass.

## Step 0: Choose Your MongoDB Setup

You have two options:

### Option 1: MongoDB Atlas (Cloud - Recommended for Beginners)
- ✅ No installation required
- ✅ Free tier available (512MB storage)
- ✅ Easy setup
- ✅ Accessible from anywhere

### Option 2: Local MongoDB Installation
- ✅ Full control
- ✅ No internet required
- ⚠️ Requires installation

---

## Option 1: MongoDB Atlas Setup (Cloud)

### Step 1.1: Create MongoDB Atlas Account
1. Go to: https://www.mongodb.com/cloud/atlas/register
2. Sign up for a free account
3. Create a free cluster (M0 Sandbox)

### Step 1.2: Get Connection String
1. Click **Connect** on your cluster
2. Choose **Connect your application**
3. Copy the connection string (looks like: `mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/`)
4. Replace `<password>` with your database password
5. Add database name at the end: `/ai-auth?retryWrites=true&w=majority`

### Step 1.3: Configure Network Access
1. In Atlas dashboard, go to **Network Access**
2. Click **Add IP Address**
3. Click **Allow Access from Anywhere** (for development) or add your IP

### Step 1.4: Update .env File
Create `backend/.env` file with:
```env
MONGO_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/ai-auth?retryWrites=true&w=majority
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
PORT=5000
NODE_ENV=development
```

### Step 1.5: Connect with MongoDB Compass
1. Download MongoDB Compass: https://www.mongodb.com/try/download/compass
2. Paste your Atlas connection string
3. Click **Connect**

---

## Option 2: Local MongoDB Setup

### Step 2.1: Install MongoDB Community Server
1. Download MongoDB Community Server: https://www.mongodb.com/try/download/community
2. Run the installer
3. Choose **Complete** installation
4. **Important:** Check "Install MongoDB as a Service" and "Install MongoDB Compass"
5. Complete the installation

### Step 2.2: Verify MongoDB is Running
1. Open **Services** (Win+R → `services.msc`)
2. Look for **MongoDB** service
3. Make sure it's **Running**

Or check in PowerShell:
```powershell
Get-Service MongoDB
```

### Step 2.3: Install MongoDB Compass (if not installed)
1. Download from: https://www.mongodb.com/try/download/compass
2. Install the application

### Step 2.4: Connect to Local MongoDB

**Using Connection String:**
1. Open MongoDB Compass
2. In the connection string field, enter:
   ```
   mongodb://localhost:27017
   ```
3. Click **Connect**

**Or Manual Connection:**
1. Open MongoDB Compass
2. Click **Fill in connection fields individually**
3. Enter:
   - **Hostname:** `localhost`
   - **Port:** `27017`
   - **Authentication:** None (for local development)
4. Click **Connect**

### Step 2.5: Create .env File
Create `backend/.env` file with:
```env
MONGO_URI=mongodb://localhost:27017/ai-auth
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
PORT=5000
NODE_ENV=development
```

## Step 3: Create the Database

1. After connecting, click **Create Database** button (or use the "+" icon)
2. Enter:
   - **Database Name:** `ai-auth`
   - **Collection Name:** `users` (this will be created automatically when your app runs)
3. Click **Create Database**

**Note:** The `users` collection will be automatically created by Mongoose when your application runs, so you don't need to manually create it. However, creating the database first ensures it exists.

## Step 4: Verify Your Connection String

Make sure your `.env` file in the `backend` folder contains:

```env
MONGO_URI=mongodb://localhost:27017/ai-auth
```

If you're using MongoDB with authentication:
```env
MONGO_URI=mongodb://username:password@localhost:27017/ai-auth
```

## Step 5: Test the Connection

1. Start your backend server:
   ```powershell
   cd backend
   npm run server
   ```

2. You should see: `MongoDB Connected` in the console

3. In MongoDB Compass, refresh the database view - you should see the `users` collection appear

## Database Schema

Your `users` collection will have the following structure:

```javascript
{
  email: String (unique, required),
  password: String (hashed),
  googleId: String (optional, for OAuth),
  role: String (enum: 'user', 'admin', 'superadmin', default: 'user'),
  isBlocked: Boolean (default: false),
  isVerified: Boolean (default: false),
  isMfaEnabled: Boolean (default: false),
  mfaSecret: String (optional),
  otp: String (optional),
  otpExpires: Date (optional),
  lastLogin: Date (optional),
  createdAt: Date (default: Date.now)
}
```

## Creating an Admin User

After setting up the database, you can create an admin user by running:

```powershell
cd backend
node create_admin.js
```

This will create an admin user with:
- **Email:** admin@example.com
- **Password:** adminpassword123
- **Role:** admin

## Troubleshooting

### Connection Refused Error
- Make sure MongoDB server is running
- Check if MongoDB is running on port 27017
- On Windows, check Services to ensure MongoDB service is running

### Database Not Found
- The database will be created automatically when your app connects
- You can also create it manually in Compass as described above

### Authentication Failed
- If you set up MongoDB with authentication, make sure your username and password are correct in the connection string
- For local development, you can run MongoDB without authentication

## Next Steps

1. ✅ Database is set up
2. ✅ Backend can connect to MongoDB
3. ✅ Start creating users through your application
4. ✅ Use MongoDB Compass to view and manage your data

---

**Quick Reference:**
- **Connection String:** `mongodb://localhost:27017`
- **Database Name:** `ai-auth`
- **Collection Name:** `users` (auto-created)
- **Default Port:** `27017`
