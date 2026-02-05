import { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const Dashboard = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [mfaData, setMfaData] = useState(null);
    const [otp, setOtp] = useState('');
    const [message, setMessage] = useState('');
    const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
        // Fetch current user info
        fetchUserInfo();
    }, []);

    const fetchUserInfo = async () => {
        try {
            const res = await axios.get('http://localhost:5000/api/auth/me', { withCredentials: true });
            setUser(res.data);
            setIsAdmin(res.data.role === 'admin' || res.data.role === 'superadmin');
        } catch (error) {
            // Not authenticated or error
            if (error.response?.status === 401) {
                navigate('/login');
            }
        }
    };

    const setupMFA = async () => {
        try {
            // Need to send creds. Assumes cookie is set.
            const res = await axios.get('http://localhost:5000/api/auth/mfa/setup', { withCredentials: true });
            setMfaData(res.data);
            setMessage('');
        } catch (error) {
            setMessage('Error starting MFA setup');
        }
    };

    const handleProfileUpdate = async (e) => {
        e.preventDefault();
        try {
            const name = e.target.name?.value;
            const res = await axios.put('http://localhost:5000/api/auth/profile', { name }, { withCredentials: true });
            setUser(prev => ({ ...prev, name: res.data.user.name }));
            setMessage('Profile updated');
        } catch (err) {
            setMessage('Failed to update profile');
        }
    };

    const handleChangePassword = async (e) => {
        e.preventDefault();
        try {
            const currentPassword = e.target.currentPassword?.value;
            const newPassword = e.target.newPassword?.value;
            await axios.post('http://localhost:5000/api/auth/update-password', { currentPassword, newPassword }, { withCredentials: true });
            setMessage('Password updated successfully');
        } catch (err) {
            setMessage(err.response?.data?.message || 'Failed to update password');
        }
    };

    const enableMFA = async () => {
        try {
            await axios.post('http://localhost:5000/api/auth/mfa/enable', { token: otp }, { withCredentials: true });
            setMessage('MFA Enabled Successfully!');
            setMfaData(null);
        } catch (error) {
            setMessage('Invalid MFA Code');
        }
    };

    const logout = async () => {
        await axios.post('http://localhost:5000/api/auth/logout');
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-gray-100 p-8">
            <div className="max-w-4xl mx-auto bg-white rounded shadow p-6">
                <div className="flex justify-between items-center mb-4">
                    <div>
                        <h1 className="text-3xl font-bold">Dashboard</h1>
                        {user && (
                            <p className="text-gray-600 mt-1">
                                Welcome, {user.email} {isAdmin && <span className="text-purple-600">(Admin)</span>}
                            </p>
                        )}
                    </div>
                    <div className="flex gap-2">
                        {isAdmin && (
                            <>
                                <button 
                                    onClick={() => navigate('/admin')} 
                                    className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
                                >
                                    Admin Panel
                                </button>
                                <button 
                                    onClick={() => navigate('/admin/advanced')} 
                                    className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700"
                                >
                                    Advanced Analytics
                                </button>
                            </>
                        )}
                        <button onClick={logout} className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600">
                            Logout
                        </button>
                    </div>
                </div>

                {isAdmin && (
                    <div className="mb-6 p-4 bg-purple-50 border border-purple-200 rounded-lg">
                        <h3 className="text-lg font-semibold text-purple-800 mb-2">👑 Admin Access</h3>
                        <p className="text-sm text-purple-700 mb-3">You have administrator privileges. Access the admin panel to manage users.</p>
                        <button 
                            onClick={() => navigate('/admin')} 
                            className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
                        >
                            Go to Admin Dashboard
                        </button>
                    </div>
                )}

                <div className="border-t pt-4">
                    <h2 className="text-xl font-semibold mb-2">Security Settings</h2>
                    <button
                        onClick={setupMFA}
                        className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700"
                    >
                        Enable Two-Factor Authentication (MFA)
                    </button>

                        { !isAdmin && (
                            <>
                                <div className="mt-6">
                                    <h3 className="text-lg font-semibold mb-2">Edit Profile</h3>
                                    <form onSubmit={handleProfileUpdate} className="flex gap-2 items-center">
                                        <input name="name" defaultValue={user?.name || ''} placeholder="Full name" className="border p-2 rounded" />
                                        <button className="px-3 py-2 bg-green-600 text-white rounded">Save</button>
                                    </form>
                                </div>

                                <div className="mt-6">
                                    <h3 className="text-lg font-semibold mb-2">Change Password</h3>
                                    <form onSubmit={handleChangePassword} className="space-y-2 max-w-sm">
                                        <input name="currentPassword" type="password" placeholder="Current password" className="w-full border p-2 rounded" />
                                        <input name="newPassword" type="password" placeholder="New password" className="w-full border p-2 rounded" />
                                        <button className="px-3 py-2 bg-blue-600 text-white rounded">Change Password</button>
                                    </form>
                                </div>
                            </>
                        )}
                </div>

                {mfaData && (
                    <div className="mt-6 p-4 border rounded bg-gray-50">
                        <h3 className="font-bold mb-2">Scan QR Code</h3>
                        <p className="text-sm text-gray-600 mb-4">
                            Use Google Authenticator or Authy to scan this code.
                        </p>
                        <img src={mfaData.qrCode} alt="MFA QR Code" className="mt-2 w-48 h-48" />

                        <div className="mt-4">
                            <label className="block text-sm font-medium">Enter Code</label>
                            <input
                                type="text"
                                value={otp}
                                onChange={(e) => setOtp(e.target.value)}
                                className="border p-2 rounded w-full max-w-xs"
                            />
                            <button
                                onClick={enableMFA}
                                className="ml-2 px-4 py-2 bg-green-600 text-white rounded"
                            >
                                Verify & Enable
                            </button>
                        </div>
                    </div>
                )}

                {message && <p className="mt-4 text-blue-600 font-bold">{message}</p>}
            </div>
        </div>
    );
};

export default Dashboard;
