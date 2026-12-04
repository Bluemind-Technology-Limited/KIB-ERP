import { useEffect, useState } from 'react';
import { axiosClient } from '../../../lib/axiosClient';

export interface Allocation {
  id: string;
  batchNumber?: string | null;
  machineId?: string | null;
  productionOrderId?: string;
  status: string;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  actualStartTime?: string | null;
  actualEndTime?: string | null;
  planItem?: { bom?: { finishedSku?: { name?: string } | null; productName?: string } | null } | null;
  productionOrder?: { orderNumber?: string } | null;
}

const STATUS_BADGE: Record<string, string> = {
  ALLOCATED: 'bg-slate-600 text-white',
  SCHEDULED: 'bg-blue-600 text-white',
  IN_PROGRESS: 'bg-amber-600 text-white',
  COMPLETED: 'bg-emerald-600 text-white',
};

/**
 * Allocations come from the plan payload rather than a dedicated endpoint, and
 * `BatchMachineAllocation` stores `machineId` with no Prisma relation — so machine
 * names are resolved from the machine list.
 */
export default function BatchAllocationTable({
  allocations,
  onChanged,
}: {
  allocations: Allocation[];
  onChanged?: () => void;
}) {
  const [machineNames, setMachineNames] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const loadMachines = async () => {
      try {
        const res = await axiosClient.get<{ machines: Array<{ id: string; name: string }> }>(
          '/production/machines'
        );
        const map: Record<string, string> = {};
        for (const m of res.data.machines ?? []) map[m.id] = m.name;
        setMachineNames(map);
      } catch {
        // Machine names are cosmetic here — the table still works without them.
      }
    };
    loadMachines();
  }, []);

  const run = async (id: string, path: string, body?: unknown) => {
    setBusyId(id);
    try {
      await axiosClient.post(path, body);
      onChanged?.();
    } finally {
      setBusyId(null);
    }
  };

  const productName = (alloc: Allocation) =>
    alloc.planItem?.bom?.finishedSku?.name ?? alloc.planItem?.bom?.productName ?? 'Unknown';

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="border-b border-line px-4 py-3">
        <h3 className="text-sm font-bold text-ink">Batch-to-machine allocations</h3>
        <p className="text-[10px] text-ink-muted">Batches assigned to machines for this plan.</p>
      </div>

      {allocations.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-ink-faint">
          No allocations yet for this plan.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3 font-bold">Batch</th>
                <th className="px-4 py-3 font-bold">Product</th>
                <th className="px-4 py-3 font-bold">Machine</th>
                <th className="px-4 py-3 font-bold">Scheduled</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {allocations.map((alloc) => {
                const busy = busyId === alloc.id;
                return (
                  <tr key={alloc.id} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="tabular-nums text-[11px] font-bold text-ink">
                        {alloc.batchNumber || 'TBD'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium text-ink-2">{productName(alloc)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium text-ink-2">
                        {alloc.machineId ? machineNames[alloc.machineId] ?? '—' : '—'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="text-[11px] font-medium text-ink-2">
                        {alloc.scheduledStartTime
                          ? new Date(alloc.scheduledStartTime).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full whitespace-nowrap px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          STATUS_BADGE[alloc.status] ?? 'bg-slate-600 text-white'
                        }`}
                      >
                        {alloc.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {(alloc.status === 'ALLOCATED' || alloc.status === 'SCHEDULED') && (
                        <button
                          type="button"
                          onClick={() => run(alloc.id, `/supervisor/batch-allocations/${alloc.id}/start`)}
                          disabled={busy}
                          className="rounded-md bg-blue-600 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                        >
                          {busy ? 'Starting…' : 'Start'}
                        </button>
                      )}
                      {alloc.status === 'IN_PROGRESS' && (
                        <button
                          type="button"
                          onClick={() =>
                            run(alloc.id, `/supervisor/batch-allocations/${alloc.id}/complete`, {
                              batchNumber: alloc.batchNumber || `BATCH- ${Date.now()}`,
                            })
                          }
                          disabled={busy}
                          className="rounded-md bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {busy ? 'Completing…' : 'Complete'}
                        </button>
                      )}
                      {alloc.status === 'COMPLETED' && (
                        <span className="text-[10px] font-semibold text-ink-faint">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
