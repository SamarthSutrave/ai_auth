import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';

const VerifyOTP = () => {
    const location = useLocation();
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    // Get email and OTP from location state if coming from register page
    useEffect(() => {
        if (location.state?.email) setEmail(location.state.email);
        if (location.state?.otp) setOtp(location.state.otp);
        // If SKIP_VERIFY is used and frontend receives no OTP and user appears logged in,
        // we can auto-redirect to dashboard to avoid showing verification UI.
        // However, we'll only redirect if token/cookie is present (best-effort check).
        // Minimal client-side check: if location.state?.skipRedirect === true then redirect.
        if (location.state?.skipRedirect === true) {
            navigate('/dashboard');
        }
    }, [location, navigate]);

    const handleVerify = async (e) => {
        e.preventDefault();
        setMessage('');
        setLoading(true);

        if (!email || !otp) {
            setMessage('Please enter both email and OTP');
            setLoading(false);
            return;
        }

        try {
            const response = await axios.post('http://localhost:5000/api/auth/verify-otp', { 
                email, 
                otp 
            }, { withCredentials: true });
            
            setMessage('Verification successful! Redirecting to dashboard...');
            
            // If token is returned, user is automatically logged in
            if (response.data.token) {
                setTimeout(() => {
                    navigate('/dashboard');
                }, 1500);
            } else {
                setTimeout(() => {
                    navigate('/login');
                }, 2000);
            }
        } catch (error) {
            setMessage(error.response?.data?.message || 'Verification failed. Please check your OTP.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-100">
            <div className="w-full max-w-md p-8 space-y-6 bg-white rounded shadow-md">
                <h2 className="text-2xl font-bold text-center text-gray-900">Verify OTP</h2>
                {message && <p className="text-sm text-center text-red-500">{message}</p>}
                <form onSubmit={handleVerify} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Email</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-3 py-2 mt-1 border rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                            required
                            placeholder="Enter your email"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">OTP</label>
                        <input
                            type="text"
                            value={otp}
                            onChange={(e) => setOtp(e.target.value)}
                            className="w-full px-3 py-2 mt-1 border rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                            required
                            placeholder="Enter OTP code"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full px-4 py-2 text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                        {loading ? 'Verifying...' : 'Verify OTP'}
                    </button>
                </form>

                <div className="text-center mt-4">
                    <p className="text-sm text-gray-600">
                        Didn't receive OTP?{' '}
                        <button
                            type="button"
                            onClick={() => navigate('/register', { state: { email } })}
                            className="text-indigo-600 hover:text-indigo-800 font-medium"
                        >
                            Register Again
                        </button>
                        {' or '}
                        <button
                            type="button"
                            onClick={() => navigate('/login')}
                            className="text-indigo-600 hover:text-indigo-800 font-medium"
                        >
                            Back to Login
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default VerifyOTP;
