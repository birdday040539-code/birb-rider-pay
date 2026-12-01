/**
 * EMVCo QR Code Payload Generator for Thai PromptPay
 * Follows Bank of Thailand Thai QR Payment Standard (Tag 29, AID A000000677010111)
 */

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(tag: string, value: string): string {
  const length = value.length.toString().padStart(2, '0');
  return `${tag}${length}${value}`;
}

export type PromptPayTargetType = 'mobile' | 'national_id' | 'ewallet';

export interface PromptPayValidation {
  valid: boolean;
  sanitized: string;
  type: PromptPayTargetType | null;
  error?: string;
}

export function validatePromptPayId(raw: string): PromptPayValidation {
  const digits = raw.replace(/[^0-9]/g, '');

  if (!digits) {
    return {
      valid: false,
      sanitized: '',
      type: null,
      error: 'กรุณากรอกเบอร์โทรศัพท์ เลขบัตรประชาชน หรือ e-Wallet ID',
    };
  }

  // Thai Mobile: 10 digits starting with 0 (e.g. 0812345678) or 11-12 starting with 66
  if (/^0[0-9]{9}$/.test(digits)) {
    return { valid: true, sanitized: digits, type: 'mobile' };
  }
  if (/^66[0-9]{9}$/.test(digits)) {
    return { valid: true, sanitized: `0${digits.slice(2)}`, type: 'mobile' };
  }

  // Thai National ID / Tax ID: 13 digits
  if (/^[0-9]{13}$/.test(digits)) {
    return { valid: true, sanitized: digits, type: 'national_id' };
  }

  // e-Wallet ID: 15 digits
  if (/^[0-9]{15}$/.test(digits)) {
    return { valid: true, sanitized: digits, type: 'ewallet' };
  }

  return {
    valid: false,
    sanitized: digits,
    type: null,
    error: 'รูปแบบไม่ถูกต้อง: ต้องเป็นเบอร์มือถือ 10 หลัก, เลขบัตร 13 หลัก หรือ e-Wallet 15 หลัก',
  };
}

export function formatPromptPayAccount(raw: string): { subTag: string; formatted: string } {
  const check = validatePromptPayId(raw);
  if (!check.valid || !check.type) {
    throw new Error(check.error || 'หมายเลขพร้อมเพย์ไม่ถูกต้อง');
  }

  if (check.type === 'mobile') {
    // 0812345678 -> 0066812345678 (13 chars)
    return {
      subTag: '01',
      formatted: `0066${check.sanitized.slice(1)}`,
    };
  }

  if (check.type === 'national_id') {
    return {
      subTag: '02',
      formatted: check.sanitized,
    };
  }

  return {
    subTag: '03',
    formatted: check.sanitized,
  };
}

export function generatePromptPayPayload(promptPayId: string, amount?: number): string {
  const { subTag, formatted } = formatPromptPayAccount(promptPayId);

  const hasAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
  const initiationMethod = hasAmount ? '12' : '11';

  // Tag 29: Merchant Account Information (PromptPay AID)
  const aid = tlv('00', 'A000000677010111');
  const account = tlv(subTag, formatted);
  const merchantInfo = tlv('29', `${aid}${account}`);

  const segments = [
    tlv('00', '01'), // Payload Format Indicator
    tlv('01', initiationMethod), // Point of Initiation Method
    merchantInfo,
    tlv('53', '764'), // Transaction Currency: THB (ISO 4217)
  ];

  if (hasAmount) {
    segments.push(tlv('54', amount.toFixed(2)));
  }

  segments.push(tlv('58', 'TH')); // Country Code

  const payloadWithoutCrc = `${segments.join('')}6304`;
  const crc = crc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}

export function maskPromptPayId(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-XXX-${digits.slice(6)}`;
  }
  if (digits.length >= 13) {
    return `${digits.slice(0, 3)}-XXXX-XXXXX-${digits.slice(-2)}`;
  }
  return raw;
}
