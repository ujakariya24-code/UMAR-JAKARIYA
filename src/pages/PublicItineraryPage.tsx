import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { ApiError, fetchPublicItinerary } from '../lib/api.ts';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { ItineraryTimeline } from '../components/ItineraryTimeline.tsx';
import type { PublicItineraryDTO } from '../shared/types.ts';

export function PublicItineraryPage() {
  const { slug } = useParams<{ slug: string }>();
  const [itinerary, setItinerary] = useState<PublicItineraryDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadItinerary = async (targetSlug: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicItinerary(targetSlug);
      setItinerary(data);
    } catch (err) {
      setItinerary(null);
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Gagal memuat rundown perjalanan. Periksa koneksi internet Anda.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!slug) {
      setError('Tautan rundown perjalanan tidak valid.');
      setLoading(false);
      return;
    }
    void loadItinerary(slug);
  }, [slug]);

  useEffect(() => {
    if (itinerary) {
      document.title = `${itinerary.tripName} — FAJARIA MYJOURNEY`;
    } else {
      document.title = 'FAJARIA MYJOURNEY — Digital Travel Itinerary';
    }
    return () => {
      document.title = 'FAJARIA MYJOURNEY — Digital Travel Itinerary';
    };
  }, [itinerary]);

  if (loading) {
    return (
      <div className="min-h-screen itinerary-canvas flex flex-col">
        <div className="itinerary-hero pt-5 pb-16 px-4 sm:px-7 rounded-b-[26px]">
          <div className="max-w-[860px] mx-auto">
            <BrandLogo variant="dark" compact />
          </div>
        </div>
        <div className="max-w-[860px] w-full mx-auto px-4 sm:px-7 -mt-10 space-y-4 animate-pulse">
          <div className="h-28 bg-white border border-[#E6EAED] rounded-2xl shadow-xs" />
          <div className="h-56 bg-white border border-[#E6EAED] rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !itinerary) {
    return (
      <div className="min-h-screen itinerary-canvas flex flex-col">
        <header className="itinerary-hero py-5 px-4 sm:px-7 rounded-b-[24px]">
          <div className="max-w-[860px] mx-auto">
            <BrandLogo variant="dark" compact />
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md bg-white border border-[#E6EAED] rounded-2xl p-7 text-center shadow-[0_4px_18px_rgba(3,18,26,0.06)]">
            <p className="text-[11px] font-bold tracking-[0.1em] text-[#E31E52]">
              RUNDOWN TIDAK TERSEDIA
            </p>
            <h1 className="mt-2 font-display text-xl font-bold text-[#181A1F]">
              Halaman Perjalanan Tidak Dapat Diakses
            </h1>
            <p className="mt-2.5 text-[13.5px] text-[#606770] leading-relaxed">
              {error ||
                'Rundown perjalanan ini belum dipublikasikan, telah diarsipkan, atau tautan yang Anda buka tidak valid.'}
            </p>
            {slug && (
              <button
                type="button"
                onClick={() => void loadItinerary(slug)}
                className="mt-5 inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-xl bg-[#E31E52] text-white text-xs font-bold hover:bg-[#C81344] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Muat Ulang Halaman
              </button>
            )}
            <p className="mt-5 pt-4 border-t border-[#F1F2F4] text-[11.5px] text-[#606770]">
              Silakan hubungi koordinator perjalanan{' '}
              <span className="font-bold text-[#E31E52]">FAJARIA WISATA</span>{' '}
              untuk mendapatkan tautan atau QR Code terbaru.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return <ItineraryTimeline itinerary={itinerary} />;
}
