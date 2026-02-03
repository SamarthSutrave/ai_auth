const mongoose = require('mongoose');
const User = require('./models/User');
require('dotenv').config();

const email = 'admin@example.com';
const password = 'adminpassword123';

const createAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
        console.log('MongoDB Connected');

        let user = await User.findOne({ email });

        if (user) {
            user.role = 'admin';
            user.password = password; // Reset password to be sure (hashing handled by pre-save)
            await user.save();
            console.log('User updated to Admin');
        } else {
            user = await User.create({
                email,
                password,
                role: 'admin',
                isVerified: true
            });
            console.log('Admin User Created');
        }
        process.exit();
    } catch (error) {
        console.error(error);
        process.exit(1);
    }
};

createAdmin();
