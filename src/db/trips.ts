import crypto from 'crypto';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  tripAgendas,
  trips,
  type TripAgendaRecord,
  type TripRecord,
} from './schema.ts';
import type {
  PublicItineraryDTO,
  TripAgendaDTO,
  TripDetailDTO,
  TripDTO,
  TripStatus,
} from '../shared/types.ts';

function generatePublicSlug(): string {
  return `fjr-${crypto.randomBytes(10).toString('base64url')}`;
}

function generateTripCode(startDate: string): string {
  const year = /^\d{4}/.test(startDate)
    ? startDate.slice(0, 4)
    : String(new Date().getFullYear());
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `FJR-${year}-${suffix}`;
}

function serializeTrip(row: TripRecord, agendaCount?: number): TripDTO {
  return {
    id: row.id,
    tripCode: row.tripCode,
    tripName: row.tripName,
    customerName: row.customerName,
    groupName: row.groupName,
    startDate: row.startDate,
    endDate: row.endDate,
    status: row.status as TripStatus,
    publicSlug: row.publicSlug,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(agendaCount !== undefined ? { agendaCount } : {}),
  };
}

function serializeAgenda(row: TripAgendaRecord): TripAgendaDTO {
  return {
    id: row.id,
    tripId: row.tripId,
    activityDate: row.activityDate,
    startTime: row.startTime,
    endTime: row.endTime ?? null,
    activityName: row.activityName,
    activityDescription: row.activityDescription ?? null,
    activityNote: row.activityNote ?? null,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listTripsForAdmin(filters?: {
  status?: string;
  search?: string;
}): Promise<TripDTO[]> {
  try {
    const conditions = [];

    if (
      filters?.status &&
      ['draft', 'published', 'archived'].includes(filters.status)
    ) {
      conditions.push(eq(trips.status, filters.status));
    }

    if (filters?.search && filters.search.trim()) {
      const pattern = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(trips.tripName, pattern),
          ilike(trips.customerName, pattern),
          ilike(trips.groupName, pattern),
          ilike(trips.tripCode, pattern)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await db
      .select({
        trip: trips,
        agendaCount: sql<number>`count(${tripAgendas.id})::int`,
      })
      .from(trips)
      .leftJoin(tripAgendas, eq(trips.id, tripAgendas.tripId))
      .where(whereClause)
      .groupBy(trips.id)
      .orderBy(desc(trips.updatedAt), desc(trips.id));

    return rows.map((r) => serializeTrip(r.trip, r.agendaCount));
  } catch (error) {
    console.error('Database query failed in listTripsForAdmin:', error);
    throw new Error('Gagal memuat daftar perjalanan dari database.', {
      cause: error,
    });
  }
}

export async function getTripDetailForAdmin(
  tripId: number
): Promise<TripDetailDTO | null> {
  try {
    const found = await db
      .select()
      .from(trips)
      .where(eq(trips.id, tripId))
      .limit(1);

    if (found.length === 0) return null;

    const agendas = await db
      .select()
      .from(tripAgendas)
      .where(eq(tripAgendas.tripId, tripId))
      .orderBy(
        asc(tripAgendas.activityDate),
        asc(tripAgendas.startTime),
        asc(tripAgendas.sortOrder),
        asc(tripAgendas.id)
      );

    return {
      ...serializeTrip(found[0], agendas.length),
      agendas: agendas.map(serializeAgenda),
    };
  } catch (error) {
    console.error('Database query failed in getTripDetailForAdmin:', error);
    throw new Error('Gagal memuat detail perjalanan dari database.', {
      cause: error,
    });
  }
}

export async function getPublishedItineraryBySlug(
  slug: string
): Promise<PublicItineraryDTO | null> {
  try {
    const found = await db
      .select()
      .from(trips)
      .where(and(eq(trips.publicSlug, slug), eq(trips.status, 'published')))
      .limit(1);

    if (found.length === 0) return null;

    const trip = found[0];
    const agendas = await db
      .select()
      .from(tripAgendas)
      .where(eq(tripAgendas.tripId, trip.id))
      .orderBy(
        asc(tripAgendas.activityDate),
        asc(tripAgendas.startTime),
        asc(tripAgendas.sortOrder),
        asc(tripAgendas.id)
      );

    return {
      tripCode: trip.tripCode,
      tripName: trip.tripName,
      customerName: trip.customerName,
      groupName: trip.groupName,
      startDate: trip.startDate,
      endDate: trip.endDate,
      publicSlug: trip.publicSlug,
      updatedAt: trip.updatedAt.toISOString(),
      agendas: agendas.map((a) => ({
        id: a.id,
        activityDate: a.activityDate,
        startTime: a.startTime,
        endTime: a.endTime ?? null,
        activityName: a.activityName,
        activityDescription: a.activityDescription ?? null,
        activityNote: a.activityNote ?? null,
        sortOrder: a.sortOrder,
      })),
    };
  } catch (error) {
    console.error('Database query failed in getPublishedItineraryBySlug:', error);
    throw new Error('Gagal memuat rundown perjalanan.', { cause: error });
  }
}

export async function createTrip(input: {
  tripName: string;
  customerName: string;
  groupName: string;
  startDate: string;
  endDate: string;
  status?: TripStatus;
  createdByUid?: string;
}): Promise<TripDTO> {
  try {
    const now = new Date();
    const inserted = await db
      .insert(trips)
      .values({
        tripCode: generateTripCode(input.startDate),
        tripName: input.tripName.trim(),
        customerName: input.customerName.trim(),
        groupName: input.groupName.trim(),
        startDate: input.startDate,
        endDate: input.endDate,
        status: input.status ?? 'draft',
        publicSlug: generatePublicSlug(),
        createdByUid: input.createdByUid ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return serializeTrip(inserted[0], 0);
  } catch (error) {
    console.error('Database query failed in createTrip:', error);
    throw new Error('Gagal menyimpan data perjalanan baru.', { cause: error });
  }
}

export async function updateTrip(
  tripId: number,
  input: {
    tripName: string;
    customerName: string;
    groupName: string;
    startDate: string;
    endDate: string;
    status?: TripStatus;
  }
): Promise<TripDTO | null> {
  try {
    const updated = await db
      .update(trips)
      .set({
        tripName: input.tripName.trim(),
        customerName: input.customerName.trim(),
        groupName: input.groupName.trim(),
        startDate: input.startDate,
        endDate: input.endDate,
        ...(input.status ? { status: input.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(trips.id, tripId))
      .returning();

    if (updated.length === 0) return null;
    return serializeTrip(updated[0]);
  } catch (error) {
    console.error('Database query failed in updateTrip:', error);
    throw new Error('Gagal memperbarui data perjalanan.', { cause: error });
  }
}

export async function updateTripStatus(
  tripId: number,
  status: TripStatus
): Promise<TripDTO | null> {
  try {
    const updated = await db
      .update(trips)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(eq(trips.id, tripId))
      .returning();

    if (updated.length === 0) return null;
    return serializeTrip(updated[0]);
  } catch (error) {
    console.error('Database query failed in updateTripStatus:', error);
    throw new Error('Gagal mengubah status perjalanan.', { cause: error });
  }
}

export async function regenerateTripSlug(
  tripId: number
): Promise<TripDTO | null> {
  try {
    const updated = await db
      .update(trips)
      .set({
        publicSlug: generatePublicSlug(),
        updatedAt: new Date(),
      })
      .where(eq(trips.id, tripId))
      .returning();

    if (updated.length === 0) return null;
    return serializeTrip(updated[0]);
  } catch (error) {
    console.error('Database query failed in regenerateTripSlug:', error);
    throw new Error('Gagal memperbarui tautan publik perjalanan.', {
      cause: error,
    });
  }
}

export async function deleteTrip(tripId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(trips)
      .where(eq(trips.id, tripId))
      .returning({ id: trips.id });

    return deleted.length > 0;
  } catch (error) {
    console.error('Database query failed in deleteTrip:', error);
    throw new Error('Gagal menghapus perjalanan.', { cause: error });
  }
}

export async function createAgenda(
  tripId: number,
  input: {
    activityDate: string;
    startTime: string;
    endTime?: string | null;
    activityName: string;
    activityDescription?: string | null;
    activityNote?: string | null;
    sortOrder?: number;
  }
): Promise<TripAgendaDTO | null> {
  try {
    const parentTrip = await db
      .select({ id: trips.id })
      .from(trips)
      .where(eq(trips.id, tripId))
      .limit(1);

    if (parentTrip.length === 0) return null;

    let sortOrder = input.sortOrder;
    if (sortOrder === undefined) {
      const existingSameSlot = await db
        .select({
          maxOrder: sql<number>`coalesce(max(${tripAgendas.sortOrder}), -1)::int`,
        })
        .from(tripAgendas)
        .where(
          and(
            eq(tripAgendas.tripId, tripId),
            eq(tripAgendas.activityDate, input.activityDate),
            eq(tripAgendas.startTime, input.startTime)
          )
        );
      sortOrder = (existingSameSlot[0]?.maxOrder ?? -1) + 1;
    }

    const now = new Date();
    const inserted = await db
      .insert(tripAgendas)
      .values({
        tripId,
        activityDate: input.activityDate,
        startTime: input.startTime,
        endTime: input.endTime && input.endTime.trim() ? input.endTime.trim() : null,
        activityName: input.activityName.trim(),
        activityDescription:
          input.activityDescription && input.activityDescription.trim()
            ? input.activityDescription.trim()
            : null,
        activityNote:
          input.activityNote && input.activityNote.trim()
            ? input.activityNote.trim()
            : null,
        sortOrder,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await db
      .update(trips)
      .set({ updatedAt: now })
      .where(eq(trips.id, tripId));

    return serializeAgenda(inserted[0]);
  } catch (error) {
    console.error('Database query failed in createAgenda:', error);
    throw new Error('Gagal menambahkan agenda kegiatan.', { cause: error });
  }
}

export async function updateAgenda(
  tripId: number,
  agendaId: number,
  input: {
    activityDate: string;
    startTime: string;
    endTime?: string | null;
    activityName: string;
    activityDescription?: string | null;
    activityNote?: string | null;
    sortOrder?: number;
  }
): Promise<TripAgendaDTO | null> {
  try {
    const now = new Date();
    const updated = await db
      .update(tripAgendas)
      .set({
        activityDate: input.activityDate,
        startTime: input.startTime,
        endTime: input.endTime && input.endTime.trim() ? input.endTime.trim() : null,
        activityName: input.activityName.trim(),
        activityDescription:
          input.activityDescription && input.activityDescription.trim()
            ? input.activityDescription.trim()
            : null,
        activityNote:
          input.activityNote && input.activityNote.trim()
            ? input.activityNote.trim()
            : null,
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        updatedAt: now,
      })
      .where(and(eq(tripAgendas.id, agendaId), eq(tripAgendas.tripId, tripId)))
      .returning();

    if (updated.length === 0) return null;

    await db
      .update(trips)
      .set({ updatedAt: now })
      .where(eq(trips.id, tripId));

    return serializeAgenda(updated[0]);
  } catch (error) {
    console.error('Database query failed in updateAgenda:', error);
    throw new Error('Gagal memperbarui agenda kegiatan.', { cause: error });
  }
}

export async function deleteAgenda(
  tripId: number,
  agendaId: number
): Promise<boolean> {
  try {
    const deleted = await db
      .delete(tripAgendas)
      .where(and(eq(tripAgendas.id, agendaId), eq(tripAgendas.tripId, tripId)))
      .returning({ id: tripAgendas.id });

    if (deleted.length === 0) return false;

    await db
      .update(trips)
      .set({ updatedAt: new Date() })
      .where(eq(trips.id, tripId));

    return true;
  } catch (error) {
    console.error('Database query failed in deleteAgenda:', error);
    throw new Error('Gagal menghapus agenda kegiatan.', { cause: error });
  }
}

export async function reorderAgendas(
  tripId: number,
  orderedAgendaIds: number[]
): Promise<boolean> {
  try {
    const now = new Date();
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedAgendaIds.length; i++) {
        await tx
          .update(tripAgendas)
          .set({ sortOrder: i, updatedAt: now })
          .where(
            and(
              eq(tripAgendas.id, orderedAgendaIds[i]),
              eq(tripAgendas.tripId, tripId)
            )
          );
      }
      await tx
        .update(trips)
        .set({ updatedAt: now })
        .where(eq(trips.id, tripId));
    });
    return true;
  } catch (error) {
    console.error('Database query failed in reorderAgendas:', error);
    throw new Error('Gagal mengubah urutan agenda kegiatan.', { cause: error });
  }
}
