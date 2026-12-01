import { formatNumber, packWeightKg, packWeightTotal, parseUom } from '../../lib/format';

interface PercentageBatchPreviewProps {
  /** Share of the batch weight, e.g. `2.5` for 2.5%. */
  percentage?: string | number | null;
  /** Target output in packs — the expected yield or the plan quantity. */
  targetPacks?: string | number | null;
  /** Pack label of one finished unit, e.g. `"100 G"`. */
  finishedUnit?: string | null;
  /** Pack label of one ingredient pack, e.g. `"25 KG"`. */
  ingredientUnit?: string | null;
  /** Prefix shown before the calculation. */
  label?: string;
  className?: string;
}

/**
 * Live "Batch: 100 × 100 G = 10 KG → 2% = 0.2 KG → 0.008 × 25 KG" line for
 * percentage ingredients. Mirrors `percentageIngredientPacks` on the server so
 * the arithmetic behind a "% of Batch" line is visible while it is typed.
 */
export function PercentageBatchPreview({
  percentage,
  targetPacks,
  finishedUnit,
  ingredientUnit,
  label = 'Batch',
  className = 'text-ink-faint',
}: PercentageBatchPreviewProps) {
  const pct = Number(percentage);
  if (!Number.isFinite(pct) || pct <= 0) return null;
  if (!finishedUnit || !ingredientUnit) return null;

  const batchKg = packWeightTotal(targetPacks, finishedUnit);
  if (batchKg === null) {
    return (
      <p className={`text-[9px] font-semibold leading-snug ${className}`}>
        {label}: enter the expected yield to convert {formatNumber(pct)}% into packs.
      </p>
    );
  }

  const finished = parseUom(finishedUnit);
  const ingredient = parseUom(ingredientUnit);
  const ingredientKg = ingredient ? packWeightKg(ingredient.packSize, ingredient.packUnit) : null;
  if (!finished || finished.packUnit === 'PCS' || ingredientKg === null) {
    return (
      <p className="text-[9px] font-semibold leading-snug text-amber-500">
        {label}: needs a KG/G weight per pack on the finished product and on this material.
      </p>
    );
  }

  const neededKg = (pct / 100) * batchKg;
  const packs = neededKg / ingredientKg;

  return (
    <p className={`text-[9px] font-semibold leading-snug ${className}`}>
      {label}: {formatNumber(targetPacks)} × {finishedUnit} = {formatNumber(batchKg)} KG →{' '}
      {formatNumber(pct)}% = {formatNumber(neededKg)} KG → {formatNumber(packs)} × {ingredientUnit}
    </p>
  );
}
