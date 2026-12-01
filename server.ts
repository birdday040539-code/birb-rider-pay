import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import type { Archiver } from 'archiver';

type PaymentMode = 'live' | 'sandbox';

interface PaymentTransaction {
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

interface LedgerData {
  live: PaymentTransaction[];
  sandbox: PaymentTransaction[];
}

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, '.data');
const LEDGER_FILE = path.join(DATA_DIR, 'ledger.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadLedger(): LedgerData {
  ensureDataDir();
  if (!fs.existsSync(LEDGER_FILE)) {
    return { live: [], sandbox: [] };
  }
  try {
    const raw = fs.readFileSync(LEDGER_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LedgerData>;
    return {
      live: Array.isArray(parsed.live) ? parsed.live : [],
      sandbox: Array.isArray(parsed.sandbox) ? parsed.sandbox : [],
    };
  } catch {
    return { live: [], sandbox: [] };
  }
}

function saveLedger(data: LedgerData): void {
  ensureDataDir();
  const tmpFile = `${LEDGER_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, LEDGER_FILE);
}

const ledger: LedgerData = loadLedger();
const liveBankRefs = new Set<string>(ledger.live.map((tx) => tx.bankRef));
const sandboxBankRefs = new Set<string>(ledger.sandbox.map((tx) => tx.bankRef));

const sseClients = new Set<Response>();

function broadcastSse(event: string, payload: unknown): void {
  const chunk = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(chunk);
    } catch {
      sseClients.delete(client);
    }
  }
}

function getEnvironment(): 'sandbox' | 'production' {
  return process.env.PAYMENT_ENVIRONMENT === 'production' ? 'production' : 'sandbox';
}

function maskMerchantId(id: string | undefined): string | null {
  const trimmed = (id || '').trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) return '****';
  return `${trimmed.slice(0, 3)}***${trimmed.slice(-3)}`;
}

function verifyHmacSignature(rawBody: Buffer, signatureHeader: string, secret: string): boolean {
  const normalizedSig = signatureHeader.replace(/^sha256=/i, '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(normalizedSig)) {
    return false;
  }
  const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const providedBuf = Buffer.from(normalizedSig.toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  if (process.env.NODE_ENV === 'production' && process.env.FORCE_HTTPS_REDIRECT === 'true') {
    app.use((req: Request, res: Response, next: NextFunction) => {
      const proto = req.headers['x-forwarded-proto'];
      const host = req.headers.host || '';
      const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
      if (!isLocal && proto === 'http') {
        res.redirect(301, `https://${host}${req.originalUrl}`);
        return;
      }
      next();
    });
  }

  app.use(
    express.json({
      limit: '256kb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf;
      },
    })
  );

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'BIRD RIDER PAY 0.2',
      environment: getEnvironment(),
      timestamp: new Date().toISOString(),
    });
  });

  // PWA & HTTPS readiness check (non-secret)
  app.get('/api/pwa-status', (req: Request, res: Response) => {
    const proto = (req.headers['x-forwarded-proto'] as string | undefined) || req.protocol;
    const isHttps = req.secure || proto === 'https';
    const pkg = (process.env.ANDROID_PACKAGE_NAME || '').trim();
    const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINT || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    res.json({
      ok: true,
      https: isHttps,
      protocol: proto,
      manifest: '/manifest.json',
      serviceWorker: process.env.NODE_ENV === 'production' ? '/sw.js' : '/dev-sw.js?dev-sw',
      assetLinksConfigured: Boolean(pkg && fingerprints.length > 0),
    });
  });

  // Digital Asset Links for PWABuilder Android APK (Trusted Web Activity)
  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const packageName = (process.env.ANDROID_PACKAGE_NAME || '').trim();
    const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINT || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');

    if (!packageName || fingerprints.length === 0) {
      res.json([]);
      return;
    }

    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
  });

  // Safe non-secret integration readiness status
  app.get('/api/integration/status', (_req: Request, res: Response) => {
    const kbankConfigured = Boolean(
      process.env.KBANK_MERCHANT_ID?.trim() &&
        process.env.KBANK_CONSUMER_ID?.trim() &&
        process.env.KBANK_CONSUMER_SECRET?.trim()
    );
    const webhookSecretConfigured = Boolean(process.env.KBANK_WEBHOOK_SECRET?.trim());
    res.json({
      provider: process.env.PAYMENT_GATEWAY_PROVIDER || 'kbank',
      environment: getEnvironment(),
      kbankConfigured,
      webhookSecretConfigured,
      merchantIdMasked: maskMerchantId(process.env.KBANK_MERCHANT_ID),
      webhookEndpoint: '/api/webhooks/kbank',
    });
  });

  // Fetch separated live and sandbox ledgers
  app.get('/api/transactions', (_req: Request, res: Response) => {
    res.json({
      live: ledger.live.slice(0, 100),
      sandbox: ledger.sandbox.slice(0, 100),
    });
  });

  // Real-time Server-Sent Events stream
  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, time: new Date().toISOString() })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  /**
   * Real KBank / Authorized Payment Gateway Webhook Endpoint
   * Requires KBANK_WEBHOOK_SECRET in server environment and valid HMAC-SHA256 signature.
   */
  app.post('/api/webhooks/kbank', (req: RawBodyRequest, res: Response) => {
    const secret = process.env.KBANK_WEBHOOK_SECRET?.trim();
    if (!secret) {
      res.status(503).json({
        ok: false,
        error: 'ยังไม่ได้ตั้งค่า KBANK_WEBHOOK_SECRET บนเซิร์ฟเวอร์ ไม่สามารถยืนยันรายการจริงได้',
      });
      return;
    }

    const sigHeader =
      (req.headers['x-kbank-signature'] as string | undefined) ||
      (req.headers['x-webhook-signature'] as string | undefined) ||
      '';

    if (!req.rawBody || !sigHeader || !verifyHmacSignature(req.rawBody, sigHeader, secret)) {
      res.status(401).json({
        ok: false,
        error: 'ลายเซ็น Webhook ไม่ถูกต้องหรือไม่มีสิทธิ์เข้าถึง',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'รูปแบบข้อมูล Webhook ไม่ถูกต้อง' });
      return;
    }

    const bankRefRaw = body.transactionId ?? body.bankRef ?? body.txnId;
    const bankRef = typeof bankRefRaw === 'string' ? bankRefRaw.trim() : '';
    const amountNum = Number(body.amount);
    const currency = typeof body.currency === 'string' ? body.currency.toUpperCase() : 'THB';

    if (!bankRef || !Number.isFinite(amountNum) || amountNum <= 0 || currency !== 'THB') {
      res.status(400).json({
        ok: false,
        error: 'ข้อมูลรายการไม่ครบถ้วน (ต้องระบุ transactionId, amount > 0 และ currency = THB)',
      });
      return;
    }

    // Strict server-side deduplication
    if (liveBankRefs.has(bankRef)) {
      res.status(200).json({
        ok: true,
        deduplicated: true,
        bankRef,
        message: 'รายการนี้ถูกบันทึกและแจ้งเตือนไปแล้ว (ป้องกันการแจ้งเตือนซ้ำ)',
      });
      return;
    }

    const paidAtRaw = typeof body.paidAt === 'string' ? body.paidAt : new Date().toISOString();
    const paidDate = Number.isNaN(Date.parse(paidAtRaw)) ? new Date().toISOString() : new Date(paidAtRaw).toISOString();

    const tx: PaymentTransaction = {
      id: crypto.randomUUID(),
      bankRef,
      amount: Math.round(amountNum * 100) / 100,
      currency: 'THB',
      paidAt: paidDate,
      receivedAt: new Date().toISOString(),
      senderName: typeof body.senderName === 'string' && body.senderName.trim() ? body.senderName.trim() : 'ผู้โอนผ่านพร้อมเพย์',
      channel: typeof body.channel === 'string' && body.channel.trim() ? body.channel.trim() : 'KBank PromptPay',
      referenceCode: typeof body.referenceCode === 'string' ? body.referenceCode.trim() : undefined,
      mode: 'live',
      verified: true,
      proofSource: 'KBANK_WEBHOOK_HMAC',
    };

    liveBankRefs.add(bankRef);
    ledger.live.unshift(tx);
    if (ledger.live.length > 500) {
      ledger.live = ledger.live.slice(0, 500);
    }
    saveLedger(ledger);

    broadcastSse('verified_payment', tx);

    res.status(201).json({
      ok: true,
      deduplicated: false,
      transaction: tx,
    });
  });

  /**
   * Sandbox Test Endpoint (Strictly isolated from live payments & disabled in production)
   */
  app.post('/api/sandbox/simulate-webhook', (req: Request, res: Response) => {
    if (getEnvironment() === 'production') {
      res.status(403).json({
        ok: false,
        error: 'ปิดใช้งานโหมดทดสอบ Sandbox เมื่ออยู่ในสภาพแวดล้อม Production',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const amountNum = Number(body.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 100000) {
      res.status(400).json({
        ok: false,
        error: 'กรุณาระบุยอดเงินทดสอบระหว่าง 1 - 100,000 บาท',
      });
      return;
    }

    const customRef = typeof body.bankRef === 'string' ? body.bankRef.trim() : '';
    const bankRef = customRef || `SBX-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    if (sandboxBankRefs.has(bankRef)) {
      res.status(200).json({
        ok: true,
        deduplicated: true,
        bankRef,
        message: 'ตรวจพบเลขอ้างอิงซ้ำในโหมดทดสอบ ระบบป้องกันการแจ้งเตือนซ้ำทำงานถูกต้อง',
      });
      return;
    }

    const tx: PaymentTransaction = {
      id: crypto.randomUUID(),
      bankRef,
      amount: Math.round(amountNum * 100) / 100,
      currency: 'THB',
      paidAt: new Date().toISOString(),
      receivedAt: new Date().toISOString(),
      senderName:
        typeof body.senderName === 'string' && body.senderName.trim()
          ? body.senderName.trim()
          : 'บัญชีทดสอบ Sandbox',
      channel: 'KBank Sandbox Simulator',
      referenceCode: typeof body.referenceCode === 'string' ? body.referenceCode.trim() : undefined,
      mode: 'sandbox',
      verified: false,
      proofSource: 'SANDBOX_TEST',
    };

    sandboxBankRefs.add(bankRef);
    ledger.sandbox.unshift(tx);
    if (ledger.sandbox.length > 100) {
      ledger.sandbox = ledger.sandbox.slice(0, 100);
    }
    saveLedger(ledger);

    broadcastSse('verified_payment', tx);

    res.status(201).json({
      ok: true,
      deduplicated: false,
      transaction: tx,
    });
  });

  app.delete('/api/sandbox/clear', (_req: Request, res: Response) => {
    if (getEnvironment() === 'production') {
      res.status(403).json({ ok: false, error: 'ไม่สามารถล้างข้อมูล Sandbox ในโหมด Production ได้' });
      return;
    }
    ledger.sandbox = [];
    sandboxBankRefs.clear();
    saveLedger(ledger);
    res.json({ ok: true });
  });

  // Stream a clean deploy-ready ZIP archive excluding secrets, node_modules, .data, and dist
  app.get('/api/download-deploy-zip', async (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="bird-rider-pay-0.2-deploy.zip"');

    const { ZipArchive } = (await import('archiver')) as unknown as {
      ZipArchive: new (options?: { zlib?: { level?: number } }) => Archiver;
    };
    const archive = new ZipArchive({ zlib: { level: 9 } });
    archive.on('error', (err: Error) => {
      if (!res.headersSent) {
        res.status(500).json({ ok: false, error: err.message });
      }
    });
    archive.pipe(res);

    const safeFiles = [
      '.env.example',
      '.gitignore',
      'README-TH.md',
      'index.html',
      'metadata.json',
      'package.json',
      'server.ts',
      'tsconfig.json',
      'vite.config.ts',
    ];
    for (const relFile of safeFiles) {
      const absFile = path.join(ROOT_DIR, relFile);
      if (fs.existsSync(absFile)) {
        archive.file(absFile, { name: relFile });
      }
    }

    const safeDirs = ['public', 'scripts', 'src'];
    for (const relDir of safeDirs) {
      const absDir = path.join(ROOT_DIR, relDir);
      if (fs.existsSync(absDir)) {
        archive.directory(absDir, relDir);
      }
    }

    void archive.finalize();
  });

  // Error handler for API routes
  app.use('/api', (err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API Error:', err);
    res.status(500).json({ ok: false, error: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' });
  });

  const httpServer = http.createServer(app);

  // Mount Vite middleware in dev, or serve static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('manifest.json')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          } else if (filePath.endsWith('sw.js')) {
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/.well-known/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/manifest.json', (_req: Request, res: Response) => {
        const builtManifest = path.join(ROOT_DIR, 'dist', 'manifest.json');
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        if (fs.existsSync(builtManifest)) {
          res.sendFile(builtManifest);
          return;
        }
        res.json({
          id: '/',
          name: 'BIRD RIDER PAY 0.2',
          short_name: 'BIRD PAY',
          description:
            'ระบบรับชำระเงิน PromptPay QR และแจ้งเตือนเงินเข้าจากธนาคารแบบเรียลไทม์สำหรับ Android',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#07090B',
          theme_color: '#07090B',
          lang: 'th',
          orientation: 'portrait',
          icons: [
            { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        });
      });

      app.get('/sw.js', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.send(
          `self.addEventListener('install', () => self.skipWaiting());\nself.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));\nself.addEventListener('fetch', () => {});\n`
        );
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BIRD RIDER PAY 0.2 listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
