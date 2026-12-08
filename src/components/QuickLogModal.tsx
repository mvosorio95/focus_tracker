import React, { useEffect, useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import type {
  ActivityType,
  ConsumptionMode,
  Pillar,
  PillarSlug,
  ProductivityRating,
} from '../types/productivity.ts';
import type { ActiveTimer } from '../hooks/useWorkspace.ts';

interface QuickLogModalProps {
  isOpen: boolean;
  pillars: Pillar[];
  activeTimer: ActiveTimer | null;
  completingTimer: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    taskId?: number | null;
    pillarId: number;
    title: string;
    activityType: ActivityType;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    productivityRating: ProductivityRating;
    consumptionMode: ConsumptionMode;
    outcomeNote?: string | null;
    markTaskCompleted?: boolean;
  }) => Promise<void>;
}

interface PresetActivity {
  label: string;
  pillarSlug: PillarSlug;
  activityType: ActivityType;
  defaultRating: ProductivityRating;
  defaultMode: ConsumptionMode;
}

const FREQUENT_PRESETS: PresetActivity[] = [
  {
    label: 'Llamadas B2B',
    pillarSlug: 'sales',
    activityType: 'sales',
    defaultRating: 'productive',
    defaultMode: 'active',
  },
  {
    label: 'Propuesta técnica',
    pillarSlug: 'sales',
    activityType: 'sales',
    defaultRating: 'productive',
    defaultMode: 'active',
  },
  {
    label: 'Lectura técnica',
    pillarSlug: 'growth',
    activityType: 'reading',
    defaultRating: 'productive',
    defaultMode: 'active',
  },
  {
    label: 'Estudio aplicado',
    pillarSlug: 'growth',
    activityType: 'reading',
    defaultRating: 'productive',
    defaultMode: 'active',
  },
  {
    label: 'Videos YouTube',
    pillarSlug: 'noise',
    activityType: 'video',
    defaultRating: 'unproductive',
    defaultMode: 'passive',
  },
  {
    label: 'Redes sociales',
    pillarSlug: 'noise',
    activityType: 'social_media',
    defaultRating: 'unproductive',
    defaultMode: 'passive',
  },
  {
    label: 'Descanso / Ejercicio',
    pillarSlug: 'ops',
    activityType: 'rest',
    defaultRating: 'productive',
    defaultMode: 'active',
  },
];

const QUICK_DURATIONS = [15, 30, 45, 60];

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  isOpen,
  pillars,
  activeTimer,
  completingTimer,
  onClose,
  onSubmit,
}) => {
  const defaultSalesPillar =
    pillars.find((p) => p.slug === 'sales') ?? pillars[0];

  const [pillarId, setPillarId] = useState<number>(defaultSalesPillar?.id ?? 1);
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>('sales');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [useManualRange, setUseManualRange] = useState(false);
  const [startClock, setStartClock] = useState('09:00');
  const [endClock, setEndClock] = useState('09:30');
  const [productivityRating, setProductivityRating] =
    useState<ProductivityRating>('productive');
  const [consumptionMode, setConsumptionMode] =
    useState<ConsumptionMode>('active');
  const [outcomeNote, setOutcomeNote] = useState('');
  const [markTaskCompleted, setMarkTaskCompleted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);

    if (completingTimer && activeTimer) {
      const elapsedMins = Math.max(
        1,
        Math.round((Date.now() - activeTimer.startedAt) / 60000)
      );
      setPillarId(activeTimer.pillarId);
      setTitle(activeTimer.title);
      setActivityType(activeTimer.activityType);
      setDurationMinutes(elapsedMins);
      const pillar = pillars.find((p) => p.id === activeTimer.pillarId);
      const isNoise = pillar?.isNegative;
      setProductivityRating(isNoise ? 'unproductive' : 'productive');
      setConsumptionMode(isNoise ? 'passive' : 'active');
      setOutcomeNote('');
      setMarkTaskCompleted(true);
      setUseManualRange(false);
    } else {
      const sales = pillars.find((p) => p.slug === 'sales') ?? pillars[0];
      if (sales) setPillarId(sales.id);
      setTitle('');
      setActivityType('sales');
      setDurationMinutes(30);
      setProductivityRating('productive');
      setConsumptionMode('active');
      setOutcomeNote('');
      setUseManualRange(false);
    }
  }, [isOpen, completingTimer, activeTimer, pillars]);

  if (!isOpen) return null;

  const handlePresetClick = (preset: PresetActivity) => {
    const targetPillar = pillars.find((p) => p.slug === preset.pillarSlug);
    if (targetPillar) setPillarId(targetPillar.id);
    setTitle(preset.label);
    setActivityType(preset.activityType);
    setProductivityRating(preset.defaultRating);
    setConsumptionMode(preset.defaultMode);
  };

  const handleSelectPillar = (p: Pillar) => {
    setPillarId(p.id);
    if (p.slug === 'noise') {
      setActivityType('video');
      setProductivityRating('unproductive');
      setConsumptionMode('passive');
    } else if (p.slug === 'sales') {
      setActivityType('sales');
      setProductivityRating('productive');
      setConsumptionMode('active');
    } else if (p.slug === 'growth') {
      setActivityType('reading');
      setProductivityRating('productive');
      setConsumptionMode('active');
    } else {
      setActivityType('rest');
      setProductivityRating('productive');
      setConsumptionMode('active');
    }
  };

  const computeTimeBounds = () => {
    const now = new Date();
    if (completingTimer && activeTimer) {
      const start = new Date(activeTimer.startedAt);
      const end = new Date(start.getTime() + durationMinutes * 60000);
      return {
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        computedDuration: durationMinutes,
      };
    }

    if (useManualRange) {
      const [sh, sm] = startClock.split(':').map(Number);
      const [eh, em] = endClock.split(':').map(Number);
      const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        sh || 0,
        sm || 0
      );
      const end = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        eh || 0,
        em || 0
      );
      const diff = Math.max(
        1,
        Math.round((end.getTime() - start.getTime()) / 60000)
      );
      return {
        startTime: start.toISOString(),
        endTime:
          end.getTime() > start.getTime()
            ? end.toISOString()
            : new Date(start.getTime() + diff * 60000).toISOString(),
        computedDuration: diff,
      };
    }

    const end = now;
    const start = new Date(end.getTime() - durationMinutes * 60000);
    return {
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      computedDuration: durationMinutes,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setFormError('Escribe un título corto o elige una actividad frecuente.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const { startTime, endTime, computedDuration } = computeTimeBounds();
      await onSubmit({
        taskId: completingTimer && activeTimer ? activeTimer.taskId : null,
        pillarId,
        title: cleanTitle,
        activityType,
        startTime,
        endTime,
        durationMinutes: computedDuration,
        productivityRating,
        consumptionMode,
        outcomeNote: outcomeNote.trim() || null,
        markTaskCompleted:
          completingTimer && activeTimer?.taskId ? markTaskCompleted : false,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar el registro.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-log-title"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2
              id="quick-log-title"
              className="text-lg font-semibold text-slate-900"
            >
              {completingTimer
                ? 'Calificar bloque completado'
                : 'Registrar actividad'}
            </h2>
            <p className="text-xs text-slate-500">
              Captura en menos de 10 segundos y califica su impacto real.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {!completingTimer && (
            <div>
              <span className="block text-xs font-medium text-slate-600 mb-2">
                Actividades frecuentes (1 toque)
              </span>
              <div className="flex flex-wrap gap-2">
                {FREQUENT_PRESETS.map((preset) => {
                  const active = title === preset.label;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handlePresetClick(preset)}
                      className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-slate-600 mb-2">
              Pilar de prioridad
            </span>
            <div className="grid grid-cols-2 gap-2">
              {pillars.map((p) => {
                const selected = p.id === pillarId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPillar(p)}
                    className={`min-h-[44px] flex items-center justify-between rounded-xl border px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? p.isNegative
                          ? 'border-red-600 bg-red-50 text-red-900'
                          : 'border-teal-700 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{p.shortLabel}</span>
                    <span className="font-mono text-[11px] text-slate-500 ml-2 shrink-0">
                      {p.weight > 0 ? `${p.weight}x` : `${p.weight}x`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="log-title"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              ¿Qué hiciste?
            </label>
            <input
              id="log-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Lectura técnica sobre gaviones o Videos YouTube"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600">
                Tiempo invertido
              </span>
              {!completingTimer && (
                <button
                  type="button"
                  onClick={() => setUseManualRange((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>
                    {useManualRange ? 'Usar botones rápidos' : 'Horario manual'}
                  </span>
                </button>
              )}
            </div>

            {useManualRange && !completingTimer ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Inicio
                  </label>
                  <input
                    type="time"
                    value={startClock}
                    onChange={(e) => setStartClock(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Fin
                  </label>
                  <input
                    type="time"
                    value={endClock}
                    onChange={(e) => setEndClock(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-mono font-medium tabular-nums transition-colors cursor-pointer ${
                      durationMinutes === mins
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    +{mins === 60 ? '1h' : `${mins}m`}
                  </button>
                ))}
                <div className="flex items-center gap-1.5 ml-auto">
                  <input
                    type="number"
                    min={1}
                    max={480}
                    value={durationMinutes}
                    onChange={(e) =>
                      setDurationMinutes(Math.max(1, Number(e.target.value) || 1))
                    }
                    aria-label="Minutos exactos"
                    className="w-20 min-h-[44px] rounded-xl border border-slate-200 px-3 py-2 text-right text-sm font-mono tabular-nums"
                  />
                  <span className="text-xs text-slate-500">min</span>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-4">
            <div>
              <span className="block text-xs font-semibold text-slate-800 mb-2">
                ¿Fue realmente productivo? (Obligatorio)
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      value: 'productive',
                      label: 'Sí, productivo',
                      activeClass:
                        'border-teal-700 bg-teal-50 text-teal-900',
                    },
                    {
                      value: 'partial',
                      label: 'Parcialmente',
                      activeClass:
                        'border-amber-600 bg-amber-50 text-amber-900',
                    },
                    {
                      value: 'unproductive',
                      label: 'No (Fuga)',
                      activeClass: 'border-red-600 bg-red-50 text-red-900',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setProductivityRating(opt.value)}
                    className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      productivityRating === opt.value
                        ? opt.activeClass
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-800 mb-2">
                Tipo de ejecución o consumo
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConsumptionMode('active')}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    consumptionMode === 'active'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Activo (Aplicado / Creación)
                </button>
                <button
                  type="button"
                  onClick={() => setConsumptionMode('passive')}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    consumptionMode === 'passive'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Pasivo (Consumo sin acción)
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="outcome-note"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                ¿Qué lograste o qué aprendiste? (Opcional, 1 línea)
              </label>
              <input
                id="outcome-note"
                type="text"
                value={outcomeNote}
                onChange={(e) => setOutcomeNote(e.target.value)}
                placeholder="Ej. 2 reuniones agendadas / 3 argumentos para cotización"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>

            {completingTimer && activeTimer?.taskId && (
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markTaskCompleted}
                  onChange={(e) => setMarkTaskCompleted(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>Marcar tarea vinculada como completada</span>
              </label>
            )}
          </div>

          {formError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {formError}
            </p>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] flex-[2] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>{submitting ? 'Guardando...' : 'Guardar y recalcular'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
