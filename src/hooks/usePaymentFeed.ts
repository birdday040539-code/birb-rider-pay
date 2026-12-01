import { useCallback, useEffect, useRef, useState } from 'react';
import type { IntegrationStatus, PaymentTransaction } from '../types/payment';
import { playVerifiedPaymentSound, unlockAudioContext } from '../utils/audio';

const ALERTED_STORAGE_KEY = 'bird_rider_pay_alerted_refs_v1';

function loadAlertedRefs(): Set<string> {
  try {
    const raw = localStorage.getItem(ALERTED_STORAGE_KEY);
    if (!raw) return new Set();
    const list = JSON.parse(raw);
    return Array.isArray(list) ? new Set(list.filter((v): v is string => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function persistAlertedRefs(refs: Set<string>): void {
  try {
    const arr = Array.from(refs).slice(-250);
    localStorage.setItem(ALERTED_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // Ignore storage error
  }
}

export function usePaymentFeed(options: {
  soundEnabled: boolean;
  speechEnabled: boolean;
  onNewPayment?: (tx: PaymentTransaction) => void;
}) {
  const [liveTransactions, setLiveTransactions] = useState<PaymentTransaction[]>([]);
  const [sandboxTransactions, setSandboxTransactions] = useState<PaymentTransaction[]>([]);
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);
  const [soundUnlocked, setSoundUnlocked] = useState(false);
  const [latestAlert, setLatestAlert] = useState<PaymentTransaction | null>(null);
  const [loading, setLoading] = useState(true);

  const alertedRefs = useRef<Set<string>>(loadAlertedRefs());
  const soundOptsRef = useRef(options);
  soundOptsRef.current = options;

  const refreshData = useCallback(async () => {
    try {
      const [txRes, statusRes] = await Promise.all([
        fetch('/api/transactions'),
        fetch('/api/integration/status'),
      ]);
      if (txRes.ok) {
        const txData = (await txRes.json()) as {
          live: PaymentTransaction[];
          sandbox: PaymentTransaction[];
        };
        setLiveTransactions(txData.live || []);
        setSandboxTransactions(txData.sandbox || []);
      }
      if (statusRes.ok) {
        const stData = (await statusRes.json()) as IntegrationStatus;
        setIntegrationStatus(stData);
      }
    } catch {
      // Keep cached UI state when offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();

    const eventSource = new EventSource('/api/events');

    eventSource.addEventListener('connected', () => {
      setStreamConnected(true);
    });

    eventSource.addEventListener('verified_payment', (evt) => {
      try {
        const tx = JSON.parse((evt as MessageEvent).data) as PaymentTransaction;
        if (!tx || !tx.bankRef) return;

        // Update respective isolated ledger
        if (tx.mode === 'live') {
          setLiveTransactions((prev) =>
            prev.some((item) => item.bankRef === tx.bankRef) ? prev : [tx, ...prev]
          );
        } else {
          setSandboxTransactions((prev) =>
            prev.some((item) => item.bankRef === tx.bankRef) ? prev : [tx, ...prev]
          );
        }

        // Client-side deduplication check before playing alert sound
        const dedupeKey = `${tx.mode}:${tx.bankRef}`;
        if (alertedRefs.current.has(dedupeKey)) {
          return;
        }
        alertedRefs.current.add(dedupeKey);
        persistAlertedRefs(alertedRefs.current);

        setLatestAlert(tx);

        if (soundOptsRef.current.soundEnabled) {
          void playVerifiedPaymentSound(tx.amount, {
            speak: soundOptsRef.current.speechEnabled,
            isSandbox: tx.mode === 'sandbox',
          });
        }

        soundOptsRef.current.onNewPayment?.(tx);
      } catch {
        // Ignore malformed event
      }
    });

    eventSource.onerror = () => {
      setStreamConnected(false);
    };

    return () => {
      eventSource.close();
      setStreamConnected(false);
    };
  }, [refreshData]);

  const enableSound = useCallback(async () => {
    const ok = await unlockAudioContext();
    setSoundUnlocked(ok);
    return ok;
  }, []);

  const dismissAlert = useCallback(() => {
    setLatestAlert(null);
  }, []);

  return {
    liveTransactions,
    sandboxTransactions,
    integrationStatus,
    streamConnected,
    soundUnlocked,
    latestAlert,
    loading,
    enableSound,
    dismissAlert,
    refreshData,
  };
}
