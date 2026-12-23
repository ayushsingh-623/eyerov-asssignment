export type EquipmentType = 'ROV' | 'Sensor' | 'Tether' | 'Battery' | 'Controller' | 'Other';

export type EquipmentStatus = 'Available' | 'In Use' | 'Maintenance' | 'Offline';

export const EQUIPMENT_TYPES: EquipmentType[] = [
  'ROV',
  'Sensor',
  'Tether',
  'Battery',
  'Controller',
  'Other',
];

export const EQUIPMENT_STATUSES: EquipmentStatus[] = [
  'Available',
  'In Use',
  'Maintenance',
  'Offline',
];

export interface Equipment {
  id: number;
  name: string;
  type: EquipmentType;
  status: EquipmentStatus;
  serial_number?: string;
  location?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface EquipmentInput {
  name: string;
  type: EquipmentType;
  status: EquipmentStatus;
  serial_number?: string;
  location?: string;
  notes?: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export type WsConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline';

export interface WsEquipmentEvent {
  event:
    | 'connected'
    | 'presence'
    | 'pong'
    | 'equipment_created'
    | 'equipment_updated'
    | 'equipment_deleted';
  data?: Equipment | {id: number; name?: string; type?: string; active_connections?: number; message?: string};
  previous_status?: EquipmentStatus;
  actor?: string;
  timestamp: string;
}

export interface ActivityLogRow {
  id: number;
  event: 'equipment_created' | 'equipment_updated' | 'equipment_deleted';
  equipment_id: number;
  equipment_name: string;
  summary: string;
  status: EquipmentStatus | null;
  actor: string;
  timestamp: string;
}

export interface FeedEntry {
  id: string;
  event: 'equipment_created' | 'equipment_updated' | 'equipment_deleted';
  summary: string;
  equipmentName: string;
  equipmentId: number;
  actor: string;
  timestamp: string;
  status?: EquipmentStatus;
  previousStatus?: EquipmentStatus;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface HealthStatus {
  status: string;
  service: string;
  database: string;
  equipment_count: number;
  active_ws_connections: number;
  timestamp: string;
}
