import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { URGENCY_LABELS } from '../engine/recommendationEngine.ts';
import type {
  Pillar,
  Task,
  TaskCategory,
  TaskStatus,
} from '../types/productivity.ts';
import type { ActiveTimer } from '../hooks/useWorkspace.ts';

interface BacklogViewProps {
  pillars: Pillar[];
  tasks: Task[];
  onAddTask: (input: {
    pillarId: number;
    title: string;
    description?: string;
    taskCategory: TaskCategory;
    urgencyLevel: number;
    estimatedMinutes: number;
    subtasks?: Array<{ description: string; suggestedMinutes: number }>;
  }) => Promise<unknown>;
  onUpdateStatus: (taskId: number, status: TaskStatus) => Promise<void>;
  onDeleteTask: (taskId: number) => Promise<void>;
  onToggleSubtask: (
    taskId: number,
    subtaskId: number,
    isCompleted: boolean
  ) => Promise<void>;
  onStartTaskTimer: (timer: ActiveTimer) => void;
}

export const BacklogView: React.FC<BacklogViewProps> = ({
  pillars,
  tasks,
  onAddTask,
  onUpdateStatus,
  onDeleteTask,
  onToggleSubtask,
  onStartTaskTimer,
}) => {
  const actionablePillars = useMemo(
    () => pillars.filter((p) => !p.isNegative),
    [pillars]
  );

  const [filterPillar, setFilterPillar] = useState<'all' | number>('all');
  const [filterStatus, setFilterStatus] = useState<'pending' | 'completed'>(
    'pending'
  );
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState('');
  const [pillarId, setPillarId] = useState<number>(
    actionablePillars[0]?.id ?? 1
  );
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('sales');
  const [urgencyLevel, setUrgencyLevel] = useState<number>(3);
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>(30);
  const [subtaskText, setSubtaskText] = useState('');
  const [saving, setSaving] = useState(false);

  const pillarById = useMemo(
    () => new Map(pillars.map((p) => [p.id, p])),
    [pillars]
  );

  const sortedTasks = useMemo(() => {
    return [...tasks]
      .filter((t) => {
        const matchesStatus =
          filterStatus === 'completed'
            ? t.status === 'completed'
            : t.status !== 'completed';
        const matchesPillar =
          filterPillar === 'all' || t.pillarId === filterPillar;
        return matchesStatus && matchesPillar;
      })
      .sort((a, b) => {
        if (b.urgencyLevel !== a.urgencyLevel) {
          return b.urgencyLevel - a.urgencyLevel;
        }
        const rankA = pillarById.get(a.pillarId)?.priorityRank ?? 99;
        const rankB = pillarById.get(b.pillarId)?.priorityRank ?? 99;
        return rankA - rankB;
      });
  }, [filterPillar, filterStatus, pillarById, tasks]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return;
    setSaving(true);
    try {
      const lines = subtaskText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const perStep =
        lines.length > 0
          ? Math.max(5, Math.round(estimatedMinutes / lines.length))
          : 10;

      await onAddTask({
        pillarId,
        title: title.trim(),
        taskCategory,
        urgencyLevel,
        estimatedMinutes,
        subtasks: lines.map((desc) => ({
          description: desc,
          suggestedMinutes: perStep,
        })),
      });
      setTitle('');
      setSubtaskText('');
      setShowCreateForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Backlog Priorizado
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Ordenado automáticamente por Urgencia primero y luego por jerarquía de pilar (Ventas &gt; Aprendizaje &gt; Operativo).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{showCreateForm ? 'Cerrar formulario' : 'Nueva tarea'}</span>
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Título de la tarea o lectura pendiente
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Llamar a 4 gerentes de obra para cerrar cotización"
                required
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Pilar
              </label>
              <select
                value={pillarId}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setPillarId(id);
                  const slug = pillarById.get(id)?.slug;
                  if (slug === 'sales') setTaskCategory('sales');
                  else if (slug === 'growth') setTaskCategory('reading');
                  else setTaskCategory('ops');
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {actionablePillars.map((p) => (
                  <option key={p.id} value={p.id}>
                    Pilar {p.priorityRank} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Tipo para plantilla de subtareas
              </label>
              <select
                value={taskCategory}
                onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="sales">Ventas / Comercial</option>
                <option value="reading">Lectura técnica</option>
                <option value="study">Estudio aplicado</option>
                <option value="ops">Operativo / Gestión</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Nivel de urgencia
              </label>
              <select
                value={urgencyLevel}
                onChange={(e) => setUrgencyLevel(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value={4}>4 — Crítica (Hoy)</option>
                <option value={3}>3 — Alta</option>
                <option value={2}>2 — Media</option>
                <option value={1}>1 — Baja</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Tiempo estimado (minutos)
              </label>
              <input
                type="number"
                min={5}
                max={480}
                step={5}
                value={estimatedMinutes}
                onChange={(e) =>
                  setEstimatedMinutes(Math.max(5, Number(e.target.value) || 30))
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Subtareas manuales (opcional, 1 por línea; si lo dejas vacío se generan automáticamente)
              </label>
              <textarea
                rows={3}
                value={subtaskText}
                onChange={(e) => setSubtaskText(e.target.value)}
                placeholder={'Filtrar prospectos en CRM\nEnviar propuesta ajustada\nConfirmar reunión de cierre'}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar en backlog'}
            </button>
          </div>
        </form>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setFilterPillar('all')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              filterPillar === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos
          </button>
          {actionablePillars.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setFilterPillar(p.id)}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                filterPillar === p.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {p.shortLabel}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setFilterStatus('pending')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              filterStatus === 'pending'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pendientes
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('completed')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              filterStatus === 'completed'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Completadas
          </button>
        </div>
      </div>

      {/* Lista de tareas */}
      {sortedTasks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            No hay tareas en esta vista.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Captura nuevas acciones comerciales o temas técnicos para alimentar el motor prescriptivo.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
          {sortedTasks.map((task) => {
            const p = pillarById.get(task.pillarId);
            const isCompleted = task.status === 'completed';

            return (
              <div key={task.id} className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateStatus(
                          task.id,
                          isCompleted ? 'pending' : 'completed'
                        )
                      }
                      aria-label={
                        isCompleted
                          ? 'Marcar como pendiente'
                          : 'Marcar como completada'
                      }
                      className="mt-0.5 shrink-0 text-slate-400 hover:text-teal-700 cursor-pointer"
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="h-5 w-5 text-teal-700" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        <span
                          className={
                            p?.slug === 'sales'
                              ? 'font-semibold text-teal-800'
                              : p?.slug === 'growth'
                              ? 'font-semibold text-blue-800'
                              : 'font-semibold text-slate-700'
                          }
                        >
                          {p?.shortLabel ?? 'Pilar'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            task.urgencyLevel === 4
                              ? 'font-semibold text-red-700'
                              : task.urgencyLevel === 3
                              ? 'font-medium text-amber-700'
                              : ''
                          }
                        >
                          Urgencia {URGENCY_LABELS[task.urgencyLevel] ?? 'Media'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {task.estimatedMinutes} min
                        </span>
                      </p>

                      <h3
                        className={`mt-1 text-sm sm:text-base font-semibold ${
                          isCompleted
                            ? 'line-through text-slate-400'
                            : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </h3>

                      {task.description && (
                        <p className="mt-1 text-xs text-slate-600">
                          {task.description}
                        </p>
                      )}

                      {task.subtasks.length > 0 && (
                        <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
                          {task.subtasks.map((sub) => (
                            <li
                              key={sub.id}
                              className="flex items-center gap-2 text-xs text-slate-700"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleSubtask(
                                    task.id,
                                    sub.id,
                                    !sub.isCompleted
                                  )
                                }
                                className="text-slate-400 hover:text-teal-700 cursor-pointer"
                              >
                                {sub.isCompleted ? (
                                  <CheckCircle2 className="h-4 w-4 text-teal-700" />
                                ) : (
                                  <Circle className="h-4 w-4" />
                                )}
                              </button>
                              <span
                                className={
                                  sub.isCompleted
                                    ? 'line-through text-slate-400'
                                    : ''
                                }
                              >
                                {sub.description}
                              </span>
                              <span className="ml-auto font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                                {sub.suggestedMinutes}m
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isCompleted && (
                      <button
                        type="button"
                        onClick={() =>
                          onStartTaskTimer({
                            title: task.title,
                            pillarId: task.pillarId,
                            taskId: task.id,
                            activityType:
                              task.taskCategory === 'sales'
                                ? 'sales'
                                : task.taskCategory === 'ops'
                                ? 'work'
                                : 'reading',
                            startedAt: Date.now(),
                            targetMinutes: task.estimatedMinutes,
                          })
                        }
                        title="Iniciar cronómetro"
                        aria-label="Iniciar bloque"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                      >
                        <Play className="h-4 w-4 fill-current" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      title="Eliminar tarea"
                      aria-label="Eliminar tarea"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
