import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  INITIAL_APPOINTMENTS,
  INITIAL_BRANCHES,
  INITIAL_CAMPAIGNS,
  INITIAL_CATEGORIES,
  INITIAL_CLIENTS,
  INITIAL_RBAC_MATRIX,
  INITIAL_SALON_SETTINGS,
  INITIAL_SERVICES,
  INITIAL_STAFF,
  INITIAL_TRANSACTIONS,
  INITIAL_WAITLIST,
  GENERATED_IMAGES,
} from '../src/data/demoData.ts';
import { hashPassword, minutesToHHMM, toCanonicalSaudiPhone, toMinutes } from './security.ts';

const DB_PATH = process.env.SERENE_DB_PATH
  ? path.resolve(process.env.SERENE_DB_PATH)
  : path.resolve(process.cwd(), 'data', 'serene.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function backupBeforeMigrationIfNeeded() {
  if (DB_PATH.startsWith('/tmp/') || !fs.existsSync(DB_PATH)) return;
  const salonsTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='salons'")
    .get() as { name: string } | undefined;
  if (!salonsTable) return;

  const feedbackTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='feedback_responses'")
    .get() as { name: string } | undefined;
  if (feedbackTable) return;

  const backupDir = path.resolve(path.dirname(DB_PATH), 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `serene-pre-single-salon-${Date.now()}.db`).replace(/'/g, "''");
  db.exec(`VACUUM INTO '${backupFile}'`);
}

function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function getPrimarySalonId(): string {
  const preferred = db.prepare("SELECT id FROM salons WHERE id = 'salon-maison-layla' LIMIT 1").get() as
    | { id: string }
    | undefined;
  if (preferred) return preferred.id;
  const first = db.prepare('SELECT id FROM salons ORDER BY created_at ASC LIMIT 1').get() as
    | { id: string }
    | undefined;
  if (!first) {
    throw new Error('Primary salon is not initialized.');
  }
  return first.id;
}

export function initDatabaseSchema() {
  backupBeforeMigrationIfNeeded();
  db.exec(`
    CREATE TABLE IF NOT EXISTS salons (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      tagline_ar TEXT NOT NULL,
      tagline_en TEXT NOT NULL,
      about_ar TEXT NOT NULL,
      about_en TEXT NOT NULL,
      city_ar TEXT NOT NULL,
      city_en TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      whatsapp_api_status TEXT NOT NULL DEFAULT 'click_to_chat_demo',
      currency_ar TEXT NOT NULL DEFAULT 'ر.س',
      currency_en TEXT NOT NULL DEFAULT 'SAR',
      booking_buffer_minutes INTEGER NOT NULL DEFAULT 15,
      advance_booking_days INTEGER NOT NULL DEFAULT 30,
      cancellation_policy_ar TEXT NOT NULL,
      cancellation_policy_en TEXT NOT NULL,
      working_hours_ar TEXT NOT NULL,
      working_hours_en TEXT NOT NULL,
      multi_branch_enabled INTEGER NOT NULL DEFAULT 0,
      feedback_enabled INTEGER NOT NULL DEFAULT 1,
      data_retention_days INTEGER NOT NULL DEFAULT 365,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      password_hash TEXT,
      role_key TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_code_hash TEXT,
      mfa_enabled INTEGER NOT NULL DEFAULT 0,
      mfa_code_hash TEXT,
      mfa_expires_at TEXT,
      reset_token_hash TEXT,
      reset_expires_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_salon ON users(salon_id);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);

    CREATE TABLE IF NOT EXISTS roles_permissions (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      role_key TEXT NOT NULL,
      section TEXT NOT NULL,
      actions_json TEXT NOT NULL,
      UNIQUE(salon_id, role_key, section)
    );

    CREATE TABLE IF NOT EXISTS branches (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      city_ar TEXT NOT NULL,
      city_en TEXT NOT NULL,
      address_ar TEXT NOT NULL,
      address_en TEXT NOT NULL,
      phone TEXT NOT NULL,
      hours_ar TEXT NOT NULL,
      hours_en TEXT NOT NULL,
      rooms_count INTEGER NOT NULL DEFAULT 4,
      active INTEGER NOT NULL DEFAULT 1,
      is_primary INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_branches_salon ON branches(salon_id);

    CREATE TABLE IF NOT EXISTS service_categories (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      description_en TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_categories_salon ON service_categories(salon_id);

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      description_en TEXT NOT NULL,
      price REAL NOT NULL,
      discounted_price REAL,
      cost_estimate REAL,
      duration_minutes INTEGER NOT NULL,
      main_image TEXT NOT NULL,
      qualified_staff_json TEXT NOT NULL,
      published INTEGER NOT NULL DEFAULT 1,
      popularity_score INTEGER NOT NULL DEFAULT 75,
      repeat_rate_percent INTEGER NOT NULL DEFAULT 60
    );
    CREATE INDEX IF NOT EXISTS idx_services_salon ON services(salon_id);

    CREATE TABLE IF NOT EXISTS service_images (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      caption_ar TEXT NOT NULL,
      caption_en TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'photo',
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_service_images_srv ON service_images(service_id);

    CREATE TABLE IF NOT EXISTS staff (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      role_key TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      specialties_json TEXT NOT NULL,
      work_start TEXT NOT NULL,
      work_end TEXT NOT NULL,
      days_off_ar TEXT NOT NULL,
      days_off_en TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      monthly_bookings INTEGER NOT NULL DEFAULT 0,
      revenue_per_hour REAL NOT NULL DEFAULT 0,
      client_rating REAL NOT NULL DEFAULT 5.0,
      utilization_percent INTEGER NOT NULL DEFAULT 0,
      avatar_initials_ar TEXT NOT NULL,
      avatar_initials_en TEXT NOT NULL,
      avatar_tone TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_staff_salon ON staff(salon_id);

    CREATE TABLE IF NOT EXISTS availability (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      staff_id TEXT NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      is_day_off INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      segment TEXT NOT NULL DEFAULT 'new',
      rfm_label_ar TEXT NOT NULL,
      rfm_label_en TEXT NOT NULL,
      favorite_services_json TEXT NOT NULL DEFAULT '[]',
      notes_ar TEXT NOT NULL DEFAULT '',
      notes_en TEXT NOT NULL DEFAULT '',
      acquisition_source_ar TEXT NOT NULL DEFAULT 'بوابة الحجز',
      acquisition_source_en TEXT NOT NULL DEFAULT 'Booking Portal',
      pdpl_consent INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_customers_salon ON customers(salon_id);

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      reference_code TEXT UNIQUE NOT NULL,
      customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      client_name_ar TEXT NOT NULL,
      client_name_en TEXT NOT NULL,
      client_phone TEXT NOT NULL,
      staff_id TEXT NOT NULL,
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
      booking_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      total_price REAL NOT NULL,
      status TEXT NOT NULL,
      source TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_bookings_salon_date ON bookings(salon_id, booking_date);
    CREATE INDEX IF NOT EXISTS idx_bookings_ref ON bookings(reference_code);

    CREATE TABLE IF NOT EXISTS booking_items (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      service_name_ar TEXT NOT NULL,
      service_name_en TEXT NOT NULL,
      unit_price REAL NOT NULL,
      duration_minutes INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_booking_items_booking ON booking_items(booking_id);

    CREATE TABLE IF NOT EXISTS waitlist (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      client_name_ar TEXT NOT NULL,
      client_name_en TEXT NOT NULL,
      client_phone TEXT NOT NULL,
      service_id TEXT NOT NULL,
      preferred_staff_id TEXT NOT NULL,
      preferred_date TEXT NOT NULL,
      preferred_window_ar TEXT NOT NULL,
      preferred_window_en TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments_records (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
      reference_code TEXT NOT NULL,
      client_name_ar TEXT NOT NULL,
      client_name_en TEXT NOT NULL,
      tx_date TEXT NOT NULL,
      gross_amount REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      refund_amount REAL NOT NULL DEFAULT 0,
      received_amount REAL NOT NULL DEFAULT 0,
      due_amount REAL NOT NULL DEFAULT 0,
      method TEXT NOT NULL,
      status TEXT NOT NULL,
      note_ar TEXT NOT NULL,
      note_en TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_payments_salon ON payments_records(salon_id);

    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      code TEXT NOT NULL,
      discount_label_ar TEXT NOT NULL,
      discount_label_en TEXT NOT NULL,
      channel TEXT NOT NULL,
      target_segment_ar TEXT NOT NULL,
      target_segment_en TEXT NOT NULL,
      tracking_url TEXT NOT NULL,
      clicks INTEGER NOT NULL DEFAULT 0,
      requests INTEGER NOT NULL DEFAULT 0,
      confirmed_bookings INTEGER NOT NULL DEFAULT 0,
      estimated_cac REAL NOT NULL DEFAULT 0,
      revenue_generated REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      source TEXT NOT NULL,
      metadata_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL,
      user_id TEXT,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      details_json TEXT NOT NULL,
      ip_address TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_salon ON audit_logs(salon_id, created_at);

    CREATE TABLE IF NOT EXISTS subscription_records (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      plan_name TEXT NOT NULL,
      status TEXT NOT NULL,
      billing_cycle TEXT NOT NULL,
      seats_limit INTEGER NOT NULL,
      branches_limit INTEGER NOT NULL,
      renews_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS uploaded_assets (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      uploaded_by TEXT,
      original_name TEXT NOT NULL,
      stored_filename TEXT UNIQUE NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback_responses (
      id TEXT PRIMARY KEY,
      salon_id TEXT NOT NULL REFERENCES salons(id) ON DELETE CASCADE,
      booking_ref TEXT,
      staff_id TEXT,
      service_id TEXT,
      answers_json TEXT NOT NULL,
      cleanliness_avg REAL NOT NULL,
      staff_avg REAL NOT NULL,
      quality_avg REAL NOT NULL,
      experience_avg REAL NOT NULL,
      overall_rating REAL NOT NULL,
      nps_score INTEGER NOT NULL,
      liked_most TEXT NOT NULL DEFAULT '',
      needs_improvement TEXT NOT NULL DEFAULT '',
      faced_issue TEXT NOT NULL DEFAULT '',
      suggestions TEXT NOT NULL DEFAULT '',
      client_name TEXT,
      client_phone TEXT,
      pdpl_consent INTEGER NOT NULL DEFAULT 0,
      complaint_category TEXT NOT NULL DEFAULT 'none',
      complaint_status TEXT NOT NULL DEFAULT 'none',
      complaint_note TEXT NOT NULL DEFAULT '',
      ip_hash TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_feedback_salon_date ON feedback_responses(salon_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_feedback_complaint ON feedback_responses(salon_id, complaint_status);
  `);

  ensureColumn('salons', 'feedback_enabled', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('salons', 'data_retention_days', 'INTEGER NOT NULL DEFAULT 365');
}

export function seedInitialSalonsIfEmpty() {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM salons').get() as { cnt: number };
  if (existing.cnt > 0) return;

  const now = new Date().toISOString();
  const envPasscode = (process.env.ADMIN_INITIAL_PASSCODE || '').trim();
  const initialOwnerHash = envPasscode ? hashPassword(envPasscode) : null;

  db.exec('BEGIN IMMEDIATE');
  try {
    // 1. Primary Flagship Tenant: Maison Layla
    const salonId = 'salon-maison-layla';
    db.prepare(`
      INSERT INTO salons (
        id, slug, name_ar, name_en, tagline_ar, tagline_en, about_ar, about_en,
        city_ar, city_en, whatsapp_number, whatsapp_api_status, currency_ar, currency_en,
        booking_buffer_minutes, advance_booking_days, cancellation_policy_ar, cancellation_policy_en,
        working_hours_ar, working_hours_en, multi_branch_enabled, feedback_enabled, data_retention_days, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      salonId,
      INITIAL_SALON_SETTINGS.slug,
      INITIAL_SALON_SETTINGS.salonName.ar,
      INITIAL_SALON_SETTINGS.salonName.en,
      INITIAL_SALON_SETTINGS.tagline.ar,
      INITIAL_SALON_SETTINGS.tagline.en,
      INITIAL_SALON_SETTINGS.about.ar,
      INITIAL_SALON_SETTINGS.about.en,
      INITIAL_SALON_SETTINGS.city.ar,
      INITIAL_SALON_SETTINGS.city.en,
      INITIAL_SALON_SETTINGS.whatsappNumber,
      INITIAL_SALON_SETTINGS.whatsappApiStatus,
      INITIAL_SALON_SETTINGS.currency.ar,
      INITIAL_SALON_SETTINGS.currency.en,
      INITIAL_SALON_SETTINGS.bookingBufferMinutes,
      INITIAL_SALON_SETTINGS.advanceBookingDays,
      INITIAL_SALON_SETTINGS.cancellationPolicy.ar,
      INITIAL_SALON_SETTINGS.cancellationPolicy.en,
      INITIAL_SALON_SETTINGS.workingHoursSummary.ar,
      INITIAL_SALON_SETTINGS.workingHoursSummary.en,
      INITIAL_SALON_SETTINGS.multiBranchEnabled ? 1 : 0,
      INITIAL_SALON_SETTINGS.feedbackEnabled !== false ? 1 : 0,
      INITIAL_SALON_SETTINGS.dataRetentionDays ?? 365,
      now
    );

    // Subscription record for Maison Layla
    db.prepare(`
      INSERT INTO subscription_records (id, salon_id, plan_name, status, billing_cycle, seats_limit, branches_limit, renews_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('sub-1', salonId, 'Atelier Pro', 'active', 'annual', 20, 5, '2027-12-07');

    // Branches
    const insBranch = db.prepare(`
      INSERT INTO branches (id, salon_id, name_ar, name_en, city_ar, city_en, address_ar, address_en, phone, hours_ar, hours_en, rooms_count, active, is_primary)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const b of INITIAL_BRANCHES) {
      insBranch.run(
        b.id,
        salonId,
        b.name.ar,
        b.name.en,
        b.city.ar,
        b.city.en,
        b.address.ar,
        b.address.en,
        b.phone,
        b.hours.ar,
        b.hours.en,
        b.roomsCount,
        b.active ? 1 : 0,
        b.isPrimary ? 1 : 0
      );
    }

    // Categories
    const insCat = db.prepare(`
      INSERT INTO service_categories (id, salon_id, name_ar, name_en, description_ar, description_en, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of INITIAL_CATEGORIES) {
      insCat.run(c.id, salonId, c.name.ar, c.name.en, c.description.ar, c.description.en, c.sortOrder);
    }

    // Services & Service Images
    const insSrv = db.prepare(`
      INSERT INTO services (
        id, salon_id, category_id, name_ar, name_en, description_ar, description_en,
        price, discounted_price, cost_estimate, duration_minutes, main_image,
        qualified_staff_json, published, popularity_score, repeat_rate_percent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insImg = db.prepare(`
      INSERT INTO service_images (id, salon_id, service_id, url, caption_ar, caption_en, kind, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of INITIAL_SERVICES) {
      insSrv.run(
        s.id,
        salonId,
        s.categoryId,
        s.name.ar,
        s.name.en,
        s.description.ar,
        s.description.en,
        s.price,
        s.discountedPrice ?? null,
        s.costEstimate ?? null,
        s.durationMinutes,
        s.mainImage,
        JSON.stringify(s.qualifiedStaffIds),
        s.published ? 1 : 0,
        s.popularityScore,
        s.repeatRatePercent
      );
      s.gallery.forEach((g, idx) => {
        insImg.run(g.id, salonId, s.id, g.url, g.caption.ar, g.caption.en, g.kind || 'photo', idx);
      });
    }

    // Users & Staff
    const insUser = db.prepare(`
      INSERT INTO users (id, salon_id, name_ar, name_en, email, phone, password_hash, role_key, active, email_verified, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insStaff = db.prepare(`
      INSERT INTO staff (
        id, salon_id, user_id, branch_id, name_ar, name_en, title_ar, title_en, role_key,
        email, phone, specialties_json, work_start, work_end, days_off_ar, days_off_en,
        active, monthly_bookings, revenue_per_hour, client_rating, utilization_percent,
        avatar_initials_ar, avatar_initials_en, avatar_tone
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of INITIAL_STAFF) {
      const uid = `usr-${m.id}`;
      // Only owner receives env override passcode if set; otherwise remains unclaimed until owner sets password on first run
      const pwHash = m.roleKey === 'owner' ? initialOwnerHash : null;
      insUser.run(
        uid,
        salonId,
        m.name.ar,
        m.name.en,
        m.email,
        m.phone,
        pwHash,
        m.roleKey,
        m.active ? 1 : 0,
        m.roleKey === 'owner' && initialOwnerHash ? 1 : 0,
        now
      );
      insStaff.run(
        m.id,
        salonId,
        uid,
        m.branchId,
        m.name.ar,
        m.name.en,
        m.title.ar,
        m.title.en,
        m.roleKey,
        m.email,
        m.phone,
        JSON.stringify(m.specialties),
        m.workingHours.start,
        m.workingHours.end,
        m.daysOff.ar,
        m.daysOff.en,
        m.active ? 1 : 0,
        m.monthlyBookings,
        m.revenuePerHour,
        m.clientRating,
        m.utilizationPercent,
        m.avatarInitials.ar,
        m.avatarInitials.en,
        m.avatarTone
      );
    }

    // RBAC Matrix
    const insPerm = db.prepare(`
      INSERT INTO roles_permissions (id, salon_id, role_key, section, actions_json)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const [roleKey, sections] of Object.entries(INITIAL_RBAC_MATRIX)) {
      for (const [sec, actions] of Object.entries(sections)) {
        insPerm.run(`perm-${salonId}-${roleKey}-${sec}`, salonId, roleKey, sec, JSON.stringify(actions));
      }
    }

    // Customers
    const insCust = db.prepare(`
      INSERT INTO customers (
        id, salon_id, name_ar, name_en, phone, email, segment, rfm_label_ar, rfm_label_en,
        favorite_services_json, notes_ar, notes_en, acquisition_source_ar, acquisition_source_en, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of INITIAL_CLIENTS) {
      insCust.run(
        c.id,
        salonId,
        c.name.ar,
        c.name.en,
        c.phone,
        c.email || null,
        c.segment,
        c.rfmLabel.ar,
        c.rfmLabel.en,
        JSON.stringify(c.favoriteServiceIds),
        c.notes.ar,
        c.notes.en,
        c.acquisitionSource.ar,
        c.acquisitionSource.en,
        now
      );
    }

    // Bookings & Booking Items
    const insBooking = db.prepare(`
      INSERT INTO bookings (
        id, salon_id, reference_code, customer_id, client_name_ar, client_name_en, client_phone,
        staff_id, branch_id, booking_date, start_time, end_time, duration_minutes, total_price,
        status, source, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insBookingItem = db.prepare(`
      INSERT INTO booking_items (id, salon_id, booking_id, service_id, service_name_ar, service_name_en, unit_price, duration_minutes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of INITIAL_APPOINTMENTS) {
      const endMins = toMinutes(a.startTime) + a.durationMinutes;
      insBooking.run(
        a.id,
        salonId,
        a.referenceCode,
        a.clientId,
        a.clientName.ar,
        a.clientName.en,
        a.clientPhone,
        a.staffId,
        a.branchId,
        a.date,
        a.startTime,
        minutesToHHMM(endMins),
        a.durationMinutes,
        a.totalPrice,
        a.status,
        a.source,
        a.notes || '',
        now
      );
      a.serviceIds.forEach((sid, idx) => {
        const srv = INITIAL_SERVICES.find((s) => s.id === sid);
        if (srv) {
          insBookingItem.run(
            `bi-${a.id}-${idx}`,
            salonId,
            a.id,
            srv.id,
            srv.name.ar,
            srv.name.en,
            srv.discountedPrice ?? srv.price,
            srv.durationMinutes
          );
        }
      });
    }

    // Waitlist
    const insWait = db.prepare(`
      INSERT INTO waitlist (id, salon_id, client_name_ar, client_name_en, client_phone, service_id, preferred_staff_id, preferred_date, preferred_window_ar, preferred_window_en, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const w of INITIAL_WAITLIST) {
      insWait.run(
        w.id,
        salonId,
        w.clientName.ar,
        w.clientName.en,
        w.clientPhone,
        w.serviceId,
        w.preferredStaffId,
        w.preferredDate,
        w.preferredWindow.ar,
        w.preferredWindow.en,
        w.createdAt
      );
    }

    // Payments
    const insPay = db.prepare(`
      INSERT INTO payments_records (
        id, salon_id, booking_id, reference_code, client_name_ar, client_name_en, tx_date,
        gross_amount, discount_amount, refund_amount, received_amount, due_amount, method, status, note_ar, note_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of INITIAL_TRANSACTIONS) {
      insPay.run(
        p.id,
        salonId,
        null,
        p.referenceCode,
        p.clientName.ar,
        p.clientName.en,
        p.date,
        p.grossAmount,
        p.discountAmount,
        p.refundAmount,
        p.receivedAmount,
        p.dueAmount,
        p.method,
        p.status,
        p.note.ar,
        p.note.en
      );
    }

    // Campaigns
    const insCmp = db.prepare(`
      INSERT INTO campaigns (
        id, salon_id, name_ar, name_en, code, discount_label_ar, discount_label_en,
        channel, target_segment_ar, target_segment_en, tracking_url, clicks, requests,
        confirmed_bookings, estimated_cac, revenue_generated, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of INITIAL_CAMPAIGNS) {
      insCmp.run(
        c.id,
        salonId,
        c.name.ar,
        c.name.en,
        c.code,
        c.discountLabel.ar,
        c.discountLabel.en,
        c.channel.en,
        c.targetSegment.ar,
        c.targetSegment.en,
        c.trackingUrl,
        c.clicks,
        c.requests,
        c.confirmedBookings,
        c.estimatedCac,
        c.revenueGenerated,
        c.active ? 1 : 0
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function migrateExistingToSingleSalon() {
  db.exec('BEGIN IMMEDIATE');
  try {
    // 1. Remove unused second demo salon only if it has zero real bookings and zero customers
    const velvet = db.prepare("SELECT id FROM salons WHERE id = 'salon-velvet-oasis'").get() as
      | { id: string }
      | undefined;
    if (velvet) {
      const bookingsCount = (
        db.prepare('SELECT COUNT(*) as cnt FROM bookings WHERE salon_id = ?').get(velvet.id) as { cnt: number }
      ).cnt;
      const customersCount = (
        db.prepare('SELECT COUNT(*) as cnt FROM customers WHERE salon_id = ?').get(velvet.id) as { cnt: number }
      ).cnt;
      if (bookingsCount === 0 && customersCount === 0) {
        db.prepare('DELETE FROM salons WHERE id = ?').run(velvet.id);
      }
    }

    const primaryId = getPrimarySalonId();

    // 2. Ensure RBAC feedback permissions exist for all roles on the primary salon
    const insPerm = db.prepare(`
      INSERT OR IGNORE INTO roles_permissions (id, salon_id, role_key, section, actions_json)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const [roleKey, sections] of Object.entries(INITIAL_RBAC_MATRIX)) {
      for (const [sec, actions] of Object.entries(sections)) {
        insPerm.run(`perm-${primaryId}-${roleKey}-${sec}`, primaryId, roleKey, sec, JSON.stringify(actions));
      }
    }

    // 3. Normalize salon WhatsApp & campaign tracking URLs
    const salonRow = db.prepare('SELECT id, whatsapp_number FROM salons WHERE id = ?').get(primaryId) as
      | { id: string; whatsapp_number: string }
      | undefined;
    if (salonRow) {
      const canonicalWa = toCanonicalSaudiPhone(salonRow.whatsapp_number);
      if (/^\+9665\d{8}$/.test(canonicalWa) && canonicalWa !== salonRow.whatsapp_number) {
        db.prepare('UPDATE salons SET whatsapp_number = ? WHERE id = ?').run(canonicalWa, salonRow.id);
      }
    }

    const cmpRows = db.prepare('SELECT id, tracking_url FROM campaigns WHERE salon_id = ?').all(primaryId) as {
      id: string;
      tracking_url: string;
    }[];
    const updCmp = db.prepare('UPDATE campaigns SET tracking_url = ? WHERE id = ?');
    for (const c of cmpRows) {
      if (c.tracking_url.includes('booking.domain.com/maison-layla')) {
        updCmp.run(c.tracking_url.replace(/^https?:\/\/booking\.domain\.com\/maison-layla/i, '/booking'), c.id);
      }
    }

    // 4. Normalize legacy seeded phones and hyphenated English names across tables
    const normalizeHyphenName = (s: string) => s.replace(/\bAl-([A-Za-z]+)/g, 'Al $1');

    const normalizeTablePhonesAndNames = (
      table: 'users' | 'staff' | 'customers' | 'bookings' | 'waitlist',
      phoneCol: string,
      nameEnCol: string
    ) => {
      const rows = db.prepare(`SELECT id, ${phoneCol} as p, ${nameEnCol} as n FROM ${table}`).all() as {
        id: string;
        p: string;
        n: string;
      }[];
      const upd = db.prepare(`UPDATE ${table} SET ${phoneCol} = ?, ${nameEnCol} = ? WHERE id = ?`);
      for (const r of rows) {
        const nextP = toCanonicalSaudiPhone(r.p);
        const nextN = normalizeHyphenName(r.n);
        if (nextP !== r.p || nextN !== r.n) {
          upd.run(nextP || r.p, nextN, r.id);
        }
      }
    };

    normalizeTablePhonesAndNames('users', 'phone', 'name_en');
    normalizeTablePhonesAndNames('staff', 'phone', 'name_en');
    normalizeTablePhonesAndNames('customers', 'phone', 'name_en');
    normalizeTablePhonesAndNames('bookings', 'client_phone', 'client_name_en');
    normalizeTablePhonesAndNames('waitlist', 'client_phone', 'client_name_en');

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function writeAuditLog(params: {
  salonId: string;
  userId?: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string;
}) {
  try {
    db.prepare(`
      INSERT INTO audit_logs (id, salon_id, user_id, actor_role, action, resource_type, resource_id, details_json, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      params.salonId,
      params.userId ?? null,
      params.actorRole,
      params.action,
      params.resourceType,
      params.resourceId ?? null,
      JSON.stringify(params.details || {}),
      params.ipAddress || '',
      new Date().toISOString()
    );
  } catch {
    // Non-fatal audit logging guard
  }
}
