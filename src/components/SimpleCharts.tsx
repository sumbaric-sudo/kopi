import React from 'react';
import { formatIdr, formatNumber } from '../utils/formatters';

interface DualBarDatum {
  label: string;
  primary: number;
  secondary?: number;
}

export const DualBarChart: React.FC<{
  data: DualBarDatum[];
  primaryLabel: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  isCurrency?: boolean;
  unit?: string;
}> = ({
  data,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#1B4332',
  secondaryColor = '#B58328',
  isCurrency = false,
  unit = '',
}) => {
  if (data.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
        Belum ada data untuk grafik.
      </div>
    );
  }

  const visibleData = data.slice(-8);
  const maxVal = Math.max(
    1,
    ...visibleData.flatMap((d) => [Math.abs(d.primary), Math.abs(d.secondary || 0)])
  );
  const hasNegativePrimary = visibleData.some((d) => d.primary < 0);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: primaryColor }} />
          {primaryLabel}
        </span>
        {hasNegativePrimary && (
          <span className="inline-flex items-center gap-1.5 text-red-600 dark:text-rose-400">
            <span className="w-2.5 h-2.5 rounded-sm inline-block bg-red-600" />
            Rugi / Defisit
          </span>
        )}
        {secondaryLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: secondaryColor }} />
            {secondaryLabel}
          </span>
        )}
      </div>

      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(visibleData.length, 8)}, minmax(0, 1fr))` }}>
        {visibleData.map((item) => {
          const isNeg = item.primary < 0;
          const pHeight =
            item.primary === 0 ? 0 : Math.max(4, Math.round((Math.abs(item.primary) / maxVal) * 100));
          const sHeight =
            item.secondary !== undefined && item.secondary !== 0
              ? Math.max(4, Math.round((Math.abs(item.secondary) / maxVal) * 100))
              : 0;
          const formattedPrimary = isCurrency
            ? formatIdr(item.primary)
            : `${formatNumber(item.primary, 1)} ${unit}`.trim();

          return (
            <div key={item.label} className="flex flex-col items-center gap-1">
              <div className="w-full h-24 sm:h-28 flex items-end justify-center gap-1 border-b border-slate-200 dark:border-slate-800 pb-1">
                <div
                  title={`${isNeg ? 'Rugi / Defisit' : primaryLabel}: ${formattedPrimary}`}
                  className="w-3.5 sm:w-4 rounded-t transition-all duration-200"
                  style={{
                    height: `${pHeight}%`,
                    backgroundColor: isNeg ? '#DC2626' : primaryColor,
                  }}
                />
                {item.secondary !== undefined && (
                  <div
                    title={`${secondaryLabel}: ${isCurrency ? formatIdr(item.secondary) : `${formatNumber(item.secondary, 1)} ${unit}`}`}
                    className="w-3.5 sm:w-4 rounded-t transition-all duration-200"
                    style={{ height: `${sHeight}%`, backgroundColor: secondaryColor }}
                  />
                )}
              </div>
              <span
                className={`text-[11px] font-mono tabular-nums truncate max-w-full ${
                  isNeg ? 'text-red-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
