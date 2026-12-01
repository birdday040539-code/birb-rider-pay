import React from 'react';
import type { PaymentTransaction } from '../types/payment';
import { maskPromptPayId } from '../utils/promptpay';

interface ThermalReceiptProps {
  transaction: PaymentTransaction | null;
  merchantName: string;
  promptPayId: string;
  paperWidth: '58mm' | '80mm';
}

export const ThermalReceipt: React.FC<ThermalReceiptProps> = ({
  transaction,
  merchantName,
  promptPayId,
  paperWidth,
}) => {
  if (!transaction) return null;

  const paidDate = new Date(transaction.paidAt);
  const dateText = paidDate.toLocaleDateString('th-TH', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeText = paidDate.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const isLiveVerified = transaction.mode === 'live' && transaction.verified === true;
  const widthClass = paperWidth === '80mm' ? 'w-[74mm]' : 'w-[54mm]';

  return (
    <div
      id="thermal-receipt-root"
      className={`hidden print:block mx-auto bg-white text-black font-sans leading-snug ${widthClass} p-2`}
    >
      <div className="text-center border-b border-dashed border-black pb-2">
        <p className="text-sm font-bold tracking-tight">BIRD RIDER PAY 0.2</p>
        <p className="text-xs font-semibold mt-0.5">{merchantName || 'BIRD RIDER PAY'}</p>
        {promptPayId && (
          <p className="text-[11px] font-mono-num mt-0.5">
            พร้อมเพย์: {maskPromptPayId(promptPayId)}
          </p>
        )}
      </div>

      <div className="py-2 text-center border-b border-dashed border-black">
        <p className="text-[11px] font-bold">
          {isLiveVerified
            ? 'ใบเสร็จรับเงิน (ยืนยันจากธนาคาร)'
            : '*** ตัวอย่างทดสอบ SANDBOX (ไม่ใช่เงินจริง) ***'}
        </p>
        <p className="text-2xl font-bold font-mono-num mt-1">
          ฿{transaction.amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
        <p className="text-[11px] mt-0.5">บาท (THB)</p>
      </div>

      <div className="py-2 text-[11px] space-y-1 border-b border-dashed border-black">
        <div className="flex justify-between gap-2">
          <span>วันที่/เวลา:</span>
          <span className="font-mono-num text-right">
            {dateText} {timeText}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span>ช่องทาง:</span>
          <span className="text-right">{transaction.channel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>ผู้โอน:</span>
          <span className="text-right">{transaction.senderName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>อ้างอิงธนาคาร:</span>
          <span className="font-mono-num text-right break-all">{transaction.bankRef}</span>
        </div>
        {transaction.referenceCode && (
          <div className="flex justify-between gap-2">
            <span>รหัสรายการ:</span>
            <span className="font-mono-num text-right">{transaction.referenceCode}</span>
          </div>
        )}
      </div>

      <div className="pt-2 text-center text-[10px]">
        <p>{isLiveVerified ? 'ขอบคุณที่ใช้บริการ' : 'เอกสารทดสอบระบบเครื่องพิมพ์เท่านั้น'}</p>
      </div>
    </div>
  );
};
