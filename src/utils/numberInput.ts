export function sanitizeDecimalDraft(raw: string, allowNegative = false): string {
  const regex = allowNegative ? /[^\d.,-]/g : /[^\d.,]/g;
  return raw.replace(regex, '');
}

/**
 * Parses Indonesian comma decimals ("12,5"), standard dot decimals ("12.5"),
 * and formatted numbers ("1.500,25" / "1,500.25") into a finite JS number.
 */
export function parseFlexibleDecimal(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === ',') return NaN;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  let normalized = cleaned;
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const commaCount = (cleaned.match(/,/g) || []).length;
    normalized = commaCount === 1 ? cleaned.replace(',', '.') : cleaned.replace(/,/g, '');
  } else if (hasDot) {
    const dotCount = (cleaned.match(/\./g) || []).length;
    if (dotCount > 1) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : NaN;
}

export function formatDecimalDraft(value: number | undefined | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  return String(value).replace('.', ',');
}
