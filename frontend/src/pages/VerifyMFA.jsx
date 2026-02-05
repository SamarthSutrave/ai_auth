import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const VerifyMFA = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [mfaCode, setMfaCode] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // Get email and password from sessionStorage
        const storedEmail = sessionStorage.getItem('loginEmail');
        const storedPassword = sessionStorage.getItem('loginPassword');

        if (!storedEmail || !storedPassword) {
            setMessage('Session expired. Please login again.');
            setTimeout(() => {
                navigate('/login');
            }, 2000);
            return;
        }

        setEmail(storedEmail);
        setPassword(storedPassword);
    }, [navigate]);

    const handleVerifyMFA = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage('');

        if (!mfaCode || mfaCode.length !== 6) {
            setMessage('Please enter a valid 6-digit code');
            setLoading(false);
            return;
        }

        try {
            // Send email + password + mfaToken to complete login
            const res = await axios.post('http://localhost:5000/api/auth/login', {
                email,
                password,
                mfaToken: mfaCode
            }, { withCredentials: true });

            setMessage('MFA verified! Redirecting to dashboard...');
            // Clear sessionStorage
            sessionStorage.removeItem('loginEmail');
            sessionStorage.removeItem('loginPassword');
            
            setTimeout(() => {
                navigate('/dashboard');
            }, 1000);
        } catch (error) {
            setMessage(error.response?.data?.message || 'Invalid MFA code. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleBackToLogin = () => {
        // Clear sessionStorage
        sessionStorage.removeItem('loginEmail');
        sessionStorage.removeItem('loginPassword');
        navigate('/login');
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-100">
            <div className="w-full max-w-md p-8 space-y-6 bg-white rounded shadow-md">
                <h2 className="text-2xl font-bold text-center text-gray-900">Two-Factor Authentication</h2>
                {message && (
                    <p className={`text-sm text-center ${message.includes('Redirecting') ? 'text-green-500' : 'text-red-500'}`}>
                        {message}
                    </p>
                )}

                <div className="text-center mb-6 p-4 bg-blue-50 rounded-lg">
                    <p className="text-gray-700 font-medium mb-2">MFA Required</p>
                    <p className="text-sm text-gray-600">
                        Open your authenticator app (Google Authenticator, Authy, etc.) and enter the 6-digit code.
                    </p>
                </div>

                <form onSubmit={handleVerifyMFA} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">6-Digit Code</label>
                        <input
                            type="text"
                            value={mfaCode}
                            onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="000000"
                            maxLength={6}
                            className="w-full px-4 py-3 border rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-center text-2xl tracking-widest font-mono"
                            required
                            disabled={loading}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full px-4 py-2 text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                        {loading ? 'Verifying...' : 'Verify & Login'}
                    </button>
                </form>

                <div className="text-center">
                    <button
                        type="button"
                        onClick={handleBackToLogin}
                        className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
                    >
                        Back to Login
                    </button>
                </div>
            </div>
        </div>
    );
};

export default VerifyMFA;
