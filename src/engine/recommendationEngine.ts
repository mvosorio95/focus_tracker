import type {
  ActivityLog,
  Pillar,
  PrescriptiveRecommendation,
  Task,
  TimeBoxedStep,
  VitalAlignmentMetrics,
} from '../types/productivity.ts';

export const URGENCY_LABELS: Record<number, string> = {
  4: 'Crítica',
  3: 'Alta',
  2: 'Media',
  1: 'Baja',
};

/**
 * Interfaz desacoplada para Fase 2: permite reemplazar las plantillas determinísticas
 * por un proveedor LLM (Gemini API) sin alterar los componentes de UI ni el motor central.
 */
export interface SubtaskGeneratorStrategy {
  generate(task: Task, availableMinutes: number): TimeBoxedStep[];
}

class DeterministicSubtaskGenerator implements SubtaskGeneratorStrategy {
  generate(task: Task, availableMinutes: number): TimeBoxedStep[] {
    const budget = Math.max(10, availableMinutes);

    // Si la tarea ya tiene subtareas editables definidas por el usuario, las escalamos al tiempo disponible
    if (task.subtasks && task.subtasks.length > 0) {
      const pending = task.subtasks.filter((s) => !s.isCompleted);
      const source = pending.length > 0 ? pending : task.subtasks;
      const totalSuggested = source.reduce((acc, s) => acc + Math.max(1, s.suggestedMinutes), 0);

      let cursor = 0;
      return source.slice(0, 5).map((sub, idx, arr) => {
        const isLast = idx === arr.length - 1;
        const allocated = isLast
          ? Math.max(2, budget - cursor)
          : Math.max(2, Math.round((sub.suggestedMinutes / totalSuggested) * budget));
        const startMinute = cursor;
        const endMinute = Math.min(budget, startMinute + allocated);
        cursor = endMinute;

        return {
          stepOrder: idx + 1,
          startMinute,
          endMinute,
          durationMinutes: Math.max(1, endMinute - startMinute),
          description: sub.description,
          subtaskId: sub.id,
          isCompleted: sub.isCompleted,
        };
      });
    }

    // Plantillas prescriptivas de alto rendimiento por categoría
    const templates: Record<string, Array<{ ratio: number; label: string }>> = {
      sales: [
        { ratio: 0.16, label: `Abrir CRM y seleccionar los leads clave para "${task.title}"` },
        { ratio: 0.54, label: 'Ejecutar contacto directo (llamada, audio o propuesta personalizada)' },
        { ratio: 0.2, label: 'Resolver objeción principal y definir siguiente paso con fecha' },
        { ratio: 0.1, label: 'Registrar compromiso y próximo seguimiento en el sistema' },
      ],
      reading: [
        { ratio: 0.15, label: 'Definir 1 pregunta comercial o técnica que esta lectura debe responder' },
        { ratio: 0.55, label: `Lectura focalizada de "${task.title}" sin pestañas secundarias` },
        { ratio: 0.3, label: 'Destilar 3 puntos aplicables y redactar 1 acción concreta de uso' },
      ],
      study: [
        { ratio: 0.15, label: 'Repasar objetivo práctico y preparar entorno de notas activas' },
        { ratio: 0.55, label: `Estudio activo de "${task.title}" con ejemplos reales del negocio` },
        { ratio: 0.3, label: 'Simular o escribir guion/aplicación inmediata para clientes' },
      ],
      ops: [
        { ratio: 0.2, label: `Reunir insumos necesarios para "${task.title}"` },
        { ratio: 0.65, label: 'Ejecución continua en bloque único sin interrupciones' },
        { ratio: 0.15, label: 'Cerrar pendientes y dejar el entorno listo para ventas' },
      ],
    };

    const selected = templates[task.taskCategory] ?? templates.ops;
    let cursor = 0;

    return selected.map((step, idx) => {
      const isLast = idx === selected.length - 1;
      const duration = isLast
        ? Math.max(2, budget - cursor)
        : Math.max(2, Math.round(budget * step.ratio));
      const startMinute = cursor;
      const endMinute = Math.min(budget, startMinute + duration);
      cursor = endMinute;

      return {
        stepOrder: idx + 1,
        startMinute,
        endMinute,
        durationMinutes: Math.max(1, endMinute - startMinute),
        description: step.label,
      };
    });
  }
}

export class RecommendationEngine {
  private subtaskGenerator: SubtaskGeneratorStrategy;

  constructor(generator: SubtaskGeneratorStrategy = new DeterministicSubtaskGenerator()) {
    this.subtaskGenerator = generator;
  }

  /**
   * Selecciona UNA única tarea accionable aplicando estrictamente:
   * 1) Tareas que caben en availableMinutes (con fallback a micro-bloque si ninguna cabe)
   * 2) Desempate: URGENCIA (4->1) > PILAR (1->2->3) > Fecha límite > Mejor ajuste de tiempo
   */
  public recommend(
    availableMinutes: number,
    tasks: Task[],
    pillars: Pillar[]
  ): PrescriptiveRecommendation | null {
    const pillarMap = new Map(pillars.map((p) => [p.id, p]));

    const activeTasks = tasks.filter((t) => {
      if (t.status === 'completed') return false;
      const pillar = pillarMap.get(t.pillarId);
      // Nunca recomendar actividades de Ruido/Fugas
      if (!pillar || pillar.isNegative) return false;
      return true;
    });

    if (activeTasks.length === 0) return null;

    const fittingTasks = activeTasks.filter(
      (t) => t.estimatedMinutes <= availableMinutes
    );

    const isPartialSprint = fittingTasks.length === 0;
    const candidates = isPartialSprint ? activeTasks : fittingTasks;

    const sorted = [...candidates].sort((a, b) => {
      // 1. Urgencia descendente (Crítica = 4 primero)
      if (b.urgencyLevel !== a.urgencyLevel) {
        return b.urgencyLevel - a.urgencyLevel;
      }

      // 2. Jerarquía de Pilar ascendente (Pilar 1 Ventas > Pilar 2 Aprendizaje > Pilar 3 Operativo)
      const pillarA = pillarMap.get(a.pillarId);
      const pillarB = pillarMap.get(b.pillarId);
      const rankA = pillarA?.priorityRank ?? 99;
      const rankB = pillarB?.priorityRank ?? 99;
      if (rankA !== rankB) {
        return rankA - rankB;
      }

      // 3. Fecha de vencimiento más próxima
      const dueA = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const dueB = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      if (dueA !== dueB) {
        return dueA - dueB;
      }

      // 4. Mejor aprovechamiento del bloque disponible
      return (
        Math.abs(availableMinutes - a.estimatedMinutes) -
        Math.abs(availableMinutes - b.estimatedMinutes)
      );
    });

    const chosen = sorted[0];
    const chosenPillar = pillarMap.get(chosen.pillarId)!;
    const urgencyLabel = URGENCY_LABELS[chosen.urgencyLevel] ?? 'Media';

    const rationale = isPartialSprint
      ? `Prioridad ${urgencyLabel} en ${chosenPillar.shortLabel}. Se adaptó a un sprint de avance de ${availableMinutes} min (estimado total: ${chosen.estimatedMinutes} min).`
      : `Urgencia ${urgencyLabel} y máxima jerarquía en ${chosenPillar.shortLabel} (${chosen.estimatedMinutes} min estimados, cabe en tu bloque de ${availableMinutes} min).`;

    const steps = this.subtaskGenerator.generate(chosen, availableMinutes);

    return {
      task: chosen,
      pillar: chosenPillar,
      availableMinutes,
      isPartialSprint,
      rationale,
      steps,
    };
  }
}

export const defaultRecommendationEngine = new RecommendationEngine();

/**
 * Calcula el Índice de Alineación Vital (%) y detecta fugas o falsa productividad en tiempo real.
 */
export function calculateVitalAlignment(
  logs: ActivityLog[],
  pillars: Pillar[],
  referenceDate: Date = new Date()
): VitalAlignmentMetrics {
  const pillarMap = new Map(pillars.map((p) => [p.id, p]));
  const startOfDay = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();
  const endOfDay = startOfDay + 24 * 60 * 60 * 1000;

  const todayLogs = logs.filter((log) => {
    const t = new Date(log.startTime).getTime();
    return t >= startOfDay && t < endOfDay;
  });

  let totalMinutesToday = 0;
  let salesMinutesToday = 0;
  let growthMinutesToday = 0;
  let opsMinutesToday = 0;
  let noiseMinutesToday = 0;
  let productiveMinutesToday = 0;
  let falseProductivityMinutesToday = 0;

  let achievedWeightedPoints = 0;
  let maxPossiblePoints = 0;

  for (const log of todayLogs) {
    const pillar = pillarMap.get(log.pillarId);
    const mins = Math.max(0, log.durationMinutes);
    totalMinutesToday += mins;

    const qualityFactor =
      log.productivityRating === 'productive'
        ? 1
        : log.productivityRating === 'partial'
        ? 0.45
        : 0;

    // Bonus leve por ejecución activa vs consumo pasivo en estudio/lectura
    const modeMultiplier =
      log.consumptionMode === 'active'
        ? 1
        : pillar?.slug === 'growth'
        ? 0.75
        : 0.85;

    if (log.productivityRating === 'productive') {
      productiveMinutesToday += mins;
    }

    if (!pillar || pillar.isNegative || pillar.slug === 'noise') {
      noiseMinutesToday += mins;
      // Penalización directa por tiempo en ruido
      achievedWeightedPoints -= mins * 1.25;
      maxPossiblePoints += mins * 2; // Costo de oportunidad
      continue;
    }

    if (pillar.slug === 'sales') salesMinutesToday += mins;
    else if (pillar.slug === 'growth') growthMinutesToday += mins;
    else opsMinutesToday += mins;

    if (
      (pillar.slug === 'sales' || pillar.slug === 'growth') &&
      log.productivityRating !== 'productive'
    ) {
      falseProductivityMinutesToday += mins;
    }

    const weight = Math.max(1, pillar.weight);
    achievedWeightedPoints += mins * weight * qualityFactor * modeMultiplier;
    maxPossiblePoints += mins * weight;
  }

  const rawScore =
    maxPossiblePoints > 0
      ? Math.round((achievedWeightedPoints / maxPossiblePoints) * 100)
      : 100;
  const alignmentScore = Math.max(0, Math.min(100, rawScore));

  let driftLevel: 'none' | 'warning' | 'critical' = 'none';
  let driftMessage = 'Alineación sólida con tus pilares prioritarios.';

  if (noiseMinutesToday >= 30 || (totalMinutesToday > 0 && noiseMinutesToday / totalMinutesToday >= 0.25)) {
    driftLevel = 'critical';
    driftMessage = `Desvío detectado: ${noiseMinutesToday} min en Ruido/Fugas hoy. Usa el motor prescriptivo para retomar Ventas o Aprendizaje en un bloque de 15 min.`;
  } else if (noiseMinutesToday > 0 || falseProductivityMinutesToday >= 30) {
    driftLevel = 'warning';
    driftMessage =
      noiseMinutesToday > 0
        ? `Atención: llevas ${noiseMinutesToday} min en entretenimiento o redes. Protege tu bloque de Pilar 1.`
        : `Alerta de falsa productividad: ${falseProductivityMinutesToday} min en trabajo/estudio sin impacto productivo completo.`;
  }

  return {
    alignmentScore,
    totalMinutesToday,
    salesMinutesToday,
    growthMinutesToday,
    opsMinutesToday,
    noiseMinutesToday,
    productiveMinutesToday,
    falseProductivityMinutesToday,
    driftAlert: {
      level: driftLevel,
      noiseMinutesToday,
      falseProductivityMinutesToday,
      message: driftMessage,
    },
  };
}
