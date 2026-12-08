import React, { useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  Compass,
  Layers,
  LogIn,
  LogOut,
  Plus,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView.tsx';
import { ArchitectureView } from './components/ArchitectureView.tsx';
import { BacklogView } from './components/BacklogView.tsx';
import { ExecutionView } from './components/ExecutionView.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { QuickLogModal } from './components/QuickLogModal.tsx';
import { useWorkspace } from './hooks/useWorkspace.ts';

type NavTab = 'execution' | 'backlog' | 'analytics' | 'architecture';

export default function App() {
  const {
    user,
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
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<NavTab>('execution');
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [completingTimer, setCompletingTimer] = useState(false);

  const openQuickLog = () => {
    setCompletingTimer(false);
    setLogModalOpen(true);
  };

  const openFinishTimerModal = () => {
    setCompletingTimer(true);
    setLogModalOpen(true);
  };

  const handleLogSubmit = async (
    payload: Parameters<typeof addActivityLog>[0]
  ) => {
    await addActivityLog(payload);
    if (completingTimer) {
      cancelTimer();
    }
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'execution', label: 'Ejecución', icon: Compass },
    { id: 'backlog', label: 'Backlog', icon: CheckSquare },
    { id: 'analytics', label: 'Analítica', icon: BarChart3 },
    { id: 'architecture', label: 'Sistema', icon: Layers },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24 md:pb-12">
      {/* Desktop Top Bar — Strict 3-zone contract */}
      <header className="hidden md:block sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Brand wordmark only */}
          <button
            type="button"
            onClick={() => setActiveTab('execution')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Vector
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Navegación principal"
            className="flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-slate-900 font-semibold underline decoration-teal-700 decoration-2 underline-offset-8'
                      : 'hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={openQuickLog}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Registrar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top Bar (52px) */}
      <header className="md:hidden sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-md px-4">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          Vector
        </span>
        <div className="flex items-center gap-2">
          <PWAInstallButton />
          {user ? (
            <button
              type="button"
              onClick={signOutUser}
              aria-label="Cerrar sesión"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="max-w-[90px] truncate">
                {user.displayName?.split(' ')[0] ?? 'Cuenta'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800"
            >
              <LogIn className="h-3.5 w-3.5 text-teal-700" />
              <span>Sincronizar</span>
            </button>
          )}
        </div>
      </header>

      {/* Workspace Utility Strip (below top bar) */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-4">
        <div className="hidden md:flex items-center justify-between gap-4 border-b border-slate-200/80 pb-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            {user ? (
              <span>
                Sincronizado en PostgreSQL como{' '}
                <strong className="font-medium text-slate-800">
                  {user.email}
                </strong>
                {syncing ? ' · Actualizando...' : ''}
              </span>
            ) : (
              <span>
                Modo local activo · Conecta tu cuenta Google para sincronizar celular y computador en PostgreSQL
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <PWAInstallButton />
            {user ? (
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5 text-teal-700" />
                <span>Conectar Google (PostgreSQL)</span>
              </button>
            )}
          </div>
        </div>

        {errorMessage && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            {errorMessage}
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 pt-5">
        {activeTab === 'execution' && (
          <ExecutionView
            pillars={pillars}
            tasks={tasks}
            logs={logs}
            activeTimer={activeTimer}
            onStartTimer={startTimer}
            onFinishTimer={openFinishTimerModal}
            onCancelTimer={cancelTimer}
            onToggleSubtask={toggleSubtask}
            onOpenQuickLog={openQuickLog}
            onGoToBacklog={() => setActiveTab('backlog')}
          />
        )}

        {activeTab === 'backlog' && (
          <BacklogView
            pillars={pillars}
            tasks={tasks}
            onAddTask={addTask}
            onUpdateStatus={updateTaskStatus}
            onDeleteTask={removeTask}
            onToggleSubtask={toggleSubtask}
            onStartTaskTimer={(timer) => {
              startTimer(timer);
              setActiveTab('execution');
            }}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView pillars={pillars} logs={logs} />
        )}

        {activeTab === 'architecture' && <ArchitectureView />}
      </main>

      {/* Mobile Floating Quick-Log Trigger in natural thumb corner */}
      <button
        type="button"
        onClick={openQuickLog}
        className="md:hidden fixed bottom-20 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
      >
        <Plus className="h-4 w-4 text-teal-400" />
        <span>Registrar</span>
      </button>

      {/* Mobile Fixed Bottom Tab Bar (64px) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] py-1 ${
                active ? 'text-teal-800' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="mt-1 text-[10px] font-medium tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      <QuickLogModal
        isOpen={logModalOpen}
        pillars={pillars}
        activeTimer={activeTimer}
        completingTimer={completingTimer}
        onClose={() => setLogModalOpen(false)}
        onSubmit={handleLogSubmit}
      />

      <OfflineIndicator />
    </div>
  );
}
