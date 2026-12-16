import fs from 'fs';
import path from 'path';
import { fetchAllRows, supabaseAdmin } from './supabase';

export type PublicationStatus = 'draft' | 'in_progress' | 'ready_to_publish' | 'published' | 'archived';

interface PublicationRecord {
  id: string;
  type: 'story' | 'comic';
  status: PublicationStatus;
  updatedAt: string;
  metadata?: any;
}

const DATA_DIR = path.resolve(process.cwd(), 'artifacts/api-server/data');
const DATA_FILE = path.join(DATA_DIR, 'publication_statuses.json');

// In-memory cache
let statusMap = new Map<string, PublicationRecord>();
let lastSupabaseSync = 0;

function ensureStorage() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed: Record<string, PublicationRecord> = JSON.parse(raw);
      statusMap = new Map(Object.entries(parsed));
    }
  } catch {
    // Read-only serverless filesystems (e.g. Vercel) skip disk initialization
  }
}

function persistStorage() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj = Object.fromEntries(statusMap.entries());
    fs.writeFileSync(DATA_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch {
    // Expected on read-only serverless environments; Supabase audit_logs holds truth
  }
}

async function persistStatusToSupabase(record: PublicationRecord) {
  try {
    await supabaseAdmin.from('audit_logs').insert({
      action: 'publication_status_set',
      resource_type: 'publication_status',
      resource_id: record.id,
      metadata: record,
    });
  } catch (err) {
    console.warn('Failed to persist publication status to Supabase:', err);
  }
}

/** Sync latest publication statuses from Supabase so Vercel serverless instances stay consistent. */
export async function syncPublicationStatuses(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastSupabaseSync < 5000) return;

  try {
    const { data, error } = await fetchAllRows((from, to) =>
      supabaseAdmin
        .from('audit_logs')
        .select('resource_id, metadata, created_at')
        .eq('resource_type', 'publication_status')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)
    );

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        const meta = row.metadata as PublicationRecord | null;
        if (meta && meta.id && meta.status) {
          statusMap.set(meta.id, meta);
        }
      }
      lastSupabaseSync = now;
    }
  } catch (err) {
    console.warn('Failed to sync publication statuses from Supabase:', err);
  }
}

// Initial load
ensureStorage();

export function getPublicationStatus(id: string): PublicationStatus {
  const record = statusMap.get(id);
  // Default: if not explicitly recorded as draft/in_progress, existing seeded content is published
  return record ? record.status : 'published';
}

export function setPublicationStatus(
  id: string,
  type: 'story' | 'comic',
  status: PublicationStatus,
  metadata?: any
): void {
  const existing = statusMap.get(id);
  const record: PublicationRecord = {
    id,
    type,
    status,
    updatedAt: new Date().toISOString(),
    metadata: { ...(existing?.metadata || {}), ...(metadata || {}) },
  };
  statusMap.set(id, record);
  persistStorage();
  void persistStatusToSupabase(record);
}

export function isDraft(id: string): boolean {
  const s = getPublicationStatus(id);
  return s === 'draft' || s === 'in_progress' || s === 'ready_to_publish';
}

export function isPublished(id: string): boolean {
  return getPublicationStatus(id) === 'published';
}

export function getAllStatuses(): Record<string, PublicationRecord> {
  return Object.fromEntries(statusMap.entries());
}
