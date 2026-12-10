import { useState, useEffect } from 'react';
import { X, MessageSquare, Clock, Plus, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import routeMap from '../route_map.json';

interface Session {
  id: number;
  session_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  space_type?: string;
}

interface SessionHistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  isCloudMode: () => boolean;
  cloudSpaceSlug: string;
  cloudToken: string;
  customEndpoint?: string;
}

export default function SessionHistoryPanel({
  isOpen,
  onClose,
  activeSessionId,
  onSelectSession,
  isCloudMode,
  cloudSpaceSlug,
  cloudToken,
  customEndpoint
}: SessionHistoryPanelProps) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modifyMenuKey, setModifyMenuKey] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const sessionKey = (s: Session) => s.session_id || String(s.id);

  const getBackendUrl = (endpoint: string) => {
    if (isCloudMode()) {
      return `${routeMap.backend_url}/api/spaces/${cloudSpaceSlug}/${endpoint}`;
    }
    return customEndpoint || `http://localhost:${window.location.port === '3000' ? '8080' : window.location.port}/${endpoint}`;
  };

  const cloudAuthHeaders = (): Record<string, string> => {
    return isCloudMode() ? { 'Authorization': `Bearer ${cloudToken}` } : {};
  };

  const fetchSessions = async () => {
    setLoading(true);
    setError(null);
    try {
      // In cloud mode, fetch conversations for the current space.
      // In local mode, fetch local sessions.
      const endpoint = isCloudMode() ? 'conversations' : 'sessions';
      const url = getBackendUrl(endpoint);
      
      const res = await fetch(url, { headers: cloudAuthHeaders() });
      if (!res.ok) {
        throw new Error(`Failed to fetch history: ${res.statusText}`);
      }
      const data = await res.json();
      setSessions(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSessions();
    }
  }, [isOpen, isCloudMode(), cloudSpaceSlug]);

  const handleNewSession = () => {
    const newSessionId = `session_${Date.now()}`;
    onSelectSession(newSessionId);
    onClose();
  };

  const renameSession = async (session: Session) => {
    const title = draftTitle.trim();
    setEditingKey(null);
    if (!title || title === session.title) return;
    try {
      if (isCloudMode()) {
        const res = await fetch(`${routeMap.backend_url}/api/conversations/${session.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...cloudAuthHeaders() },
          body: JSON.stringify({ title }),
        });
        if (!res.ok) throw new Error(`Rename failed: ${res.status}`);
      } else {
        const res = await fetch(getBackendUrl(`sessions/${session.session_id}`), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        });
        if (!res.ok) throw new Error(`Rename failed: ${res.status}`);
      }
      setSessions((prev) => prev.map((s) => (sessionKey(s) === sessionKey(session) ? { ...s, title } : s)));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const deleteSession = async (session: Session) => {
    const key = sessionKey(session);
    setModifyMenuKey(null);
    if (!window.confirm(`Delete "${session.title || key}"? This cannot be undone.`)) return;
    try {
      if (isCloudMode()) {
        const res = await fetch(`${routeMap.backend_url}/api/conversations/${session.id}`, {
          method: 'DELETE',
          headers: cloudAuthHeaders(),
        });
        if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
      } else {
        const res = await fetch(getBackendUrl(`sessions/${session.session_id}`), { method: 'DELETE' });
        if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
      }
      const remaining = sessions.filter((s) => sessionKey(s) !== key);
      setSessions(remaining);
      if (activeSessionId === key || activeSessionId === String(session.id)) {
        onSelectSession(remaining[0] ? sessionKey(remaining[0]) : `session_${Date.now()}`);
        onClose();
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return 'Recently';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-sm z-40 transition-opacity"
          onClick={onClose}
        />
      )}
      
      {/* Sidebar Panel */}
      <div 
        className={`fixed top-0 right-0 h-full w-80 bg-[var(--bg-card)] border-l border-[var(--border)] shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col transition-colors duration-300 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)] bg-[var(--bg-elevated)] transition-colors duration-300">
          <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0db7ed]" />
            History
          </h2>
          <button 
            onClick={onClose}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-md transition-colors"
          >
            <X className="w-4 h-4 text-[var(--text-muted)]" />
          </button>
        </div>

        <div className="p-4 bg-[var(--bg-elevated)] border-b border-[var(--border)] transition-colors duration-300">
          <button
            onClick={handleNewSession}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-[#0db7ed] hover:bg-[#008bb9] text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            New Workspace
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loading ? (
            <div className="text-center py-8 text-xs font-medium text-[var(--text-muted)]">Loading history...</div>
          ) : error ? (
            <div className="text-center py-8 text-xs font-medium text-red-500 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-100 dark:border-red-900/30">{error}</div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-8 text-xs font-medium text-[var(--text-muted)]">No past workspaces found.</div>
          ) : (
            sessions.map((session) => {
              const isActive = activeSessionId === session.session_id || activeSessionId === String(session.id);
              const key = sessionKey(session);
              return (
                <div key={session.id || session.session_id} className="relative">
                <button
                  onClick={() => {
                    if (editingKey === key) return;
                    onSelectSession(session.session_id || String(session.id));
                    onClose();
                  }}
                  className={`w-full text-left p-3 rounded-lg border transition-all group relative ${
                    isActive
                      ? 'bg-[var(--accent-glow)] border-[#0db7ed] shadow-sm'
                      : 'bg-[var(--bg-elevated)] border-[var(--border)] hover:border-[#0db7ed]/30 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <MessageSquare className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      isActive ? 'text-[#0db7ed]' : 'text-[var(--text-muted)]'
                    }`} />
                    <div className="flex-1 min-w-0">
                      {editingKey === key ? (
                        <input
                          autoFocus
                          value={draftTitle}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onBlur={() => void renameSession(session)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                            if (e.key === 'Escape') setEditingKey(null);
                          }}
                          className="w-full bg-white/70 dark:bg-black/20 border border-[#0db7ed]/50 rounded px-1.5 py-0.5 text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
                        />
                      ) : (
                        <p className={`text-xs font-semibold truncate ${
                          isActive ? 'text-[#008bb9] dark:text-[#0db7ed]' : 'text-[var(--text-primary)]'
                        }`}>
                          {session.title || session.session_id}
                        </p>
                      )}
                      <p className="text-[10px] text-[var(--text-muted)] mt-1 font-medium flex items-center justify-between">
                        {formatDate(session.updated_at || session.created_at)}
                        {session.space_type && (
                          <span className="bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded uppercase tracking-wider text-[8px] text-[var(--text-muted)] border border-[var(--border)]">
                            {session.space_type}
                          </span>
                        )}
                      </p>
                    </div>
                    {editingKey !== key && (
                      <span
                        role="button"
                        title="Modify session"
                        onClick={(e) => {
                          e.stopPropagation();
                          setModifyMenuKey(modifyMenuKey === key ? null : key);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-0.5 shrink-0 text-[var(--text-muted)] hover:text-[#0db7ed] transition-opacity"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                </button>
                {modifyMenuKey === key && (
                  <div className="absolute right-2 top-full z-20 mt-1 w-40 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] shadow-xl py-1">
                    <button
                      onClick={() => { setModifyMenuKey(null); setDraftTitle(session.title || ''); setEditingKey(key); }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Rename
                    </button>
                    <button
                      onClick={() => void deleteSession(session)}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
