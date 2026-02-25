import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    LayoutDashboard, FileText, Users, MessageSquare, TrendingUp,
    Upload, ChevronLeft, Activity, BarChart3, Clock, UserPlus, Trash2, Sparkles
} from 'lucide-react';
import api from '../api/client';

export default function Dashboard() {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const [stats, setStats] = useState(null);
    const [recentQuestions, setRecentQuestions] = useState([]);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);

    // Invite form
    const [showInvite, setShowInvite] = useState(false);
    const [inviteForm, setInviteForm] = useState({ email: '', name: '', password: '' });
    const [inviteError, setInviteError] = useState('');
    const [inviteSuccess, setInviteSuccess] = useState('');

    useEffect(() => {
        if (user.role !== 'admin') {
            navigate('/chat');
            return;
        }
        loadDashboard();
    }, []);

    const loadDashboard = async () => {
        try {
            const [statsRes, questionsRes, membersRes] = await Promise.all([
                api.get('/analytics/usage'),
                api.get('/analytics/popular-questions'),
                api.get('/workspace/members'),
            ]);
            setStats(statsRes.data.stats);
            setRecentQuestions(questionsRes.data.questions);
            setMembers(membersRes.data.members);
        } catch (err) {
            console.error('Dashboard load error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleInvite = async (e) => {
        e.preventDefault();
        setInviteError('');
        setInviteSuccess('');
        try {
            await api.post('/workspace/invite', inviteForm);
            setInviteSuccess(`${inviteForm.name} invited successfully!`);
            setInviteForm({ email: '', name: '', password: '' });
            setShowInvite(false);
            loadDashboard();
        } catch (err) {
            setInviteError(err.response?.data?.error || 'Failed to invite');
        }
    };

    const removeMember = async (id) => {
        if (!confirm('Remove this member?')) return;
        try {
            await api.delete(`/workspace/members/${id}`);
            loadDashboard();
        } catch (err) {
            console.error('Remove error:', err);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface-950">
                <div className="w-8 h-8 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
            </div>
        );
    }

    const statCards = [
        { label: 'Documents', value: stats?.total_documents || 0, icon: FileText, color: 'from-blue-500 to-blue-700' },
        { label: 'Ready Docs', value: stats?.ready_documents || 0, icon: Activity, color: 'from-emerald-500 to-emerald-700' },
        { label: 'Knowledge Chunks', value: stats?.total_chunks || 0, icon: BarChart3, color: 'from-purple-500 to-purple-700' },
        { label: 'Team Members', value: stats?.total_users || 0, icon: Users, color: 'from-amber-500 to-amber-700' },
        { label: 'Conversations', value: stats?.total_chats || 0, icon: MessageSquare, color: 'from-pink-500 to-pink-700' },
        { label: 'Total Messages', value: stats?.total_messages || 0, icon: TrendingUp, color: 'from-cyan-500 to-cyan-700' },
    ];

    return (
        <div className="min-h-screen bg-surface-950">
            {/* Header */}
            <header className="glass-light border-b border-surface-800 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => navigate('/chat')} className="text-surface-400 hover:text-surface-200 transition-colors">
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <div className="flex items-center gap-2">
                            <LayoutDashboard className="w-5 h-5 text-primary-400" />
                            <h1 className="text-lg font-semibold text-surface-100">Admin Dashboard</h1>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/documents')} className="btn-ghost flex items-center gap-2">
                            <FileText className="w-4 h-4" /> Documents
                        </button>
                        <button onClick={() => navigate('/chat')} className="btn-primary flex items-center gap-2">
                            <Sparkles className="w-4 h-4" /> Chat
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                    {statCards.map((card) => (
                        <div key={card.label} className="glass rounded-2xl p-4 animate-fade-in hover:scale-105 transition-transform">
                            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center mb-3 shadow-lg`}>
                                <card.icon className="w-5 h-5 text-white" />
                            </div>
                            <p className="text-2xl font-bold text-surface-100">{card.value}</p>
                            <p className="text-xs text-surface-500 mt-0.5">{card.label}</p>
                        </div>
                    ))}
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                    {/* Team Members */}
                    <div className="glass rounded-2xl p-6">
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-base font-semibold text-surface-200 flex items-center gap-2">
                                <Users className="w-5 h-5 text-primary-400" /> Team Members
                            </h2>
                            <button onClick={() => setShowInvite(!showInvite)} className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1">
                                <UserPlus className="w-3.5 h-3.5" /> Invite
                            </button>
                        </div>

                        {/* Invite Form */}
                        {showInvite && (
                            <form onSubmit={handleInvite} className="mb-5 p-4 bg-surface-800/50 rounded-xl space-y-3 animate-fade-in">
                                {inviteError && <p className="text-danger text-xs">{inviteError}</p>}
                                <input type="text" className="input text-sm" placeholder="Name" value={inviteForm.name} onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })} required />
                                <input type="email" className="input text-sm" placeholder="Email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} required />
                                <input type="password" className="input text-sm" placeholder="Password" value={inviteForm.password} onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })} required minLength={6} />
                                <button type="submit" className="btn-primary w-full text-sm py-2">Send Invite</button>
                            </form>
                        )}

                        {inviteSuccess && <p className="text-success text-sm mb-3 animate-fade-in">{inviteSuccess}</p>}

                        <div className="space-y-2">
                            {members.map((m) => (
                                <div key={m.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-surface-800/40 transition-colors group">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500/20 to-primary-700/20 flex items-center justify-center text-primary-300 font-semibold text-sm">
                                            {m.name.charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-surface-200">{m.name}</p>
                                            <p className="text-xs text-surface-500">{m.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`badge ${m.role === 'admin' ? 'badge-ready' : 'badge-processing'}`}>{m.role}</span>
                                        {m.role !== 'admin' && (
                                            <button onClick={() => removeMember(m.id)} className="opacity-0 group-hover:opacity-100 text-surface-500 hover:text-danger transition-all">
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Recent Questions */}
                    <div className="glass rounded-2xl p-6">
                        <h2 className="text-base font-semibold text-surface-200 flex items-center gap-2 mb-5">
                            <Clock className="w-5 h-5 text-primary-400" /> Recent Questions
                        </h2>
                        {recentQuestions.length === 0 ? (
                            <div className="text-center text-surface-500 py-8 text-sm">
                                <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                No questions asked yet
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {recentQuestions.map((q, i) => (
                                    <div key={i} className="p-3 rounded-xl bg-surface-800/30 hover:bg-surface-800/50 transition-colors">
                                        <p className="text-sm text-surface-300 leading-relaxed">"{q.content}"</p>
                                        <p className="text-xs text-surface-600 mt-1">
                                            {new Date(q.created_at).toLocaleString()}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}
