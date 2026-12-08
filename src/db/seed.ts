import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { activityLogs, pillars, subtasks, tasks } from './schema.ts';

function hoursAgo(daysBack: number, hourOfDay: number, durationMinutes: number) {
  const start = new Date();
  start.setDate(start.getDate() - daysBack);
  start.setHours(hourOfDay, 0, 0, 0);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  return { start, end };
}

export async function seedUserWorkspaceIfEmpty(userUid: string) {
  try {
    const existingPillars = await db
      .select()
      .from(pillars)
      .where(eq(pillars.userUid, userUid));

    if (existingPillars.length > 0) {
      return;
    }

    const insertedPillars = await db
      .insert(pillars)
      .values([
        {
          userUid,
          slug: 'sales',
          name: 'Profesional y Ventas',
          shortLabel: 'Ventas',
          priorityRank: 1,
          weight: 3,
          color: '#0F766E', // Deep teal
          isNegative: false,
        },
        {
          userUid,
          slug: 'growth',
          name: 'Crecimiento y Aprendizaje',
          shortLabel: 'Aprendizaje',
          priorityRank: 2,
          weight: 2,
          color: '#1D4ED8', // Cobalt blue
          isNegative: false,
        },
        {
          userUid,
          slug: 'ops',
          name: 'Operativo y Vida',
          shortLabel: 'Operativo',
          priorityRank: 3,
          weight: 1,
          color: '#475569', // Slate
          isNegative: false,
        },
        {
          userUid,
          slug: 'noise',
          name: 'Ruido y Fugas',
          shortLabel: 'Ruido',
          priorityRank: 4,
          weight: -1,
          color: '#DC2626', // Alert crimson
          isNegative: true,
        },
      ])
      .returning();

    const bySlug = Object.fromEntries(insertedPillars.map((p) => [p.slug, p]));

    const now = new Date();
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0);
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const insertedTasks = await db
      .insert(tasks)
      .values([
        {
          userUid,
          pillarId: bySlug.sales.id,
          title: 'Seguimiento a 5 propuestas B2B de infraestructura',
          description:
            'Contactar prospectos tibios con cotización enviada esta semana para destrabar objeciones técnicas.',
          taskCategory: 'sales',
          urgencyLevel: 4, // Crítica
          estimatedMinutes: 30,
          status: 'pending',
          dueDate: todayEnd,
        },
        {
          userUid,
          pillarId: bySlug.sales.id,
          title: 'Cerrar propuesta técnica de contención en gaviones',
          description:
            'Ajustar tabla de cantidades, margen comercial y cronograma de entrega para enviar hoy.',
          taskCategory: 'sales',
          urgencyLevel: 4, // Crítica
          estimatedMinutes: 60,
          status: 'pending',
          dueDate: todayEnd,
        },
        {
          userUid,
          pillarId: bySlug.sales.id,
          title: 'Prospección fría: 8 constructoras regionales',
          description:
            'Identificar directores de obra y enviar mensaje breve con caso de éxito técnico.',
          taskCategory: 'sales',
          urgencyLevel: 3, // Alta
          estimatedMinutes: 45,
          status: 'pending',
          dueDate: tomorrow,
        },
        {
          userUid,
          pillarId: bySlug.sales.id,
          title: 'Actualizar pipeline y notas de cierre en CRM',
          description:
            'Registrar acuerdos de las llamadas de ayer y programar próximos hitos.',
          taskCategory: 'sales',
          urgencyLevel: 2, // Media
          estimatedMinutes: 15,
          status: 'pending',
          dueDate: tomorrow,
        },
        {
          userUid,
          pillarId: bySlug.growth.id,
          title: 'Lectura técnica: cálculo de muros en gaviones y drenaje',
          description:
            'Extraer 3 argumentos técnicos aplicables a objeciones de clientes en obra.',
          taskCategory: 'reading',
          urgencyLevel: 3, // Alta
          estimatedMinutes: 30,
          status: 'pending',
          dueDate: tomorrow,
        },
        {
          userUid,
          pillarId: bySlug.growth.id,
          title: 'Módulo de negociación consultiva B2B',
          description:
            'Practicar guion de descubrimiento de presupuesto y urgencia del comprador.',
          taskCategory: 'study',
          urgencyLevel: 2, // Media
          estimatedMinutes: 45,
          status: 'pending',
          dueDate: tomorrow,
        },
        {
          userUid,
          pillarId: bySlug.ops.id,
          title: 'Entrenamiento físico y pausa activa',
          description: 'Mantener energía cognitiva para el bloque comercial de la tarde.',
          taskCategory: 'ops',
          urgencyLevel: 2, // Media
          estimatedMinutes: 45,
          status: 'pending',
          dueDate: todayEnd,
        },
        {
          userUid,
          pillarId: bySlug.ops.id,
          title: 'Conciliación rápida de viáticos y facturación',
          description: 'Dejar al día comprobantes de visitas técnicas.',
          taskCategory: 'ops',
          urgencyLevel: 1, // Baja
          estimatedMinutes: 15,
          status: 'pending',
          dueDate: tomorrow,
        },
      ])
      .returning();

    // Seed initial subtasks for top tasks
    const subtaskRows = [
      {
        taskId: insertedTasks[0].id,
        stepOrder: 1,
        description: 'Abrir CRM y filtrar los 5 prospectos con propuesta abierta',
        suggestedMinutes: 5,
        isCompleted: false,
      },
      {
        taskId: insertedTasks[0].id,
        stepOrder: 2,
        description: 'Llamar o enviar audio personalizado con pregunta de cierre',
        suggestedMinutes: 18,
        isCompleted: false,
      },
      {
        taskId: insertedTasks[0].id,
        stepOrder: 3,
        description: 'Agendar fecha exacta de decisión y registrar en CRM',
        suggestedMinutes: 7,
        isCompleted: false,
      },
      {
        taskId: insertedTasks[4].id,
        stepOrder: 1,
        description: 'Revisar sección de estabilidad y sub-drenaje con foco comercial',
        suggestedMinutes: 15,
        isCompleted: false,
      },
      {
        taskId: insertedTasks[4].id,
        stepOrder: 2,
        description: 'Anotar 3 argumentos técnicos para usar en cotizaciones',
        suggestedMinutes: 10,
        isCompleted: false,
      },
      {
        taskId: insertedTasks[4].id,
        stepOrder: 3,
        description: 'Guardar resumen en ficha de objeciones frecuentes',
        suggestedMinutes: 5,
        isCompleted: false,
      },
    ];
    await db.insert(subtasks).values(subtaskRows);

    // Seed realistic activity logs across today and past 5 days for rich analytics
    const logsSeed = [
      // Today
      {
        ...hoursAgo(0, 8, 45),
        pillarId: bySlug.sales.id,
        title: 'Llamadas de prospección y calificación B2B',
        activityType: 'sales',
        durationMinutes: 45,
        productivityRating: 'productive',
        consumptionMode: 'active',
        outcomeNote: '2 reuniones técnicas agendadas para jueves',
      },
      {
        ...hoursAgo(0, 9, 30),
        pillarId: bySlug.growth.id,
        title: 'Lectura técnica sobre gaviones y geotextiles',
        activityType: 'reading',
        durationMinutes: 30,
        productivityRating: 'productive',
        consumptionMode: 'active',
        outcomeNote: 'Anoté tabla comparativa de costos por m3',
      },
      {
        ...hoursAgo(0, 10, 20),
        pillarId: bySlug.noise.id,
        title: 'Videos YouTube y feed sin objetivo',
        activityType: 'video',
        durationMinutes: 20,
        productivityRating: 'unproductive',
        consumptionMode: 'passive',
        outcomeNote: 'Fuga de foco tras terminar lectura',
      },
      {
        ...hoursAgo(0, 11, 35),
        pillarId: bySlug.ops.id,
        title: 'Almuerzo y caminata breve',
        activityType: 'rest',
        durationMinutes: 35,
        productivityRating: 'productive',
        consumptionMode: 'active',
        outcomeNote: 'Descanso necesario para recuperar energía',
      },
      // Yesterday
      {
        ...hoursAgo(1, 8, 60),
        pillarId: bySlug.sales.id,
        title: 'Elaboración de propuesta comercial Constructora Andina',
        activityType: 'sales',
        durationMinutes: 60,
        productivityRating: 'productive',
        consumptionMode: 'active',
        outcomeNote: 'Propuesta enviada por $42M con margen objetivo',
      },
      {
        ...hoursAgo(1, 10, 45),
        pillarId: bySlug.sales.id,
        title: 'Revisión dispersa de correos y CRM sin llamadas',
        activityType: 'work',
        durationMinutes: 45,
        productivityRating: 'partial',
        consumptionMode: 'passive',
        outcomeNote: 'Mucho tiempo ordenando carpetas, pocas conversaciones',
      },
      {
        ...hoursAgo(1, 15, 35),
        pillarId: bySlug.noise.id,
        title: 'Redes sociales y reels durante pausa extendida',
        activityType: 'social_media',
        durationMinutes: 35,
        productivityRating: 'unproductive',
        consumptionMode: 'passive',
        outcomeNote: 'Evitar abrir redes después de las 15:00',
      },
      {
        ...hoursAgo(1, 17, 40),
        pillarId: bySlug.growth.id,
        title: 'Estudio de manejo de objeciones de precio',
        activityType: 'reading',
        durationMinutes: 40,
        productivityRating: 'productive',
        consumptionMode: 'active',
        outcomeNote: '3 respuestas estructuradas listas para llamadas',
      },
      // 2 days ago
      {
        ...hoursAgo(2, 9, 75),
        pillarId: bySlug.sales.id,
        title: 'Visitas técnicas y cierre con cliente industrial',
        activityType: 'sales',
        durationMinutes: 75,
        productivityRating: 'productive',
        consumptionMode: 'active',
        outcomeNote: 'Orden de compra confirmada para próxima semana',
      },
      {
        ...hoursAgo(2, 14, 30),
        pillarId: bySlug.noise.id,
        title: 'YouTube entretenimiento después de almuerzo',
        activityType: 'video',
        durationMinutes: 30,
        productivityRating: 'unproductive',
        consumptionMode: 'passive',
        outcomeNote: 'Bajón post-almuerzo no gestionado',
      },
      // 3 days ago
      {
        ...hoursAgo(3, 8, 50),
        pillarId: bySlug.sales.id,
        title: 'Seguimiento cotizaciones pendientes',
        activityType: 'sales',
        durationMinutes: 50,
        productivityRating: 'productive',
        consumptionMode: 'active',
        outcomeNote: 'Reactivé 3 cuentas dormidas',
      },
      {
        ...hoursAgo(3, 18, 45),
        pillarId: bySlug.growth.id,
        title: 'Curso técnico de especificación estructural',
        activityType: 'reading',
        durationMinutes: 45,
        productivityRating: 'partial',
        consumptionMode: 'passive',
        outcomeNote: 'Vi video sin tomar notas prácticas',
      },
    ];

    await db.insert(activityLogs).values(
      logsSeed.map((log) => ({
        userUid,
        pillarId: log.pillarId,
        title: log.title,
        activityType: log.activityType,
        startTime: log.start,
        endTime: log.end,
        durationMinutes: log.durationMinutes,
        productivityRating: log.productivityRating,
        consumptionMode: log.consumptionMode,
        outcomeNote: log.outcomeNote,
      }))
    );
  } catch (error) {
    console.error('Error seeding workspace:', error);
    throw new Error('Failed to initialize workspace seed data.', { cause: error });
  }
}
