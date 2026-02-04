import { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const AdminDashboardAdvanced = () => {
    const [activeTab, setActiveTab] = useState('users');
    const [users, setUsers] = useState([]);
    const [analytics, setAnalytics] = useState(null);
    const [pendingReviews, setPendingReviews] = useState([]);
    const [securityEvents, setSecurityEvents] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        if (activeTab === 'users') fetchUsers();
        else if (activeTab === 'analytics') fetchAnalytics();
        else if (activeTab === 'reviews') fetchPendingReviews();
        else if (activeTab === 'events') fetchSecurityEvents();
    }, [activeTab]);

    const fetchUsers = async () => {
        try {
            setLoading(true);
            const res = await axios.get('http://localhost:5000/api/admin/users', { withCredentials: true });
            setUsers(res.data);
        } catch (error) {
            handleError(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchAnalytics = async () => {
        try {
            setLoading(true);
            const res = await axios.get('http://localhost:5000/api/admin/analytics', { withCredentials: true });
            setAnalytics(res.data);
        } catch (error) {
            handleError(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchPendingReviews = async () => {
        try {
            setLoading(true);
            const res = await axios.get('http://localhost:5000/api/admin/reviews/pending', { withCredentials: true });
            setPendingReviews(res.data);
        } catch (error) {
            handleError(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchSecurityEvents = async () => {
        try {
            setLoading(true);
            const res = await axios.get('http://localhost:5000/api/admin/security-events?resolved=false&limit=50', { withCredentials: true });
            setSecurityEvents(res.data);
        } catch (error) {
            handleError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleError = (error) => {
        if (error.response?.status === 403) {
            setMessage('Access Denied: You need admin privileges.');
        } else if (error.response?.status === 401) {
            setMessage('Please login first.');
            setTimeout(() => navigate('/login'), 2000);
        } else {
            setMessage(error.response?.data?.message || 'An error occurred');
        }
    };

    const handleReview = async (reviewId, action) => {
        try {
            await axios.post(`http://localhost:5000/api/admin/reviews/${reviewId}`, { action }, { withCredentials: true });
            setMessage(`Review ${action}d successfully`);
            fetchPendingReviews();
            setTimeout(() => setMessage(''), 3000);
        } catch (error) {
            setMessage(error.response?.data?.message || 'Failed to process review');
        }
    };

    const resolveEvent = async (eventId) => {
        try {
            await axios.put(`http://localhost:5000/api/admin/security-events/${eventId}/resolve`, {}, { withCredentials: true });
            setMessage('Security event resolved');
            fetchSecurityEvents();
            setTimeout(() => setMessage(''), 3000);
        } catch (error) {
            setMessage(error.response?.data?.message || 'Failed to resolve event');
        }
    };

    const viewUserRiskProfile = async (userId) => {
        try {
            const res = await axios.get(`http://localhost:5000/api/admin/users/${userId}/risk-profile`, { withCredentials: true });
            setSelectedUser(res.data);
            setActiveTab('risk-profile');
        } catch (error) {
            setMessage(error.response?.data?.message || 'Failed to load risk profile');
        }
    };

    const toggleBlock = async (id) => {
        if (!window.confirm('Are you sure you want to block/unblock this user?')) return;
        try {
            await axios.put(`http://localhost:5000/api/admin/users/${id}/block`, {}, { withCredentials: true });
            fetchUsers();
            setMessage('User status updated');
            setTimeout(() => setMessage(''), 3000);
        } catch (error) {
            setMessage(error.response?.data?.message || 'Failed to update user');
        }
    };

    const changeRole = async (id, newRole) => {
        if (!window.confirm(`Change user role to ${newRole}?`)) return;
        try {
            await axios.put(`http://localhost:5000/api/admin/users/${id}/role`, { role: newRole }, { withCredentials: true });
            fetchUsers();
            setMessage('Role updated');
            setTimeout(() => setMessage(''), 3000);
        } catch (error) {
            setMessage(error.response?.data?.message || 'Failed to update role');
        }
    };

    const renderRiskExplanation = (explanation) => {
        if (!explanation) return <span className="text-gray-400">No explanation available</span>;
        
        return (
            <div className="mt-2 p-3 bg-blue-50 rounded border border-blue-200">
                <div className="text-sm">
                    <div className="font-semibold text-blue-900 mb-2">Risk Score: {explanation.risk_score}/100 ({explanation.risk_level?.toUpperCase()})</div>
                    {explanation.factors && explanation.factors.length > 0 && (
                        <div className="mb-2">
                            <div className="font-medium text-blue-800 mb-1">Contributing Factors:</div>
                            {explanation.factors.slice(0, 3).map((factor, idx) => (
                                <div key={idx} className="text-xs text-blue-700 ml-2">
                                    • {factor.name}: {factor.contribution > 0 ? '+' : ''}{factor.contribution.toFixed(1)} points ({factor.severity})
                                    <div className="text-blue-600 ml-4 italic">{factor.description}</div>
                                </div>
                            ))}
                        </div>
                    )}
                    {explanation.recommendations && explanation.recommendations.length > 0 && (
                        <div className="mt-2">
                            <div className="font-medium text-blue-800 mb-1">Recommendations:</div>
                            {explanation.recommendations.map((rec, idx) => (
                                <div key={idx} className="text-xs text-blue-700 ml-2">• {rec}</div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-gray-100 p-4 md:p-8">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="bg-white rounded-lg shadow mb-6 p-6">
                    <div className="flex justify-between items-center">
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">Advanced Admin Dashboard</h1>
                            <p className="text-gray-600 mt-1">Comprehensive Security & User Management System</p>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => navigate('/dashboard')} className="px-4 py-2 text-indigo-600 border border-indigo-600 rounded hover:bg-indigo-50">
                                User Dashboard
                            </button>
                            <button onClick={() => navigate('/login')} className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600">
                                Logout
                            </button>
                        </div>
                    </div>

                    {/* Tabs */}
                    <div className="mt-6 flex flex-wrap gap-2 border-b">
                        {['users', 'analytics', 'reviews', 'events', selectedUser && 'risk-profile'].filter(Boolean).map(tab => (
                            <button
                                key={tab}
                                onClick={() => {
                                    setActiveTab(tab);
                                    setSelectedUser(null);
                                }}
                                className={`px-4 py-2 font-medium ${
                                    activeTab === tab
                                        ? 'border-b-2 border-indigo-600 text-indigo-600'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                {tab === 'users' && '👥 User Management'}
                                {tab === 'analytics' && '📊 Security Analytics'}
                                {tab === 'reviews' && '🔍 Pending Reviews'}
                                {tab === 'events' && '🚨 Security Events'}
                                {tab === 'risk-profile' && '📈 Risk Profile'}
                            </button>
                        ))}
                    </div>
                </div>

                {message && (
                    <div className={`mb-4 p-3 rounded ${
                        message.includes('success') || message.includes('updated') || message.includes('resolved')
                            ? 'bg-green-50 text-green-700 border border-green-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                    }`}>
                        {message}
                    </div>
                )}

                {/* Content */}
                <div className="bg-white rounded-lg shadow p-6">
                    {loading ? (
                        <div className="text-center py-12">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
                            <p className="mt-4 text-gray-600">Loading...</p>
                        </div>
                    ) : (
                        <>
                            {/* Users Tab */}
                            {activeTab === 'users' && (
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-gray-200">
                                        <thead className="bg-gray-50">
                                            <tr>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Verified</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Risk Score</th>
                                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="bg-white divide-y divide-gray-200">
                                            {users.map((user) => (
                                                <tr key={user._id}>
                                                    <td className="px-6 py-4">{user.email}</td>
                                                    <td className="px-6 py-4">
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
                                                    <td className="px-6 py-4">
                                                        <span className={`px-2 py-1 text-xs rounded-full ${user.isVerified ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                                            {user.isVerified ? 'Yes' : 'No'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={`px-2 py-1 text-xs rounded-full ${user.isBlocked ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                                            {user.isBlocked ? 'Blocked' : 'Active'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        {typeof user.lastRiskScore === 'number' ? (
                                                            <div>
                                                                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                                                                    user.lastRiskScore >= 75 ? 'bg-red-100 text-red-800'
                                                                    : user.lastRiskScore >= 55 ? 'bg-yellow-100 text-yellow-800'
                                                                    : 'bg-green-100 text-green-800'
                                                                }`}>
                                                                    {Math.round(user.lastRiskScore)}/100
                                                                </span>
                                                                <button
                                                                    onClick={() => viewUserRiskProfile(user._id)}
                                                                    className="ml-2 text-xs text-indigo-600 hover:underline"
                                                                >
                                                                    View Details
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="text-gray-400">—</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => toggleBlock(user._id)}
                                                                className={`px-3 py-1 text-xs rounded text-white ${user.isBlocked ? 'bg-green-500 hover:bg-green-600' : 'bg-red-500 hover:bg-red-600'}`}
                                                            >
                                                                {user.isBlocked ? 'Unblock' : 'Block'}
                                                            </button>
                                                            <button
                                                                onClick={() => viewUserRiskProfile(user._id)}
                                                                className="px-3 py-1 text-xs rounded bg-indigo-500 text-white hover:bg-indigo-600"
                                                            >
                                                                Risk Profile
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {/* Analytics Tab */}
                            {activeTab === 'analytics' && analytics && (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                                            <div className="text-sm text-blue-600">Total Logins</div>
                                            <div className="text-2xl font-bold text-blue-900">{analytics.overview?.totalLogins || 0}</div>
                                        </div>
                                        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                                            <div className="text-sm text-green-600">Success Rate</div>
                                            <div className="text-2xl font-bold text-green-900">{analytics.overview?.successRate || 0}%</div>
                                        </div>
                                        <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                                            <div className="text-sm text-yellow-600">Logins (24h)</div>
                                            <div className="text-2xl font-bold text-yellow-900">{analytics.overview?.logins24h || 0}</div>
                                        </div>
                                        <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                                            <div className="text-sm text-purple-600">Failed Logins</div>
                                            <div className="text-2xl font-bold text-purple-900">{analytics.overview?.failedLogins || 0}</div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="bg-gray-50 p-4 rounded-lg">
                                            <h3 className="font-semibold mb-3">Risk Distribution</h3>
                                            {analytics.riskDistribution?.map((r, idx) => (
                                                <div key={idx} className="mb-2">
                                                    <div className="flex justify-between text-sm">
                                                        <span className="capitalize">{r.level}</span>
                                                        <span className="font-medium">{r.count} ({r.avgRisk})</span>
                                                    </div>
                                                    <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                                                        <div
                                                            className={`h-2 rounded-full ${
                                                                r.level === 'critical' ? 'bg-red-600' :
                                                                r.level === 'high' ? 'bg-orange-500' :
                                                                r.level === 'medium' ? 'bg-yellow-500' :
                                                                r.level === 'low' ? 'bg-green-500' : 'bg-blue-500'
                                                            }`}
                                                            style={{ width: `${(r.count / (analytics.overview?.totalLogins || 1)) * 100}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="bg-gray-50 p-4 rounded-lg">
                                            <h3 className="font-semibold mb-3">Decision Breakdown</h3>
                                            {analytics.decisionBreakdown?.map((d, idx) => (
                                                <div key={idx} className="flex justify-between mb-2 text-sm">
                                                    <span className="capitalize">{d.decision}</span>
                                                    <span className="font-medium">{d.count}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="bg-gray-50 p-4 rounded-lg">
                                        <h3 className="font-semibold mb-3">Top Risk Factors</h3>
                                        <div className="space-y-2">
                                            {analytics.topRiskFactors?.map((f, idx) => (
                                                <div key={idx} className="flex justify-between text-sm">
                                                    <span className="text-gray-700">{f.factor.replace(/_/g, ' ')}</span>
                                                    <span className="font-medium">{f.occurrences} occurrences</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Pending Reviews Tab */}
                            {activeTab === 'reviews' && (
                                <div className="space-y-4">
                                    <h2 className="text-xl font-bold mb-4">Pending Manual Reviews ({pendingReviews.length})</h2>
                                    {pendingReviews.length === 0 ? (
                                        <p className="text-gray-500 text-center py-8">No pending reviews</p>
                                    ) : (
                                        pendingReviews.map((review) => (
                                            <div key={review._id} className="border rounded-lg p-4 bg-yellow-50">
                                                <div className="flex justify-between items-start mb-3">
                                                    <div>
                                                        <div className="font-semibold">{review.email || 'Unknown'}</div>
                                                        <div className="text-sm text-gray-600">
                                                            {new Date(review.createdAt).toLocaleString()} • IP: {review.ipAddress}
                                                        </div>
                                                        <div className="text-sm font-medium text-yellow-800 mt-1">
                                                            Risk Score: {review.riskScore?.toFixed(1)}/100
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <button
                                                            onClick={() => handleReview(review._id, 'approve')}
                                                            className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600"
                                                        >
                                                            Approve
                                                        </button>
                                                        <button
                                                            onClick={() => handleReview(review._id, 'reject')}
                                                            className="px-3 py-1 bg-red-500 text-white rounded text-sm hover:bg-red-600"
                                                        >
                                                            Reject
                                                        </button>
                                                    </div>
                                                </div>
                                                {review.riskReasons && review.riskReasons.length > 0 && (
                                                    <div className="text-sm text-gray-700 mb-2">
                                                        <strong>Risk Factors:</strong> {review.riskReasons.join(', ')}
                                                    </div>
                                                )}
                                                {review.riskExplanation && renderRiskExplanation(review.riskExplanation)}
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {/* Security Events Tab */}
                            {activeTab === 'events' && (
                                <div className="space-y-4">
                                    <h2 className="text-xl font-bold mb-4">Security Events</h2>
                                    {securityEvents.length === 0 ? (
                                        <p className="text-gray-500 text-center py-8">No security events</p>
                                    ) : (
                                        securityEvents.map((event) => (
                                            <div key={event._id} className={`border rounded-lg p-4 ${
                                                event.severity === 'critical' ? 'bg-red-50 border-red-200' :
                                                event.severity === 'high' ? 'bg-orange-50 border-orange-200' :
                                                event.severity === 'medium' ? 'bg-yellow-50 border-yellow-200' :
                                                'bg-blue-50 border-blue-200'
                                            }`}>
                                                <div className="flex justify-between items-start">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2 mb-2">
                                                            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                                                                event.severity === 'critical' ? 'bg-red-200 text-red-800' :
                                                                event.severity === 'high' ? 'bg-orange-200 text-orange-800' :
                                                                event.severity === 'medium' ? 'bg-yellow-200 text-yellow-800' :
                                                                'bg-blue-200 text-blue-800'
                                                            }`}>
                                                                {event.severity.toUpperCase()}
                                                            </span>
                                                            <span className="text-sm font-medium">{event.eventType.replace(/_/g, ' ')}</span>
                                                        </div>
                                                        <div className="text-sm text-gray-700">{event.description}</div>
                                                        <div className="text-xs text-gray-500 mt-1">
                                                            {event.email} • {event.ipAddress} • {new Date(event.createdAt).toLocaleString()}
                                                        </div>
                                                        {event.riskScore && (
                                                            <div className="text-xs text-gray-600 mt-1">
                                                                Risk Score: {event.riskScore.toFixed(1)}/100
                                                            </div>
                                                        )}
                                                    </div>
                                                    {!event.resolved && (
                                                        <button
                                                            onClick={() => resolveEvent(event._id)}
                                                            className="px-3 py-1 bg-indigo-500 text-white rounded text-sm hover:bg-indigo-600"
                                                        >
                                                            Resolve
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {/* Risk Profile Tab */}
                            {activeTab === 'risk-profile' && selectedUser && (
                                <div className="space-y-6">
                                    <div>
                                        <h2 className="text-2xl font-bold mb-2">Risk Profile: {selectedUser.user.email}</h2>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                                            <div className="bg-blue-50 p-3 rounded">
                                                <div className="text-sm text-blue-600">Last Risk Score</div>
                                                <div className="text-xl font-bold">{selectedUser.user.lastRiskScore?.toFixed(1) || 'N/A'}/100</div>
                                            </div>
                                            <div className="bg-green-50 p-3 rounded">
                                                <div className="text-sm text-green-600">Suspicious Activities</div>
                                                <div className="text-xl font-bold">{selectedUser.user.suspiciousActivityCount || 0}</div>
                                            </div>
                                            <div className="bg-purple-50 p-3 rounded">
                                                <div className="text-sm text-purple-600">Devices</div>
                                                <div className="text-xl font-bold">{selectedUser.devices?.length || 0}</div>
                                            </div>
                                            <div className="bg-yellow-50 p-3 rounded">
                                                <div className="text-sm text-yellow-600">Security Events</div>
                                                <div className="text-xl font-bold">{selectedUser.securityEvents?.length || 0}</div>
                                            </div>
                                        </div>
                                    </div>

                                    {selectedUser.user.riskExplanation && (
                                        <div>
                                            <h3 className="text-lg font-semibold mb-2">Risk Score Explanation</h3>
                                            {renderRiskExplanation(selectedUser.user.riskExplanation)}
                                        </div>
                                    )}

                                    <div>
                                        <h3 className="text-lg font-semibold mb-2">Recent Login History</h3>
                                        <div className="space-y-2">
                                            {selectedUser.user.loginHistory?.slice().reverse().map((login, idx) => (
                                                <div key={idx} className="border rounded p-3 text-sm">
                                                    <div className="flex justify-between">
                                                        <span>{login.ipAddress}</span>
                                                        <span className={`px-2 py-1 rounded ${
                                                            login.riskScore >= 75 ? 'bg-red-100 text-red-800' :
                                                            login.riskScore >= 55 ? 'bg-yellow-100 text-yellow-800' :
                                                            'bg-green-100 text-green-800'
                                                        }`}>
                                                            Risk: {login.riskScore?.toFixed(1) || 'N/A'}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs text-gray-500 mt-1">
                                                        {new Date(login.timestamp).toLocaleString()} • {login.riskDecision}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AdminDashboardAdvanced;
