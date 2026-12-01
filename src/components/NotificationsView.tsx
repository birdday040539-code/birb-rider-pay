import React, { useMemo, useState } from 'react';
import { BellRing, CheckCircle2, FlaskConical, Printer, ShieldCheck, ShieldOff } from 'lucide-react';
import type { IntegrationStatus, PaymentTransaction } from '../types/payment';

interface NotificationsViewProps {
  liveTransactions: PaymentTransaction[];
  sandboxTransactions: PaymentTransaction[];
  integrationStatus: IntegrationStatus | null;
  streamConnected: boolean;
  onGoToSettings: () => void;
  onPrintReceipt: (tx: PaymentTransaction) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  liveTransactions,
  sandboxTransactions,
  integrationStatus,
  streamConnected,
  onGoToSettings,
  onPrintReceipt,
}) => {
  const [ledgerTab, setLedgerTab] = useState<'live' | 'sandbox'>('live');

  const liveTodayTotal = useMemo(() => {
    const todayStr = new Date().toDateString();
    return liveTransactions
      .filter((tx) => new Date(tx.paidAt).toDateString() === todayStr)
      .reduce((acc, tx) => acc + tx.amount, 0);
  }, [liveTransactions]);

  const activeList = ledgerTab === 'live' ? liveTransactions : sandboxTransactions;

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#101418] p-5">
          <p className="text-xs text-slate-400">ยอดเงินเข้าจริงวันนี้ (ยืนยันแล้ว)</p>
          <p className="mt-1.5 font-mono-num text-3xl font-bold text-emerald-400">
            ฿{liveTodayTotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            เฉพาะรายการที่ผ่านการยืนยันจากธนาคารเท่านั้น
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#101418] p-5">
          <p className="text-xs text-slate-400">จำนวนรายการยืนยันจริงสะสม</p>
          <p className="mt-1.5 font-mono-num text-3xl font-bold text-[#F3D778]">
            {liveTransactions.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            ระบบกันแจ้งเตือนซ้ำด้วยรหัสอ้างอิงธนาคาร
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#101418] p-5">
          <p className="text-xs text-slate-400">สถานะช่องทางยืนยันธนาคาร</p>
          <div className="mt-2 flex items-center gap-2">
            {integrationStatus?.webhookSecretConfigured ? (
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            ) : (
              <ShieldOff className="h-5 w-5 text-[#D4AF37]" />
            )}
            <span className="font-display text-base font-semibold text-white">
              {integrationStatus?.webhookSecretConfigured
                ? 'พร้อมรับ Webhook จริง'
                : 'รอตั้งค่า API ธนาคาร'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            สตรีมเรียลไทม์: {streamConnected ? 'เชื่อมต่อแล้ว' : 'กำลังเชื่อมต่อใหม่'}
          </p>
        </div>
      </div>

      {/* Segmented Switch: Live vs Sandbox */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div
          className="inline-flex rounded-xl border border-white/10 bg-[#101418] p-1"
          role="tablist"
          aria-label="เลือกระหว่างข้อมูลจริงและข้อมูลทดสอบ"
        >
          <button
            type="button"
            role="tab"
            aria-selected={ledgerTab === 'live'}
            onClick={() => setLedgerTab('live')}
            className={`min-h-[44px] rounded-lg px-4 text-sm font-medium transition-colors whitespace-nowrap ${
              ledgerTab === 'live'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            รายการเงินเข้าจริง ({liveTransactions.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={ledgerTab === 'sandbox'}
            onClick={() => setLedgerTab('sandbox')}
            className={`min-h-[44px] rounded-lg px-4 text-sm font-medium transition-colors whitespace-nowrap ${
              ledgerTab === 'sandbox'
                ? 'bg-[#D4AF37] text-[#07090B] font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            โหมดทดสอบ Sandbox ({sandboxTransactions.length})
          </button>
        </div>

        <button
          type="button"
          onClick={onGoToSettings}
          className="min-h-[44px] self-start sm:self-auto rounded-xl border border-white/10 bg-[#101418] px-4 text-xs font-medium text-slate-300 hover:bg-white/5"
        >
          ตั้งค่า KBank / ทดสอบ Sandbox
        </button>
      </div>

      {/* Explicit Sandbox Warning when viewing Sandbox Tab */}
      {ledgerTab === 'sandbox' && (
        <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-4 text-xs leading-relaxed text-[#F3D778]">
          รายการในแท็บนี้เป็นข้อมูลทดสอบ (Sandbox) เพื่อตรวจสอบการทำงานของเสียงแจ้งเตือนและการป้องกันรายการซ้ำเท่านั้น ไม่ใช่ยอดเงินเข้าจริงในบัญชีธนาคาร และไม่นำมารวมกับยอดรับเงินจริง
        </div>
      )}

      {/* Transaction Feed List */}
      <div className="rounded-3xl border border-white/10 bg-[#101418] overflow-hidden">
        {activeList.length === 0 ? (
          <div className="p-8 sm:p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#171D23] text-slate-400">
              {ledgerTab === 'live' ? (
                <BellRing className="h-6 w-6" />
              ) : (
                <FlaskConical className="h-6 w-6" />
              )}
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-white">
              {ledgerTab === 'live'
                ? 'ยังไม่มีรายการเงินเข้าจริงที่ได้รับการยืนยัน'
                : 'ยังไม่มีรายการทดสอบในโหมด Sandbox'}
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
              {ledgerTab === 'live'
                ? 'ระบบจะบันทึกรายการและเล่นเสียงแจ้งเตือนเฉพาะเมื่อได้รับ Webhook ที่ลงลายเซ็นถูกต้องจากธนาคารกสิกรไทย หรือผู้ให้บริการที่ได้รับอนุญาตเท่านั้น'
                : 'คุณสามารถลองส่งรายการทดสอบได้ที่หน้า "ตั้งค่า & คู่มือ" เพื่อดูการทำงานของเสียงแจ้งเตือนและระบบกันแจ้งเตือนซ้ำ'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/8">
            {activeList.map((tx) => {
              const paidDate = new Date(tx.paidAt);
              const timeStr = paidDate.toLocaleTimeString('th-TH', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              });
              const dateStr = paidDate.toLocaleDateString('th-TH', {
                day: 'numeric',
                month: 'short',
                year: '2-digit',
              });

              return (
                <li
                  key={tx.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-6"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        tx.mode === 'live'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-[#D4AF37]/15 text-[#F3D778]'
                      }`}
                    >
                      {tx.mode === 'live' ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <FlaskConical className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {tx.senderName}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                        <span>{tx.channel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">Ref: {tx.bankRef}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {dateStr} {timeStr}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-xs font-medium ${
                          tx.mode === 'live' ? 'text-emerald-400' : 'text-[#F3D778]'
                        }`}
                      >
                        {tx.mode === 'live'
                          ? 'ยืนยันเงินเข้าจริง (KBank Webhook HMAC)'
                          : 'ข้อมูลทดสอบ Sandbox — ไม่ใช่เงินเข้าจริง'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                    <div className="text-right">
                      <span
                        className={`font-mono-num text-xl font-bold ${
                          tx.mode === 'live' ? 'text-emerald-400' : 'text-[#F3D778]'
                        }`}
                      >
                        +{tx.amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">บาท</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPrintReceipt(tx)}
                      aria-label={`พิมพ์ใบเสร็จ ${tx.bankRef}`}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/10 bg-[#171D23] text-slate-300 hover:bg-white/10 hover:text-white"
                    >
                      <Printer className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
