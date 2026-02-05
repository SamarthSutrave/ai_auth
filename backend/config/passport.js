const User = require('../models/User');

module.exports = function (passport) {
    // Google OAuth removed. Keep serialize/deserialize for session compatibility.
    passport.serializeUser((user, done) => {
        done(null, user.id);
    });

    passport.deserializeUser(async (id, done) => {
        const user = await User.findById(id);
        done(null, user);
    });
};
