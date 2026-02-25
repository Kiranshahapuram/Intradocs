import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FileText, Upload, Trash2, ChevronLeft, RefreshCw,
    FileUp, CheckCircle2, AlertCircle, Clock, HardDrive, Sparkles
} from 'lucide-react';
import api from '../api/client';

export default function Documents() {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const fileInputRef = useRef(null);

    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [dragOver, setDragOver] = useState(false);

    useEffect(() => {
        loadDocuments();
    }, []);

    // Auto-refresh to check processing status
    useEffect(() => {
        const hasProcessing = documents.some((d) => d.status === 'processing');
        if (hasProcessing) {
            const interval = setInterval(loadDocuments, 5000);
            return () => clearInterval(interval);
        }
    }, [documents]);

    const loadDocuments = async () => {
        try {
            const { data } = await api.get('/documents');
            setDocuments(data.documents);
        } catch (err) {
            console.error('Load docs error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleUpload = async (files) => {
        if (!files || files.length === 0) return;
        setUploading(true);

        try {
            for (const file of files) {
                const formData = new FormData();
                formData.append('document', file);
                await api.post('/documents/upload', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }
            loadDocuments();
        } catch (err) {
            alert(err.response?.data?.error || 'Upload failed');
        } finally {
            setUploading(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        handleUpload(e.dataTransfer.files);
    };

    const deleteDoc = async (id) => {
        if (!confirm('Delete this document and all its chunks?')) return;
        try {
            await api.delete(`/documents/${id}`);
            loadDocuments();
        } catch (err) {
            console.error('Delete error:', err);
        }
    };

    const formatSize = (bytes) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    const statusConfig = {
        processing: { icon: Clock, badge: 'badge-processing', label: 'Processing' },
        ready: { icon: CheckCircle2, badge: 'badge-ready', label: 'Ready' },
        failed: { icon: AlertCircle, badge: 'badge-failed', label: 'Failed' },
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface-950">
                <div className="w-8 h-8 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-surface-950">
            {/* Header */}
            <header className="glass-light border-b border-surface-800 sticky top-0 z-10">
                <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => navigate('/chat')} className="text-surface-400 hover:text-surface-200 transition-colors">
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <div className="flex items-center gap-2">
                            <FileText className="w-5 h-5 text-primary-400" />
                            <h1 className="text-lg font-semibold text-surface-100">Knowledge Base</h1>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={loadDocuments} className="btn-ghost flex items-center gap-2 text-xs">
                            <RefreshCw className="w-3.5 h-3.5" /> Refresh
                        </button>
                        <button onClick={() => navigate('/chat')} className="btn-primary flex items-center gap-2 text-xs">
                            <Sparkles className="w-3.5 h-3.5" /> Chat
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
                {/* Upload Zone (admin only) */}
                {user.role === 'admin' && (
                    <div
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`relative glass rounded-2xl p-8 text-center cursor-pointer transition-all
              ${dragOver ? 'border-primary-400 bg-primary-500/5 scale-[1.01]' : 'hover:border-surface-600'}
              ${uploading ? 'pointer-events-none opacity-60' : ''}`}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            accept=".pdf,.docx,.txt"
                            multiple
                            onChange={(e) => handleUpload(e.target.files)}
                        />
                        <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-primary-500/15 to-primary-700/15 rounded-2xl flex items-center justify-center">
                            {uploading ? (
                                <div className="w-6 h-6 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
                            ) : (
                                <FileUp className="w-8 h-8 text-primary-400" />
                            )}
                        </div>
                        <p className="text-surface-200 font-medium mb-1">
                            {uploading ? 'Uploading...' : 'Drop files here or click to upload'}
                        </p>
                        <p className="text-xs text-surface-500">Supports PDF, DOCX, TXT · Max 20MB per file</p>
                    </div>
                )}

                {/* Document List */}
                <div className="space-y-3">
                    {documents.length === 0 ? (
                        <div className="glass rounded-2xl p-12 text-center">
                            <HardDrive className="w-12 h-12 text-surface-600 mx-auto mb-3" />
                            <p className="text-surface-400 mb-1">No documents uploaded yet</p>
                            <p className="text-xs text-surface-600">Upload company documents to build your knowledge base</p>
                        </div>
                    ) : (
                        documents.map((doc) => {
                            const config = statusConfig[doc.status];
                            const StatusIcon = config.icon;
                            return (
                                <div key={doc.id} className="glass rounded-xl p-4 flex items-center gap-4 animate-fade-in group hover:border-surface-600 transition-all">
                                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary-500/15 to-primary-700/15 flex items-center justify-center flex-shrink-0">
                                        <FileText className="w-5 h-5 text-primary-400" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-surface-200 truncate">{doc.original_name}</p>
                                        <div className="flex items-center gap-3 mt-1 text-xs text-surface-500">
                                            <span>{formatSize(doc.file_size)}</span>
                                            <span>·</span>
                                            <span>{doc.file_type.toUpperCase()}</span>
                                            {doc.chunk_count > 0 && (
                                                <>
                                                    <span>·</span>
                                                    <span>{doc.chunk_count} chunks</span>
                                                </>
                                            )}
                                            <span>·</span>
                                            <span>by {doc.uploaded_by_name}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 flex-shrink-0">
                                        <span className={`badge ${config.badge}`}>
                                            <StatusIcon className="w-3 h-3" />
                                            {config.label}
                                        </span>
                                        {user.role === 'admin' && (
                                            <button
                                                onClick={() => deleteDoc(doc.id)}
                                                className="opacity-0 group-hover:opacity-100 text-surface-500 hover:text-danger transition-all p-1"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </main>
        </div>
    );
}
