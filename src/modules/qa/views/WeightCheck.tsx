import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { axiosClient } from '../../../lib/axiosClient';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { EmptyState } from '../../../components/ui/EmptyState';
import { FormModal } from '../../../components/ui/FormModal';
import { DetailsModal, ViewButton, detailDate, detailValue } from '../../../components/ui/DetailsModal';
import { PageDescription } from '../../../components/ui/PageDescription';
import { Pagination } from '../../../components/ui/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import { useAuthStore } from '../../../stores/useAuthStore';
import { usePermissions } from '../../../lib/permissions';
import { formatNumber } from '../../../lib/format';

interface ProductOption {
  id: string;
  name: string;
  sku: string;
  unitOfMeasure?: string;
}

interface MachineOption {
  id: string;
  name: string;
  code: string;
}

interface WeightCheckRecord {
  id: string;
  sampleType: 'PIECE' | 'PACK';
  weight: string | number;
  weightUnit: 'KG' | 'G';
  half: 'FIRST' | 'SECOND';
  checkNumber: number;
  notes?: string | null;
  recordedAt: string;
  product: { id: string; name: string; sku: string };
  machine: { id: string; name: string; code: string };
  recordedBy: { id: string; fullName: string; role: string };
}

const sampleBadge: Record<string, string> = {
  PIECE: 'bg-sky-600 text-white',
  PACK: 'bg-indigo-600 text-white',
};

const sampleLabel: Record<string, string> = {
  PIECE: 'Piece',
  PACK: 'Pack',
};

const halfLabel = (half: string) => (half === 'FIRST' ? '1st half' : '2nd half');

/** YYYY-MM-DD in the browser's local timezone (for the date filter). */
function localDay(iso: string) {
  const d = new Date(iso);
  const month = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });

const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

const weightText = (weight: string | number, unit: string) =>
  `${formatNumber(Number(weight))} ${unit === 'KG' ? 'kg' : 'g'}`;

const emptyForm = () => ({
  productId: '',
  machineId: '',
  sampleType: 'PIECE' as 'PIECE' | 'PACK',
  weights: [{ weight: '', weightUnit: 'G' as 'KG' | 'G' }],
  notes: '',
});

export default function WeightCheck({ searchQuery = '' }: { searchQuery?: string }) {
  const user = useAuthStore((state) => state.user);
  const { can } = usePermissions();
  const canRecord = can('qa', 'canCreate');

  const [records, setRecords] = useState<WeightCheckRecord[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [machines, setMachines] = useState<MachineOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [viewing, setViewing] = useState<WeightCheckRecord | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [recordsRes, productsRes, machinesRes] = await Promise.all([
        axiosClient.get<{ records: WeightCheckRecord[] }>('/qa/weight-checks'),
        axiosClient.get<{ materials: ProductOption[] }>('/master-data/materials', {
          params: { type: 'FINISHED' },
        }),
        axiosClient.get<{ machines: MachineOption[] }>('/machines', { params: { take: 200 } }),
      ]);
      setRecords(recordsRes.data.records ?? []);
      setProducts(
        [...(productsRes.data.materials ?? [])].sort((a, b) => a.name.localeCompare(b.name))
      );
      setMachines(
        [...(machinesRes.data.machines ?? [])].sort((a, b) => a.name.localeCompare(b.name))
      );
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load weight checks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const term = searchQuery.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      records.filter((r) => {
        const matchesSearch =
          !term ||
          r.product.name.toLowerCase().includes(term) ||
          r.product.sku.toLowerCase().includes(term) ||
          r.machine.name.toLowerCase().includes(term) ||
          r.machine.code.toLowerCase().includes(term) ||
          (r.recordedBy?.fullName ?? '').toLowerCase().includes(term);
        const matchesDate = !dateFilter || localDay(r.recordedAt) === dateFilter;
        return matchesSearch && matchesDate;
      }),
    [records, term, dateFilter]
  );

  const { page, totalPages, total, pageItems, setPage } = usePagination(filtered);

  const openForm = () => {
    setForm(emptyForm());
    setFormError('');
    setShowForm(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.productId) {
      setFormError('Select a product');
      return;
    }
    if (!form.machineId) {
      setFormError('Select a machine');
      return;
    }
    const weights: Array<{ weight: number; weightUnit: 'KG' | 'G' }> = [];
    for (let i = 0; i < form.weights.length; i++) {
      const value = Number(form.weights[i].weight);
      if (!Number.isFinite(value) || value <= 0) {
        setFormError(`Weight ${i + 1} must be greater than zero`);
        return;
      }
      weights.push({ weight: value, weightUnit: form.weights[i].weightUnit });
    }

    setSaving(true);
    try {
      await axiosClient.post(
        '/qa/weight-checks',
        {
          productId: form.productId,
          machineId: form.machineId,
          sampleType: form.sampleType,
          weights,
          notes: form.notes.trim() || undefined,
        },
        {
          toast: {
            success:
              weights.length > 1
                ? `${weights.length} weight checks recorded`
                : 'Weight check recorded',
          },
        }
      );
      setShowForm(false);
      setForm(emptyForm());
      await load();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || 'Failed to record the weight check');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full mx-auto space-y-6">
      {/* 1. Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Weight Check</h2>
          <PageDescription>
            Fill-weight verification samples by product and machine, with the recorder and timestamp on every check.
          </PageDescription>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            title="Filter by date"
            className="h-9 rounded-lg border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="h-9 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-ink-muted hover:bg-surface-2"
            >
              Clear
            </button>
          )}
          {canRecord && (
            <button
              type="button"
              onClick={openForm}
              className="btn-3d h-9 px-4"
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Plus className="h-3.5 w-3.5" /> Record Weight Check
              </span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* 2. Weight check records */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {loading ? (
          <TableSkeleton cols={7} rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No weight checks recorded."
            hint={dateFilter ? 'Try another date or clear the filter.' : 'Record a sample to see it here.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-bold">When</th>
                  <th className="px-4 py-3 font-bold">Product</th>
                  <th className="px-4 py-3 font-bold">Machine</th>
                  <th className="px-4 py-3 font-bold">Sample</th>
                  <th className="px-4 py-3 font-bold">Weight</th>
                  <th className="px-4 py-3 font-bold">Check</th>
                  <th className="px-4 py-3 font-bold">Recorded by</th>
                  <th className="px-4 py-3 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setViewing(r)}
                    className="cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-surface-2/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="text-[11px] font-semibold text-ink-2">{dayLabel(r.recordedAt)}</p>
                      <p className="mt-0.5 text-[10px] text-ink-faint">{timeLabel(r.recordedAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="max-w-[200px] truncate text-[13px] font-bold leading-tight text-ink" title={r.product.name}>
                        {r.product.name}
                      </p>
                      <p className="mt-0.5 text-[10px] text-ink-faint">{r.product.sku}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[11px] font-medium text-ink-2">{r.machine.name}</p>
                      <p className="text-[10px] text-ink-faint">{r.machine.code}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block min-w-[70px] rounded-full px-2.5 py-0.5 text-center text-[10px] font-bold uppercase tracking-wider ${sampleBadge[r.sampleType] ?? 'bg-slate-600 text-white'}`}>
                        {sampleLabel[r.sampleType] ?? r.sampleType}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[13px] font-bold tabular-nums text-ink">
                      {weightText(r.weight, r.weightUnit)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="text-[11px] font-semibold text-ink-2">{halfLabel(r.half)}</p>
                      <p className="text-[10px] text-ink-faint">Check {r.checkNumber}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px] text-ink-muted">
                      {r.recordedBy?.fullName ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <ViewButton onClick={() => setViewing(r)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
          </div>
        )}
      </div>

      {/* 3. Record form */}
      {showForm && (
        <FormModal
          title="Record Weight Check"
          subtitle={`Recording as ${user?.fullName ?? '—'} · timestamp is captured automatically`}
          onClose={() => setShowForm(false)}
          onSubmit={submit}
          submitLabel="Record"
          isSubmitting={saving}
          error={formError}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Product *
              </label>
              <select
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value })}
                className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              >
                <option value="">Select product…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Machine *
              </label>
              <select
                value={form.machineId}
                onChange={(e) => setForm({ ...form, machineId: e.target.value })}
                className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              >
                <option value="">Select machine…</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Sample *
              </label>
              <div className="flex gap-2">
                {(['PIECE', 'PACK'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setForm({ ...form, sampleType: type })}
                    className={`h-9 flex-1 rounded-lg text-xs font-semibold transition-colors ${
                      form.sampleType === type
                        ? 'bg-[#EA4335] text-white'
                        : 'bg-surface-2 text-ink-muted hover:bg-surface-3'
                    }`}
                  >
                    {type === 'PIECE' ? 'Piece' : 'Pack / Carton'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                  Weights *
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm({ ...form, weights: [...form.weights, { weight: '', weightUnit: 'G' }] })
                  }
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#EA4335] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" /> Add weight
                </button>
              </div>
              <div className="space-y-2">
                {form.weights.map((entry, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-5 shrink-0 text-right text-[11px] font-semibold text-ink-faint">
                      {idx + 1}.
                    </span>
                    <input
                      value={entry.weight}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          weights: form.weights.map((w, i) =>
                            i === idx ? { ...w, weight: e.target.value } : w
                          ),
                        })
                      }
                      type="number"
                      min="0"
                      step="any"
                      placeholder={entry.weightUnit === 'KG' ? 'e.g. 1.25' : 'e.g. 250'}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
                    />
                    <div className="flex overflow-hidden rounded-lg border border-line">
                      {(['G', 'KG'] as const).map((unit) => (
                        <button
                          key={unit}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              weights: form.weights.map((w, i) =>
                                i === idx ? { ...w, weightUnit: unit } : w
                              ),
                            })
                          }
                          className={`h-9 px-3.5 text-xs font-semibold transition-colors ${
                            entry.weightUnit === unit
                              ? 'bg-[#EA4335] text-white'
                              : 'bg-surface text-ink-muted hover:bg-surface-2'
                          }`}
                        >
                          {unit === 'KG' ? 'kg' : 'g'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={form.weights.length === 1}
                      onClick={() =>
                        setForm({ ...form, weights: form.weights.filter((_, i) => i !== idx) })
                      }
                      className="h-9 w-9 shrink-0 rounded-lg text-ink-faint transition-colors hover:bg-surface-2 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={`Remove weight ${idx + 1}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Notes
              </label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={2}
                placeholder="Optional — e.g. underweight, machine adjustment made"
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              />
            </div>
          </div>
        </FormModal>
      )}

      {/* 4. Record details */}
      {viewing && (
        <DetailsModal
          title={viewing.product.name}
          subtitle={`${viewing.machine.name} · ${weightText(viewing.weight, viewing.weightUnit)}`}
          status={{
            label: sampleLabel[viewing.sampleType] ?? viewing.sampleType,
            className: sampleBadge[viewing.sampleType] ?? 'bg-slate-600 text-white',
          }}
          onClose={() => setViewing(null)}
          sections={[
            {
              title: 'Weight Check',
              fields: [
                { label: 'Product', value: detailValue(viewing.product.name) },
                { label: 'SKU', value: detailValue(viewing.product.sku) },
                { label: 'Machine', value: `${viewing.machine.name} (${viewing.machine.code})` },
                { label: 'Sample', value: sampleLabel[viewing.sampleType] ?? viewing.sampleType },
                { label: 'Weight', value: weightText(viewing.weight, viewing.weightUnit) },
                { label: 'Check', value: `${halfLabel(viewing.half)} · Check ${viewing.checkNumber}` },
                { label: 'Recorded by', value: detailValue(viewing.recordedBy?.fullName) },
                { label: 'Recorded at', value: detailDate(viewing.recordedAt, true) },
              ],
            },
            {
              title: 'Notes',
              fields: [
                { label: 'Notes', value: detailValue(viewing.notes), wide: true },
              ],
            },
          ]}
        />
      )}
    </div>
  );
}
