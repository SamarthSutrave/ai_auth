import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [mfaToken, setMfaToken] = useState('');
    const [showMfaInput, setShowMfaInput] = useState(false);
    const [message, setMessage] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        // No-op: Google sign-in removed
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

    // Google sign-in removed; no handler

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

                        {/* Google sign-in removed */}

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
