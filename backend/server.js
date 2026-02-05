const path = require('path');
require('dotenv').config();
// Also attempt to load root-level .env (when running from repo root)
try {
    const rootEnv = path.resolve(__dirname, '..', '.env');
    require('dotenv').config({ path: rootEnv });
} catch (e) {
    // ignore if not present
}

// Normalize alternative env var names for Google OAuth so either
// `GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET` or `GOOGLE_AUTH_ID/GOOGLE_AUTH_SECRET`
// in a root .env will enable the feature without changing other code.
if (!process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_AUTH_ID) {
    process.env.GOOGLE_CLIENT_ID = process.env.GOOGLE_AUTH_ID;
}
if (!process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_AUTH_SECRET) {
    process.env.GOOGLE_CLIENT_SECRET = process.env.GOOGLE_AUTH_SECRET;
}
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const passport = require('passport');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('./models/User');

// Passport Config
require('./config/passport')(passport);

const app = express();
const PORT = process.env.PORT || 5000;
const logger = require('./utils/logger');
const requestId = require('./middleware/requestId');
const errorHandler = require('./middleware/errorHandler');

// Middleware
app.use(express.json());
app.use(cookieParser());
// Security middlewares
app.use(helmet());
app.use(mongoSanitize());
app.use(cors({
    origin: 'http://localhost:5173',
    credentials: true
}));
app.use(passport.initialize());

// Attach request id for correlation & structured logging
app.use(requestId);

// Basic health endpoints
app.get('/health', (req, res) => res.status(200).json({ status: 'ok', requestId: req.requestId }));
app.get('/ready', (req, res) => res.status(200).json({ ready: true, requestId: req.requestId }));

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
        // If a user already exists with the admin email, do not silently overwrite their role/password.
        console.log(`Default admin already exists as a regular user: ${email}. To promote, update the account manually.`);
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

    app.use(errorHandler);

    app.listen(PORT, () => {
        logger.info(`Server running on port ${PORT}`);
    });
}

start().catch((err) => {
    logger.error('Fatal startup error', null, { originalError: err.message, stack: err.stack });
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
