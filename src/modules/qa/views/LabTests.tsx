import { useEffect, useMemo, useState } from 'react';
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
  type: 'RAW' | 'FINISHED' | 'PACKAGING';
}

interface LabTestRecord {
  id: string;
  moisture: string | number;
  bacteriaCfu: string;
  fungalCfu: string;
  verdict: string;
  recordedAt: string;
  product: { id: string; name: string; sku: string; type?: string };
  batchLot?: { id: string; batchNumber: string; lotCode?: string | null; status?: string } | null;
  recordedBy: { id: string; fullName: string; role: string };
}

interface StockRow {
  materialId: string;
  batchLotId: string | null;
  batchNumber: string | null;
  lotCode: string | null;
  warehouseName: string;
  quantity: number;
  unitOfMeasure: string;
}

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

const moistureText = (value: string | number) => `${formatNumber(Number(value), 2)}%`;
const cfuText = (value: string | number) => String(value);

const emptyForm = () => ({
  category: 'FINISHED' as 'FINISHED' | 'RAW',
  productId: '',
  batchLotId: '',
  moisture: '',
  bacteriaCfu: '',
  fungalCfu: '',
  verdict: '',
});

export default function LabTests({ searchQuery = '' }: { searchQuery?: string }) {
  const user = useAuthStore((state) => state.user);
  const { can } = usePermissions();
  const canRecord = can('qa', 'canCreate');

  const [records, setRecords] = useState<LabTestRecord[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [batchOptions, setBatchOptions] = useState<
    Array<{ id: string; label: string }>
  >([]);
  const [loadingBatches, setLoadingBatches] = useState(false);

  const [viewing, setViewing] = useState<LabTestRecord | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [recordsRes, productsRes] = await Promise.all([
        axiosClient.get<{ records: LabTestRecord[] }>('/qa/lab-tests'),
        axiosClient.get<{ materials: ProductOption[] }>('/master-data/materials'),
      ]);
      setRecords(recordsRes.data.records ?? []);
      setProducts(
        (productsRes.data.materials ?? [])
          .filter((m) => m.type === 'FINISHED' || m.type === 'RAW')
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load lab tests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Raw materials are tested by batch: load the available lots in stock.
  useEffect(() => {
    let active = true;
    if (form.category !== 'RAW' || !form.productId) {
      setBatchOptions([]);
      setLoadingBatches(false);
      return;
    }
    setLoadingBatches(true);
    axiosClient
      .get<{ stock: StockRow[] }>('/inventory/stock', {
        params: { materialId: form.productId },
        toast: false,
      })
      .then((res) => {
        if (!active) return;
        const map = new Map<string, { id: string; label: string; qty: number; unit: string }>();
        for (const row of res.data.stock ?? []) {
          if (!row.batchLotId || !(Number(row.quantity) > 0)) continue;
          const existing = map.get(row.batchLotId) ?? {
            id: row.batchLotId,
            label: row.lotCode ?? row.batchNumber ?? 'Batch',
            qty: 0,
            unit: row.unitOfMeasure,
          };
          existing.qty += Number(row.quantity);
          map.set(row.batchLotId, existing);
        }
        setBatchOptions(
          [...map.values()]
            .sort((a, b) => a.label.localeCompare(b.label))
            .map((b) => ({
              id: b.id,
              label: `${b.label} · ${formatNumber(b.qty)} ${b.unit} on hand`,
            }))
        );
      })
      .catch(() => {
        if (active) setBatchOptions([]);
      })
      .finally(() => {
        if (active) setLoadingBatches(false);
      });
    return () => {
      active = false;
    };
  }, [form.category, form.productId]);

  const term = searchQuery.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      records.filter((r) => {
        const matchesSearch =
          !term ||
          r.product.name.toLowerCase().includes(term) ||
          r.product.sku.toLowerCase().includes(term) ||
          (r.recordedBy?.fullName ?? '').toLowerCase().includes(term) ||
          r.verdict.toLowerCase().includes(term);
        const matchesDate = !dateFilter || localDay(r.recordedAt) === dateFilter;
        return matchesSearch && matchesDate;
      }),
    [records, term, dateFilter]
  );

  const { page, totalPages, total, pageItems, setPage } = usePagination(filtered);

  const openForm = () => {
    setForm(emptyForm());
    setBatchOptions([]);
    setFormError('');
    setShowForm(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.productId) {
      setFormError(form.category === 'RAW' ? 'Select a raw material' : 'Select a product');
      return;
    }
    if (form.category === 'RAW' && !form.batchLotId) {
      setFormError('Select the batch lot for this raw material');
      return;
    }
    const moisture = Number(form.moisture);
    if (form.moisture === '' || !Number.isFinite(moisture) || moisture < 0 || moisture > 100) {
      setFormError('Moisture must be between 0 and 100 percent');
      return;
    }
    const bacteria = form.bacteriaCfu.trim();
    if (!bacteria) {
      setFormError('Enter the bacteria isolate (CFU)');
      return;
    }
    const fungal = form.fungalCfu.trim();
    if (!fungal) {
      setFormError('Enter the fungal isolate (CFU)');
      return;
    }
    if (!form.verdict.trim()) {
      setFormError('Add a verdict comment');
      return;
    }

    setSaving(true);
    try {
      await axiosClient.post(
        '/qa/lab-tests',
        {
          productId: form.productId,
          ...(form.category === 'RAW' ? { batchLotId: form.batchLotId } : {}),
          moisture,
          bacteriaCfu: bacteria,
          fungalCfu: fungal,
          verdict: form.verdict.trim(),
        },
        { toast: { success: 'Lab test recorded' } }
      );
      setShowForm(false);
      setForm(emptyForm());
      await load();
    } catch (err: any) {
      setFormError(err?.response?.data?.error || 'Failed to record the lab test');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full mx-auto space-y-6">
      {/* 1. Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-ink">Quality Lab Tests</h2>
          <PageDescription>
            Moisture, isolates and verdict per product.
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
            <button type="button" onClick={openForm} className="btn-3d h-9 px-4">
              <span className="flex items-center justify-center text-xs font-semibold text-white">
                Record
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

      {/* 2. Lab test records */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {loading ? (
          <TableSkeleton cols={7} rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No lab tests recorded."
            hint={dateFilter ? 'Try another date or clear the filter.' : 'Record a test to see it here.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3 font-bold">When</th>
                  <th className="px-4 py-3 font-bold">Product</th>
                  <th className="px-4 py-3 font-bold">Moisture</th>
                  <th className="px-4 py-3 font-bold">Bacteria isolate (CFU)</th>
                  <th className="px-4 py-3 font-bold">Fungal isolate (CFU)</th>
                  <th className="px-4 py-3 font-bold">Verdict</th>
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
                    <td className="whitespace-nowrap px-4 py-3 text-[13px] font-bold tabular-nums text-ink">
                      {moistureText(r.moisture)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[12px] font-semibold tabular-nums text-ink-2">
                      {cfuText(r.bacteriaCfu)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[12px] font-semibold tabular-nums text-ink-2">
                      {cfuText(r.fungalCfu)}
                    </td>
                    <td className="px-4 py-3">
                      <p
                        className="max-w-[240px] truncate text-[11px] text-ink-2"
                        title={r.verdict}
                      >
                        {r.verdict}
                      </p>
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
          title="Record Lab Test"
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
                Category *
              </label>
              <div className="flex gap-2">
                {(['FINISHED', 'RAW'] as const).map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setForm({ ...form, category, productId: '', batchLotId: '' })}
                    className={`h-9 flex-1 rounded-lg text-xs font-semibold transition-colors ${
                      form.category === category
                        ? 'bg-[#EA4335] text-white'
                        : 'bg-surface-2 text-ink-muted hover:bg-surface-3'
                    }`}
                  >
                    {category === 'FINISHED' ? 'Products' : 'Raw materials'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                {form.category === 'FINISHED' ? 'Product *' : 'Raw material *'}
              </label>
              <select
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value, batchLotId: '' })}
                className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              >
                <option value="">
                  {form.category === 'FINISHED' ? 'Select product…' : 'Select raw material…'}
                </option>
                {products
                  .filter((p) => p.type === form.category)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
              </select>
            </div>

            {form.category === 'RAW' && (
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                  Batch *
                </label>
                <select
                  value={form.batchLotId}
                  onChange={(e) => setForm({ ...form, batchLotId: e.target.value })}
                  disabled={!form.productId || loadingBatches || batchOptions.length === 0}
                  className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-xs text-ink focus:outline-none focus:border-[#EA4335] disabled:opacity-60"
                >
                  <option value="">
                    {!form.productId
                      ? 'Select a raw material first…'
                      : loadingBatches
                        ? 'Loading batches…'
                        : batchOptions.length === 0
                          ? 'No batch lots in stock'
                          : 'Select batch…'}
                  </option>
                  {batchOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Moisture (%) *
              </label>
              <input
                value={form.moisture}
                onChange={(e) => setForm({ ...form, moisture: e.target.value })}
                type="number"
                min="0"
                max="100"
                step="any"
                placeholder="e.g. 5.2"
                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Bacteria isolate (CFU) *
              </label>
              <input
                value={form.bacteriaCfu}
                onChange={(e) => setForm({ ...form, bacteriaCfu: e.target.value })}
                type="text"
                placeholder="Write something..."
                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Fungal isolate (CFU) *
              </label>
              <input
                value={form.fungalCfu}
                onChange={(e) => setForm({ ...form, fungalCfu: e.target.value })}
                type="text"
                placeholder="Write something..."
                className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:outline-none focus:border-[#EA4335]"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">
                Verdict *
              </label>
              <textarea
                value={form.verdict}
                onChange={(e) => setForm({ ...form, verdict: e.target.value })}
                rows={2}
                placeholder="Lab verdict / comment"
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
          subtitle={`Lab test · ${moistureText(viewing.moisture)} moisture`}
          onClose={() => setViewing(null)}
          sections={[
            {
              title: 'Lab Result',
              fields: [
                { label: 'Product', value: detailValue(viewing.product.name) },
                { label: 'SKU', value: detailValue(viewing.product.sku) },
                { label: 'Category', value: viewing.product.type === 'RAW' ? 'Raw material' : 'Product' },
                ...(viewing.batchLot
                  ? [
                      {
                        label: 'Batch',
                        value:
                          viewing.batchLot.lotCode ?? viewing.batchLot.batchNumber,
                      },
                    ]
                  : []),
                { label: 'Moisture', value: moistureText(viewing.moisture) },
                { label: 'Bacteria isolate (CFU)', value: cfuText(viewing.bacteriaCfu) },
                { label: 'Fungal isolate (CFU)', value: cfuText(viewing.fungalCfu) },
                { label: 'Recorded by', value: detailValue(viewing.recordedBy?.fullName) },
                { label: 'Recorded at', value: detailDate(viewing.recordedAt, true) },
                { label: 'Verdict', value: detailValue(viewing.verdict), wide: true },
              ],
            },
          ]}
        />
      )}
    </div>
  );
}
