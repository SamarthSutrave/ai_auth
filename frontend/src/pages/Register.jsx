import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';

const Register = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [otp, setOtp] = useState('');
    const [showOtp, setShowOtp] = useState(false);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    // Get email from location state if coming from verify page
    useEffect(() => {
        if (location.state?.email) {
            setEmail(location.state.email);
        }
    }, [location]);

    const handleRegister = async (e) => {
        e.preventDefault();
        setMessage('');
        setLoading(true);

        // Validation
        if (password.length < 6) {
            setMessage('Password must be at least 6 characters long');
            setLoading(false);
            return;
        }

        if (password !== confirmPassword) {
            setMessage('Passwords do not match');
            setLoading(false);
            return;
        }

        try {
            const response = await axios.post('http://localhost:5000/api/auth/register', { 
                email, 
                password 
            });
            
            // If OTP is returned (email not configured), show it
            if (response.data.otp) {
                setOtp(response.data.otp);
                setShowOtp(true);
                setMessage(response.data.note || 'Registration successful! Use the OTP below to verify your account.');
            } else {
                setMessage('Registration successful! Check your email for OTP.');
                // Navigate to verify page with email after a delay
                setTimeout(() => {
                    navigate('/verify-otp', { state: { email } });
                }, 2000);
            }
        } catch (error) {
            setMessage(error.response?.data?.message || 'Registration failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-100">
            <div className="w-full max-w-md p-8 space-y-6 bg-white rounded shadow-md">
                <h2 className="text-2xl font-bold text-center text-gray-900">Sign Up</h2>
                {message && (
                    <div className={`text-sm text-center p-3 rounded ${
                        message.includes('successful') || message.includes('OTP') 
                            ? 'bg-green-50 text-green-700 border border-green-200' 
                            : 'text-red-500'
                    }`}>
                        {message}
                    </div>
                )}
                
                {showOtp && otp && (
                    <div className="bg-yellow-50 border-2 border-yellow-400 rounded-lg p-4 mb-4">
                        <p className="text-sm font-semibold text-yellow-800 mb-2">📧 Email not configured - Your OTP Code:</p>
                        <div className="bg-white border-2 border-yellow-300 rounded p-3 text-center">
                            <p className="text-3xl font-bold text-indigo-600 tracking-widest">{otp}</p>
                            <p className="text-xs text-gray-600 mt-2">Valid for 10 minutes</p>
                        </div>
                        <p className="text-xs text-yellow-700 mt-2">Copy this code and use it on the verification page.</p>
                        <button
                            type="button"
                            onClick={() => {
                                navigator.clipboard.writeText(otp);
                                setMessage('OTP copied to clipboard!');
                            }}
                            className="mt-2 text-xs text-indigo-600 hover:text-indigo-800 underline"
                        >
                            Copy OTP
                        </button>
                    </div>
                )}

                {!showOtp && (
                    <form onSubmit={handleRegister} className="space-y-4">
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
                            minLength={6}
                            placeholder="Minimum 6 characters"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Confirm Password</label>
                        <input
                            type="password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full px-3 py-2 mt-1 border rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                            required
                            minLength={6}
                            placeholder="Re-enter your password"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full px-4 py-2 text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                        {loading ? 'Creating Account...' : 'Sign Up'}
                    </button>
                    </form>
                )}

                {showOtp && (
                    <div className="space-y-4">
                        <button
                            type="button"
                            onClick={() => navigate('/verify-otp', { state: { email, otp } })}
                            className="w-full px-4 py-2 text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
                        >
                            Go to Verification Page
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setShowOtp(false);
                                setOtp('');
                                setMessage('');
                            }}
                            className="w-full px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                        >
                            Register Another Account
                        </button>
                    </div>
                )}

                {!showOtp && (
                    <div className="text-center mt-4">
                    <p className="text-sm text-gray-600">
                        Already have an account?{' '}
                        <button
                            type="button"
                            onClick={() => navigate('/login')}
                            className="text-indigo-600 hover:text-indigo-800 font-medium"
                        >
                            Login
                        </button>
                    </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Register;
