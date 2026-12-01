import { useCallback, useState } from 'react';
import type { MerchantSettings } from '../types/payment';

const STORAGE_KEY = 'bird_rider_pay_settings_v1';

const DEFAULT_SETTINGS: MerchantSettings = {
  promptPayId: '',
  merchantName: 'BIRD RIDER PAY',
  soundEnabled: true,
  speechEnabled: true,
  lastAmount: 50,
  autoPrintReceipt: false,
  autoPrintSandbox: false,
  receiptPaperWidth: '58mm',
};

function readSettings(): MerchantSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<MerchantSettings>;
    return {
      promptPayId: typeof parsed.promptPayId === 'string' ? parsed.promptPayId : '',
      merchantName:
        typeof parsed.merchantName === 'string' && parsed.merchantName.trim()
          ? parsed.merchantName
          : DEFAULT_SETTINGS.merchantName,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      speechEnabled: typeof parsed.speechEnabled === 'boolean' ? parsed.speechEnabled : true,
      lastAmount:
        typeof parsed.lastAmount === 'number' && parsed.lastAmount > 0 ? parsed.lastAmount : 50,
      autoPrintReceipt:
        typeof parsed.autoPrintReceipt === 'boolean' ? parsed.autoPrintReceipt : false,
      autoPrintSandbox:
        typeof parsed.autoPrintSandbox === 'boolean' ? parsed.autoPrintSandbox : false,
      receiptPaperWidth: parsed.receiptPaperWidth === '80mm' ? '80mm' : '58mm',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<MerchantSettings>(() => readSettings());

  const updateSettings = useCallback((patch: Partial<MerchantSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  return { settings, updateSettings };
}
