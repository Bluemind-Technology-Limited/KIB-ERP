import { Check, Copy } from 'lucide-react';
import { FormModal } from '../../../components/ui/FormModal';

const ROLE_OPTIONS = [
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
  { value: 'EXECUTIVE_ADMIN', label: 'Executive Admin' },
  { value: 'PRODUCTION_MANAGER', label: 'Production Manager' },
  { value: 'PRODUCTION_SUPERVISOR', label: 'Production Supervisor' },
  { value: 'GRINDING_SUPERVISOR', label: 'Grinding Supervisor' },
  { value: 'STORE_OFFICER', label: 'Store Officer (Stock Manager)' },
  { value: 'PROCUREMENT_OFFICER', label: 'Procurement Officer' },
  { value: 'QC', label: 'QC' },
  { value: 'HEAD_OF_QC', label: 'Head of QC' },
];

const inputClass =
  'w-full bg-surface-2 border border-line rounded-full py-2.5 px-4 text-xs text-ink focus:outline-none focus:border-[#EA4335]';
const labelClass = 'block text-xs font-semibold text-ink mb-1.5';

interface ProvisionUserModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  newUser: { firstName: string; lastName: string; email: string; role: string };
  setNewUser: (u: { firstName: string; lastName: string; email: string; role: string }) => void;
  lastTempPass: string | null;
  welcomeEmailSent: boolean | null;
  provisionedEmail: string;
  copiedText: boolean;
  onCopyPassword: () => void;
  error?: string | null;
}

export function ProvisionUserModal({
  open,
  onClose,
  onSubmit,
  isSubmitting,
  newUser,
  setNewUser,
  lastTempPass,
  welcomeEmailSent,
  provisionedEmail,
  copiedText,
  onCopyPassword,
  error,
}: ProvisionUserModalProps) {
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Provision New User"
      onSubmit={onSubmit}
      submitLabel={isSubmitting ? 'Provisioning…' : 'Provision Account'}
      isSubmitting={isSubmitting}
      error={error}
    >
      {lastTempPass && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
            User created. Temporary password:
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-sm font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
              {lastTempPass}
            </span>
            <button
              type="button"
              onClick={onCopyPassword}
              className="h-7 px-2 border border-emerald-200 hover:bg-emerald-100 text-xs font-semibold rounded-md flex items-center gap-1 transition-colors cursor-pointer bg-surface dark:border-emerald-500/30 dark:hover:bg-emerald-500/15"
            >
              {copiedText ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
              )}
            </button>
          </div>
          <p className="text-[9px] text-emerald-600 mt-1 dark:text-emerald-300">
            Copy and provide this to the user now — it is shown only once.
          </p>
          {welcomeEmailSent === true && (
            <p className="text-[9px] font-semibold text-emerald-700 mt-1 dark:text-emerald-300">
              A welcome email with these details was sent to {provisionedEmail}.
            </p>
          )}
          {welcomeEmailSent === false && (
            <p className="text-[9px] font-semibold text-amber-600 mt-1 dark:text-amber-300">
              The welcome email could not be sent — share these details manually.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>First Name</label>
          <input
            type="text"
            placeholder="e.g. Isaac"
            value={newUser.firstName}
            onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })}
            className={inputClass}
            required
          />
        </div>
        <div>
          <label className={labelClass}>Last Name</label>
          <input
            type="text"
            placeholder="e.g. Wayne"
            value={newUser.lastName}
            onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })}
            className={inputClass}
            required
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Email Address</label>
        <input
          type="email"
          placeholder="name@kib.group"
          value={newUser.email}
          onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
          className={inputClass}
          required
        />
      </div>

      <div>
        <label className={labelClass}>Access Role Policy</label>
        <select
          value={newUser.role}
          onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
          className={inputClass}
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
    </FormModal>
  );
}

interface EditUserModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  email: string;
  editForm: { firstName: string; lastName: string; role: string };
  setEditForm: (f: { firstName: string; lastName: string; role: string }) => void;
  error?: string | null;
}

export function EditUserModal({
  open,
  onClose,
  onSubmit,
  isSubmitting,
  email,
  editForm,
  setEditForm,
  error,
}: EditUserModalProps) {
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Edit User"
      onSubmit={onSubmit}
      submitLabel={isSubmitting ? 'Saving…' : 'Save Changes'}
      isSubmitting={isSubmitting}
      error={error}
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>First Name</label>
          <input
            type="text"
            value={editForm.firstName}
            onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
            className={inputClass}
            required
          />
        </div>
        <div>
          <label className={labelClass}>Last Name</label>
          <input
            type="text"
            value={editForm.lastName}
            onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
            className={inputClass}
            required
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Email Address</label>
        <input
          type="email"
          value={email}
          disabled
          className="w-full bg-surface-3/60 border border-line rounded-full py-2.5 px-4 text-xs text-ink-muted cursor-not-allowed"
        />
        <p className="text-[10px] text-ink-muted mt-1 px-2">Email cannot be changed</p>
      </div>

      <div>
        <label className={labelClass}>Access Role Policy</label>
        <select
          value={editForm.role}
          onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
          className={inputClass}
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
    </FormModal>
  );
}

