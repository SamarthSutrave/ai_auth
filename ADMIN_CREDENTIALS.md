# Admin Account Credentials

## Default Admin Account

**Email:** `admin@example.com`  
**Password:** `adminpassword123`  
**Role:** `admin`

## How to Create Admin Account

Run this command from the `backend` directory:

```bash
node create_admin.js
```

This will:
- Create an admin user if it doesn't exist
- Update existing user to admin role if email already exists
- Set the password to `adminpassword123`
- Mark the account as verified (no OTP needed)

## Security Recommendations

⚠️ **IMPORTANT:** Change the admin password after first login!

1. Login with the default credentials
2. Go to Dashboard
3. Change your password (if password change feature is implemented)
4. Or update the password directly in the database

## Access Admin Dashboard

After logging in with admin credentials, you can access:
- **Admin Dashboard:** http://localhost:5173/admin
- **User Management:** View all users, block/unblock, change roles

## Creating Additional Admins

To create more admin accounts, you can:

1. **Register normally** - Create a regular account
2. **Update via script** - Modify `create_admin.js` with new email/password
3. **Update via database** - Directly update user role in MongoDB

## Admin Features

- View all users
- Block/Unblock users
- Change user roles (user, admin, superadmin)
- Access admin-only routes
