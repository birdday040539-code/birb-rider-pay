import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FlaskConical,
  KeyRound,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { IntegrationStatus, MerchantSettings, PaymentTransaction } from '../types/payment';
import { playVerifiedPaymentSound, unlockAudioContext } from '../utils/audio';
import { validatePromptPayId } from '../utils/promptpay';

interface SettingsViewProps {
  settings: MerchantSettings;
  onUpdateSettings: (patch: Partial<MerchantSettings>) => void;
  integrationStatus: IntegrationStatus | null;
  onRefreshData: () => Promise<void>;
  onPrintReceipt: (tx: PaymentTransaction) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  integrationStatus,
  onRefreshData,
  onPrintReceipt,
}) => {
  const [promptPayInput, setPromptPayInput] = useState(settings.promptPayId);
  const [merchantNameInput, setMerchantNameInput] = useState(settings.merchantName);
  const [saveFeedback, setSaveFeedback] = useState('');
  const [saveError, setSaveError] = useState('');

  // Sandbox simulator state
  const [sandboxAmount, setSandboxAmount] = useState('50');
  const [sandboxSender, setSandboxSender] = useState('ลูกค้าทดสอบ Sandbox');
  const [lastSandboxRef, setLastSandboxRef] = useState('');
  const [sandboxFeedback, setSandboxFeedback] = useState('');
  const [sandboxBusy, setSandboxBusy] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveFeedback('');
    setSaveError('');

    const trimmedName = merchantNameInput.trim() || 'BIRD RIDER PAY';
    if (promptPayInput.trim()) {
      const check = validatePromptPayId(promptPayInput);
      if (!check.valid) {
        setSaveError(check.error || 'หมายเลขพร้อมเพย์ไม่ถูกต้อง');
        return;
      }
      onUpdateSettings({
        promptPayId: check.sanitized,
        merchantName: trimmedName,
      });
      setPromptPayInput(check.sanitized);
    } else {
      onUpdateSettings({
        promptPayId: '',
        merchantName: trimmedName,
      });
    }

    setSaveFeedback('บันทึกการตั้งค่าร้านค้าเรียบร้อยแล้ว');
  };

  const handleTestSpeaker = async () => {
    await unlockAudioContext();
    await playVerifiedPaymentSound(50, {
      speak: settings.speechEnabled,
      isSandbox: false,
    });
  };

  const handleTestPrint = () => {
    const sampleTx: PaymentTransaction = {
      id: 'test-print-preview',
      bankRef: `PRT-${Date.now()}`,
      amount: 50,
      currency: 'THB',
      paidAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      senderName: 'ทดสอบเครื่องพิมพ์ความร้อน',
      channel: 'Test Print (Sandbox)',
      mode: 'sandbox',
      verified: false,
      proofSource: 'SANDBOX_TEST',
    };
    onPrintReceipt(sampleTx);
  };

  const runSandboxSimulation = async (reuseLastRef: boolean) => {
    setSandboxBusy(true);
    setSandboxFeedback('');
    try {
      const bankRef =
        reuseLastRef && lastSandboxRef
          ? lastSandboxRef
          : `SBX-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

      const res = await fetch('/api/sandbox/simulate-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(sandboxAmount),
          senderName: sandboxSender,
          bankRef,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        deduplicated?: boolean;
        message?: string;
        error?: string;
        transaction?: { bankRef: string };
      };

      if (!res.ok) {
        setSandboxFeedback(data.error || 'ไม่สามารถทดสอบได้');
      } else if (data.deduplicated) {
        setSandboxFeedback(
          data.message || `พบเลขอ้างอิงซ้ำ (${bankRef}) ระบบข้ามการแจ้งเตือนซ้ำแล้ว`
        );
      } else if (data.transaction) {
        setLastSandboxRef(data.transaction.bankRef);
        setSandboxFeedback(
          `ส่งรายการทดสอบ ${data.transaction.bankRef} สำเร็จ (แยกออกจากข้อมูลจริง)`
        );
      }
      await onRefreshData();
    } catch {
      setSandboxFeedback('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อทดสอบได้');
    } finally {
      setSandboxBusy(false);
    }
  };

  const handleClearSandbox = async () => {
    setSandboxBusy(true);
    setSandboxFeedback('');
    try {
      const res = await fetch('/api/sandbox/clear', { method: 'DELETE' });
      if (res.ok) {
        setLastSandboxRef('');
        setSandboxFeedback('ล้างรายการทดสอบ Sandbox เรียบร้อยแล้ว');
        await onRefreshData();
      }
    } catch {
      setSandboxFeedback('ล้างข้อมูล Sandbox ไม่สำเร็จ');
    } finally {
      setSandboxBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Column: Merchant PromptPay & Audio Settings */}
      <div className="lg:col-span-6 space-y-6">
        <section className="rounded-3xl border border-white/10 bg-[#101418] p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-white">
            ตั้งค่าบัญชีรับเงินและเสียงแจ้งเตือน
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            ข้อมูลการแสดงผลหน้าร้านถูกบันทึกในอุปกรณ์ของคุณเท่านั้น ไม่มีการเก็บรหัสผ่านธนาคารในหน้าเว็บ
          </p>

          <form onSubmit={handleSaveSettings} className="mt-5 space-y-4">
            <div>
              <label htmlFor="pp-id" className="block text-sm font-medium text-slate-200">
                หมายเลขพร้อมเพย์ (เบอร์โทร 10 หลัก / บัตรประชาชน 13 หลัก / e-Wallet 15 หลัก)
              </label>
              <input
                id="pp-id"
                type="tel"
                inputMode="numeric"
                value={promptPayInput}
                onChange={(e) => setPromptPayInput(e.target.value)}
                placeholder="เช่น 0812345678"
                className="mt-2 w-full min-h-[48px] rounded-xl border border-white/15 bg-[#07090B] px-4 font-mono-num text-base text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="merchant-name" className="block text-sm font-medium text-slate-200">
                ชื่อร้านค้า / ชื่อไรเดอร์ที่แสดงบน QR
              </label>
              <input
                id="merchant-name"
                type="text"
                maxLength={40}
                value={merchantNameInput}
                onChange={(e) => setMerchantNameInput(e.target.value)}
                placeholder="BIRD RIDER PAY"
                className="mt-2 w-full min-h-[48px] rounded-xl border border-white/15 bg-[#07090B] px-4 text-base text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-3 border-t border-white/8 pt-4">
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
                <span className="text-sm text-slate-200">เปิดเสียงกระดิ่งแจ้งเตือนเมื่อเงินเข้า</span>
                <input
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                  className="h-5 w-5 accent-emerald-500"
                />
              </label>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
                <span className="text-sm text-slate-200">อ่านยอดเงินเป็นเสียงภาษาไทยอัตโนมัติ</span>
                <input
                  type="checkbox"
                  checked={settings.speechEnabled}
                  onChange={(e) => onUpdateSettings({ speechEnabled: e.target.checked })}
                  className="h-5 w-5 accent-emerald-500"
                />
              </label>
            </div>

            {/* Thermal Printer Auto-Print Settings */}
            <div className="space-y-3 border-t border-white/8 pt-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[#F3D778]">
                <Printer className="h-4 w-4" />
                <span>เครื่องพิมพ์ใบเสร็จ (Bluetooth / Wi-Fi)</span>
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
                <div>
                  <span className="block text-sm text-slate-200">
                    เปิดหน้าต่างพิมพ์ใบเสร็จอัตโนมัติเมื่อเงินเข้า
                  </span>
                  <span className="block text-xs text-slate-400">
                    เรียกหน้าต่างพิมพ์ของเบราว์เซอร์อัตโนมัติเมื่อได้รับการยืนยันยอดเงินเข้าจริง
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoPrintReceipt}
                  onChange={(e) => onUpdateSettings({ autoPrintReceipt: e.target.checked })}
                  className="h-5 w-5 shrink-0 accent-emerald-500"
                />
              </label>

              {integrationStatus?.environment !== 'production' && settings.autoPrintReceipt && (
                <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/25 bg-[#171D23] px-3 py-2">
                  <div>
                    <span className="block text-xs font-medium text-[#F3D778]">
                      พิมพ์อัตโนมัติในโหมดทดสอบ Sandbox ด้วย
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      ใช้สำหรับทดสอบเครื่องพิมพ์ร่วมกับปุ่มจำลองด้านล่าง (ใบเสร็จจะมีข้อความระบุว่าเป็นตัวอย่างทดสอบ)
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoPrintSandbox}
                    onChange={(e) => onUpdateSettings({ autoPrintSandbox: e.target.checked })}
                    className="h-5 w-5 shrink-0 accent-[#D4AF37]"
                  />
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-300">ขนาดกระดาษเครื่องพิมพ์ความร้อน</span>
                <div className="inline-flex rounded-xl border border-white/10 bg-[#07090B] p-1">
                  {(['58mm', '80mm'] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => onUpdateSettings({ receiptPaperWidth: size })}
                      className={`min-h-[36px] rounded-lg px-3 font-mono-num text-xs font-semibold transition-colors ${
                        settings.receiptPaperWidth === size
                          ? 'bg-[#D4AF37] text-[#07090B]'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {saveError && <p className="text-xs text-rose-400">{saveError}</p>}
            {saveFeedback && <p className="text-xs text-emerald-400">{saveFeedback}</p>}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
              >
                <Save className="h-4 w-4" />
                <span>บันทึกการตั้งค่า</span>
              </button>

              <button
                type="button"
                onClick={() => void handleTestSpeaker()}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#171D23] px-4 text-sm font-medium text-[#F3D778] hover:bg-white/5"
              >
                <Volume2 className="h-4 w-4" />
                <span>ทดสอบเสียง</span>
              </button>

              <button
                type="button"
                onClick={handleTestPrint}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#171D23] px-4 text-sm font-medium text-slate-200 hover:bg-white/5"
              >
                <Printer className="h-4 w-4" />
                <span>ทดสอบพิมพ์</span>
              </button>
            </div>
          </form>
        </section>

        {/* Backend KBank Readiness & Sandbox Tester */}
        <section className="rounded-3xl border border-white/10 bg-[#101418] p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-[#D4AF37]" />
            <h3 className="font-display text-base font-semibold text-white">
              สถานะการเชื่อมต่อธนาคารกสิกรไทย (Backend)
            </h3>
          </div>

          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between border-b border-white/8 pb-2.5">
              <span className="text-slate-400">โหมดเซิร์ฟเวอร์ปัจจุบัน</span>
              <span className="font-mono-num font-semibold text-white">
                {integrationStatus?.environment === 'production'
                  ? 'Production (ใช้งานจริง)'
                  : 'Sandbox (โหมดเตรียมพร้อม)'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-white/8 pb-2.5">
              <span className="text-slate-400">คีย์ตรวจสอบ Webhook (HMAC-SHA256)</span>
              <span
                className={
                  integrationStatus?.webhookSecretConfigured
                    ? 'font-medium text-emerald-400'
                    : 'font-medium text-[#F3D778]'
                }
              >
                {integrationStatus?.webhookSecretConfigured
                  ? 'ตั้งค่าแล้วบนเซิร์ฟเวอร์'
                  : 'ยังไม่ตั้งค่า (.env)'}
              </span>
            </div>
            <div className="flex items-center justify-between pb-1">
              <span className="text-slate-400">รหัสร้านค้า KBank</span>
              <span className="font-mono-num text-slate-200">
                {integrationStatus?.merchantIdMasked || 'ยังไม่ระบุ'}
              </span>
            </div>
          </div>

          {/* Sandbox Simulation Box (Isolated) */}
          {integrationStatus?.environment !== 'production' && (
            <div className="mt-5 rounded-2xl border border-[#D4AF37]/30 bg-[#171D23] p-4">
              <div className="flex items-center gap-2 text-[#F3D778]">
                <FlaskConical className="h-4 w-4" />
                <span className="font-display text-sm font-semibold">
                  ทดสอบระบบแจ้งเตือน &amp; กันซ้ำ (Sandbox เท่านั้น)
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                ส่วนนี้แยกจากข้อมูลจริงโดยสมบูรณ์ ใช้สำหรับทดสอบเสียงแจ้งเตือนและการป้องกันรายการซ้ำก่อนเชื่อมต่อบัญชี KBank จริง
              </p>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="number"
                  min="1"
                  value={sandboxAmount}
                  onChange={(e) => setSandboxAmount(e.target.value)}
                  placeholder="ยอดเงินทดสอบ"
                  className="min-h-[44px] rounded-xl border border-white/10 bg-[#07090B] px-3 font-mono-num text-sm text-white"
                />
                <input
                  type="text"
                  value={sandboxSender}
                  onChange={(e) => setSandboxSender(e.target.value)}
                  placeholder="ชื่อผู้โอนทดสอบ"
                  className="min-h-[44px] rounded-xl border border-white/10 bg-[#07090B] px-3 text-sm text-white"
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={sandboxBusy}
                  onClick={() => void runSandboxSimulation(false)}
                  className="min-h-[44px] flex-1 rounded-xl bg-[#D4AF37] px-4 text-xs font-semibold text-[#07090B] hover:bg-[#E5C14D] disabled:opacity-50"
                >
                  ส่งรายการทดสอบ Sandbox
                </button>
                {lastSandboxRef && (
                  <button
                    type="button"
                    disabled={sandboxBusy}
                    onClick={() => void runSandboxSimulation(true)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#07090B] px-3 text-xs text-slate-200 hover:bg-white/5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>ส่ง Ref เดิมซ้ำ</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={sandboxBusy}
                  onClick={() => void handleClearSandbox()}
                  aria-label="ล้างข้อมูล Sandbox"
                  className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-white/10 bg-[#07090B] px-3 text-xs text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {sandboxFeedback && (
                <p className="mt-2.5 text-xs text-emerald-300">{sandboxFeedback}</p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Deploy ZIP & Step-by-Step Thai Guide */}
      <section className="lg:col-span-6 rounded-3xl border border-white/10 bg-[#101418] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/8 pb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              แพ็กเกจ Deploy และคู่มือภาษาไทย
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              ดาวน์โหลดไฟล์ ZIP โค้ดครบทั้งระบบพร้อมคู่มือขึ้นเซิร์ฟเวอร์จริง (ไม่รวม Secret)
            </p>
          </div>
          <a
            href="/api/download-deploy-zip"
            download="bird-rider-pay-0.2-deploy.zip"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B68D24] px-4 text-sm font-semibold text-[#07090B] transition-transform active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>ดาวน์โหลด ZIP Deploy</span>
          </a>
        </div>

        <ol className="space-y-4 text-sm leading-relaxed text-slate-300">
          <li className="rounded-2xl border border-white/8 bg-[#171D23] p-4">
            <p className="font-display font-semibold text-[#F3D778]">
              ขั้นตอนที่ 1: เตรียมช่องทางยืนยันเงินเข้าจาก KBank
            </p>
            <p className="mt-1 text-xs text-slate-300">
              สมัครใช้งาน <span className="text-white font-medium">KBank Open API (QR Payment / Payment Notification)</span> หรือผู้ให้บริการ Payment Gateway ที่ได้รับอนุญาต เพื่อขอรับ{' '}
              <span className="font-mono-num text-emerald-300">KBANK_MERCHANT_ID</span>,{' '}
              <span className="font-mono-num text-emerald-300">KBANK_CONSUMER_ID</span>,{' '}
              <span className="font-mono-num text-emerald-300">KBANK_CONSUMER_SECRET</span> และ{' '}
              <span className="font-mono-num text-emerald-300">KBANK_WEBHOOK_SECRET</span>
            </p>
          </li>

          <li className="rounded-2xl border border-white/8 bg-[#171D23] p-4">
            <p className="font-display font-semibold text-[#F3D778]">
              ขั้นตอนที่ 2: ตั้งค่าเซิร์ฟเวอร์และ Environment Variables
            </p>
            <p className="mt-1 text-xs text-slate-300">
              นำไฟล์จาก ZIP ไป Deploy บนโฮสต์ที่รองรับ Node.js 22+ และ HTTPS (เช่น Cloud Run, Railway, Render หรือ VPS) จากนั้นใส่คีย์ทั้งหมดในตัวแปรสภาพแวดล้อมฝั่งเซิร์ฟเวอร์ ห้ามนำไปใส่ในโค้ดหน้าเว็บ แล้วตั้งค่า Webhook URL ของธนาคารมาที่{' '}
              <span className="font-mono-num text-emerald-300">https://โดเมนของคุณ/api/webhooks/kbank</span>
            </p>
          </li>

          <li className="rounded-2xl border border-white/8 bg-[#171D23] p-4">
            <p className="font-display font-semibold text-[#F3D778]">
              ขั้นตอนที่ 3: รันระบบในโหมดใช้งานจริง (Production)
            </p>
            <p className="mt-1 text-xs text-slate-300">
              ตั้งค่า <span className="font-mono-num text-emerald-300">PAYMENT_ENVIRONMENT=production</span> จากนั้นรันคำสั่ง{' '}
              <span className="font-mono-num text-white">npm install &amp;&amp; npm run build &amp;&amp; NODE_ENV=production npm start</span>
            </p>
          </li>

          <li className="rounded-2xl border border-white/8 bg-[#171D23] p-4">
            <p className="font-display font-semibold text-[#F3D778]">
              ขั้นตอนที่ 4: ติดตั้งลงหน้าจอมือถือ Android (PWA)
            </p>
            <p className="mt-1 text-xs text-slate-300">
              เปิดผ่าน Google Chrome บนมือถือ Android กดปุ่ม &ldquo;ติดตั้งแอป&rdquo; ด้านบน หรือกดจุดสามจุดมุมขวาบนแล้วเลือก &ldquo;เพิ่มลงในหน้าจอหลัก&rdquo; จากนั้นเปิดหน้า &ldquo;รับเงิน&rdquo; แล้วแตะ &ldquo;แตะเปิดเสียงลำโพง&rdquo; 1 ครั้งเมื่อเริ่มงาน
            </p>
          </li>
        </ol>

        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            ระบบความปลอดภัยทำงานตลอดเวลา: ไม่เก็บ Secret ในฝั่งเบราว์เซอร์ ตรวจสอบ HMAC-SHA256 ก่อนบันทึกเงินเข้า และไม่แสดงสถานะเงินเข้าปลอมโดยเด็ดขาด
          </span>
        </div>
      </section>
    </div>
  );
};
