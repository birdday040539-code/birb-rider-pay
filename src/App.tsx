import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  FlaskConical,
  Printer,
  QrCode,
  Settings,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import { NotificationsView } from './components/NotificationsView';
import { PaymentView } from './components/PaymentView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { ThermalReceipt } from './components/ThermalReceipt';
import { YouTubeView } from './components/YouTubeView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePaymentFeed } from './hooks/usePaymentFeed';
import { useSettings } from './hooks/useSettings';
import type { PaymentTransaction } from './types/payment';

type AppTab = 'pay' | 'notifications' | 'youtube' | 'settings';

function getInitialTab(): AppTab {
  if (typeof window === 'undefined') return 'pay';
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (tab === 'pay' || tab === 'notifications' || tab === 'youtube' || tab === 'settings') {
    return tab;
  }
  return 'pay';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => getInitialTab());
  const [printJob, setPrintJob] = useState<{ tx: PaymentTransaction; seq: number } | null>(null);
  const isOnline = useOnlineStatus();
  const { settings, updateSettings } = useSettings();

  const triggerPrintReceipt = useCallback((tx: PaymentTransaction) => {
    setPrintJob({ tx, seq: Date.now() });
  }, []);

  useEffect(() => {
    if (!printJob) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [printJob]);

  const handleNewPayment = useCallback(
    (tx: PaymentTransaction) => {
      if (!settings.autoPrintReceipt) return;
      if (tx.mode === 'live' && tx.verified) {
        triggerPrintReceipt(tx);
      } else if (tx.mode === 'sandbox' && settings.autoPrintSandbox) {
        triggerPrintReceipt(tx);
      }
    },
    [settings.autoPrintReceipt, settings.autoPrintSandbox, triggerPrintReceipt]
  );

  const {
    liveTransactions,
    sandboxTransactions,
    integrationStatus,
    streamConnected,
    soundUnlocked,
    latestAlert,
    enableSound,
    dismissAlert,
    refreshData,
  } = usePaymentFeed({
    soundEnabled: settings.soundEnabled,
    speechEnabled: settings.speechEnabled,
    onNewPayment: handleNewPayment,
  });

  const navItems: { id: AppTab; label: string; shortLabel: string; icon: typeof QrCode }[] = [
    { id: 'pay', label: 'รับเงิน QR', shortLabel: 'รับเงิน', icon: QrCode },
    { id: 'notifications', label: 'แจ้งเตือนเงินเข้า', shortLabel: 'เงินเข้า', icon: Bell },
    { id: 'youtube', label: 'YouTube', shortLabel: 'วิดีโอ', icon: Youtube },
    { id: 'settings', label: 'ตั้งค่าและคู่มือ', shortLabel: 'ตั้งค่า', icon: Settings },
  ];

  return (
    <>
      <div className="no-print min-h-screen bg-[#07090B] text-slate-100 flex flex-col">
      {/* Sticky Top App Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 h-14 border-b border-white/10 bg-[#07090B]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('pay')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <img
              src="/icon.svg"
              alt="โลโก้ BIRD RIDER PAY"
              className="h-7 w-7 rounded-lg"
            />
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              BIRD RIDER <span className="text-[#D4AF37]">PAY 0.2</span>
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="เมนูหลัก"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-[#D4AF37] text-[#F3D778]'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action (Install PWA) */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Incoming Payment Real-Time Banner */}
      {latestAlert && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 shadow-lg ${
              latestAlert.mode === 'live'
                ? 'border-emerald-500/50 bg-emerald-950/70 text-emerald-100'
                : 'border-[#D4AF37]/50 bg-[#1B180B] text-[#F8E7A6]'
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              {latestAlert.mode === 'live' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              ) : (
                <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
              )}
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold">
                  {latestAlert.mode === 'live'
                    ? `ยืนยันเงินเข้าแล้ว +฿${latestAlert.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}`
                    : `ทดสอบ Sandbox (ไม่ใช่เงินจริง) +฿${latestAlert.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}`}
                </p>
                <p className="mt-0.5 text-xs opacity-90">
                  {latestAlert.senderName} · อ้างอิง {latestAlert.bankRef} ·{' '}
                  {new Date(latestAlert.paidAt).toLocaleTimeString('th-TH')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => triggerPrintReceipt(latestAlert)}
                aria-label="พิมพ์ใบเสร็จรายการนี้"
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 text-xs font-medium hover:bg-white/10"
              >
                <Printer className="h-4 w-4" />
                <span className="hidden sm:inline">พิมพ์</span>
              </button>
              <button
                type="button"
                onClick={dismissAlert}
                aria-label="ปิดการแจ้งเตือน"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Status Notice */}
      {!isOnline && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#171D23] px-4 py-2.5 text-xs text-[#F3D778]">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              ขณะนี้ออฟไลน์ — ระบบยังสร้าง QR PromptPay ได้ตามปกติ ส่วนการยืนยันเงินเข้าจากธนาคารจะอัปเดตเมื่อมีอินเทอร์เน็ต
            </span>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 md:py-8 md:pb-10">
        {activeTab === 'pay' && (
          <PaymentView
            settings={settings}
            onUpdateSettings={updateSettings}
            liveTransactions={liveTransactions}
            integrationStatus={integrationStatus}
            soundUnlocked={soundUnlocked}
            onEnableSound={enableSound}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsView
            liveTransactions={liveTransactions}
            sandboxTransactions={sandboxTransactions}
            integrationStatus={integrationStatus}
            streamConnected={streamConnected}
            onGoToSettings={() => setActiveTab('settings')}
            onPrintReceipt={triggerPrintReceipt}
          />
        )}

        {activeTab === 'youtube' && <YouTubeView />}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            integrationStatus={integrationStatus}
            onRefreshData={refreshData}
            onPrintReceipt={triggerPrintReceipt}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#07090B]/95 backdrop-blur-md pb-safe"
        aria-label="แถบนำทางด้านล่าง"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex h-full min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#F3D778]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-emerald-400' : ''}`} />
                <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
      </div>

      {/* Monochrome Thermal Receipt Print Target */}
      <ThermalReceipt
        transaction={printJob?.tx ?? null}
        merchantName={settings.merchantName}
        promptPayId={settings.promptPayId}
        paperWidth={settings.receiptPaperWidth}
      />
    </>
  );
}
