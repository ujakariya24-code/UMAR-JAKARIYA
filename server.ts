import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { requireAdmin, type AuthRequest } from './src/middleware/auth.ts';
import {
  authenticateAdminCredentials,
  changeAdminPassword,
  createAdminSession,
  getAuthBootstrapStatus,
  revokeAdminSessionToken,
  setupInitialAdminAccount,
} from './src/db/users.ts';
import {
  createAgenda,
  createTrip,
  deleteAgenda,
  deleteTrip,
  getPublishedItineraryBySlug,
  getTripDetailForAdmin,
  listTripsForAdmin,
  regenerateTripSlug,
  reorderAgendas,
  updateAgenda,
  updateTrip,
  updateTripStatus,
} from './src/db/trips.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const SLUG_REGEX = /^[A-Za-z0-9_-]{6,64}$/;

const loginInputSchema = z.object({
  username: z.string().trim().min(2, 'Username wajib diisi').max(64),
  password: z.string().min(4, 'Password wajib diisi').max(128),
});

const setupInputSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh berisi huruf, angka, titik, atau garis bawah'),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  name: z.string().trim().max(100).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(4, 'Password saat ini wajib diisi').max(128),
  newPassword: z.string().min(6, 'Password baru minimal 6 karakter').max(128),
});

// Simple per-IP in-memory rate limiter for auth endpoints
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 15;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record || now > record.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    return false;
  }
  record.count += 1;
  return true;
}

function clearAuthRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

const tripInputSchema = z
  .object({
    tripName: z.string().trim().min(2, 'Nama perjalanan wajib diisi').max(180),
    customerName: z.string().trim().min(2, 'Nama konsumen wajib diisi').max(150),
    groupName: z.string().trim().min(2, 'Nama rombongan wajib diisi').max(180),
    startDate: z.string().regex(DATE_REGEX, 'Format tanggal mulai tidak valid (YYYY-MM-DD)'),
    endDate: z.string().regex(DATE_REGEX, 'Format tanggal selesai tidak valid (YYYY-MM-DD)'),
    status: z.enum(['draft', 'published', 'archived']).optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai',
    path: ['endDate'],
  });

const statusUpdateSchema = z.object({
  status: z.enum(['draft', 'published', 'archived']),
});

const agendaInputSchema = z
  .object({
    activityDate: z.string().regex(DATE_REGEX, 'Format tanggal kegiatan tidak valid'),
    startTime: z.string().regex(TIME_REGEX, 'Format waktu mulai tidak valid (JJ:MM)'),
    endTime: z
      .union([z.string().regex(TIME_REGEX, 'Format waktu selesai tidak valid (JJ:MM)'), z.literal(''), z.null()])
      .optional(),
    activityName: z.string().trim().min(2, 'Nama kegiatan wajib diisi').max(200),
    activityDescription: z.string().max(2000).nullable().optional(),
    activityNote: z.string().max(1000).nullable().optional(),
    sortOrder: z.number().int().min(0).max(10000).optional(),
  })
  .refine(
    (data) => {
      if (data.endTime && data.endTime.trim() !== '') {
        return data.endTime >= data.startTime;
      }
      return true;
    },
    {
      message: 'Waktu selesai tidak boleh lebih awal dari waktu mulai',
      path: ['endTime'],
    }
  );

const reorderSchema = z.object({
  orderedAgendaIds: z.array(z.number().int().positive()).min(1).max(200),
});

function parsePositiveInt(raw: string | string[] | undefined): number | null {
  if (typeof raw !== 'string') return null;
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

async function createServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // Health endpoint (non-intrusive)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // =========================================================================
  // PUBLIC CUSTOMER ROUTES (Read-only, Published Trips Only, No Auth Required)
  // =========================================================================
  app.get('/api/public/trips/:slug', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const slug = String(req.params.slug || '').trim();

    if (!SLUG_REGEX.test(slug)) {
      return res.status(404).json({
        error: 'Tautan rundown perjalanan tidak valid.',
      });
    }

    try {
      const itinerary = await getPublishedItineraryBySlug(slug);
      if (!itinerary) {
        return res.status(404).json({
          error:
            'Rundown perjalanan tidak ditemukan, belum dipublikasikan, atau telah diarsipkan.',
        });
      }
      return res.json(itinerary);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal memuat rundown perjalanan.';
      return res.status(500).json({ error: message });
    }
  });

  // =========================================================================
  // ADMIN AUTH ROUTES (Username & Password with Server-Side scrypt + Sessions)
  // =========================================================================
  app.get('/api/admin/auth/status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const status = await getAuthBootstrapStatus();
      return res.json(status);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal memeriksa status admin.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/auth/setup', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      return res
        .status(429)
        .json({ error: 'Terlalu banyak percobaan. Silakan coba beberapa saat lagi.' });
    }

    const parsed = setupInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data akun admin tidak valid.',
      });
    }

    try {
      const created = await setupInitialAdminAccount(parsed.data);
      if (!created) {
        return res
          .status(403)
          .json({ error: 'Akun administrator sudah terdaftar.' });
      }

      const token = await createAdminSession(created.id);
      clearAuthRateLimit(clientIp);
      return res.status(201).json({
        token,
        user: {
          uid: created.uid,
          username: created.username || 'admin',
          email: created.email,
          name: created.name,
          role: created.role,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal membuat akun administrator.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      return res
        .status(429)
        .json({ error: 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.' });
    }

    const parsed = loginInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Username dan password wajib diisi.',
      });
    }

    try {
      const user = await authenticateAdminCredentials(
        parsed.data.username,
        parsed.data.password
      );
      if (!user) {
        return res
          .status(401)
          .json({ error: 'Username atau password admin tidak sesuai.' });
      }

      const token = await createAdminSession(user.id);
      clearAuthRateLimit(clientIp);

      return res.json({
        token,
        user: {
          uid: user.uid,
          username: user.username || parsed.data.username.trim().toLowerCase(),
          email: user.email,
          name: user.name,
          role: user.role,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal memproses login admin.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/auth/logout', requireAdmin, async (req: AuthRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (req.sessionToken) {
        await revokeAdminSessionToken(req.sessionToken);
      }
      return res.json({ loggedOut: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal keluar dari sesi admin.';
      return res.status(500).json({ error: message });
    }
  });

  app.post(
    '/api/admin/auth/change-password',
    requireAdmin,
    async (req: AuthRequest, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Input password tidak valid.',
        });
      }

      try {
        const result = await changeAdminPassword(
          req.dbUser!.id,
          parsed.data.currentPassword,
          parsed.data.newPassword
        );
        if (!result.ok) {
          return res.status(400).json({ error: result.error });
        }
        return res.json({ updated: true });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal mengubah password admin.';
        return res.status(500).json({ error: message });
      }
    }
  );

  // =========================================================================
  // ADMIN ROUTES (Protected via Verified PostgreSQL Session Token & Admin Role)
  // =========================================================================
  app.get('/api/admin/me', requireAdmin, (req: AuthRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      uid: req.dbUser!.uid,
      username: req.dbUser!.username || 'admin',
      email: req.dbUser!.email,
      name: req.dbUser!.name,
      role: req.dbUser!.role,
    });
  });

  app.get('/api/admin/trips', requireAdmin, async (req: AuthRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const search = typeof req.query.q === 'string' ? req.query.q : undefined;
      const list = await listTripsForAdmin({ status, search });
      return res.json(list);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal memuat daftar perjalanan.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/trips', requireAdmin, async (req: AuthRequest, res) => {
    const parsed = tripInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data perjalanan tidak valid.',
      });
    }

    try {
      const created = await createTrip({
        ...parsed.data,
        createdByUid: req.dbUser!.uid,
      });
      return res.status(201).json(created);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal membuat perjalanan baru.';
      return res.status(500).json({ error: message });
    }
  });

  app.get('/api/admin/trips/:id', requireAdmin, async (req: AuthRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const tripId = parsePositiveInt(req.params.id);
    if (!tripId) {
      return res.status(400).json({ error: 'ID perjalanan tidak valid.' });
    }

    try {
      const detail = await getTripDetailForAdmin(tripId);
      if (!detail) {
        return res.status(404).json({ error: 'Perjalanan tidak ditemukan.' });
      }
      return res.json(detail);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal memuat detail perjalanan.';
      return res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/trips/:id', requireAdmin, async (req: AuthRequest, res) => {
    const tripId = parsePositiveInt(req.params.id);
    if (!tripId) {
      return res.status(400).json({ error: 'ID perjalanan tidak valid.' });
    }

    const parsed = tripInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Data perjalanan tidak valid.',
      });
    }

    try {
      const updated = await updateTrip(tripId, parsed.data);
      if (!updated) {
        return res.status(404).json({ error: 'Perjalanan tidak ditemukan.' });
      }
      return res.json(updated);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal memperbarui perjalanan.';
      return res.status(500).json({ error: message });
    }
  });

  app.patch(
    '/api/admin/trips/:id/status',
    requireAdmin,
    async (req: AuthRequest, res) => {
      const tripId = parsePositiveInt(req.params.id);
      if (!tripId) {
        return res.status(400).json({ error: 'ID perjalanan tidak valid.' });
      }

      const parsed = statusUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Status perjalanan tidak valid.' });
      }

      try {
        const updated = await updateTripStatus(tripId, parsed.data.status);
        if (!updated) {
          return res.status(404).json({ error: 'Perjalanan tidak ditemukan.' });
        }
        return res.json(updated);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal memperbarui status.';
        return res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/trips/:id/regenerate-slug',
    requireAdmin,
    async (req: AuthRequest, res) => {
      const tripId = parsePositiveInt(req.params.id);
      if (!tripId) {
        return res.status(400).json({ error: 'ID perjalanan tidak valid.' });
      }

      try {
        const updated = await regenerateTripSlug(tripId);
        if (!updated) {
          return res.status(404).json({ error: 'Perjalanan tidak ditemukan.' });
        }
        return res.json(updated);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal membuat ulang tautan publik.';
        return res.status(500).json({ error: message });
      }
    }
  );

  app.delete('/api/admin/trips/:id', requireAdmin, async (req: AuthRequest, res) => {
    const tripId = parsePositiveInt(req.params.id);
    if (!tripId) {
      return res.status(400).json({ error: 'ID perjalanan tidak valid.' });
    }

    try {
      const deleted = await deleteTrip(tripId);
      if (!deleted) {
        return res.status(404).json({ error: 'Perjalanan tidak ditemukan.' });
      }
      return res.json({ deleted: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal menghapus perjalanan.';
      return res.status(500).json({ error: message });
    }
  });

  // =========================================================================
  // AGENDA MANAGEMENT ROUTES (Scoped strictly to tripId)
  // =========================================================================
  app.post(
    '/api/admin/trips/:id/agendas',
    requireAdmin,
    async (req: AuthRequest, res) => {
      const tripId = parsePositiveInt(req.params.id);
      if (!tripId) {
        return res.status(400).json({ error: 'ID perjalanan tidak valid.' });
      }

      const parsed = agendaInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Data agenda tidak valid.',
        });
      }

      try {
        const created = await createAgenda(tripId, parsed.data);
        if (!created) {
          return res.status(404).json({ error: 'Perjalanan tidak ditemukan.' });
        }
        return res.status(201).json(created);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal menambahkan agenda.';
        return res.status(500).json({ error: message });
      }
    }
  );

  app.put(
    '/api/admin/trips/:id/agendas/:agendaId',
    requireAdmin,
    async (req: AuthRequest, res) => {
      const tripId = parsePositiveInt(req.params.id);
      const agendaId = parsePositiveInt(req.params.agendaId);
      if (!tripId || !agendaId) {
        return res.status(400).json({ error: 'Parameter ID tidak valid.' });
      }

      const parsed = agendaInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Data agenda tidak valid.',
        });
      }

      try {
        const updated = await updateAgenda(tripId, agendaId, parsed.data);
        if (!updated) {
          return res.status(404).json({ error: 'Agenda tidak ditemukan.' });
        }
        return res.json(updated);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal memperbarui agenda.';
        return res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/admin/trips/:id/agendas/:agendaId',
    requireAdmin,
    async (req: AuthRequest, res) => {
      const tripId = parsePositiveInt(req.params.id);
      const agendaId = parsePositiveInt(req.params.agendaId);
      if (!tripId || !agendaId) {
        return res.status(400).json({ error: 'Parameter ID tidak valid.' });
      }

      try {
        const deleted = await deleteAgenda(tripId, agendaId);
        if (!deleted) {
          return res.status(404).json({ error: 'Agenda tidak ditemukan.' });
        }
        return res.json({ deleted: true });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal menghapus agenda.';
        return res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/trips/:id/agendas/reorder',
    requireAdmin,
    async (req: AuthRequest, res) => {
      const tripId = parsePositiveInt(req.params.id);
      if (!tripId) {
        return res.status(400).json({ error: 'ID perjalanan tidak valid.' });
      }

      const parsed = reorderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Urutan agenda tidak valid.' });
      }

      try {
        await reorderAgendas(tripId, parsed.data.orderedAgendaIds);
        return res.json({ reordered: true });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal mengubah urutan agenda.';
        return res.status(500).json({ error: message });
      }
    }
  );

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  });

  // Frontend Vite Dev Middleware or Static Production Build
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FAJARIA MYJOURNEY server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
