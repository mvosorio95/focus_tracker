import React from 'react';

const SQL_SCHEMA_SUMMARY = `-- PostgreSQL (Cloud SQL + Drizzle ORM)
-- Tablas activas en producción:
-- 1. users (id, uid, email, display_name, created_at)
-- 2. pillars (id, user_uid, slug, name, short_label, priority_rank, weight, color, is_negative)
-- 3. tasks (id, user_uid, pillar_id, title, task_category, urgency_level, estimated_minutes, status, due_date)
-- 4. subtasks (id, task_id, step_order, description, suggested_minutes, is_completed)
-- 5. activity_logs (id, user_uid, task_id, pillar_id, title, activity_type, start_time, end_time, duration_minutes, productivity_rating, consumption_mode, outcome_note)`;

export const ArchitectureView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Arquitectura y Hoja de Ruta
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Diseño modular del MVP (Fase 1) y evolución hacia microservicios, integraciones externas y coach predictivo (Fase 2 y 3).
        </p>
      </div>

      {/* 01. Cómo trabajan juntos el núcleo semi-manual y el motor prescriptivo */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          01. Flujo cerrado: Captura semi-manual + Motor Prescriptivo
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Cada bloque registrado en la bitácora actualiza de inmediato el{' '}
          <strong className="text-slate-900">Índice de Alineación Vital</strong>{' '}
          ponderando Pilar 1 (Ventas, 3x), Pilar 2 (Aprendizaje, 2x), Pilar 3 (Operativo, 1x) y penalizando el Ruido (-1x). Cuando el usuario pregunta qué hacer con N minutos disponibles,{' '}
          <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
            RecommendationEngine
          </code>{' '}
          ordena el backlog por <strong className="text-slate-900">Urgencia &gt; Pilar 1 &gt; Pilar 2</strong>, elige una única tarea ejecutable y{' '}
          <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
            SubtaskGenerator
          </code>{' '}
          la divide en pasos cronometrados.
        </p>
      </section>

      {/* 02. Esquema PostgreSQL y Sincronización */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          02. Esquema relacional en PostgreSQL y Caché Offline PWA
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Al iniciar sesión con Google, el backend Express verifica tu token con Firebase Admin, crea/actualiza tu perfil en Cloud SQL (PostgreSQL) e inicializa los 4 pilares y datos semilla B2B. En paralelo, el Service Worker y la caché local mantienen operativa la PWA desde el celular incluso sin señal.
        </p>
        <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs font-mono text-slate-100 leading-relaxed">
          {SQL_SCHEMA_SUMMARY}
        </pre>
      </section>

      {/* 03. Hoja de Ruta Fase 2 y Fase 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            03. Fase 2 — Captura inteligente y Coach LLM
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-600">
            <li>
              <strong className="text-slate-900">Extensión Chrome / Desktop Watcher:</strong>{' '}
              clasifica automáticamente tiempo en YouTube (tutorial técnico vs. entretenimiento) y redes sociales mediante reglas + Gemini, enviando eventos por webhook a{' '}
              <code className="font-mono text-xs bg-slate-100 px-1 rounded">/api/logs</code>.
            </li>
            <li>
              <strong className="text-slate-900">SubtaskGenerator con Gemini API:</strong>{' '}
              reemplaza la estrategia determinística implementando{' '}
              <code className="font-mono text-xs bg-slate-100 px-1 rounded">SubtaskGeneratorStrategy</code>{' '}
              para generar guiones de llamada, listas de verificación técnicas y resúmenes de lectura personalizados.
            </li>
            <li>
              <strong className="text-slate-900">Alertas predictivas de fatiga:</strong>{' '}
              modelo temporal sobre el mapa de calor que sugiere pausas de Pilar 3 justo antes de las franjas donde históricamente ocurren fugas hacia YouTube.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            04. Fase 3 — Integraciones API y Microservicios
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-600">
            <li>
              <strong className="text-slate-900">Hub de Integraciones (OAuth + Webhooks):</strong>{' '}
              sincronización bidireccional con CRM (HubSpot/Pipedrive) para importar seguimientos urgentes como tareas de Pilar 1, Google Calendar para detectar huecos reales entre reuniones, y Readwise/Notion para lecturas técnicas.
            </li>
            <li>
              <strong className="text-slate-900">Arquitectura desacoplada por servicios:</strong>{' '}
              API Gateway (Auth &amp; Rate Limiting), Ingestion Worker (colas pub/sub para eventos de navegador/calendario), Prescriptive AI Service (caché de recomendaciones) y Analytics Warehouse (agregaciones horarias en PostgreSQL).
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};
