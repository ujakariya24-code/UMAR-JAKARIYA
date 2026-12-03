import type { Request, Response, NextFunction } from 'express';
import { verifyAdminSessionToken } from '../db/users.ts';
import type { UserRecord } from '../db/schema.ts';

export interface AuthRequest extends Request {
  dbUser?: UserRecord;
  sessionToken?: string;
}

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res
      .status(401)
      .json({ error: 'Autentikasi diperlukan untuk mengakses halaman admin.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 16) {
    return res.status(401).json({ error: 'Token sesi admin tidak valid.' });
  }

  try {
    const dbUser = await verifyAdminSessionToken(token);
    if (!dbUser || dbUser.role !== 'admin') {
      return res.status(401).json({
        error: 'Sesi admin tidak valid atau telah berakhir. Silakan masuk kembali.',
      });
    }

    req.dbUser = dbUser;
    req.sessionToken = token;
    next();
  } catch (error) {
    console.error('Error verifying admin session:', error);
    return res
      .status(500)
      .json({ error: 'Gagal memverifikasi sesi administrator.' });
  }
};
