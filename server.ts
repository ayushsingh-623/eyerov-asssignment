import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';
import {WebSocket, WebSocketServer} from 'ws';
import {z} from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_EXPIRES_SECONDS = 60 * 60 * 12; // 12 hours
const DATABASE_FILE = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.resolve(__dirname, 'data', 'eyerov.db');

const EQUIPMENT_TYPES = ['ROV', 'Sensor', 'Tether', 'Battery', 'Controller', 'Other'] as const;
const EQUIPMENT_STATUSES = ['Available', 'In Use', 'Maintenance', 'Offline'] as const;

type EquipmentType = (typeof EQUIPMENT_TYPES)[number];
type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

interface EquipmentRow {
  id: number;
  name: string;
  type: EquipmentType;
  status: EquipmentStatus;
  serial_number: string;
  location: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface ActivityLogRow {
  id: number;
  event: string;
  equipment_id: number;
  equipment_name: string;
  summary: string;
  status: string | null;
  actor: string;
  timestamp: string;
}

interface UserRow {
  id: number;
  email: string;
  full_name: string;
  role: string;
  password_hash: string;
  created_at: string;
}

interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

// ---------------------------------------------------------------------------
// Password hashing (scrypt) & HS256 JWT helpers (zero extra native deps)
// ---------------------------------------------------------------------------
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, keyBuf.length);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function base64UrlDecode(input: string): string {
  const padLength = (4 - (input.length % 4)) % 4;
  const padded = input.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat(padLength);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signJwt(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: JwtPayload = {
    ...payload,
    iat: now,
    exp: now + JWT_EXPIRES_SECONDS,
  };
  const header = base64UrlEncode(JSON.stringify({alg: 'HS256', typ: 'JWT'}));
  const body = base64UrlEncode(JSON.stringify(fullPayload));
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${signature}`;
}

function verifyJwt(token: string): JwtPayload | null {
  const segments = token.split('.');
  if (segments.length !== 3) return null;
  const [header, body, sig] = segments;
  if (!header || !body || !sig) return null;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest()
  );
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsedHeader = JSON.parse(base64UrlDecode(header)) as {alg?: string};
    if (parsedHeader.alg !== 'HS256') return null;
    const payload = JSON.parse(base64UrlDecode(body)) as JwtPayload;
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// SQLite Database Setup & Startup Seed
// ---------------------------------------------------------------------------
fs.mkdirSync(path.dirname(DATABASE_FILE), {recursive: true});
const db = new DatabaseSync(DATABASE_FILE);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'operator',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    serial_number TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT 'Kochi Lab — Bay A',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event TEXT NOT NULL,
    equipment_id INTEGER NOT NULL,
    equipment_name TEXT NOT NULL,
    summary TEXT NOT NULL,
    status TEXT,
    actor TEXT NOT NULL,
    timestamp TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_equipment_status ON equipment(status);
  CREATE INDEX IF NOT EXISTS idx_equipment_type ON equipment(type);
  CREATE INDEX IF NOT EXISTS idx_activity_timestamp ON activity_log(timestamp);
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{name: string}>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('equipment', 'serial_number', "TEXT NOT NULL DEFAULT ''");
ensureColumn('equipment', 'location', "TEXT NOT NULL DEFAULT 'Kochi Lab — Bay A'");
ensureColumn('equipment', 'notes', "TEXT NOT NULL DEFAULT ''");

function nowIso(): string {
  return new Date().toISOString();
}

function recordActivity(entry: {
  event: 'equipment_created' | 'equipment_updated' | 'equipment_deleted';
  equipment_id: number;
  equipment_name: string;
  summary: string;
  status?: string | null;
  actor: string;
  timestamp: string;
}): void {
  db.prepare(
    `INSERT INTO activity_log (event, equipment_id, equipment_name, summary, status, actor, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entry.event,
    entry.equipment_id,
    entry.equipment_name,
    entry.summary,
    entry.status ?? null,
    entry.actor,
    entry.timestamp
  );
}

function seedDatabase(): void {
  const demoEmail = (process.env.DEMO_OPERATOR_EMAIL || 'operator@eyerov.com').toLowerCase();
  const demoPassword = process.env.DEMO_OPERATOR_PASSWORD || 'eyerov123';

  const existingUser = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(demoEmail) as {id: number} | undefined;

  if (!existingUser) {
    db.prepare(
      'INSERT INTO users (email, full_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(demoEmail, 'Demo Operator', 'operator', hashPassword(demoPassword), nowIso());
  }

  const seedMetadata: Record<string, {serial: string; location: string; notes: string}> = {
    'TUNA-X Micro ROV Unit #01': {
      serial: 'EYR-TNX-2401',
      location: 'Kochi Field Team — Dock B',
      notes: 'Deployed for hull inspection trial. Thruster seals checked 2 days ago.',
    },
    'TUNA-X Micro ROV Unit #02': {
      serial: 'EYR-TNX-2402',
      location: 'Kochi Lab — Bay A',
      notes: 'Fresh pressure test passed at 10 bar. Packed in Pelican 1650.',
    },
    'iROV-300 Inspection Vehicle': {
      serial: 'EYR-IRV-2308',
      location: 'Mechanical Bench 2',
      notes: 'Port aft thruster bearing replacement pending spare from supplier.',
    },
    'Multibeam Sonar Module A': {
      serial: 'MBS-750-114',
      location: 'Sensor Cabinet 1',
      notes: 'Firmware updated to 2.4.1; wet-mate connector cleaned and greased.',
    },
    'Doppler Velocity Log (DVL-1000)': {
      serial: 'DVL-1K-882',
      location: 'Kochi Field Team — Dock B',
      notes: 'Paired with TUNA-X #01 for station-keeping run.',
    },
    'Ultrasonic Thickness Gauge UT-4': {
      serial: 'UTG-04-319',
      location: 'Calibration Bench',
      notes: 'Annual probe calibration due before next port inspection.',
    },
    'ROV Tether 100m Neutrally Buoyant': {
      serial: 'TTH-100-09',
      location: 'Kochi Field Team — Dock B',
      notes: 'Re-terminated topside SubConn plug last week; continuity verified.',
    },
    'ROV Tether 250m Armored Spool': {
      serial: 'TTH-250-03',
      location: 'Storage Rack 3',
      notes: 'Minor jacket scuff at ~62m mark — taped and logged, safe for use.',
    },
    'Fiber-Optic Patch Tether 50m': {
      serial: 'TTH-FO50-02',
      location: 'Electronics Shop',
      notes: 'Intermittent signal loss on RX line. Hold for OTDR fault trace.',
    },
    'Li-Ion Subsea Battery Pack A1': {
      serial: 'BAT-48V-A1',
      location: 'Charging Rack 1',
      notes: 'Balanced to 98% SOC. 42 charge cycles logged.',
    },
    'Li-Ion Subsea Battery Pack B2': {
      serial: 'BAT-48V-B2',
      location: 'Kochi Field Team — Dock B',
      notes: 'Installed on primary vehicle kit.',
    },
    'Surface Power Bank SP-48V': {
      serial: 'SPB-48V-04',
      location: 'Electronics Shop',
      notes: 'Output relay tripped under load; fuse replacement queued.',
    },
    'Topside Control Console MK-IV': {
      serial: 'CTL-MK4-01',
      location: 'Kochi Field Team — Dock B',
      notes: 'Screen protector replaced; joystick deadband recalibrated.',
    },
    'Handheld Gamepad Controller #03': {
      serial: 'CTL-GP-003',
      location: 'Storage Rack 1',
      notes: 'Spare controller kept in dry box with USB-C cable.',
    },
    'Subsea LED Floodlight Array': {
      serial: 'LGT-LED-118',
      location: 'Kochi Lab — Bay A',
      notes: '2× 1500 lm pods tested dry; O-rings inspected.',
    },
    'Two-Function Hydraulic Manipulator': {
      serial: 'MNP-2F-007',
      location: 'Mechanical Bench 1',
      notes: 'Jaw return spring slightly stiff — flushing actuator fluid.',
    },
  };

  const countRow = db.prepare('SELECT COUNT(*) as total FROM equipment').get() as {total: number};
  if (countRow.total === 0) {
    const baseMs = Date.now();
    const minutesAgo = (m: number) => new Date(baseMs - m * 60_000).toISOString();

    const seedItems: Array<{
      name: string;
      type: EquipmentType;
      status: EquipmentStatus;
      createdMinutesAgo: number;
      updatedMinutesAgo: number;
    }> = [
      {name: 'TUNA-X Micro ROV Unit #01', type: 'ROV', status: 'In Use', createdMinutesAgo: 4200, updatedMinutesAgo: 12},
      {name: 'TUNA-X Micro ROV Unit #02', type: 'ROV', status: 'Available', createdMinutesAgo: 4100, updatedMinutesAgo: 48},
      {name: 'iROV-300 Inspection Vehicle', type: 'ROV', status: 'Maintenance', createdMinutesAgo: 3800, updatedMinutesAgo: 115},
      {name: 'Multibeam Sonar Module A', type: 'Sensor', status: 'Available', createdMinutesAgo: 3200, updatedMinutesAgo: 31},
      {name: 'Doppler Velocity Log (DVL-1000)', type: 'Sensor', status: 'In Use', createdMinutesAgo: 3150, updatedMinutesAgo: 22},
      {name: 'Ultrasonic Thickness Gauge UT-4', type: 'Sensor', status: 'Maintenance', createdMinutesAgo: 2900, updatedMinutesAgo: 260},
      {name: 'ROV Tether 100m Neutrally Buoyant', type: 'Tether', status: 'In Use', createdMinutesAgo: 2600, updatedMinutesAgo: 14},
      {name: 'ROV Tether 250m Armored Spool', type: 'Tether', status: 'Available', createdMinutesAgo: 2500, updatedMinutesAgo: 190},
      {name: 'Fiber-Optic Patch Tether 50m', type: 'Tether', status: 'Offline', createdMinutesAgo: 2200, updatedMinutesAgo: 540},
      {name: 'Li-Ion Subsea Battery Pack A1', type: 'Battery', status: 'Available', createdMinutesAgo: 1850, updatedMinutesAgo: 65},
      {name: 'Li-Ion Subsea Battery Pack B2', type: 'Battery', status: 'In Use', createdMinutesAgo: 1800, updatedMinutesAgo: 27},
      {name: 'Surface Power Bank SP-48V', type: 'Battery', status: 'Offline', createdMinutesAgo: 1650, updatedMinutesAgo: 720},
      {name: 'Topside Control Console MK-IV', type: 'Controller', status: 'In Use', createdMinutesAgo: 1500, updatedMinutesAgo: 9},
      {name: 'Handheld Gamepad Controller #03', type: 'Controller', status: 'Available', createdMinutesAgo: 1200, updatedMinutesAgo: 140},
      {name: 'Subsea LED Floodlight Array', type: 'Other', status: 'Available', createdMinutesAgo: 980, updatedMinutesAgo: 88},
      {name: 'Two-Function Hydraulic Manipulator', type: 'Other', status: 'Maintenance', createdMinutesAgo: 740, updatedMinutesAgo: 175},
    ];

    const insertStmt = db.prepare(
      'INSERT INTO equipment (name, type, status, serial_number, location, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const item of seedItems) {
      const meta = seedMetadata[item.name] || {serial: '', location: 'Kochi Lab — Bay A', notes: ''};
      insertStmt.run(
        item.name,
        item.type,
        item.status,
        meta.serial,
        meta.location,
        meta.notes,
        minutesAgo(item.createdMinutesAgo),
        minutesAgo(item.updatedMinutesAgo)
      );
    }
  } else {
    // Backfill realistic serial numbers / locations / notes for pre-existing rows created before migration
    const rows = db
      .prepare('SELECT id, name, serial_number, notes FROM equipment')
      .all() as Array<{id: number; name: string; serial_number: string; notes: string}>;
    const updateMeta = db.prepare(
      'UPDATE equipment SET serial_number = ?, location = ?, notes = ? WHERE id = ?'
    );
    for (const row of rows) {
      const meta = seedMetadata[row.name];
      if (meta && !row.serial_number && !row.notes) {
        updateMeta.run(meta.serial, meta.location, meta.notes, row.id);
      }
    }
  }

  // Seed realistic initial activity entries if log is empty
  const activityCount = db.prepare('SELECT COUNT(*) as total FROM activity_log').get() as {total: number};
  if (activityCount.total === 0) {
    const baseMs = Date.now();
    const minAgo = (m: number) => new Date(baseMs - m * 60_000).toISOString();
    const seedEvents: Array<{
      event: 'equipment_created' | 'equipment_updated';
      equipment_id: number;
      equipment_name: string;
      summary: string;
      status: string;
      actor: string;
      timestamp: string;
    }> = [
      {
        event: 'equipment_updated',
        equipment_id: 13,
        equipment_name: 'Topside Control Console MK-IV',
        summary: 'Topside Control Console MK-IV status changed to In Use',
        status: 'In Use',
        actor: 'r.menon@eyerov.com',
        timestamp: minAgo(9),
      },
      {
        event: 'equipment_updated',
        equipment_id: 1,
        equipment_name: 'TUNA-X Micro ROV Unit #01',
        summary: 'TUNA-X Micro ROV Unit #01 moved to Kochi Field Team — Dock B',
        status: 'In Use',
        actor: 'r.menon@eyerov.com',
        timestamp: minAgo(12),
      },
      {
        event: 'equipment_updated',
        equipment_id: 7,
        equipment_name: 'ROV Tether 100m Neutrally Buoyant',
        summary: 'ROV Tether 100m Neutrally Buoyant status changed to In Use',
        status: 'In Use',
        actor: 'k.suresh@eyerov.com',
        timestamp: minAgo(14),
      },
      {
        event: 'equipment_updated',
        equipment_id: 4,
        equipment_name: 'Multibeam Sonar Module A',
        summary: 'Multibeam Sonar Module A marked Available after bench check',
        status: 'Available',
        actor: 'operator@eyerov.com',
        timestamp: minAgo(31),
      },
      {
        event: 'equipment_updated',
        equipment_id: 3,
        equipment_name: 'iROV-300 Inspection Vehicle',
        summary: 'iROV-300 Inspection Vehicle status changed to Maintenance',
        status: 'Maintenance',
        actor: 'a.nair@eyerov.com',
        timestamp: minAgo(115),
      },
    ];
    for (const ev of seedEvents) {
      recordActivity(ev);
    }
  }
}

seedDatabase();

// ---------------------------------------------------------------------------
// Pydantic-equivalent Zod Schemas (HTTP 422 on validation errors)
// ---------------------------------------------------------------------------
const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const registerSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.'),
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
});

const createEquipmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Equipment name must be at least 2 characters.')
    .max(120, 'Equipment name must be 120 characters or fewer.'),
  type: z.enum(EQUIPMENT_TYPES),
  status: z.enum(EQUIPMENT_STATUSES).default('Available'),
  serial_number: z.string().trim().max(64).optional().default(''),
  location: z.string().trim().max(80).optional().default('Kochi Lab — Bay A'),
  notes: z.string().trim().max(400).optional().default(''),
});

const updateEquipmentSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Equipment name must be at least 2 characters.')
      .max(120, 'Equipment name must be 120 characters or fewer.')
      .optional(),
    type: z.enum(EQUIPMENT_TYPES).optional(),
    status: z.enum(EQUIPMENT_STATUSES).optional(),
    serial_number: z.string().trim().max(64).optional(),
    location: z.string().trim().max(80).optional(),
    notes: z.string().trim().max(400).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  });

function formatZodError(error: z.ZodError): Array<{loc: string[]; msg: string; type: string}> {
  return error.issues.map((issue) => ({
    loc: ['body', ...issue.path.map(String)],
    msg: issue.message,
    type: issue.code,
  }));
}

// ---------------------------------------------------------------------------
// Native WebSocket ConnectionManager
// ---------------------------------------------------------------------------
class ConnectionManager {
  private activeConnections = new Set<WebSocket>();

  connect(ws: WebSocket): void {
    this.activeConnections.add(ws);
    this.sendToClient(ws, {
      event: 'connected',
      data: {
        active_connections: this.activeConnections.size,
        message: 'Connected to EyeROV live equipment stream',
      },
      timestamp: nowIso(),
    });
    this.broadcast({
      event: 'presence',
      data: {active_connections: this.activeConnections.size},
      timestamp: nowIso(),
    });
  }

  disconnect(ws: WebSocket): void {
    if (this.activeConnections.delete(ws)) {
      this.broadcast({
        event: 'presence',
        data: {active_connections: this.activeConnections.size},
        timestamp: nowIso(),
      });
    }
  }

  get count(): number {
    return this.activeConnections.size;
  }

  private sendToClient(ws: WebSocket, payload: Record<string, unknown>): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      this.disconnect(ws);
    }
  }

  broadcast(payload: Record<string, unknown>): void {
    const serialized = JSON.stringify(payload);
    const dead: WebSocket[] = [];
    for (const client of this.activeConnections) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(serialized);
        } catch {
          dead.push(client);
        }
      } else {
        dead.push(client);
      }
    }
    for (const ws of dead) {
      this.activeConnections.delete(ws);
    }
  }
}

const wsManager = new ConnectionManager();

// ---------------------------------------------------------------------------
// Express App & Middleware
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.use(express.json({limit: '1mb'}));

// Explicit origin CORS (no wildcard credentials)
const configuredOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);
if (process.env.APP_URL) {
  configuredOrigins.add(process.env.APP_URL.trim().replace(/\/+$/, ''));
}

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const sameHost =
    origin &&
    host &&
    (() => {
      try {
        return new URL(origin).host === String(host).split(',')[0].trim();
      } catch {
        return false;
      }
    })();

  if (origin && (sameHost || configuredOrigins.has(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({detail: 'Authentication required. Please sign in.'});
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyJwt(token);
  if (!payload) {
    res.status(401).json({detail: 'Invalid or expired access token. Please sign in again.'});
    return;
  }
  req.user = payload;
  next();
}

function parseEquipmentId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

// ---------------------------------------------------------------------------
// REST API Routes
// ---------------------------------------------------------------------------
app.get('/api/health', (_req: Request, res: Response) => {
  const row = db.prepare('SELECT COUNT(*) as total FROM equipment').get() as {total: number};
  res.json({
    status: 'ok',
    service: 'eyerov-equipment-tracker',
    database: 'sqlite',
    equipment_count: row.total,
    active_ws_connections: wsManager.count,
    timestamp: nowIso(),
  });
});

// Auth routes
app.post('/api/auth/login', (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({detail: formatZodError(parsed.error)});
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;

  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    res.status(401).json({detail: 'Invalid email or password.'});
    return;
  }

  const accessToken = signJwt({
    sub: String(user.id),
    email: user.email,
    name: user.full_name,
    role: user.role,
  });

  res.json({
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: JWT_EXPIRES_SECONDS,
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
    },
  });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({detail: formatZodError(parsed.error)});
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
    | {id: number}
    | undefined;
  if (existing) {
    res.status(409).json({detail: 'An account with this email already exists.'});
    return;
  }

  const createdAt = nowIso();
  const result = db
    .prepare(
      'INSERT INTO users (email, full_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(email, parsed.data.full_name, 'operator', hashPassword(parsed.data.password), createdAt);

  const userId = Number(result.lastInsertRowid);
  const accessToken = signJwt({
    sub: String(userId),
    email,
    name: parsed.data.full_name,
    role: 'operator',
  });

  res.status(201).json({
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: JWT_EXPIRES_SECONDS,
    user: {
      id: userId,
      email,
      full_name: parsed.data.full_name,
      role: 'operator',
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const userId = Number(req.user?.sub);
  const user = db
    .prepare('SELECT id, email, full_name, role, created_at FROM users WHERE id = ?')
    .get(userId) as Omit<UserRow, 'password_hash'> | undefined;

  if (!user) {
    res.status(401).json({detail: 'User account not found.'});
    return;
  }
  res.json(user);
});

// Equipment routes
app.get('/api/equipment', (req: Request, res: Response) => {
  const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const typeParam = typeof req.query.type === 'string' ? req.query.type.trim() : '';
  const searchParam = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (statusParam && statusParam !== 'All') {
    if (!EQUIPMENT_STATUSES.includes(statusParam as EquipmentStatus)) {
      res.status(422).json({
        detail: `Invalid status filter. Must be one of: ${EQUIPMENT_STATUSES.join(', ')}`,
      });
      return;
    }
    clauses.push('status = ?');
    params.push(statusParam);
  }

  if (typeParam && typeParam !== 'All') {
    if (!EQUIPMENT_TYPES.includes(typeParam as EquipmentType)) {
      res.status(422).json({
        detail: `Invalid type filter. Must be one of: ${EQUIPMENT_TYPES.join(', ')}`,
      });
      return;
    }
    clauses.push('type = ?');
    params.push(typeParam);
  }

  if (searchParam) {
    clauses.push(
      '(LOWER(name) LIKE ? OR LOWER(type) LIKE ? OR LOWER(serial_number) LIKE ? OR LOWER(location) LIKE ? OR CAST(id AS TEXT) LIKE ?)'
    );
    const like = `%${searchParam.toLowerCase()}%`;
    params.push(like, like, like, like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM equipment ${where} ORDER BY datetime(updated_at) DESC, id DESC`)
    .all(...params) as unknown as EquipmentRow[];

  res.json(rows);
});

app.get('/api/activity', (_req: Request, res: Response) => {
  const rows = db
    .prepare('SELECT * FROM activity_log ORDER BY datetime(timestamp) DESC, id DESC LIMIT 100')
    .all() as unknown as ActivityLogRow[];
  res.json(rows);
});

app.get('/api/equipment/:id', (req: Request, res: Response) => {
  const id = parseEquipmentId(req.params.id);
  if (!id) {
    res.status(422).json({detail: 'Equipment ID must be a positive integer.'});
    return;
  }

  const row = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id) as
    | EquipmentRow
    | undefined;
  if (!row) {
    res.status(404).json({detail: 'Equipment item not found.'});
    return;
  }
  res.json(row);
});

app.post('/api/equipment', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const parsed = createEquipmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({detail: formatZodError(parsed.error)});
    return;
  }

  const timestamp = nowIso();
  const result = db
    .prepare(
      'INSERT INTO equipment (name, type, status, serial_number, location, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      parsed.data.name,
      parsed.data.type,
      parsed.data.status,
      parsed.data.serial_number,
      parsed.data.location || 'Kochi Lab — Bay A',
      parsed.data.notes,
      timestamp,
      timestamp
    );

  const created = db
    .prepare('SELECT * FROM equipment WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as EquipmentRow;

  const actor = req.user?.email ?? 'operator';
  recordActivity({
    event: 'equipment_created',
    equipment_id: created.id,
    equipment_name: created.name,
    summary: `${created.name} added as ${created.status}`,
    status: created.status,
    actor,
    timestamp,
  });

  wsManager.broadcast({
    event: 'equipment_created',
    data: created,
    actor,
    timestamp,
  });

  res.status(201).json(created);
});

function handleUpdateEquipment(req: AuthenticatedRequest, res: Response): void {
  const id = parseEquipmentId(req.params.id);
  if (!id) {
    res.status(422).json({detail: 'Equipment ID must be a positive integer.'});
    return;
  }

  const existing = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id) as
    | EquipmentRow
    | undefined;
  if (!existing) {
    res.status(404).json({detail: 'Equipment item not found.'});
    return;
  }

  const parsed = updateEquipmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({detail: formatZodError(parsed.error)});
    return;
  }

  const nextName = parsed.data.name ?? existing.name;
  const nextType = parsed.data.type ?? existing.type;
  const nextStatus = parsed.data.status ?? existing.status;
  const nextSerial = parsed.data.serial_number ?? existing.serial_number;
  const nextLocation = parsed.data.location ?? existing.location;
  const nextNotes = parsed.data.notes ?? existing.notes;
  const updatedAt = nowIso();

  db.prepare(
    'UPDATE equipment SET name = ?, type = ?, status = ?, serial_number = ?, location = ?, notes = ?, updated_at = ? WHERE id = ?'
  ).run(nextName, nextType, nextStatus, nextSerial, nextLocation, nextNotes, updatedAt, id);

  const updated = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id) as unknown as EquipmentRow;

  const actor = req.user?.email ?? 'operator';
  const summary =
    existing.status !== updated.status
      ? `${updated.name} status changed to ${updated.status}`
      : existing.location !== updated.location
        ? `${updated.name} moved to ${updated.location}`
        : `${updated.name} updated`;

  recordActivity({
    event: 'equipment_updated',
    equipment_id: updated.id,
    equipment_name: updated.name,
    summary,
    status: updated.status,
    actor,
    timestamp: updatedAt,
  });

  wsManager.broadcast({
    event: 'equipment_updated',
    data: updated,
    previous_status: existing.status,
    actor,
    timestamp: updatedAt,
  });

  res.json(updated);
}

app.put('/api/equipment/:id', requireAuth, handleUpdateEquipment);
app.patch('/api/equipment/:id', requireAuth, handleUpdateEquipment);

app.delete('/api/equipment/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const id = parseEquipmentId(req.params.id);
  if (!id) {
    res.status(422).json({detail: 'Equipment ID must be a positive integer.'});
    return;
  }

  const existing = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id) as
    | EquipmentRow
    | undefined;
  if (!existing) {
    res.status(404).json({detail: 'Equipment item not found.'});
    return;
  }

  db.prepare('DELETE FROM equipment WHERE id = ?').run(id);

  const timestamp = nowIso();
  const actor = req.user?.email ?? 'operator';
  recordActivity({
    event: 'equipment_deleted',
    equipment_id: existing.id,
    equipment_name: existing.name,
    summary: `${existing.name} removed from inventory`,
    status: null,
    actor,
    timestamp,
  });

  wsManager.broadcast({
    event: 'equipment_deleted',
    data: {id: existing.id, name: existing.name, type: existing.type},
    actor,
    timestamp,
  });

  res.json({deleted: true, id: existing.id});
});

// Fallback 404 for unknown API routes
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({detail: 'API endpoint not found.'});
});

// Global error handler (no stack traces leaked)
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if ('type' in err && (err as {type?: string}).type === 'entity.parse.failed') {
    res.status(400).json({detail: 'Malformed JSON request body.'});
    return;
  }
  console.error('Unhandled server error:', err.message);
  res.status(500).json({detail: 'Internal server error.'});
});

// ---------------------------------------------------------------------------
// HTTP Server + Vite Middleware + WebSocket Server
// ---------------------------------------------------------------------------
async function bootstrap(): Promise<void> {
  const httpServer = http.createServer(app);

  // Mount native WebSocket server at /ws/equipment
  const wss = new WebSocketServer({noServer: true});

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = (() => {
      try {
        return new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
      } catch {
        return '/';
      }
    })();

    if (pathname === '/ws/equipment') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (IS_PRODUCTION) {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    let isAlive = true;
    wsManager.connect(ws);

    ws.on('pong', () => {
      isAlive = true;
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {type?: string};
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({event: 'pong', timestamp: nowIso()}));
        }
      } catch {
        // Ignore malformed client heartbeats gracefully
      }
    });

    ws.on('close', () => {
      wsManager.disconnect(ws);
    });

    ws.on('error', () => {
      wsManager.disconnect(ws);
    });

    const pingInterval = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) {
        clearInterval(pingInterval);
        wsManager.disconnect(ws);
        return;
      }
      if (!isAlive) {
        clearInterval(pingInterval);
        ws.terminate();
        wsManager.disconnect(ws);
        return;
      }
      isAlive = false;
      try {
        ws.ping();
      } catch {
        clearInterval(pingInterval);
        wsManager.disconnect(ws);
      }
    }, 30_000);

    ws.on('close', () => clearInterval(pingInterval));
  });

  if (!IS_PRODUCTION) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`EyeROV Equipment Tracker server listening on http://localhost:${PORT}`);
    console.log(`WebSocket stream ready at ws://localhost:${PORT}/ws/equipment`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
