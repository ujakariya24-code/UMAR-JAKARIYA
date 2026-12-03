import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';

export function LoginPage() {
  const {
    adminProfile,
    loading,
    needsSetup,
    authError,
    login,
    setupAdmin,
    clearAuthError,
  } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && adminProfile) {
      navigate('/admin', { replace: true });
    }
  }, [loading, adminProfile, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setLocalError('Username dan password wajib diisi.');
      return;
    }

    if (needsSetup) {
      if (password.length < 6) {
        setLocalError('Password administrator minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi password tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        await setupAdmin(trimmedUser, password);
      } else {
        await login(trimmedUser, password);
      }
      navigate('/admin', { replace: true });
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-[#F2F4F7] flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Brand Showcase Column (Traveloka Azure Gradient) */}
      <section className="lg:col-span-7 itinerary-hero text-white px-6 sm:px-12 lg:px-16 py-10 lg:py-16 flex flex-col justify-between">
        <div>
          <BrandLogo variant="dark" showSubtitle />
        </div>

        <div className="my-10 lg:my-0 max-w-xl">
          <p className="text-xs font-bold tracking-[0.12em] text-[#FFE4EC]">
            SISTEM DIGITALISASI RUNDOWN PERJALANAN
          </p>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
            Susunan Kegiatan Perjalanan yang Rapi, Akurat, dan Siap Diakses Seketika.
          </h1>
          <p className="mt-4 text-[15px] text-white/85 leading-relaxed">
            Kelola jadwal perjalanan rombongan dari satu panel terpusat, perbarui
            waktu secara real-time, lalu bagikan tautan khusus atau QR Code yang
            langsung terbuka di browser peserta tanpa instalasi aplikasi.
          </p>

          <dl className="mt-8 pt-6 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
            <div>
              <dt className="text-xs font-bold text-white">01. Terstruktur</dt>
              <dd className="mt-1 text-white/80 leading-snug">
                Otomatis dikelompokkan menurut tanggal dan urutan waktu.
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-white">02. Tautan &amp; QR</dt>
              <dd className="mt-1 text-white/80 leading-snug">
                Setiap perjalanan memiliki link unik dan QR Code siap cetak.
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-white">03. Terkini</dt>
              <dd className="mt-1 text-white/80 leading-snug">
                Perubahan oleh admin langsung tampil pada halaman konsumen.
              </dd>
            </div>
          </dl>
        </div>

        <div className="text-xs text-white/75 pt-6 border-t border-white/15">
          CV. FAJARIA MULTI MANDIRI — FAJARIA WISATA
        </div>
      </section>

      {/* Right Admin Sign-In Column */}
      <section className="lg:col-span-5 flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-2xl p-8 sm:p-9 shadow-[0_6px_24px_rgba(24,26,31,0.06)]">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#E31E52]">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>{needsSetup ? 'PENGATURAN AWAL ADMIN' : 'AKSES ADMINISTRATOR'}</span>
          </div>

          <h2 className="mt-3 font-display text-2xl font-bold text-[#181A1F] tracking-tight">
            {needsSetup ? 'Buat Akun Administrator' : 'Masuk ke Panel Admin'}
          </h2>
          <p className="mt-2 text-sm text-[#606770] leading-relaxed">
            {needsSetup
              ? 'Belum ada akun administrator aktif. Tentukan username dan password untuk mengamankan panel admin FAJARIA MYJOURNEY.'
              : 'Masukkan username dan password administrator untuk mengelola rundown perjalanan FAJARIA MYJOURNEY.'}
          </p>

          {displayError && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-xl bg-[#FFF0F4] border border-[#F8BBD0] text-xs text-[#9F0D35] leading-relaxed"
            >
              {displayError}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-bold text-[#181A1F] mb-1.5"
              >
                Username Admin
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-[#606770] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username admin"
                  className="w-full min-h-[46px] pl-10 pr-4 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl text-[#181A1F] placeholder:text-slate-400 focus:outline-none focus:border-[#E31E52] focus:ring-2 focus:ring-[#E31E52]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-bold text-[#181A1F] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#606770] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password admin"
                  className="w-full min-h-[46px] pl-10 pr-11 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl text-[#181A1F] placeholder:text-slate-400 focus:outline-none focus:border-[#E31E52] focus:ring-2 focus:ring-[#E31E52]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#606770] hover:text-[#E31E52] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-bold text-[#181A1F] mb-1.5"
                >
                  Konfirmasi Password
                </label>
                <input
                  id="admin-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password admin"
                  className="w-full min-h-[46px] px-4 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl text-[#181A1F] placeholder:text-slate-400 focus:outline-none focus:border-[#E31E52] focus:ring-2 focus:ring-[#E31E52]/15"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || loading}
              className="w-full min-h-[48px] mt-2 px-5 py-3 rounded-xl bg-[#E31E52] text-white text-sm font-bold hover:bg-[#C81344] disabled:opacity-60 transition-colors shadow-[0_4px_14px_rgba(227,30,82,0.28)] cursor-pointer"
            >
              {submitting
                ? 'Memverifikasi...'
                : needsSetup
                ? 'Simpan & Masuk ke Panel Admin'
                : 'Masuk'}
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-[#F0F2F5] text-xs text-[#687176] leading-relaxed">
            Konsumen dan peserta perjalanan tidak perlu masuk atau membuat akun.
            Cukup buka link khusus atau pindai QR Code yang dibagikan oleh tim
            FAJARIA WISATA.
          </div>
        </div>
      </section>
    </div>
  );
}
