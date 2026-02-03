const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

module.exports = function (passport) {
    // Only register Google Strategy if credentials are properly configured
    if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && 
        process.env.GOOGLE_CLIENT_ID !== 'MOCK_CLIENT_ID' && 
        process.env.GOOGLE_CLIENT_SECRET !== 'MOCK_SECRET') {
        
        passport.use(new GoogleStrategy({
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: process.env.GOOGLE_CALLBACK_URL || "/api/auth/google/callback"
        },
        async (accessToken, refreshToken, profile, done) => {
            try {
                // Check if user exists
                let user = await User.findOne({ googleId: profile.id });

                if (user) {
                    return done(null, user);
                }

                // Check if user exists by email -> Link Account
                user = await User.findOne({ email: profile.emails[0].value });
                if (user) {
                    user.googleId = profile.id;
                    user.isVerified = true; // Google emails are verified
                    await user.save();
                    return done(null, user);
                }

                // Create new user
                const newUser = {
                    googleId: profile.id,
                    email: profile.emails[0].value,
                    isVerified: true
                };
                user = await User.create(newUser);
                done(null, user);

            } catch (err) {
                console.error(err);
                done(err, null);
            }
        }));
    } else {
        console.log('[WARNING] Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env to enable Google login.');
    }

    passport.serializeUser((user, done) => {
        done(null, user.id);
    });

    passport.deserializeUser(async (id, done) => {
        const user = await User.findById(id);
        done(null, user);
    });
};
