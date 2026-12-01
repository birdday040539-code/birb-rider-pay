import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68D24] px-3.5 py-2 text-xs font-semibold text-[#07090B] shadow-sm transition-transform active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>ติดตั้งแอป</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#101418] px-3 py-2 text-xs font-medium text-[#F3D778] transition-colors hover:bg-[#171D23] whitespace-nowrap shrink-0"
        >
          <Share className="h-3.5 w-3.5" />
          <span>เพิ่มลงหน้าจอหลัก</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="วิธีติดตั้งแอปบน iPhone"
          >
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#101418] p-6 text-slate-100 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#F3D778]">
                  ติดตั้งบนหน้าจอหลัก (iOS)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white"
                  aria-label="ปิดหน้าต่าง"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-300">
                <li>1. แตะปุ่ม แชร์ (Share) ที่แถบด้านล่างของ Safari</li>
                <li>2. เลื่อนลงแล้วเลือก &ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo; (Add to Home Screen)</li>
                <li>3. แตะ &ldquo;เพิ่ม&rdquo; เพื่อใช้งาน BIRD RIDER PAY 0.2 แบบเต็มจอ</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[48px] rounded-xl bg-emerald-600 font-medium text-white transition-colors hover:bg-emerald-500"
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
