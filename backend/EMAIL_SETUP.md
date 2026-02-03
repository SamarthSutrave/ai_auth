# Email Configuration Guide

This guide will help you configure email sending for OTP delivery in the AI Auth System.

## Option 1: Gmail (Recommended for Development)

### Step 1: Enable 2-Step Verification
1. Go to your Google Account: https://myaccount.google.com/
2. Click on **Security** in the left sidebar
3. Under "Signing in to Google", click **2-Step Verification**
4. Follow the prompts to enable it

### Step 2: Generate App Password
1. Go back to **Security** settings
2. Under "Signing in to Google", click **App passwords**
3. Select **Mail** as the app
4. Select **Other (Custom name)** as the device
5. Enter "AI Auth System" as the name
6. Click **Generate**
7. Copy the 16-character password (it will look like: `abcd efgh ijkl mnop`)

### Step 3: Update .env File
Add these lines to `backend/.env`:

```env
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-16-character-app-password
EMAIL_SERVICE=gmail
EMAIL_FROM=your-email@gmail.com
```

**Important:** 
- Use your Gmail address for `EMAIL_USER`
- Use the 16-character app password (remove spaces) for `EMAIL_PASS`
- Do NOT use your regular Gmail password

## Option 2: Outlook/Hotmail

### Step 1: Enable App Password
1. Go to https://account.microsoft.com/security
2. Click **Security** → **Advanced security options**
3. Under "App passwords", click **Create a new app password**
4. Name it "AI Auth System" and generate
5. Copy the password

### Step 2: Update .env File
```env
EMAIL_USER=your-email@outlook.com
EMAIL_PASS=your-app-password
EMAIL_SERVICE=hotmail
EMAIL_FROM=your-email@outlook.com
```

## Option 3: Custom SMTP Server

For other email providers (Yahoo, custom domains, etc.):

```env
EMAIL_USER=your-email@example.com
EMAIL_PASS=your-password
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_FROM=your-email@example.com
```

### Common SMTP Settings:

**Yahoo Mail:**
- Host: `smtp.mail.yahoo.com`
- Port: `587` or `465`

**Custom Domain (cPanel/WHM):**
- Host: `mail.yourdomain.com` or `smtp.yourdomain.com`
- Port: `587` (TLS) or `465` (SSL)

## Testing Email Configuration

After updating your `.env` file:

1. **Restart the backend server** (important - environment variables are loaded on startup)
2. Register a new account
3. Check your email inbox (and spam folder) for the OTP

## Troubleshooting

### "Invalid login" error
- Make sure you're using an App Password, not your regular password
- For Gmail: App passwords are required if 2FA is enabled
- Check that EMAIL_USER is your full email address

### "Connection timeout" error
- Check your firewall/antivirus isn't blocking the connection
- Verify EMAIL_HOST and EMAIL_PORT are correct
- Try port 465 with secure: true

### Emails going to spam
- This is normal for automated emails
- Check your spam/junk folder
- Consider using a professional email service for production

## Security Notes

⚠️ **Never commit your `.env` file to version control!**

- The `.env` file contains sensitive credentials
- It's already in `.gitignore` (should be)
- Use environment variables in production deployments

## Production Recommendations

For production, consider using:
- **SendGrid** (free tier: 100 emails/day)
- **Mailgun** (free tier: 5,000 emails/month)
- **AWS SES** (very affordable)
- **Postmark** (great deliverability)

These services provide better deliverability and analytics.
