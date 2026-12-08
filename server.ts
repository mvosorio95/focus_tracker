import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createActivityLog,
  createTaskWithSubtasks,
  deleteTaskById,
  getWorkspaceData,
  toggleSubtaskCompletion,
  updateTaskFields,
} from './src/db/repository.ts';
import { AuthRequest, requireAuth } from './src/middleware/auth.ts';
import { defaultRecommendationEngine } from './src/engine/recommendationEngine.ts';
import type { Pillar, Task } from './src/types/productivity.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await getWorkspaceData(req.user!.uid);
      res.json(data);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Error al cargar datos.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const {
        pillarId,
        title,
        description,
        taskCategory,
        urgencyLevel,
        estimatedMinutes,
        dueDate,
        subtasks,
      } = req.body ?? {};

      if (
        typeof pillarId !== 'number' ||
        typeof title !== 'string' ||
        title.trim().length < 2 ||
        title.trim().length > 180
      ) {
        return res.status(400).json({ error: 'Datos de tarea inválidos.' });
      }

      const safeUrgency = Math.min(4, Math.max(1, Number(urgencyLevel) || 2));
      const safeMinutes = Math.min(480, Math.max(5, Number(estimatedMinutes) || 30));
      const allowedCategories = ['sales', 'study', 'reading', 'ops'];
      const safeCategory = allowedCategories.includes(taskCategory)
        ? taskCategory
        : 'sales';

      const cleanSubtasks = Array.isArray(subtasks)
        ? subtasks
            .filter(
              (s) =>
                s &&
                typeof s.description === 'string' &&
                s.description.trim().length > 0
            )
            .slice(0, 8)
            .map((s) => ({
              description: String(s.description).trim().slice(0, 200),
              suggestedMinutes: Math.min(
                240,
                Math.max(1, Number(s.suggestedMinutes) || 10)
              ),
            }))
        : undefined;

      const created = await createTaskWithSubtasks(req.user!.uid, {
        pillarId,
        title: title.trim(),
        description:
          typeof description === 'string' ? description.trim().slice(0, 500) : null,
        taskCategory: safeCategory,
        urgencyLevel: safeUrgency,
        estimatedMinutes: safeMinutes,
        dueDate: typeof dueDate === 'string' ? dueDate : null,
        subtasks: cleanSubtasks,
      });

      res.status(201).json(created);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'No se pudo crear la tarea.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const taskId = Number(req.params.id);
      if (!Number.isInteger(taskId) || taskId <= 0) {
        return res.status(400).json({ error: 'ID de tarea inválido.' });
      }

      const { status, urgencyLevel, estimatedMinutes, title } = req.body ?? {};
      const allowedStatuses = ['pending', 'in_progress', 'completed'];

      const updated = await updateTaskFields(req.user!.uid, taskId, {
        status: allowedStatuses.includes(status) ? status : undefined,
        urgencyLevel:
          urgencyLevel !== undefined
            ? Math.min(4, Math.max(1, Number(urgencyLevel)))
            : undefined,
        estimatedMinutes:
          estimatedMinutes !== undefined
            ? Math.min(480, Math.max(5, Number(estimatedMinutes)))
            : undefined,
        title:
          typeof title === 'string' && title.trim().length >= 2
            ? title.trim().slice(0, 180)
            : undefined,
      });

      if (!updated) {
        return res.status(404).json({ error: 'Tarea no encontrada.' });
      }

      res.json(updated);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'No se pudo actualizar la tarea.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const taskId = Number(req.params.id);
      if (!Number.isInteger(taskId) || taskId <= 0) {
        return res.status(400).json({ error: 'ID de tarea inválido.' });
      }
      const deleted = await deleteTaskById(req.user!.uid, taskId);
      if (!deleted) {
        return res.status(404).json({ error: 'Tarea no encontrada.' });
      }
      res.json({ deleted: true });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'No se pudo eliminar la tarea.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/subtasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const subtaskId = Number(req.params.id);
      if (!Number.isInteger(subtaskId) || subtaskId <= 0) {
        return res.status(400).json({ error: 'ID de subtarea inválido.' });
      }
      const isCompleted = Boolean(req.body?.isCompleted);
      const updated = await toggleSubtaskCompletion(
        req.user!.uid,
        subtaskId,
        isCompleted
      );
      if (!updated) {
        return res.status(404).json({ error: 'Subtarea no encontrada.' });
      }
      res.json(updated);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'No se pudo actualizar subtarea.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/logs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const {
        taskId,
        pillarId,
        title,
        activityType,
        startTime,
        endTime,
        durationMinutes,
        productivityRating,
        consumptionMode,
        outcomeNote,
        markTaskCompleted,
      } = req.body ?? {};

      if (
        typeof pillarId !== 'number' ||
        typeof title !== 'string' ||
        title.trim().length < 2 ||
        title.trim().length > 180
      ) {
        return res.status(400).json({ error: 'Datos de actividad inválidos.' });
      }

      const allowedRatings = ['productive', 'partial', 'unproductive'];
      const allowedModes = ['active', 'passive'];
      const allowedTypes = [
        'sales',
        'work',
        'reading',
        'video',
        'social_media',
        'rest',
        'other',
      ];

      if (
        !allowedRatings.includes(productivityRating) ||
        !allowedModes.includes(consumptionMode)
      ) {
        return res.status(400).json({
          error: 'Debes calificar la productividad y el modo de ejecución.',
        });
      }

      const safeDuration = Math.min(720, Math.max(1, Number(durationMinutes) || 15));
      const now = new Date();
      const safeEnd =
        typeof endTime === 'string' && !Number.isNaN(Date.parse(endTime))
          ? new Date(endTime).toISOString()
          : now.toISOString();
      const safeStart =
        typeof startTime === 'string' && !Number.isNaN(Date.parse(startTime))
          ? new Date(startTime).toISOString()
          : new Date(
              new Date(safeEnd).getTime() - safeDuration * 60 * 1000
            ).toISOString();

      const created = await createActivityLog(req.user!.uid, {
        taskId: typeof taskId === 'number' ? taskId : null,
        pillarId,
        title: title.trim(),
        activityType: allowedTypes.includes(activityType) ? activityType : 'other',
        startTime: safeStart,
        endTime: safeEnd,
        durationMinutes: safeDuration,
        productivityRating,
        consumptionMode,
        outcomeNote:
          typeof outcomeNote === 'string' ? outcomeNote.trim().slice(0, 300) : null,
        markTaskCompleted: Boolean(markTaskCompleted),
      });

      res.status(201).json(created);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'No se pudo guardar el registro.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/recommend', requireAuth, async (req: AuthRequest, res) => {
    try {
      const availableMinutes = Math.min(
        480,
        Math.max(10, Number(req.body?.availableMinutes) || 30)
      );
      const workspace = await getWorkspaceData(req.user!.uid);
      const mappedPillars = workspace.pillars as unknown as Pillar[];
      const mappedTasks = workspace.tasks.map((t) => ({
        ...t,
        dueDate: t.dueDate ? new Date(t.dueDate).toISOString() : null,
        createdAt: new Date(t.createdAt).toISOString(),
      })) as unknown as Task[];

      const recommendation = defaultRecommendationEngine.recommend(
        availableMinutes,
        mappedTasks,
        mappedPillars
      );
      res.json({ recommendation });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Error al generar recomendación.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vector server running on port ${PORT}`);
  });
}

startServer();
