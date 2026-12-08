import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Play,
  Plus,
  Square,
} from 'lucide-react';
import {
  calculateVitalAlignment,
  defaultRecommendationEngine,
  URGENCY_LABELS,
} from '../engine/recommendationEngine.ts';
import type {
  ActivityLog,
  Pillar,
  Task,
  TaskCategory,
} from '../types/productivity.ts';
import type { ActiveTimer } from '../hooks/useWorkspace.ts';

interface ExecutionViewProps {
  pillars: Pillar[];
  tasks: Task[];
  logs: ActivityLog[];
  activeTimer: ActiveTimer | null;
  onStartTimer: (timer: ActiveTimer) => void;
  onFinishTimer: () => void;
  onCancelTimer: () => void;
  onToggleSubtask: (taskId: number, subtaskId: number, isCompleted: boolean) => void;
  onOpenQuickLog: () => void;
  onGoToBacklog: () => void;
}

const TIME_SLOTS = [
  { minutes: 15, label: '15 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 45, label: '45 min' },
  { minutes: 60, label: '1 hora' },
  { minutes: 120, label: '2+ horas' },
];

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} m`;
}

function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
      2,
      '0'
    )}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function categoryToActivityType(category: TaskCategory) {
  if (category === 'sales') return 'sales' as const;
  if (category === 'reading' || category === 'study') return 'reading' as const;
  return 'work' as const;
}

export const ExecutionView: React.FC<ExecutionViewProps> = ({
  pillars,
  tasks,
  logs,
  activeTimer,
  onStartTimer,
  onFinishTimer,
  onCancelTimer,
  onToggleSubtask,
  onOpenQuickLog,
  onGoToBacklog,
}) => {
  const [availableMinutes, setAvailableMinutes] = useState<number>(30);
  const [skippedIds, setSkippedIds] = useState<number[]>([]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!activeTimer) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const metrics = useMemo(
    () => calculateVitalAlignment(logs, pillars),
    [logs, pillars]
  );

  const recommendation = useMemo(() => {
    const filtered = tasks.filter((t) => !skippedIds.includes(t.id));
    const rec = defaultRecommendationEngine.recommend(
      availableMinutes,
      filtered,
      pillars
    );
    if (!rec && skippedIds.length > 0) {
      return defaultRecommendationEngine.recommend(
        availableMinutes,
        tasks,
        pillars
      );
    }
    return rec;
  }, [availableMinutes, pillars, skippedIds, tasks]);

  const todayLogs = useMemo(() => {
    const now = new Date();
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    return logs.filter((l) => new Date(l.startTime).getTime() >= start);
  }, [logs]);

  const pillarById = useMemo(
    () => new Map(pillars.map((p) => [p.id, p])),
    [pillars]
  );

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset =
    circumference - (metrics.alignmentScore / 100) * circumference;

  const elapsedMs = activeTimer ? Math.max(0, nowTick - activeTimer.startedAt) : 0;

  return (
    <div className="space-y-6">
      {/* Alerta no intrusiva de desvío de prioridades */}
      {metrics.driftAlert.level !== 'none' && (
        <div
          role="alert"
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 ${
            metrics.driftAlert.level === 'critical'
              ? 'border-red-200 bg-red-50/90 text-red-950'
              : 'border-amber-200 bg-amber-50/90 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                metrics.driftAlert.level === 'critical'
                  ? 'text-red-700'
                  : 'text-amber-700'
              }`}
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold">
                {metrics.driftAlert.level === 'critical'
                  ? 'Alerta de desvío de prioridades'
                  : 'Advertencia de foco'}
              </p>
              <p className="text-xs leading-relaxed opacity-90">
                {metrics.driftAlert.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAvailableMinutes(15)}
            className="min-h-[40px] self-start sm:self-center rounded-xl border border-current/20 bg-white/80 px-3.5 py-2 text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retomar con bloque de 15 min
          </button>
        </div>
      )}

      {/* Grid principal: Móvil apilado, Desktop 12 columnas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna Izquierda / Superior: Índice de Alineación Vital + Cronómetro + Resumen */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Índice de Alineación Vital hoy
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {metrics.alignmentScore}%
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {metrics.alignmentScore >= 75
                      ? 'En rumbo óptimo'
                      : metrics.alignmentScore >= 50
                      ? 'Ajuste recomendado'
                      : 'Desvío alto'}
                  </span>
                </div>
              </div>

              <div className="relative h-20 w-20 shrink-0">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="7"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    fill="none"
                    stroke={
                      metrics.alignmentScore >= 75
                        ? '#0F766E'
                        : metrics.alignmentScore >= 50
                        ? '#D97706'
                        : '#DC2626'
                    }
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                  />
                </svg>
                <span className="sr-only">
                  Alineación Vital {metrics.alignmentScore} por ciento
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4">
              <div>
                <p className="text-xs text-slate-500">Ventas (3x)</p>
                <p className="mt-0.5 font-mono text-base font-semibold text-teal-800 tabular-nums">
                  {formatDuration(metrics.salesMinutesToday)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Aprendizaje (2x)</p>
                <p className="mt-0.5 font-mono text-base font-semibold text-blue-800 tabular-nums">
                  {formatDuration(metrics.growthMinutesToday)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Ruido (-1x)</p>
                <p
                  className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
                    metrics.noiseMinutesToday > 0
                      ? 'text-red-700'
                      : 'text-slate-700'
                  }`}
                >
                  {formatDuration(metrics.noiseMinutesToday)}
                </p>
              </div>
            </div>
          </section>

          {/* Cronómetro activo */}
          {activeTimer ? (
            <section className="rounded-2xl border border-teal-700/30 bg-slate-900 p-5 sm:p-6 text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-teal-300">
                  Bloque en ejecución · Meta {activeTimer.targetMinutes} min
                </span>
                <button
                  type="button"
                  onClick={onCancelTimer}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Descartar
                </button>
              </div>

              <h3 className="mt-2 text-base font-semibold text-white">
                {activeTimer.title}
              </h3>

              <div className="mt-4 flex items-center justify-between gap-4">
                <span className="font-mono text-3xl font-bold tracking-tight tabular-nums text-white">
                  {formatClock(elapsedMs)}
                </span>
                <button
                  type="button"
                  onClick={onFinishTimer}
                  className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-500 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>Finalizar y calificar</span>
                </button>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  ¿Cambiaste de actividad?
                </p>
                <p className="text-xs text-slate-500">
                  Registra lecturas, llamadas o distracciones en 2 toques.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenQuickLog}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4 text-teal-700" />
                <span>Registrar</span>
              </button>
            </section>
          )}
        </div>

        {/* Columna Derecha / Central: Motor Prescriptivo */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Acción Inmediata Prescriptiva
                </h2>
                <p className="text-xs text-slate-500">
                  Indica tu tiempo disponible y ejecuta la única acción de mayor impacto.
                </p>
              </div>
            </div>

            {/* Selector de tiempo disponible */}
            <div
              className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5"
              role="group"
              aria-label="Tiempo disponible ahora"
            >
              {TIME_SLOTS.map((slot) => {
                const selected = availableMinutes === slot.minutes;
                return (
                  <button
                    key={slot.minutes}
                    type="button"
                    onClick={() => {
                      setAvailableMinutes(slot.minutes);
                      setSkippedIds([]);
                    }}
                    className={`flex-1 min-w-[68px] min-h-[42px] rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>

            {/* Propuesta Única */}
            {recommendation ? (
              <div className="mt-6">
                {/* Metadata sin pill boxes (Zero-Pill Rule) */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                  <span
                    className={
                      recommendation.pillar.slug === 'sales'
                        ? 'text-teal-800 font-semibold'
                        : recommendation.pillar.slug === 'growth'
                        ? 'text-blue-800 font-semibold'
                        : 'text-slate-700 font-semibold'
                    }
                  >
                    Pilar {recommendation.pillar.priorityRank} ·{' '}
                    {recommendation.pillar.shortLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Urgencia{' '}
                    {URGENCY_LABELS[recommendation.task.urgencyLevel] ?? 'Media'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {recommendation.availableMinutes} min asignados
                  </span>
                </div>

                <h3 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {recommendation.task.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {recommendation.rationale}
                </p>

                {/* Desglose en subtareas ejecutables */}
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold text-slate-700 mb-3">
                    Cómo ejecutarla paso a paso
                  </p>
                  <ol className="divide-y divide-slate-100">
                    {recommendation.steps.map((step) => {
                      const canToggle = Boolean(step.subtaskId);
                      return (
                        <li
                          key={step.stepOrder}
                          className="py-2.5 flex items-start gap-3"
                        >
                          {canToggle ? (
                            <button
                              type="button"
                              onClick={() =>
                                onToggleSubtask(
                                  recommendation.task.id,
                                  step.subtaskId!,
                                  !step.isCompleted
                                )
                              }
                              aria-label={
                                step.isCompleted
                                  ? 'Marcar paso como pendiente'
                                  : 'Completar paso'
                              }
                              className="mt-0.5 shrink-0 text-slate-400 hover:text-teal-700 cursor-pointer"
                            >
                              {step.isCompleted ? (
                                <CheckCircle2 className="h-5 w-5 text-teal-700" />
                              ) : (
                                <Circle className="h-5 w-5" />
                              )}
                            </button>
                          ) : (
                            <span className="mt-0.5 font-mono text-xs font-semibold text-teal-800 shrink-0 w-5 text-center">
                              {step.stepOrder}.
                            </span>
                          )}

                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm ${
                                step.isCompleted
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-800'
                              }`}
                            >
                              {step.description}
                            </p>
                          </div>

                          <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                            Min {step.startMinute}–{step.endMinute}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {/* CTAs de Acción Inmediata */}
                <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onStartTimer({
                        title: recommendation.task.title,
                        pillarId: recommendation.pillar.id,
                        taskId: recommendation.task.id,
                        activityType: categoryToActivityType(
                          recommendation.task.taskCategory
                        ),
                        startedAt: Date.now(),
                        targetMinutes: recommendation.availableMinutes,
                      })
                    }
                    className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Iniciar bloque ahora</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSkippedIds((prev) => [
                        ...prev,
                        recommendation.task.id,
                      ])
                    }
                    className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Siguiente opción</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  No tienes tareas pendientes en tu backlog
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Agrega pendientes comerciales o lecturas técnicas para recibir prescripciones.
                </p>
                <button
                  type="button"
                  onClick={onGoToBacklog}
                  className="mt-4 min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Ir al Backlog
                </button>
              </div>
            )}
          </section>

          {/* Bitácora compacta de hoy */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Bitácora de hoy
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {todayLogs.length} bloques · {formatDuration(metrics.totalMinutesToday)}
              </span>
            </div>

            {todayLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Aún no has registrado bloques hoy. Pulsa Registrar o inicia el motor prescriptivo.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {todayLogs.slice(0, 6).map((log) => {
                  const p = pillarById.get(log.pillarId);
                  const ratingLabel =
                    log.productivityRating === 'productive'
                      ? 'Productivo'
                      : log.productivityRating === 'partial'
                      ? 'Parcial'
                      : 'Fuga';
                  return (
                    <li
                      key={log.id}
                      className="py-3 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {log.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          <span>{p?.shortLabel ?? 'General'}</span>
                          <span aria-hidden="true"> · </span>
                          <span>
                            {log.consumptionMode === 'active'
                              ? 'Activo'
                              : 'Pasivo'}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={
                              log.productivityRating === 'productive'
                                ? 'text-teal-800 font-medium'
                                : log.productivityRating === 'partial'
                                ? 'text-amber-700 font-medium'
                                : 'text-red-700 font-medium'
                            }
                          >
                            {ratingLabel}
                          </span>
                        </p>
                        {log.outcomeNote && (
                          <p className="mt-1 text-xs text-slate-600">
                            {log.outcomeNote}
                          </p>
                        )}
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap shrink-0">
                        {log.durationMinutes} min
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
