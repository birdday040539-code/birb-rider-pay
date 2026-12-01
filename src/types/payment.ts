export type PaymentMode = 'live' | 'sandbox';

export interface PaymentTransaction {
  id: string;
  bankRef: string;
  amount: number;
  currency: 'THB';
  paidAt: string;
  receivedAt: string;
  senderName: string;
  channel: string;
  referenceCode?: string;
  mode: PaymentMode;
  verified: boolean;
  proofSource: 'KBANK_WEBHOOK_HMAC' | 'SANDBOX_TEST';
}

export interface IntegrationStatus {
  provider: string;
  environment: 'sandbox' | 'production';
  kbankConfigured: boolean;
  webhookSecretConfigured: boolean;
  merchantIdMasked: string | null;
  webhookEndpoint: string;
}

export interface MerchantSettings {
  promptPayId: string;
  merchantName: string;
  soundEnabled: boolean;
  speechEnabled: boolean;
  lastAmount: number;
  autoPrintReceipt: boolean;
  autoPrintSandbox: boolean;
  receiptPaperWidth: '58mm' | '80mm';
}

export interface YouTubeSavedVideo {
  id: string;
  url: string;
  title: string;
  addedAt: string;
}
