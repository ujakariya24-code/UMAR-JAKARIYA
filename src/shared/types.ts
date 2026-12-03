export type TripStatus = 'draft' | 'published' | 'archived';

export interface TripDTO {
  id: number;
  tripCode: string;
  tripName: string;
  customerName: string;
  groupName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: TripStatus;
  publicSlug: string;
  createdAt: string;
  updatedAt: string;
  agendaCount?: number;
}

export interface TripAgendaDTO {
  id: number;
  tripId: number;
  activityDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string | null; // HH:mm or null
  activityName: string;
  activityDescription: string | null;
  activityNote: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TripDetailDTO extends TripDTO {
  agendas: TripAgendaDTO[];
}

export interface PublicItineraryDTO {
  tripCode: string;
  tripName: string;
  customerName: string;
  groupName: string;
  startDate: string;
  endDate: string;
  publicSlug: string;
  updatedAt: string;
  agendas: Array<{
    id: number;
    activityDate: string;
    startTime: string;
    endTime: string | null;
    activityName: string;
    activityDescription: string | null;
    activityNote: string | null;
    sortOrder: number;
  }>;
}

export interface AdminProfileDTO {
  uid: string;
  username: string;
  email: string;
  name: string | null;
  role: string;
}
