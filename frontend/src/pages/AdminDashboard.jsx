import { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const AdminDashboard = () => {
    const [users, setUsers] = useState([]);
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        try {
            setLoading(true);
            const res = await axios.get('http://localhost:5000/api/admin/users', { withCredentials: true });
            setUsers(res.data);
            setMessage('');
        } catch (error) {
            if (error.response?.status === 403) {
                setMessage('Access Denied: You need admin privileges to access this page.');
            } else if (error.response?.status === 401) {
                setMessage('Please login first.');
                setTimeout(() => navigate('/login'), 2000);
            } else {
                setMessage('Error fetching users. Please try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    const toggleBlock = async (id) => {
        if (!window.confirm('Are you sure you want to block/unblock this user?')) {
            return;
        }
        try {
            await axios.put(`http://localhost:5000/api/admin/users/${id}/block`, {}, { withCredentials: true });
            fetchUsers(); // Refresh list
            setMessage('User status updated successfully');
            setTimeout(() => setMessage(''), 3000);
        } catch (error) {
            alert(error.response?.data?.message || 'Failed to block/unblock user');
        }
    };

    const changeRole = async (id, newRole) => {
        if (!window.confirm(`Are you sure you want to change this user's role to ${newRole}?`)) {
            return;
        }
        try {
            await axios.put(`http://localhost:5000/api/admin/users/${id}/role`, { role: newRole }, { withCredentials: true });
            fetchUsers();
            setMessage('User role updated successfully');
            setTimeout(() => setMessage(''), 3000);
        } catch (error) {
            alert(error.response?.data?.message || 'Failed to update role');
        }
    };

    const logout = async () => {
        await axios.post('http://localhost:5000/api/auth/logout', {}, { withCredentials: true });
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-gray-100 p-8">
            <div className="max-w-6xl mx-auto bg-white rounded shadow p-6">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
                        <p className="text-gray-600 mt-1">Manage users, roles, and account status</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => navigate('/dashboard')} className="px-4 py-2 text-indigo-600 border border-indigo-600 rounded hover:bg-indigo-50">
                            User Dashboard
                        </button>
                        <button onClick={() => navigate('/admin/advanced')} className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700">
                            Advanced Analytics
                        </button>
                        <button onClick={logout} className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600">
                            Logout
                        </button>
                    </div>
                </div>

                {message && (
                    <div className={`mb-4 p-3 rounded ${
                        message.includes('successfully') 
                            ? 'bg-green-50 text-green-700 border border-green-200' 
                            : 'bg-red-50 text-red-700 border border-red-200'
                    }`}>
                        {message}
                    </div>
                )}

                {loading ? (
                    <div className="text-center py-8">
                        <p className="text-gray-600">Loading users...</p>
                    </div>
                ) : users.length === 0 ? (
                    <div className="text-center py-8">
                        <p className="text-gray-600">No users found.</p>
                    </div>
                ) : (

                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Verified</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Risk</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {users.map((user) => (
                                <tr key={user._id}>
                                    <td className="px-6 py-4 whitespace-nowrap">{user.email}</td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <select
                                            value={user.role}
                                            onChange={(e) => changeRole(user._id, e.target.value)}
                                            className="border rounded p-1 text-sm"
                                        >
                                            <option value="user">User</option>
                                            <option value="admin">Admin</option>
                                            <option value="superadmin">Super Admin</option>
                                        </select>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${user.isVerified ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                            {user.isVerified ? 'Yes' : 'No'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${user.isBlocked ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                            {user.isBlocked ? 'Blocked' : 'Active'}
                                        </span>
                                    </td>
                                                                        <td className="px-6 py-4 whitespace-nowrap">
                                        {typeof user.lastRiskScore === 'number' ? (
                                            <div
                                                className="flex flex-col"
                                                title={Array.isArray(user.lastRiskReasons) && user.lastRiskReasons.length ? user.lastRiskReasons.join(', ') : 'No reasons'}
                                            >
                                                                                                {/*
                                                                                                    Inline documentation for `Last Risk`:
                                                                                                    - `user.lastRiskScore` is a numeric score (0-100) produced by the
                                                                                                        AI Risk Engine. It is computed by sending a feature vector to
                                                                                                        the AI service (ai-engine `/score`) on login/signup events.
                                                                                                    - `user.lastRiskDecision` stores the action label the engine
                                                                                                        recommended (allow | mfa | review | deny).
                                                                                                    - `user.lastRiskAt` is the timestamp of the most recent evaluation.
                                                                                                    Useful for examiners: these values are derived from model
                                                                                                    outputs and stored on the user document for audit and
                                                                                                    investigation. No transformation is performed here; the
                                                                                                    dashboard displays the stored values directly.
                                                                                                */}
                                                <span className={`inline-flex w-fit px-2 py-0.5 text-xs font-semibold rounded-full ${
                                                    user.lastRiskScore >= 75 ? 'bg-red-100 text-red-800'
                                                    : user.lastRiskScore >= 55 ? 'bg-yellow-100 text-yellow-800'
                                                    : 'bg-green-100 text-green-800'
                                                }`}>
                                                    {Math.round(user.lastRiskScore)} / 100
                                                </span>
                                                <span className="text-xs text-gray-500 mt-1">
                                                    {user.lastRiskDecision || '—'}
                                                    {user.lastRiskAt ? ` • ${new Date(user.lastRiskAt).toLocaleString()}` : ''}
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-sm text-gray-400">—</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <button
                                            onClick={() => toggleBlock(user._id)}
                                            className={`text-white px-3 py-1 rounded ${user.isBlocked ? 'bg-green-500 hover:bg-green-600' : 'bg-red-500 hover:bg-red-600'}`}
                                        >
                                            {user.isBlocked ? 'Unblock' : 'Block'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                )}

                <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <h3 className="font-semibold text-blue-800 mb-2">Admin Features:</h3>
                    <ul className="text-sm text-blue-700 space-y-1">
                        <li>✓ View all registered users</li>
                        <li>✓ Change user roles (User, Admin, Super Admin)</li>
                        <li>✓ Block/Unblock user accounts</li>
                        <li>✓ View user verification status</li>
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
