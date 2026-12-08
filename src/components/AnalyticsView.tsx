import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { calculateVitalAlignment } from '../engine/recommendationEngine.ts';
import type { ActivityLog, Pillar } from '../types/productivity.ts';

interface AnalyticsViewProps {
  pillars: Pillar[];
  logs: ActivityLog[];
}

function formatHours(minutes: number): string {
  const h = (minutes / 60).toFixed(1);
  return `${h} h`;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(date.getDate()).padStart(2, '0')}`;
}

const HEATMAP_HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  pillars,
  logs,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [pillarFilter, setPillarFilter] = useState<'all' | number>('all');
  const [selectedCell, setSelectedCell] = useState<{
    dayLabel: string;
    hour: number;
    entries: ActivityLog[];
  } | null>(null);

  const pillarById = useMemo(
    () => new Map(pillars.map((p) => [p.id, p])),
    [pillars]
  );

  // Últimos 7 días de analítica
  const recentLogs = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 6);
    cutoff.setHours(0, 0, 0, 0);
    return logs.filter((l) => new Date(l.startTime).getTime() >= cutoff.getTime());
  }, [logs]);

  const weeklySummary = useMemo(() => {
    let totalMins = 0;
    let salesMins = 0;
    let growthMins = 0;
    let noiseMins = 0;
    let productiveMins = 0;
    let falseProdMins = 0;

    for (const log of recentLogs) {
      const p = pillarById.get(log.pillarId);
      totalMins += log.durationMinutes;
      if (log.productivityRating === 'productive') {
        productiveMins += log.durationMinutes;
      }
      if (p?.slug === 'sales') salesMins += log.durationMinutes;
      if (p?.slug === 'growth') growthMins += log.durationMinutes;
      if (p?.isNegative || p?.slug === 'noise') noiseMins += log.durationMinutes;

      if (
        (p?.slug === 'sales' || p?.slug === 'growth') &&
        log.productivityRating !== 'productive'
      ) {
        falseProdMins += log.durationMinutes;
      }
    }

    // Promedio ponderado de los últimos 5 días con actividad
    const days = Array.from({ length: 5 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return calculateVitalAlignment(logs, pillars, d);
    });
    const activeDays = days.filter((d) => d.totalMinutesToday > 0);
    const avgAlignment =
      activeDays.length > 0
        ? Math.round(
            activeDays.reduce((sum, d) => sum + d.alignmentScore, 0) /
              activeDays.length
          )
        : 100;

    return {
      totalMins,
      salesMins,
      growthMins,
      noiseMins,
      productiveMins,
      falseProdMins,
      avgAlignment,
    };
  }, [logs, pillarById, pillars, recentLogs]);

  // Comparativa Tiempo Invertido vs Tiempo Realmente Productivo por Pilar
  const pillarComparison = useMemo(() => {
    return pillars.map((p) => {
      const matching = recentLogs.filter((l) => l.pillarId === p.id);
      const invested = matching.reduce((s, l) => s + l.durationMinutes, 0);
      const productive = matching
        .filter((l) => l.productivityRating === 'productive')
        .reduce((s, l) => s + l.durationMinutes, 0);
      const partial = matching
        .filter((l) => l.productivityRating === 'partial')
        .reduce((s, l) => s + l.durationMinutes, 0);
      return {
        pillar: p,
        invested,
        productive,
        partial,
        unproductive: Math.max(0, invested - productive - partial),
      };
    });
  }, [pillars, recentLogs]);

  const maxPillarMinutes = Math.max(
    60,
    ...pillarComparison.map((c) => c.invested)
  );

  // Mapa de calor por día x hora (últimos 5 días)
  const heatmapDays = useMemo(() => {
    const formatter = new Intl.DateTimeFormat('es-ES', {
      weekday: 'short',
      day: 'numeric',
    });
    return Array.from({ length: 5 }, (_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() - (4 - idx));
      return {
        key: dayKey(d),
        label: formatter.format(d),
      };
    });
  }, []);

  const heatmapMatrix = useMemo(() => {
    const cellMap = new Map<string, ActivityLog[]>();
    for (const log of recentLogs) {
      const start = new Date(log.startTime);
      const key = `${dayKey(start)}-${start.getHours()}`;
      const list = cellMap.get(key) ?? [];
      list.push(log);
      cellMap.set(key, list);
    }
    return cellMap;
  }, [recentLogs]);

  // Tendencia diaria por pilar
  const dailyTrend = useMemo(() => {
    return heatmapDays.map((day) => {
      const dayLogs = recentLogs.filter(
        (l) => dayKey(new Date(l.startTime)) === day.key
      );
      const sales = dayLogs
        .filter((l) => pillarById.get(l.pillarId)?.slug === 'sales')
        .reduce((s, l) => s + l.durationMinutes, 0);
      const growth = dayLogs
        .filter((l) => pillarById.get(l.pillarId)?.slug === 'growth')
        .reduce((s, l) => s + l.durationMinutes, 0);
      const ops = dayLogs
        .filter((l) => pillarById.get(l.pillarId)?.slug === 'ops')
        .reduce((s, l) => s + l.durationMinutes, 0);
      const noise = dayLogs
        .filter((l) => pillarById.get(l.pillarId)?.slug === 'noise')
        .reduce((s, l) => s + l.durationMinutes, 0);
      return {
        ...day,
        sales,
        growth,
        ops,
        noise,
        total: sales + growth + ops + noise,
      };
    });
  }, [heatmapDays, pillarById, recentLogs]);

  const maxDayMinutes = Math.max(120, ...dailyTrend.map((d) => d.total));

  // Registro histórico filtrable
  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((l) => {
      const matchesPillar =
        pillarFilter === 'all' || l.pillarId === pillarFilter;
      const matchesQuery =
        !q ||
        l.title.toLowerCase().includes(q) ||
        (l.outcomeNote ?? '').toLowerCase().includes(q);
      return matchesPillar && matchesQuery;
    });
  }, [logs, pillarFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Analítica y Alineación Vital
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Diagnóstico de franjas horarias, falsa productividad y retorno real por pilar en los últimos 7 días.
        </p>
      </div>

      {/* KPI Strip de 4 columnas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs text-slate-500">Alineación Vital (7d)</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {weeklySummary.avgAlignment}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Meta recomendada: ≥ 75%
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs text-slate-500">Pilar 1 · Ventas (7d)</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-teal-800 tabular-nums">
            {formatHours(weeklySummary.salesMins)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Peso 3x en alineación
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs text-slate-500">Falsa Productividad</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-amber-700 tabular-nums">
            {weeklySummary.falseProdMins} min
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Trabajo/estudio calificado parcial o nulo
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs text-slate-500">Fugas · Ruido / Redes</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-red-700 tabular-nums">
            {weeklySummary.noiseMins} min
          </p>
          <p className="mt-1 text-xs text-slate-500">
            YouTube entretenimiento y redes
          </p>
        </div>
      </div>

      {/* Fila Analítica Desktop: Mapa de Calor + Comparativa Falsa Productividad */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Mapa de Calor Horario */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Mapa de calor por franja horaria
              </h2>
              <p className="text-xs text-slate-500">
                Descubre en qué horas ejecutas Ventas vs. cuándo caes en YouTube o Redes.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-teal-700" />
                Ventas
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
                Aprendizaje
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-red-600" />
                Ruido
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[520px]">
              <div className="grid grid-cols-[68px_repeat(14,minmax(0,1fr))] gap-1 text-[10px] font-mono text-slate-500 mb-1.5">
                <span />
                {HEATMAP_HOURS.map((h) => (
                  <span key={h} className="text-center tabular-nums">
                    {h}h
                  </span>
                ))}
              </div>

              <div className="space-y-1.5">
                {heatmapDays.map((day) => (
                  <div
                    key={day.key}
                    className="grid grid-cols-[68px_repeat(14,minmax(0,1fr))] gap-1 items-center"
                  >
                    <span className="text-xs font-medium text-slate-600 capitalize truncate">
                      {day.label}
                    </span>
                    {HEATMAP_HOURS.map((hour) => {
                      const entries =
                        heatmapMatrix.get(`${day.key}-${hour}`) ?? [];
                      const first = entries[0];
                      const p = first ? pillarById.get(first.pillarId) : null;

                      let cellBg = 'bg-slate-100 hover:bg-slate-200';
                      if (p?.slug === 'noise') {
                        cellBg = 'bg-red-600 hover:bg-red-700';
                      } else if (first?.productivityRating === 'partial') {
                        cellBg = 'bg-amber-400 hover:bg-amber-500';
                      } else if (p?.slug === 'sales') {
                        cellBg = 'bg-teal-700 hover:bg-teal-800';
                      } else if (p?.slug === 'growth') {
                        cellBg = 'bg-blue-600 hover:bg-blue-700';
                      } else if (p?.slug === 'ops') {
                        cellBg = 'bg-slate-500 hover:bg-slate-600';
                      }

                      return (
                        <button
                          key={hour}
                          type="button"
                          onClick={() =>
                            setSelectedCell({
                              dayLabel: day.label,
                              hour,
                              entries,
                            })
                          }
                          title={
                            entries.length > 0
                              ? `${day.label} ${hour}:00 — ${entries
                                  .map((e) => e.title)
                                  .join(', ')}`
                              : `${day.label} ${hour}:00 — Sin registros`
                          }
                          className={`h-7 rounded-sm transition-colors cursor-pointer ${cellBg}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {selectedCell && (
            <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-700">
              <span className="font-semibold capitalize">
                {selectedCell.dayLabel} · {selectedCell.hour}:00h:
              </span>{' '}
              {selectedCell.entries.length === 0 ? (
                <span className="text-slate-500">Sin bloques registrados en esta hora.</span>
              ) : (
                selectedCell.entries.map((e, i) => (
                  <span key={e.id}>
                    {i > 0 && ' · '}
                    {e.title} ({e.durationMinutes} min)
                  </span>
                ))
              )}
            </div>
          )}
        </section>

        {/* Comparativa Invertido vs Productivo + Tendencia */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900">
              Tiempo invertido vs. productivo real
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Detecta falsa productividad: horas dedicadas frente a horas con impacto real.
            </p>

            <div className="space-y-4">
              {pillarComparison.map((row) => {
                const totalPct = Math.round(
                  (row.invested / maxPillarMinutes) * 100
                );
                const prodPct =
                  row.invested > 0
                    ? Math.round((row.productive / row.invested) * 100)
                    : 0;
                const partialPct =
                  row.invested > 0
                    ? Math.round((row.partial / row.invested) * 100)
                    : 0;

                return (
                  <div key={row.pillar.id}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-800">
                        {row.pillar.shortLabel}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {row.productive}m útiles / {row.invested}m totales
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-md bg-slate-100 overflow-hidden">
                      <div
                        className="h-full flex"
                        style={{ width: `${Math.max(row.invested > 0 ? 4 : 0, totalPct)}%` }}
                      >
                        {row.productive > 0 && (
                          <div
                            className={
                              row.pillar.isNegative ? 'bg-red-600' : 'bg-teal-700'
                            }
                            style={{ width: `${prodPct}%` }}
                          />
                        )}
                        {row.partial > 0 && (
                          <div
                            className="bg-amber-400"
                            style={{ width: `${partialPct}%` }}
                          />
                        )}
                        {row.unproductive > 0 && (
                          <div
                            className="bg-red-500"
                            style={{
                              width: `${Math.max(0, 100 - prodPct - partialPct)}%`,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-bold text-slate-900">
              Tendencia diaria por pilar
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Distribución de minutos registrados en los últimos 5 días.
            </p>
            <div className="grid grid-cols-5 gap-3 items-end h-36 pt-2">
              {dailyTrend.map((day) => {
                const salesH = Math.round((day.sales / maxDayMinutes) * 100);
                const growthH = Math.round((day.growth / maxDayMinutes) * 100);
                const opsH = Math.round((day.ops / maxDayMinutes) * 100);
                const noiseH = Math.round((day.noise / maxDayMinutes) * 100);

                return (
                  <div
                    key={day.key}
                    className="flex flex-col items-center h-full justify-end gap-1.5"
                  >
                    <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {day.total}m
                    </span>
                    <div className="w-full max-w-[36px] flex-1 flex flex-col justify-end rounded-md bg-slate-100 overflow-hidden">
                      {noiseH > 0 && (
                        <div
                          className="bg-red-600 w-full"
                          style={{ height: `${noiseH}%` }}
                        />
                      )}
                      {opsH > 0 && (
                        <div
                          className="bg-slate-500 w-full"
                          style={{ height: `${opsH}%` }}
                        />
                      )}
                      {growthH > 0 && (
                        <div
                          className="bg-blue-600 w-full"
                          style={{ height: `${growthH}%` }}
                        />
                      )}
                      {salesH > 0 && (
                        <div
                          className="bg-teal-700 w-full"
                          style={{ height: `${salesH}%` }}
                        />
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-slate-600 capitalize truncate max-w-full">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Registro Histórico de Consumo y Ejecución */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Registro histórico de consumo y ejecución
            </h2>
            <p className="text-xs text-slate-500">
              Auditoría completa de qué leíste, qué viste, cuánto duró y qué resultado dejó.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar actividad o nota..."
                className="min-h-[40px] w-full sm:w-56 rounded-xl border border-slate-200 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <select
              value={pillarFilter === 'all' ? 'all' : String(pillarFilter)}
              onChange={(e) =>
                setPillarFilter(
                  e.target.value === 'all' ? 'all' : Number(e.target.value)
                )
              }
              aria-label="Filtrar por pilar"
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="all">Todos los pilares</option>
              {pillars.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Fecha / Hora</th>
                <th className="py-3 px-4">Actividad</th>
                <th className="py-3 px-4">Pilar</th>
                <th className="py-3 px-4">Modo</th>
                <th className="py-3 px-4">Calificación</th>
                <th className="py-3 px-4 text-right">Duración</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No hay registros que coincidan con tu búsqueda.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((log) => {
                  const p = pillarById.get(log.pillarId);
                  const d = new Date(log.startTime);
                  const dateLabel = d.toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'short',
                  });
                  const timeLabel = d.toLocaleTimeString('es-ES', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        {dateLabel} · {timeLabel}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{log.title}</p>
                        {log.outcomeNote && (
                          <p className="text-slate-500 mt-0.5">
                            {log.outcomeNote}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700">
                        {p?.shortLabel ?? 'General'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                        {log.consumptionMode === 'active' ? 'Activo' : 'Pasivo'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={
                            log.productivityRating === 'productive'
                              ? 'font-semibold text-teal-800'
                              : log.productivityRating === 'partial'
                              ? 'font-semibold text-amber-700'
                              : 'font-semibold text-red-700'
                          }
                        >
                          {log.productivityRating === 'productive'
                            ? 'Productivo'
                            : log.productivityRating === 'partial'
                            ? 'Parcial'
                            : 'No productivo'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {log.durationMinutes} min
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
