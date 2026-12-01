import React, { useState } from 'react';
import { ClipboardPaste, Play, Plus, Trash2, Youtube } from 'lucide-react';
import type { YouTubeSavedVideo } from '../types/payment';
import { parseYouTubeUrl } from '../utils/youtube';

const YOUTUBE_STORAGE_KEY = 'bird_rider_pay_youtube_v1';

function loadSavedVideos(): YouTubeSavedVideo[] {
  try {
    const raw = localStorage.getItem(YOUTUBE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const YouTubeView: React.FC = () => {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [error, setError] = useState('');
  const [activeVideo, setActiveVideo] = useState<{
    videoId: string;
    embedUrl: string;
    watchUrl: string;
    title: string;
  } | null>(null);
  const [savedVideos, setSavedVideos] = useState<YouTubeSavedVideo[]>(() => loadSavedVideos());

  const persistVideos = (next: YouTubeSavedVideo[]) => {
    setSavedVideos(next);
    try {
      localStorage.setItem(YOUTUBE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const handleLoadVideo = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYouTubeUrl(urlInput);
    if (!parsed.valid || !parsed.videoId || !parsed.embedUrl || !parsed.watchUrl) {
      setError(parsed.error || 'ลิงก์ YouTube ไม่ถูกต้อง');
      return;
    }
    setError('');
    setActiveVideo({
      videoId: parsed.videoId,
      embedUrl: parsed.embedUrl,
      watchUrl: parsed.watchUrl,
      title: titleInput.trim() || `วิดีโอ YouTube (${parsed.videoId})`,
    });
  };

  const handlePaste = async () => {
    setError('');
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          setUrlInput(text.trim());
        } else {
          setError('ไม่พบข้อความในคลิปบอร์ด');
        }
      } else {
        setError('เบราว์เซอร์ไม่อนุญาตให้อ่านคลิปบอร์ดอัตโนมัติ กรุณาวางลิงก์ในช่องกรอกโดยตรง');
      }
    } catch {
      setError('กรุณาแตะค้างในช่องกรอกแล้วเลือก "วาง" เพื่อใส่ลิงก์ YouTube');
    }
  };

  const handleSaveCurrent = () => {
    if (!activeVideo) return;
    if (savedVideos.some((v) => v.id === activeVideo.videoId)) return;
    const item: YouTubeSavedVideo = {
      id: activeVideo.videoId,
      url: activeVideo.watchUrl,
      title: activeVideo.title,
      addedAt: new Date().toISOString(),
    };
    persistVideos([item, ...savedVideos].slice(0, 20));
  };

  const handlePlaySaved = (item: YouTubeSavedVideo) => {
    const parsed = parseYouTubeUrl(item.url);
    if (!parsed.valid || !parsed.videoId || !parsed.embedUrl || !parsed.watchUrl) {
      setError('ลิงก์ที่บันทึกไว้ไม่สามารถเปิดเล่นได้');
      return;
    }
    setError('');
    setUrlInput(item.url);
    setTitleInput(item.title);
    setActiveVideo({
      videoId: parsed.videoId,
      embedUrl: parsed.embedUrl,
      watchUrl: parsed.watchUrl,
      title: item.title,
    });
  };

  const handleRemoveSaved = (id: string) => {
    persistVideos(savedVideos.filter((v) => v.id !== id));
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Player & URL Input */}
      <section className="lg:col-span-8 space-y-5">
        <div className="rounded-3xl border border-white/10 bg-[#101418] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                เครื่องเล่นวิดีโอ YouTube
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                รองรับลิงก์ youtube.com/watch, youtu.be, Shorts และ Live
              </p>
            </div>
          </div>

          <form onSubmit={handleLoadVideo} className="mt-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  type="url"
                  inputMode="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="วางลิงก์ YouTube เช่น https://youtu.be/..."
                  className="w-full min-h-[48px] rounded-xl border border-white/15 bg-[#07090B] pl-4 pr-12 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handlePaste()}
                  title="วางจากคลิปบอร์ด"
                  aria-label="วางลิงก์จากคลิปบอร์ด"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-[#F3D778]"
                >
                  <ClipboardPaste className="h-4 w-4" />
                </button>
              </div>
              <button
                type="submit"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4" />
                <span>เปิดวิดีโอ</span>
              </button>
            </div>

            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="ตั้งชื่อรายการ (ไม่บังคับ เช่น เพลงฟังระหว่างขับรถ)"
              className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#07090B] px-4 text-xs text-slate-200 placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </form>

          {/* 16:9 Embedded Player */}
          <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#07090B]">
            {activeVideo ? (
              <div className="aspect-video w-full">
                <iframe
                  key={activeVideo.videoId}
                  src={activeVideo.embedUrl}
                  title={activeVideo.title}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center p-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#171D23] text-[#D4AF37]">
                  <Youtube className="h-7 w-7" />
                </div>
                <p className="mt-4 font-display text-base font-medium text-white">
                  วางลิงก์ YouTube เพื่อเริ่มรับชม
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
                  ระบบจะตรวจสอบความถูกต้องของโดเมนและรหัสวิดีโอก่อนฝังหน้าต่างเล่นวิดีโออัตโนมัติ
                </p>
              </div>
            )}
          </div>

          {activeVideo && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-semibold text-white">
                  {activeVideo.title}
                </p>
                <p className="font-mono-num text-xs text-slate-400">
                  รหัสวิดีโอ: {activeVideo.videoId}
                </p>
              </div>
              {!savedVideos.some((v) => v.id === activeVideo.videoId) && (
                <button
                  type="button"
                  onClick={handleSaveCurrent}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 text-xs font-medium text-[#F3D778] hover:bg-[#D4AF37]/20"
                >
                  <Plus className="h-4 w-4" />
                  <span>บันทึกไว้ฟังซ้ำ</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Saved Videos Sidebar */}
      <section className="lg:col-span-4 rounded-3xl border border-white/10 bg-[#101418] p-5 sm:p-6">
        <h3 className="font-display text-base font-semibold text-white">รายการที่บันทึกไว้</h3>
        <p className="mt-1 text-xs text-slate-400">
          จัดเก็บไว้ในเครื่องของคุณ เปิดฟังระหว่างรอรับงานได้ทันที
        </p>

        {savedVideos.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-400">
            ยังไม่มีวิดีโอที่บันทึกไว้ เมื่อเปิดวิดีโอแล้วสามารถกด &ldquo;บันทึกไว้ฟังซ้ำ&rdquo; ได้ที่นี่
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {savedVideos.map((item) => {
              const isPlaying = activeVideo?.videoId === item.id;
              return (
                <li
                  key={item.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-3 transition-colors ${
                    isPlaying
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-white/8 bg-[#171D23]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handlePlaySaved(item)}
                    className="min-h-[44px] min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-white">{item.title}</p>
                    <p className="font-mono-num text-xs text-slate-400">{item.id}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSaved(item.id)}
                    aria-label={`ลบ ${item.title}`}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
