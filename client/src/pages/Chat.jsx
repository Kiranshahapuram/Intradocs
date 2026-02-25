import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Send, Plus, MessageSquare, Trash2, ChevronDown, FileText,
    Sparkles, Menu, X, LayoutDashboard, LogOut, BookOpen
} from 'lucide-react';
import api from '../api/client';

export default function Chat() {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const messagesEndRef = useRef(null);

    const [conversations, setConversations] = useState([]);
    const [activeChatId, setActiveChatId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(true);

    useEffect(() => {
        loadConversations();
    }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const loadConversations = async () => {
        try {
            const { data } = await api.get('/chat/conversations');
            setConversations(data.conversations);
        } catch (err) {
            console.error('Failed to load conversations:', err);
        }
    };

    const loadChat = async (chatId) => {
        try {
            setActiveChatId(chatId);
            const { data } = await api.get(`/chat/history/${chatId}`);
            setMessages(data.messages);
        } catch (err) {
            console.error('Failed to load chat:', err);
        }
    };

    const newChat = () => {
        setActiveChatId(null);
        setMessages([]);
        setInput('');
    };

    const sendMessage = async () => {
        if (!input.trim() || loading) return;

        const userMessage = input.trim();
        setInput('');
        setMessages((prev) => [...prev, { role: 'user', content: userMessage, id: Date.now() }]);
        setLoading(true);

        try {
            const { data } = await api.post('/chat/message', {
                message: userMessage,
                chatId: activeChatId,
            });

            if (!activeChatId) {
                setActiveChatId(data.chatId);
            }

            setMessages((prev) => [...prev, data.message]);
            loadConversations();
        } catch (err) {
            setMessages((prev) => [
                ...prev,
                {
                    role: 'assistant',
                    content: 'Sorry, I encountered an error. Please try again.',
                    id: Date.now(),
                    sources: [],
                },
            ]);
        } finally {
            setLoading(false);
        }
    };

    const deleteChat = async (e, chatId) => {
        e.stopPropagation();
        try {
            await api.delete(`/chat/${chatId}`);
            if (activeChatId === chatId) {
                newChat();
            }
            loadConversations();
        } catch (err) {
            console.error('Failed to delete chat:', err);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <div className="h-screen flex bg-surface-950">
            {/* Sidebar */}
            <div
                className={`${sidebarOpen ? 'w-72' : 'w-0'} transition-all duration-300 overflow-hidden flex-shrink-0`}
            >
                <div className="w-72 h-full bg-surface-900 border-r border-surface-800 flex flex-col">
                    {/* Sidebar Header */}
                    <div className="p-4 border-b border-surface-800">
                        <div className="flex items-center gap-2 mb-4">
                            <Sparkles className="w-6 h-6 text-primary-400" />
                            <span className="font-bold text-lg text-surface-100">IntraDocs AI</span>
                        </div>
                        <button onClick={newChat} className="btn-primary w-full flex items-center justify-center gap-2 py-2.5">
                            <Plus className="w-4 h-4" /> New Chat
                        </button>
                    </div>

                    {/* Conversations List */}
                    <div className="flex-1 overflow-y-auto p-3 space-y-1">
                        {conversations.length === 0 ? (
                            <div className="text-center text-surface-500 text-sm py-8">
                                <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                No conversations yet
                            </div>
                        ) : (
                            conversations.map((conv) => (
                                <div
                                    key={conv.id}
                                    onClick={() => loadChat(conv.id)}
                                    className={`group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all text-sm
                    ${activeChatId === conv.id
                                            ? 'bg-primary-600/15 text-primary-300 border border-primary-500/20'
                                            : 'text-surface-300 hover:bg-surface-800 border border-transparent'
                                        }`}
                                >
                                    <MessageSquare className="w-4 h-4 flex-shrink-0 opacity-60" />
                                    <span className="truncate flex-1">{conv.title}</span>
                                    <button
                                        onClick={(e) => deleteChat(e, conv.id)}
                                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:text-danger rounded"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Sidebar Footer */}
                    <div className="p-3 border-t border-surface-800 space-y-1">
                        {user.role === 'admin' && (
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-surface-400 hover:bg-surface-800 hover:text-surface-200 transition-all"
                            >
                                <LayoutDashboard className="w-4 h-4" /> Dashboard
                            </button>
                        )}
                        <button
                            onClick={() => navigate('/documents')}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-surface-400 hover:bg-surface-800 hover:text-surface-200 transition-all"
                        >
                            <BookOpen className="w-4 h-4" /> Documents
                        </button>
                        <button
                            onClick={logout}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-surface-400 hover:bg-surface-800 hover:text-danger transition-all"
                        >
                            <LogOut className="w-4 h-4" /> Sign Out
                        </button>
                        <div className="px-3 py-2 text-xs text-surface-600">
                            {user.name} · {user.role}
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Header */}
                <div className="h-14 border-b border-surface-800 flex items-center px-4 gap-3 glass-light">
                    <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-surface-400 hover:text-surface-200 transition-colors">
                        {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                    <h2 className="text-sm font-medium text-surface-300">
                        {activeChatId ? 'Conversation' : 'New Conversation'}
                    </h2>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto">
                    {messages.length === 0 ? (
                        <div className="h-full flex items-center justify-center">
                            <div className="text-center animate-fade-in max-w-lg">
                                <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-primary-500/20 to-primary-700/20 rounded-3xl flex items-center justify-center" style={{ animation: 'pulse-glow 3s ease-in-out infinite' }}>
                                    <Sparkles className="w-10 h-10 text-primary-400" />
                                </div>
                                <h3 className="text-2xl font-semibold text-surface-200 mb-2">Ask anything about your company docs</h3>
                                <p className="text-surface-500 text-sm mb-8">I'll search through your knowledge base and provide answers with citations.</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                                    {[
                                        'What is our leave policy?',
                                        'How to request reimbursement?',
                                        'What are the onboarding steps?',
                                        'Explain the code review process',
                                    ].map((q) => (
                                        <button
                                            key={q}
                                            onClick={() => { setInput(q); }}
                                            className="p-3 rounded-xl border border-surface-800 text-surface-400 text-sm hover:bg-surface-800/50 hover:text-surface-200 hover:border-surface-700 transition-all text-left"
                                        >
                                            "{q}"
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
                            {messages.map((msg, i) => (
                                <div key={msg.id || i} className="animate-fade-in">
                                    <div className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                        {msg.role === 'assistant' && (
                                            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center flex-shrink-0 mt-1">
                                                <Sparkles className="w-4 h-4 text-white" />
                                            </div>
                                        )}
                                        <div
                                            className={`max-w-[80%] rounded-2xl px-4 py-3 ${msg.role === 'user'
                                                    ? 'bg-primary-600 text-white rounded-br-md'
                                                    : 'glass-light rounded-bl-md'
                                                }`}
                                        >
                                            <div className="chat-content text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</div>

                                            {/* Citations */}
                                            {msg.sources && msg.sources.length > 0 && (
                                                <SourcesDropdown sources={msg.sources} />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {loading && (
                                <div className="flex gap-3 animate-fade-in">
                                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center flex-shrink-0">
                                        <Sparkles className="w-4 h-4 text-white" />
                                    </div>
                                    <div className="glass-light rounded-2xl rounded-bl-md px-4 py-3">
                                        <div className="flex gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-primary-400" style={{ animation: 'typing 1.2s infinite' }} />
                                            <span className="w-2 h-2 rounded-full bg-primary-400" style={{ animation: 'typing 1.2s infinite 0.2s' }} />
                                            <span className="w-2 h-2 rounded-full bg-primary-400" style={{ animation: 'typing 1.2s infinite 0.4s' }} />
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>

                {/* Input */}
                <div className="p-4 border-t border-surface-800">
                    <div className="max-w-3xl mx-auto relative">
                        <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyPress}
                            placeholder="Ask a question about your company documents..."
                            rows={1}
                            className="input pr-12 resize-none py-3.5"
                            style={{ minHeight: '52px', maxHeight: '120px' }}
                        />
                        <button
                            onClick={sendMessage}
                            disabled={!input.trim() || loading}
                            className="absolute right-2 bottom-2 w-9 h-9 flex items-center justify-center rounded-lg bg-primary-600 text-white hover:bg-primary-500 disabled:opacity-30 disabled:hover:bg-primary-600 transition-all"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Expandable citations component
function SourcesDropdown({ sources }) {
    const [open, setOpen] = useState(false);

    return (
        <div className="mt-3 border-t border-surface-700/50 pt-2">
            <button
                onClick={() => setOpen(!open)}
                className="flex items-center gap-1.5 text-xs text-primary-400 hover:text-primary-300 transition-colors"
            >
                <FileText className="w-3.5 h-3.5" />
                {sources.length} source{sources.length !== 1 ? 's' : ''}
                <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="mt-2 space-y-2 animate-fade-in">
                    {sources.map((src, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-surface-800/60 text-xs">
                            <div className="flex items-center gap-1.5 text-primary-300 font-medium mb-1">
                                <FileText className="w-3 h-3" />
                                {src.document_name} · Page {src.page_number}
                                <span className="ml-auto text-surface-500">{Math.round(src.similarity * 100)}% match</span>
                            </div>
                            <p className="text-surface-400 leading-relaxed">{src.content_preview}</p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
