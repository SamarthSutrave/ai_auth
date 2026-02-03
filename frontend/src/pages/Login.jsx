import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [mfaToken, setMfaToken] = useState('');
    const [showMfaInput, setShowMfaInput] = useState(false);
    const [message, setMessage] = useState('');
    const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        // Check if Google OAuth is enabled
        axios.get('http://localhost:5000/api/auth/google/status')
            .then(res => setGoogleOAuthEnabled(res.data.enabled))
            .catch(() => setGoogleOAuthEnabled(false));
    }, []);

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            // Use withCredentials to ensure cookies (Verify Token) are sent if needed, 
            // but 'login' endpoint checks DB state usually. 
            // Important: The backend sets a cookie on success.
            const res = await axios.post('http://localhost:5000/api/auth/login', {
                email,
                password,
                mfaToken: showMfaInput ? mfaToken : undefined
            }, { withCredentials: true });

            // Check if MFA is required
            if (res.data.message === 'MFA Required' || res.data.mfaRequired) {
                setShowMfaInput(true);
                setMessage('Please enter your 2FA Code');
                return;
            }

            setMessage('Login successful!');
            navigate('/dashboard');
        } catch (error) {
            setMessage(error.response?.data?.message || 'Login failed');
        }
    };

    const handleGoogleLogin = () => {
        if (!googleOAuthEnabled) {
            setMessage('Google OAuth is not configured. Please use email/password login.');
            return;
        }
        // Redirect browser to backend Google Auth endpoint
        window.location.href = 'http://localhost:5000/api/auth/google';
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-100">
            <div className="w-full max-w-md p-8 space-y-6 bg-white rounded shadow-md">
                <h2 className="text-2xl font-bold text-center text-gray-900">Login</h2>
                {message && <p className="text-sm text-center text-red-500">{message}</p>}

                {!showMfaInput ? (
                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Email</label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full px-3 py-2 mt-1 border rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Password</label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-3 py-2 mt-1 border rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            className="w-full px-4 py-2 text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
                        >
                            Login
                        </button>

                        <div className="relative flex py-2 items-center">
                            <div className="flex-grow border-t border-gray-300"></div>
                            <span className="flex-shrink-0 mx-4 text-gray-400">Or</span>
                            <div className="flex-grow border-t border-gray-300"></div>
                        </div>

                        <button
                            type="button"
                            onClick={handleGoogleLogin}
                            disabled={!googleOAuthEnabled}
                            className={`w-full px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-md flex items-center justify-center gap-2 ${
                                googleOAuthEnabled 
                                    ? 'hover:bg-gray-50 cursor-pointer' 
                                    : 'opacity-50 cursor-not-allowed'
                            }`}
                            title={!googleOAuthEnabled ? 'Google OAuth is not configured' : ''}
                        >
                            <svg className="w-5 h-5" viewBox="0 0 24 24">
                                <path
                                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                    fill="#4285F4"
                                />
                                <path
                                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                    fill="#34A853"
                                />
                                <path
                                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                    fill="#FBBC05"
                                />
                                <path
                                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                    fill="#EA4335"
                                />
                            </svg>
                            Sign in with Google
                            {!googleOAuthEnabled && (
                                <span className="text-xs text-gray-500 ml-2">(Not configured)</span>
                            )}
                        </button>

                        <div className="text-center mt-4">
                            <p className="text-sm text-gray-600">
                                Don't have an account?{' '}
                                <button
                                    type="button"
                                    onClick={() => navigate('/register')}
                                    className="text-indigo-600 hover:text-indigo-800 font-medium"
                                >
                                    Create Account
                                </button>
                            </p>
                        </div>
                    </form>
                ) : (
                    <form onSubmit={handleLogin} className="space-y-4">
                        <div className="text-center mb-4">
                            <p className="text-gray-600">Two-Factor Authentication Enabled</p>
                            <p className="text-sm text-gray-500">Open your authenticator app and enter the code.</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">6-Digit Code</label>
                            <input
                                type="text"
                                value={mfaToken}
                                onChange={(e) => setMfaToken(e.target.value)}
                                className="w-full px-3 py-2 mt-1 border rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-center text-xl tracking-widest"
                                maxLength={6}
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            className="w-full px-4 py-2 text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
                        >
                            Verify & Login
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowMfaInput(false)}
                            className="w-full text-sm text-gray-500 hover:underline"
                        >
                            Back to Login
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default Login;
