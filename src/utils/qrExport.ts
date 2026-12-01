import QRCode from 'qrcode';
import { maskPromptPayId } from './promptpay';

export interface QrReceiptOptions {
  payload: string;
  amount: number;
  merchantName: string;
  promptPayId: string;
  referenceCode: string;
}

export async function renderBrandedQrBlob(opts: QrReceiptOptions): Promise<Blob> {
  const width = 900;
  const height = 1140;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ไม่สามารถสร้างรูปภาพ QR ได้');

  // Obsidian background
  ctx.fillStyle = '#07090B';
  ctx.fillRect(0, 0, width, height);

  // Subtle gold frame
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Header
  ctx.fillStyle = '#D4AF37';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BIRD RIDER PAY 0.2', width / 2, 102);

  ctx.fillStyle = '#10B981';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('สแกนจ่ายผ่านพร้อมเพย์ (PromptPay)', width / 2, 146);

  // White QR card
  const qrBoxSize = 560;
  const qrX = (width - qrBoxSize) / 2;
  const qrY = 190;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 28);
  ctx.fill();

  const qrDataUrl = await QRCode.toDataURL(opts.payload, {
    width: 500,
    margin: 2,
    color: { dark: '#07090B', light: '#FFFFFF' },
    errorCorrectionLevel: 'M',
  });

  const qrImg = new Image();
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error('โหลดรูปภาพ QR ไม่สำเร็จ'));
    qrImg.src = qrDataUrl;
  });

  ctx.drawImage(qrImg, qrX + 30, qrY + 30, 500, 500);

  // Amount display
  ctx.fillStyle = '#94A3B8';
  ctx.font = '26px sans-serif';
  ctx.fillText('ยอดชำระเงิน', width / 2, 825);

  ctx.fillStyle = '#10B981';
  ctx.font = 'bold 74px sans-serif';
  ctx.fillText(`฿${opts.amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, width / 2, 905);

  // Merchant & reference details
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(opts.merchantName || 'BIRD RIDER PAY', width / 2, 975);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '24px monospace';
  ctx.fillText(`พร้อมเพย์: ${maskPromptPayId(opts.promptPayId)}`, width / 2, 1020);

  ctx.fillStyle = '#64748B';
  ctx.font = '22px monospace';
  ctx.fillText(`อ้างอิง: ${opts.referenceCode}`, width / 2, 1062);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('สร้างไฟล์ PNG ไม่สำเร็จ'));
    }, 'image/png');
  });
}
