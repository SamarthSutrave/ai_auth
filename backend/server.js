require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const passport = require('passport');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('./models/User');

// Passport Config
require('./config/passport')(passport);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(cors({
    origin: 'http://localhost:5173',
    credentials: true
}));
app.use(passport.initialize());

// Trust proxy to get real IP address
app.set('trust proxy', 1);

let memoryMongo = null;

async function connectMongo() {
    const options = { useNewUrlParser: true, useUnifiedTopology: true };
    const configuredUri = process.env.MONGO_URI;

    if (configuredUri) {
        try {
            await mongoose.connect(configuredUri, options);
            console.log('MongoDB Connected');
            return;
        } catch (err) {
            console.error('MongoDB Connection Error (configured MONGO_URI):', err.message);
            console.log('Falling back to in-memory MongoDB for development...');
        }
    } else {
        console.log('MONGO_URI not set. Using in-memory MongoDB for development...');
    }

    memoryMongo = await MongoMemoryServer.create({
        instance: { dbName: 'ai-auth' }
    });
    const memUri = memoryMongo.getUri();
    await mongoose.connect(memUri, options);
    console.log(`In-memory MongoDB Connected (${memUri})`);
}

async function ensureDefaultAdmin() {
    // Dev convenience only
    if (process.env.NODE_ENV === 'production') return;

    const email = process.env.ADMIN_EMAIL || 'admin@example.com';
    const password = process.env.ADMIN_PASSWORD || 'adminpassword123';

    let user = await User.findOne({ email });
    if (user) {
        user.role = 'admin';
        user.isVerified = true;
        user.password = password; // Will be hashed by pre-save hook
        await user.save();
        console.log(`Default admin ensured (updated): ${email}`);
        return;
    }

    await User.create({
        email,
        password,
        role: 'admin',
        isVerified: true
    });
    console.log(`Default admin ensured (created): ${email}`);
}

// Routes
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

app.get('/', (req, res) => {
    res.send('API is running...');
});

async function start() {
    await connectMongo();
    await ensureDefaultAdmin();

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

start().catch((err) => {
    console.error('Fatal startup error:', err);
    process.exit(1);
});

process.on('SIGINT', async () => {
    try {
        await mongoose.disconnect();
        if (memoryMongo) await memoryMongo.stop();
    } catch (e) {
        // ignore
    } finally {
        process.exit(0);
    }
});
