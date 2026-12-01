import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Boxes, ShieldCheck } from 'lucide-react';
import { Bell } from '@phosphor-icons/react';
import { axiosClient } from '../../lib/axiosClient';

interface Notification {
  id: string;
  type: string;
  title: string;
  body?: string | null;
  isRead: boolean;
  createdAt: string;
}

type TimeTab = 'today' | 'week' | 'earlier';

const typeIcon: Record<string, React.ComponentType<{ className?: string }>> = {
  EXPIRY: AlertTriangle,
  LOW_STOCK: Boxes,
  APPROVAL: ShieldCheck,
  SYSTEM: Bell,
};

function formatRelativeTime(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TimeTab>('today');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get<{ notifications: Notification[]; unreadCount: number }>('/notifications');
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    } catch (err: any) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const filteredNotifications = useMemo(() => {
    // Calendar-based buckets: Today is the current date, This Week is the
    // rolling 7 days *including today*, Earlier is anything before that.
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;

    return notifications
      .filter((n) => {
        const created = new Date(n.createdAt).getTime();
        if (activeTab === 'today') return created >= startOfToday;
        if (activeTab === 'week') return created >= sevenDaysAgo;
        return created < sevenDaysAgo;
      })
      .slice(0, 6);
  }, [notifications, activeTab]);

  const markRead = async (id: string) => {
    try {
      await axiosClient.post(`/notifications/${id}/read`);
      loadNotifications();
    } catch (err: any) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-surface border border-line text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer shadow-xs"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#EA4335] rounded-full" />
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[380px] max-w-[calc(100vw-2rem)] bg-surface rounded-2xl border border-line shadow-xl z-50 overflow-hidden animate-in fade-in duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-4 pt-4 pb-3">
            <h3 className="text-sm font-semibold text-ink">Notification Center</h3>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate('/alerts/notifications');
              }}
              className="px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-surface-2 text-xs font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              See All
            </button>
          </div>

          {/* Segmented Tabs */}
          <div className="px-4 pb-3">
            <div className="grid grid-cols-3 bg-surface-2 p-1 rounded-xl border border-line/60">
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'week', label: 'This Week' },
                  { id: 'earlier', label: 'Earlier' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-[340px] overflow-y-auto divide-y divide-line border-t border-line">
            {loading && notifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-ink-muted">Loading notifications...</div>
            ) : filteredNotifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-ink-muted">
                No notifications in this period.
              </div>
            ) : (
              filteredNotifications.map((n) => {
                const Icon = typeIcon[n.type] ?? Bell;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (!n.isRead) markRead(n.id);
                    }}
                    className="w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-surface-2/60 transition-colors cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-full border border-line bg-surface-2 flex items-center justify-center shrink-0 text-ink-2">
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!n.isRead && (
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                          )}
                          <p className="text-xs font-semibold text-ink truncate">{n.title}</p>
                        </div>
                        <span className="text-[11px] text-ink-faint shrink-0">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      {n.body && (
                        <p className="mt-1 text-xs text-ink-muted line-clamp-2 leading-relaxed">
                          {n.body}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
