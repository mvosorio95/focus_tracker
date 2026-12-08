import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { buildDemoLogs, buildDemoTasks, DEMO_PILLARS } from '../data/demoSeed.ts';
import type {
  ActivityLog,
  ActivityType,
  ConsumptionMode,
  Pillar,
  ProductivityRating,
  Task,
  TaskCategory,
  TaskStatus,
} from '../types/productivity.ts';

const CACHE_KEY = 'vector_workspace_cache_v1';
const TIMER_KEY = 'vector_active_timer_v1';

export interface ActiveTimer {
  title: string;
  pillarId: number;
  taskId: number | null;
  activityType: ActivityType;
  startedAt: number; // timestamp ms
  targetMinutes: number;
}

interface WorkspaceCache {
  pillars: Pillar[];
  tasks: Task[];
  logs: ActivityLog[];
}

function readCache(): WorkspaceCache {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceCache;
      if (parsed.pillars?.length && Array.isArray(parsed.tasks) && Array.isArray(parsed.logs)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted cache
  }
  return {
    pillars: DEMO_PILLARS,
    tasks: buildDemoTasks(),
    logs: buildDemoLogs(),
  };
}

function readTimer(): ActiveTimer | null {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    return raw ? (JSON.parse(raw) as ActiveTimer) : null;
  } catch {
    return null;
  }
}

export function useWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const initial = readCache();
  const [pillars, setPillars] = useState<Pillar[]>(initial.pillars);
  const [tasks, setTasks] = useState<Task[]>(initial.tasks);
  const [logs, setLogs] = useState<ActivityLog[]>(initial.logs);
  const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(readTimer);

  const persistCache = useCallback(
    (nextPillars: Pillar[], nextTasks: Task[], nextLogs: ActivityLog[]) => {
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            pillars: nextPillars,
            tasks: nextTasks,
            logs: nextLogs,
          })
        );
      } catch {
        // ignore quota error
      }
    },
    []
  );

  const fetchServerWorkspace = useCallback(
    async (firebaseUser: User) => {
      setSyncing(true);
      setErrorMessage(null);
      try {
        const token = await firebaseUser.getIdToken();
        const res = await fetch('/api/workspace', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          throw new Error('No se pudo sincronizar con PostgreSQL.');
        }
        const data = (await res.json()) as WorkspaceCache;
        setPillars(data.pillars);
        setTasks(data.tasks);
        setLogs(data.logs);
        persistCache(data.pillars, data.tasks, data.logs);
      } catch (err) {
        console.error(err);
        setErrorMessage(
          'Trabajando con caché local. Verifica tu conexión para sincronizar.'
        );
      } finally {
        setSyncing(false);
      }
    },
    [persistCache]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        fetchServerWorkspace(firebaseUser);
      }
    });
    return () => unsub();
  }, [fetchServerWorkspace]);

  useEffect(() => {
    try {
      if (activeTimer) {
        localStorage.setItem(TIMER_KEY, JSON.stringify(activeTimer));
      } else {
        localStorage.removeItem(TIMER_KEY);
      }
    } catch {
      // ignore
    }
  }, [activeTimer]);

  const signInWithGoogle = useCallback(async () => {
    setErrorMessage(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      console.error(err);
      setErrorMessage('No se pudo completar el inicio de sesión con Google.');
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const startTimer = useCallback((timer: ActiveTimer) => {
    setActiveTimer(timer);
  }, []);

  const cancelTimer = useCallback(() => {
    setActiveTimer(null);
  }, []);

  const addTask = useCallback(
    async (input: {
      pillarId: number;
      title: string;
      description?: string;
      taskCategory: TaskCategory;
      urgencyLevel: number;
      estimatedMinutes: number;
      subtasks?: Array<{ description: string; suggestedMinutes: number }>;
    }) => {
      setErrorMessage(null);
      if (user) {
        const token = await user.getIdToken();
        const res = await fetch('/api/tasks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(input),
        });
        if (!res.ok) {
          throw new Error('Error al guardar la tarea en PostgreSQL.');
        }
        const created = (await res.json()) as Task;
        const nextTasks = [created, ...tasks];
        setTasks(nextTasks);
        persistCache(pillars, nextTasks, logs);
        return created;
      }

      const localId = Date.now();
      const created: Task = {
        id: localId,
        pillarId: input.pillarId,
        title: input.title,
        description: input.description ?? null,
        taskCategory: input.taskCategory,
        urgencyLevel: input.urgencyLevel,
        estimatedMinutes: input.estimatedMinutes,
        status: 'pending',
        dueDate: null,
        createdAt: new Date().toISOString(),
        subtasks: (input.subtasks ?? []).map((s, idx) => ({
          id: localId + idx + 1,
          taskId: localId,
          stepOrder: idx + 1,
          description: s.description,
          suggestedMinutes: s.suggestedMinutes,
          isCompleted: false,
        })),
      };
      const nextTasks = [created, ...tasks];
      setTasks(nextTasks);
      persistCache(pillars, nextTasks, logs);
      return created;
    },
    [logs, persistCache, pillars, tasks, user]
  );

  const updateTaskStatus = useCallback(
    async (taskId: number, status: TaskStatus) => {
      const nextTasks = tasks.map((t) =>
        t.id === taskId ? { ...t, status } : t
      );
      setTasks(nextTasks);
      persistCache(pillars, nextTasks, logs);

      if (user) {
        const token = await user.getIdToken();
        await fetch(`/api/tasks/${taskId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        });
      }
    },
    [logs, persistCache, pillars, tasks, user]
  );

  const removeTask = useCallback(
    async (taskId: number) => {
      const nextTasks = tasks.filter((t) => t.id !== taskId);
      setTasks(nextTasks);
      persistCache(pillars, nextTasks, logs);

      if (user) {
        const token = await user.getIdToken();
        await fetch(`/api/tasks/${taskId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    },
    [logs, persistCache, pillars, tasks, user]
  );

  const toggleSubtask = useCallback(
    async (taskId: number, subtaskId: number, isCompleted: boolean) => {
      const nextTasks = tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: t.subtasks.map((s) =>
                s.id === subtaskId ? { ...s, isCompleted } : s
              ),
            }
          : t
      );
      setTasks(nextTasks);
      persistCache(pillars, nextTasks, logs);

      if (user) {
        const token = await user.getIdToken();
        await fetch(`/api/subtasks/${subtaskId}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ isCompleted }),
        });
      }
    },
    [logs, persistCache, pillars, tasks, user]
  );

  const addActivityLog = useCallback(
    async (input: {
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
    }) => {
      setErrorMessage(null);

      let nextTasks = tasks;
      if (input.taskId && input.markTaskCompleted) {
        nextTasks = tasks.map((t) =>
          t.id === input.taskId ? { ...t, status: 'completed' } : t
        );
        setTasks(nextTasks);
      }

      if (user) {
        const token = await user.getIdToken();
        const res = await fetch('/api/logs', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(input),
        });
        if (!res.ok) {
          throw new Error('Error al guardar actividad en PostgreSQL.');
        }
        const created = (await res.json()) as ActivityLog;
        const nextLogs = [created, ...logs];
        setLogs(nextLogs);
        persistCache(pillars, nextTasks, nextLogs);
        return created;
      }

      const created: ActivityLog = {
        id: Date.now(),
        taskId: input.taskId ?? null,
        pillarId: input.pillarId,
        title: input.title,
        activityType: input.activityType,
        startTime: input.startTime,
        endTime: input.endTime,
        durationMinutes: input.durationMinutes,
        productivityRating: input.productivityRating,
        consumptionMode: input.consumptionMode,
        outcomeNote: input.outcomeNote ?? null,
        createdAt: new Date().toISOString(),
      };
      const nextLogs = [created, ...logs];
      setLogs(nextLogs);
      persistCache(pillars, nextTasks, nextLogs);
      return created;
    },
    [logs, persistCache, pillars, tasks, user]
  );

  return {
    user,
    authReady,
    syncing,
    errorMessage,
    pillars,
    tasks,
    logs,
    activeTimer,
    signInWithGoogle,
    signOutUser,
    startTimer,
    cancelTimer,
    addTask,
    updateTaskStatus,
    removeTask,
    toggleSubtask,
    addActivityLog,
  };
}
