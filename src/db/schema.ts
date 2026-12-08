import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pillars = pgTable('pillars', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  slug: text('slug').notNull(), // 'sales' | 'growth' | 'ops' | 'noise'
  name: text('name').notNull(),
  shortLabel: text('short_label').notNull(),
  priorityRank: integer('priority_rank').notNull(), // 1 = max, 4 = negative
  weight: integer('weight').notNull(), // 3, 2, 1, -1
  color: text('color').notNull(),
  isNegative: boolean('is_negative').notNull().default(false),
});

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  pillarId: integer('pillar_id')
    .references(() => pillars.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description'),
  taskCategory: text('task_category').notNull().default('sales'), // 'sales' | 'study' | 'reading' | 'ops'
  urgencyLevel: integer('urgency_level').notNull().default(2), // 4=Crítica, 3=Alta, 2=Media, 1=Baja
  estimatedMinutes: integer('estimated_minutes').notNull().default(30),
  status: text('status').notNull().default('pending'), // 'pending' | 'in_progress' | 'completed'
  dueDate: timestamp('due_date'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subtasks = pgTable('subtasks', {
  id: serial('id').primaryKey(),
  taskId: integer('task_id')
    .references(() => tasks.id, { onDelete: 'cascade' })
    .notNull(),
  stepOrder: integer('step_order').notNull(),
  description: text('description').notNull(),
  suggestedMinutes: integer('suggested_minutes').notNull(),
  isCompleted: boolean('is_completed').notNull().default(false),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  taskId: integer('task_id').references(() => tasks.id, {
    onDelete: 'set null',
  }),
  pillarId: integer('pillar_id')
    .references(() => pillars.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  activityType: text('activity_type').notNull(), // 'sales' | 'work' | 'reading' | 'video' | 'social_media' | 'rest' | 'other'
  startTime: timestamp('start_time').notNull(),
  endTime: timestamp('end_time').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  productivityRating: text('productivity_rating').notNull(), // 'productive' | 'partial' | 'unproductive'
  consumptionMode: text('consumption_mode').notNull(), // 'active' | 'passive'
  outcomeNote: text('outcome_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  pillars: many(pillars),
  tasks: many(tasks),
  activityLogs: many(activityLogs),
}));

export const pillarsRelations = relations(pillars, ({ one, many }) => ({
  user: one(users, {
    fields: [pillars.userUid],
    references: [users.uid],
  }),
  tasks: many(tasks),
  activityLogs: many(activityLogs),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  user: one(users, {
    fields: [tasks.userUid],
    references: [users.uid],
  }),
  pillar: one(pillars, {
    fields: [tasks.pillarId],
    references: [pillars.id],
  }),
  subtasks: many(subtasks),
  activityLogs: many(activityLogs),
}));

export const subtasksRelations = relations(subtasks, ({ one }) => ({
  task: one(tasks, {
    fields: [subtasks.taskId],
    references: [tasks.id],
  }),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  user: one(users, {
    fields: [activityLogs.userUid],
    references: [users.uid],
  }),
  task: one(tasks, {
    fields: [activityLogs.taskId],
    references: [tasks.id],
  }),
  pillar: one(pillars, {
    fields: [activityLogs.pillarId],
    references: [pillars.id],
  }),
}));
