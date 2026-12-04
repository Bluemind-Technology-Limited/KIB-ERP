import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { axiosClient } from '../lib/axiosClient';
import { isR2UploadConfigured, uploadFileToR2 } from '../lib/r2Client';
import { useAuthStore } from '../stores/useAuthStore';

interface ProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  onLogout?: () => void;
}

interface ProfileData {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: string;
  phoneNumber?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  createdAt?: string;
}

/**
 * External KIB apps a super admin can jump into. Both use the Amawonda mark;
 * the stock system is rendered in grayscale so the tiles read as a suite.
 */
const EXTERNAL_APPS = [
  { name: 'Amawonda', description: 'Admin portal', href: 'https://amawonda.kibgroup.app/', mono: false },
  { name: 'Stock Manager', description: 'Farms & stock', href: 'http://farms.kibgroup.app/', mono: true },
] as const;

export default function ProfileDrawer({ open, onClose, onLogout }: ProfileDrawerProps) {
  const [clickSoundEnabled, setClickSoundEnabled] = useState<boolean>(
    () => localStorage.getItem('kib_click_sound') !== 'false'
  );

  const toggleClickSound = () => {
    setClickSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('kib_click_sound', String(next));
      return next;
    });
  };
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const setSession = useAuthStore((state) => state.setSession);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    phoneNumber: '',
  });

  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setFeedback(null);
    setPasswordFeedback(null);

    axiosClient
      .get<{ profile: ProfileData | null }>('/auth/profile', { toast: false })
      .then((res) => {
        if (!active) return;
        const p = res.data.profile;
        setProfile(p);
        setForm({
          fullName: p?.fullName ?? user?.fullName ?? '',
          phoneNumber: p?.phoneNumber ?? user?.phoneNumber ?? '',
        });
      })
      .catch(() => {
        if (!active) return;
        setForm({
          fullName: user?.fullName ?? '',
          phoneNumber: user?.phoneNumber ?? '',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, user?.fullName, user?.phoneNumber]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const displayName = profile?.fullName || user?.fullName || 'User';
  const displayEmail = profile?.email || user?.email || '';
  const displayUsername = profile?.username || user?.username || '';
  const displayRole = (profile?.role || user?.role || 'USER').replace(/_/g, ' ');
  const displayAvatar = profile?.avatarUrl ?? user?.avatarUrl ?? '/avatar.jpg';

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'Please select a valid image file.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Image must be smaller than 5 MB.' });
      return;
    }
    if (!isR2UploadConfigured()) {
      setFeedback({ type: 'error', message: 'R2 storage is not configured in environment.' });
      return;
    }

    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const publicUrl = await uploadFileToR2(file, 'avatars');
      const res = await axiosClient.patch<{ profile: ProfileData }>('/auth/profile', {
        avatarUrl: publicUrl,
      });
      const updated = res.data.profile;
      setProfile(updated);
      if (user) {
        setSession({ ...user, avatarUrl: updated.avatarUrl ?? publicUrl }, token);
      }
      setFeedback({ type: 'success', message: 'Profile photo updated.' });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.error || err?.message || 'Failed to upload profile photo.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    setFeedback(null);
    if (!form.fullName.trim()) {
      setFeedback({ type: 'error', message: 'Full name cannot be empty.' });
      return;
    }
    setSavingProfile(true);
    try {
      const res = await axiosClient.patch<{ profile: ProfileData }>('/auth/profile', {
        fullName: form.fullName.trim(),
        phoneNumber: form.phoneNumber.trim(),
      });
      const updated = res.data.profile;
      setProfile(updated);
      if (user && updated) {
        setSession(
          {
            ...user,
            fullName: updated.fullName,
            phoneNumber: updated.phoneNumber ?? undefined,
            avatarUrl: updated.avatarUrl ?? user.avatarUrl,
          },
          token
        );
      }
      setIsEditing(false);
      setFeedback({ type: 'success', message: 'Profile updated.' });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.error || 'Failed to save profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (!passwordForm.currentPassword) {
      setPasswordFeedback({ type: 'error', message: 'Enter your current password.' });
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordFeedback({ type: 'error', message: 'New password must be at least 8 characters.' });
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordFeedback({ type: 'error', message: 'New passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    try {
      await axiosClient.post('/auth/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordFeedback({ type: 'success', message: 'Password updated successfully.' });
    } catch (err: any) {
      setPasswordFeedback({
        type: 'error',
        message: err?.response?.data?.error || 'Failed to update password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-visibility duration-300 ${
        open ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
      }`}
      aria-hidden={!open}
    >
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/25 backdrop-blur-[1px] transition-opacity duration-300 ease-out ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
      />

      {/* Slide-over Panel */}
      <aside
        className={`relative z-10 w-full max-w-[420px] m-0 sm:m-3 sm:rounded-2xl bg-surface border border-line shadow-2xl flex flex-col overflow-hidden transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? 'translate-x-0' : 'translate-x-[calc(100%+1.5rem)]'
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0 group">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                title="Change profile photo"
                className="w-12 h-12 rounded-full border border-line bg-surface-2 overflow-hidden flex items-center justify-center text-sm font-bold text-ink uppercase relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#EA4335]/40"
              >
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{displayName.slice(0, 2)}</span>
                )}
                <span className="absolute inset-0 bg-black/45 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  {uploadingAvatar ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </div>

            <div className="min-w-0">
              <h2 className="text-sm font-bold text-ink truncate">{displayName}</h2>
              <p className="text-xs text-ink-muted truncate">{displayEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
              aria-label="Close profile panel"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {feedback && (
            <div
              className={`px-3 py-2 rounded-lg text-xs font-medium border ${
                feedback.type === 'error'
                  ? 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {feedback.message}
            </div>
          )}

          {loading ? (
            <div className="py-10 flex items-center justify-center text-ink-muted text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading profile...
            </div>
          ) : (
            <>
              {/* Profile Details Rows */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4 py-1">
                  <div className="flex items-center gap-2.5 text-xs text-ink-muted shrink-0">
                    <UserIcon className="w-4 h-4 text-ink-faint" />
                    <span>Full Name</span>
                  </div>
                  {isEditing ? (
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                      className="w-52 px-2.5 py-1.5 text-xs text-right bg-surface-2 border border-line rounded-lg text-ink focus:outline-none focus:border-[#EA4335]"
                    />
                  ) : (
                    <span className="text-xs font-medium text-ink truncate text-right">
                      {displayName}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4 py-1">
                  <div className="flex items-center gap-2.5 text-xs text-ink-muted shrink-0">
                    <Mail className="w-4 h-4 text-ink-faint" />
                    <span>Email</span>
                  </div>
                  <span className="text-xs font-medium text-ink truncate text-right">
                    {displayEmail}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 py-1">
                  <div className="flex items-center gap-2.5 text-xs text-ink-muted shrink-0">
                    <UserIcon className="w-4 h-4 text-ink-faint" />
                    <span>Username</span>
                  </div>
                  <span className="text-xs font-medium text-ink truncate text-right">
                    @{displayUsername}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 py-1">
                  <div className="flex items-center gap-2.5 text-xs text-ink-muted shrink-0">
                    <Phone className="w-4 h-4 text-ink-faint" />
                    <span>Phone</span>
                  </div>
                  {isEditing ? (
                    <input
                      type="tel"
                      value={form.phoneNumber}
                      placeholder="Add phone number"
                      onChange={(e) => setForm((f) => ({ ...f, phoneNumber: e.target.value }))}
                      className="w-52 px-2.5 py-1.5 text-xs text-right bg-surface-2 border border-line rounded-lg text-ink focus:outline-none focus:border-[#EA4335]"
                    />
                  ) : (
                    <span className="text-xs font-medium text-ink truncate text-right">
                      {profile?.phoneNumber || user?.phoneNumber || '—'}
                    </span>
                  )}
                </div>

                {/* View-only Role */}
                <div className="flex items-center justify-between gap-4 py-1">
                  <div className="flex items-center gap-2.5 text-xs text-ink-muted shrink-0">
                    <ShieldCheck className="w-4 h-4 text-ink-faint" />
                    <span>Role</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#EA4335]/10 text-[#EA4335] border border-[#EA4335]/20">
                      {displayRole}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordOpen((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-ink hover:text-[#EA4335] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-ink-faint" />
                    Password Settings
                  </span>
                  {isPasswordOpen ? (
                    <ChevronUp className="w-4 h-4 text-ink-muted" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-ink-muted" />
                  )}
                </button>

                {isPasswordOpen && (
                  <form onSubmit={handleChangePassword} className="mt-3 space-y-2.5">
                    {passwordFeedback && (
                      <div
                        className={`px-3 py-2 rounded-lg text-xs font-medium border ${
                          passwordFeedback.type === 'error'
                            ? 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
                            : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {passwordFeedback.message}
                      </div>
                    )}
                    <input
                      type="password"
                      placeholder="Current password"
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs bg-surface-2 border border-line rounded-lg text-ink focus:outline-none focus:border-[#EA4335]"
                    />
                    <input
                      type="password"
                      placeholder="New password (min 8 chars)"
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs bg-surface-2 border border-line rounded-lg text-ink focus:outline-none focus:border-[#EA4335]"
                    />
                    <input
                      type="password"
                      placeholder="Confirm new password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs bg-surface-2 border border-line rounded-lg text-ink focus:outline-none focus:border-[#EA4335]"
                    />
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="w-full py-2 px-3 rounded-lg bg-surface-3 hover:bg-surface-4 text-ink text-xs font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Update Password
                    </button>
                  </form>
                )}
              </div>

              {/* Apps — external KIB portals, one tile per suite app */}
              {user?.role === 'SUPER_ADMIN' && (
                <div className="pt-2">
                  <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                    Apps
                  </p>
                  <div className="flex items-start gap-5">
                    {EXTERNAL_APPS.map((app) => (
                      <a
                        key={app.href}
                        href={app.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex flex-col items-center gap-1.5"
                      >
                        <div
                          className={`flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl p-2.5 shadow-sm transition-transform duration-150 group-hover:scale-105 ${
                            app.mono ? 'bg-neutral-900' : 'bg-[#EA4335]'
                          }`}
                        >
                          <img
                            src="/amawonda-logo.png"
                            alt={`${app.name} logo`}
                            className={`max-h-full max-w-full object-contain ${app.mono ? 'grayscale' : ''}`}
                          />
                        </div>
                        <p className="text-[11px] font-medium text-ink">{app.name}</p>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Preferences */}
              <div className="pt-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-faint mb-2.5">
                  Preferences
                </p>
                <div className="flex items-center justify-between rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    {clickSoundEnabled ? (
                      <Volume2 className="w-4 h-4 text-[#EA4335]" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-ink-faint" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-ink">Click Sound</p>
                      <p className="text-[10px] text-ink-faint">Tactile audio feedback on clicks</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={clickSoundEnabled}
                    onClick={toggleClickSound}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
                      clickSoundEnabled ? 'bg-[#EA4335]' : 'bg-line-strong'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                        clickSoundEnabled ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-surface-2/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isEditing && (
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setForm({
                    fullName: profile?.fullName ?? user?.fullName ?? '',
                    phoneNumber: profile?.phoneNumber ?? user?.phoneNumber ?? '',
                  });
                }}
                className="px-4 py-2 rounded-lg border border-line bg-surface hover:bg-surface-2 text-xs font-semibold text-ink transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}

            {onLogout && !isEditing && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            )}
          </div>

          {isEditing ? (
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={savingProfile}
              className="px-4 py-2 rounded-lg bg-[#EA4335] hover:bg-[#d9382a] text-white text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              {savingProfile && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              Save Changes
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 rounded-lg bg-[#EA4335] hover:bg-[#d9382a] text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              Edit
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

