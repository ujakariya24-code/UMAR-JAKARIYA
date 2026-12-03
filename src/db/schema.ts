import { relations } from 'drizzle-orm';
import {
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// Admin users table with salted scrypt password hashes
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  username: text('username').unique(),
  email: text('email').notNull(),
  name: text('name'),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('viewer'), // 'admin' | 'viewer'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Server-side admin sessions storing SHA-256 hashed Bearer tokens
export const adminSessions = pgTable(
  'admin_sessions',
  {
    id: serial('id').primaryKey(),
    tokenHash: text('token_hash').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('admin_sessions_token_hash_idx').on(table.tokenHash),
    index('admin_sessions_user_id_idx').on(table.userId),
  ]
);

// Core table: trips
export const trips = pgTable(
  'trips',
  {
    id: serial('id').primaryKey(),
    tripCode: text('trip_code').notNull().unique(),
    tripName: text('trip_name').notNull(),
    customerName: text('customer_name').notNull(),
    groupName: text('group_name').notNull(),
    startDate: text('start_date').notNull(), // YYYY-MM-DD
    endDate: text('end_date').notNull(), // YYYY-MM-DD
    status: text('status').notNull().default('draft'), // 'draft' | 'published' | 'archived'
    publicSlug: text('public_slug').notNull().unique(),
    createdByUid: text('created_by_uid').references(() => users.uid, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('trips_public_slug_idx').on(table.publicSlug),
    index('trips_status_idx').on(table.status),
  ]
);

// Core table: trip_agendas
export const tripAgendas = pgTable(
  'trip_agendas',
  {
    id: serial('id').primaryKey(),
    tripId: integer('trip_id')
      .references(() => trips.id, { onDelete: 'cascade' })
      .notNull(),
    activityDate: text('activity_date').notNull(), // YYYY-MM-DD
    startTime: text('start_time').notNull(), // HH:mm (24-hour)
    endTime: text('end_time'), // HH:mm (optional)
    activityName: text('activity_name').notNull(),
    activityDescription: text('activity_description'),
    activityNote: text('activity_note'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('trip_agendas_trip_id_idx').on(table.tripId),
    index('trip_agendas_date_time_idx').on(
      table.tripId,
      table.activityDate,
      table.startTime,
      table.sortOrder
    ),
  ]
);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  trips: many(trips),
}));

export const tripsRelations = relations(trips, ({ one, many }) => ({
  creator: one(users, {
    fields: [trips.createdByUid],
    references: [users.uid],
  }),
  agendas: many(tripAgendas),
}));

export const tripAgendasRelations = relations(tripAgendas, ({ one }) => ({
  trip: one(trips, {
    fields: [tripAgendas.tripId],
    references: [trips.id],
  }),
}));

export type UserRecord = typeof users.$inferSelect;
export type TripRecord = typeof trips.$inferSelect;
export type NewTripRecord = typeof trips.$inferInsert;
export type TripAgendaRecord = typeof tripAgendas.$inferSelect;
export type NewTripAgendaRecord = typeof tripAgendas.$inferInsert;
