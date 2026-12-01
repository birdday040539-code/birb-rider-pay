import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Share2,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { IntegrationStatus, MerchantSettings, PaymentTransaction } from '../types/payment';
import {
  generatePromptPayPayload,
  maskPromptPayId,
  validatePromptPayId,
} from '../utils/promptpay';
import { renderBrandedQrBlob } from '../utils/qrExport';

const QUICK_AMOUNTS = [30, 40, 50, 60, 70, 80, 90, 100];

interface PaymentViewProps {
  settings: MerchantSettings;
  onUpdateSettings: (patch: Partial<MerchantSettings>) => void;
  liveTransactions: PaymentTransaction[];
  integrationStatus: IntegrationStatus | null;
  soundUnlocked: boolean;
  onEnableSound: () => Promise<boolean>;
  onGoToSettings: () => void;
}

function createRefCode(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BRP-${hh}${mm}-${rand}`;
}

export const PaymentView: React.FC<PaymentViewProps> = ({
  settings,
  onUpdateSettings,
  liveTransactions,
  integrationStatus,
  soundUnlocked,
  onEnableSound,
  onGoToSettings,
}) => {
  const [selectedAmount, setSelectedAmount] = useState<number>(settings.lastAmount || 50);
  const [customInput, setCustomInput] = useState<string>(String(settings.lastAmount || 50));
  const [amountError, setAmountError] = useState<string>('');
  const [referenceCode, setReferenceCode] = useState<string>(() => createRefCode());
  const [quickPromptPay, setQuickPromptPay] = useState<string>('');
  const [quickPromptPayError, setQuickPromptPayError] = useState<string>('');
  const [actionMessage, setActionMessage] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const promptPayCheck = useMemo(
    () => validatePromptPayId(settings.promptPayId),
    [settings.promptPayId]
  );

  const qrPayload = useMemo(() => {
    if (!promptPayCheck.valid || selectedAmount <= 0) return '';
    try {
      return generatePromptPayPayload(promptPayCheck.sanitized, selectedAmount);
    } catch {
      return '';
    }
  }, [promptPayCheck, selectedAmount]);

  // Draw QR code to canvas cleanly offline
  useEffect(() => {
    const canvas = qrCanvasRef.current;
    if (!canvas || !qrPayload) return;
    QRCode.toCanvas(
      canvas,
      qrPayload,
      {
        width: 260,
        margin: 2,
        color: {
          dark: '#07090B',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      },
      (err) => {
        if (err) {
          console.error('QR render error:', err);
        }
      }
    );
  }, [qrPayload]);

  // Only mark as paid when a genuine live verified transaction matches this referenceCode
  const matchedLiveTx = useMemo(() => {
    return liveTransactions.find(
      (tx) =>
        tx.mode === 'live' &&
        tx.verified === true &&
        tx.referenceCode &&
        tx.referenceCode === referenceCode
    );
  }, [liveTransactions, referenceCode]);

  const handleSelectQuickAmount = (amt: number) => {
    setSelectedAmount(amt);
    setCustomInput(String(amt));
    setAmountError('');
    setReferenceCode(createRefCode());
    onUpdateSettings({ lastAmount: amt });
  };

  const handleApplyCustomAmount = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(customInput);
    if (!Number.isFinite(num) || num <= 0) {
      setAmountError('กรุณากรอกยอดเงินที่มากกว่า 0 บาท');
      return;
    }
    if (num > 1000000) {
      setAmountError('ยอดเงินต่อรายการต้องไม่เกิน 1,000,000 บาท');
      return;
    }
    const rounded = Math.round(num * 100) / 100;
    setSelectedAmount(rounded);
    setCustomInput(String(rounded));
    setAmountError('');
    setReferenceCode(createRefCode());
    onUpdateSettings({ lastAmount: rounded });
  };

  const handleSaveQuickPromptPay = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validatePromptPayId(quickPromptPay);
    if (!res.valid) {
      setQuickPromptPayError(res.error || 'หมายเลขพร้อมเพย์ไม่ถูกต้อง');
      return;
    }
    setQuickPromptPayError('');
    onUpdateSettings({ promptPayId: res.sanitized });
  };

  const handleDownloadQr = async () => {
    if (!qrPayload) return;
    setExporting(true);
    setActionMessage('');
    try {
      const blob = await renderBrandedQrBlob({
        payload: qrPayload,
        amount: selectedAmount,
        merchantName: settings.merchantName,
        promptPayId: promptPayCheck.sanitized,
        referenceCode,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bird-rider-pay-${selectedAmount}thb-${referenceCode}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setActionMessage('บันทึกรูปภาพ QR ลงเครื่องเรียบร้อยแล้ว');
    } catch {
      setActionMessage('ไม่สามารถบันทึกรูปภาพ QR ได้');
    } finally {
      setExporting(false);
    }
  };

  const handleShareQr = async () => {
    if (!qrPayload) return;
    setExporting(true);
    setActionMessage('');
    try {
      const blob = await renderBrandedQrBlob({
        payload: qrPayload,
        amount: selectedAmount,
        merchantName: settings.merchantName,
        promptPayId: promptPayCheck.sanitized,
        referenceCode,
      });
      const file = new File([blob], `promptpay-${selectedAmount}thb.png`, { type: 'image/png' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `BIRD RIDER PAY — ยอดชำระ ${selectedAmount.toLocaleString('th-TH')} บาท`,
          text: `สแกนพร้อมเพย์ยอด ${selectedAmount.toLocaleString('th-TH', { minimumFractionDigits: 2 })} บาท (${settings.merchantName}) อ้างอิง ${referenceCode}`,
          files: [file],
        });
        setActionMessage('แชร์ QR สำเร็จ');
      } else if (navigator.share) {
        await navigator.share({
          title: `BIRD RIDER PAY — ยอดชำระ ${selectedAmount.toLocaleString('th-TH')} บาท`,
          text: `รหัสพร้อมเพย์: ${maskPromptPayId(promptPayCheck.sanitized)} | ยอด ${selectedAmount.toLocaleString('th-TH', { minimumFractionDigits: 2 })} บาท | อ้างอิง ${referenceCode}`,
        });
        setActionMessage('แชร์ข้อมูลการชำระเงินสำเร็จ');
      } else {
        await navigator.clipboard.writeText(qrPayload);
        setActionMessage('เบราว์เซอร์ไม่รองรับการแชร์ไฟล์ ระบบคัดลอกรหัส PromptPay ให้แล้ว');
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setActionMessage('ไม่สามารถแชร์ QR ได้ในขณะนี้');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleToggleSound = async () => {
    if (!settings.soundEnabled) {
      onUpdateSettings({ soundEnabled: true });
      await onEnableSound();
      setActionMessage('เปิดเสียงแจ้งเตือนเงินเข้าแล้ว');
    } else if (!soundUnlocked) {
      const ok = await onEnableSound();
      setActionMessage(
        ok ? 'ปลดล็อกเสียงลำโพงบนอุปกรณ์นี้แล้ว' : 'ไม่สามารถเปิดใช้งานระบบเสียงบนอุปกรณ์นี้ได้'
      );
    } else {
      onUpdateSettings({ soundEnabled: false });
      setActionMessage('ปิดเสียงแจ้งเตือนชั่วคราว');
    }
  };

  const formattedAmount = selectedAmount.toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Primary QR Display Panel */}
      <section className="lg:col-span-7 rounded-3xl border border-white/10 bg-[#101418] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
          <div>
            <p className="text-xs font-medium text-[#D4AF37]">รับชำระเงินผ่าน PromptPay</p>
            <h2 className="font-display text-lg font-semibold text-white">
              {settings.merchantName}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void handleToggleSound()}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              settings.soundEnabled && soundUnlocked
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : settings.soundEnabled
                ? 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F3D778]'
                : 'border-white/10 bg-[#171D23] text-slate-400'
            }`}
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            <span>
              {!settings.soundEnabled
                ? 'ปิดเสียงแจ้งเตือน'
                : soundUnlocked
                ? 'เสียงแจ้งเตือนพร้อม'
                : 'แตะเปิดเสียงลำโพง'}
            </span>
          </button>
        </div>

        {/* Amount Headline */}
        <div className="mt-5 flex flex-col items-center text-center">
          <span className="text-xs text-slate-400">ยอดเรียกเก็บสุทธิ</span>
          <div className="mt-1 font-mono-num text-4xl sm:text-5xl font-bold tracking-tight text-[#F3D778]">
            ฿{formattedAmount}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
            <span>อ้างอิง {referenceCode}</span>
            {promptPayCheck.valid && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  พร้อมเพย์ {maskPromptPayId(promptPayCheck.sanitized)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* QR Code Area or Inline Setup */}
        {!promptPayCheck.valid ? (
          <div className="mt-6 rounded-2xl border border-[#D4AF37]/30 bg-[#171D23] p-5">
            <h3 className="font-display text-base font-semibold text-[#F3D778]">
              ตั้งค่าหมายเลขพร้อมเพย์ก่อนสร้าง QR
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              กรอกเบอร์โทรศัพท์ (10 หลัก), เลขบัตรประชาชน (13 หลัก) หรือ e-Wallet ID (15 หลัก)
              เพื่อสร้างรหัส QR รับเงินมาตรฐานไทย
            </p>
            <form onSubmit={handleSaveQuickPromptPay} className="mt-4 space-y-3">
              <input
                type="tel"
                inputMode="numeric"
                value={quickPromptPay}
                onChange={(e) => setQuickPromptPay(e.target.value)}
                placeholder="เช่น 0812345678"
                className="w-full min-h-[48px] rounded-xl border border-white/15 bg-[#07090B] px-4 text-base text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              {quickPromptPayError && (
                <p className="text-xs text-rose-400">{quickPromptPayError}</p>
              )}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  บันทึกและสร้าง QR ทันที
                </button>
                <button
                  type="button"
                  onClick={onGoToSettings}
                  className="min-h-[48px] rounded-xl border border-white/15 bg-[#101418] px-4 text-sm font-medium text-slate-200 hover:bg-white/5"
                >
                  ไปหน้าตั้งค่าเต็ม
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-center">
            <div className="rounded-2xl border-2 border-[#D4AF37]/50 bg-white p-4 shadow-xl">
              <canvas
                ref={qrCanvasRef}
                width={260}
                height={260}
                className="block h-[240px] w-[240px] sm:h-[260px] sm:w-[260px]"
                aria-label={`PromptPay QR สำหรับยอดเงิน ${formattedAmount} บาท`}
              />
            </div>

            {/* Strict Verification Status Banner */}
            <div
              className={`mt-5 w-full rounded-2xl border p-4 ${
                matchedLiveTx
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-white/10 bg-[#171D23]'
              }`}
            >
              {matchedLiveTx ? (
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-semibold text-emerald-300">
                      ยืนยันเงินเข้าแล้วจากธนาคาร
                    </p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      ยอด ฿{matchedLiveTx.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}{' '}
                      · อ้างอิงธนาคาร {matchedLiveTx.bankRef} ·{' '}
                      {new Date(matchedLiveTx.paidAt).toLocaleTimeString('th-TH')}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-semibold text-slate-100">
                      รอการชำระเงิน · ยังไม่มีหลักฐานยืนยันจากระบบธนาคาร
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      {integrationStatus?.webhookSecretConfigured
                        ? 'ระบบเชื่อมต่อ Webhook แล้ว จะแจ้งเตือนทันทีเมื่อธนาคารส่งหลักฐานเงินเข้าจริง'
                        : 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ KBank Webhook บนเซิร์ฟเวอร์ ระบบจะไม่แสดงสถานะเงินเข้าจนกว่าจะมีข้อมูลยืนยันจริง'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Save / Share / New Ref Action Row */}
            <div className="mt-4 grid w-full grid-cols-2 gap-3 sm:grid-cols-3">
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleDownloadQr()}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#171D23] px-4 text-sm font-medium text-white transition-colors hover:bg-white/10 active:scale-[0.98] disabled:opacity-50"
              >
                <Download className="h-4 w-4 text-[#D4AF37]" />
                <span>บันทึก QR</span>
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleShareQr()}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-50"
              >
                <Share2 className="h-4 w-4" />
                <span>แชร์ QR</span>
              </button>

              <button
                type="button"
                onClick={() => setReferenceCode(createRefCode())}
                className="col-span-2 sm:col-span-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#07090B] px-4 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 active:scale-[0.98]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>รีเซ็ตอ้างอิง</span>
              </button>
            </div>

            {actionMessage && (
              <p className="mt-3 text-center text-xs text-emerald-400">{actionMessage}</p>
            )}
          </div>
        )}
      </section>

      {/* Quick Amounts & Custom Input (Thumb-Zone Friendly) */}
      <section className="lg:col-span-5 space-y-5">
        <div className="rounded-3xl border border-white/10 bg-[#101418] p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">เลือกยอดเงินด่วน</h3>
            <span className="text-xs text-slate-400">หน่วย: บาท (THB)</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
            {QUICK_AMOUNTS.map((amt) => {
              const active = selectedAmount === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleSelectQuickAmount(amt)}
                  className={`min-h-[56px] rounded-2xl border px-4 py-3 font-mono-num text-xl font-bold transition-all active:scale-[0.97] ${
                    active
                      ? 'border-[#D4AF37] bg-gradient-to-br from-[#D4AF37]/20 to-emerald-500/15 text-[#F3D778] shadow-sm'
                      : 'border-white/10 bg-[#171D23] text-slate-100 hover:border-white/25 hover:bg-[#1E252D]'
                  }`}
                >
                  ฿{amt}
                </button>
              );
            })}
          </div>

          {/* Custom Amount Form */}
          <form onSubmit={handleApplyCustomAmount} className="mt-5 border-t border-white/8 pt-5">
            <label
              htmlFor="custom-amount-input"
              className="block text-sm font-medium text-slate-200"
            >
              หรือกรอกยอดเงินเอง (บาท)
            </label>
            <div className="mt-2.5 flex gap-2.5">
              <input
                id="custom-amount-input"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="0.00"
                className="min-h-[52px] flex-1 rounded-xl border border-white/15 bg-[#07090B] px-4 font-mono-num text-xl font-semibold text-white placeholder:text-slate-600 focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[52px] rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68D24] px-5 font-display text-sm font-semibold text-[#07090B] transition-transform active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                อัปเดต QR
              </button>
            </div>
            {amountError && <p className="mt-2 text-xs text-rose-400">{amountError}</p>}
          </form>
        </div>

        {/* Honest Bank Connection Notice */}
        {integrationStatus && !integrationStatus.webhookSecretConfigured && (
          <div className="rounded-2xl border border-white/10 bg-[#101418] p-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
              <div className="text-xs leading-relaxed text-slate-300">
                <p className="font-semibold text-white">โหมดเตรียมพร้อมเชื่อมต่อธนาคาร</p>
                <p className="mt-1 text-slate-400">
                  คุณสามารถสร้างและสแกน QR PromptPay รับเงินได้ทันที ส่วนการแจ้งเตือนเงินเข้าอัตโนมัติต้องตั้งค่าคีย์{' '}
                  <span className="font-mono-num text-slate-200">KBANK_WEBHOOK_SECRET</span>{' '}
                  บนเซิร์ฟเวอร์ในหน้าตั้งค่าและคู่มือ
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
