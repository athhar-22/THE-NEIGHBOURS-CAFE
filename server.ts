import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_CHANNELS = new Set([
  'Direct Shop Sales',
  'PickMe',
  'Uber Eats',
  'Direct Online Orders',
  'Other Delivery Platforms',
  'Other Sales',
]);

const VALID_PAYMENT_METHODS = new Set([
  'Cash',
  'Card',
  'Bank Transfer',
  'Platform Settlement',
  'Other',
]);

const VALID_BANKS = new Set([
  'Sampath Bank',
  'Commercial Bank',
  'Amana Bank',
  'Seylan Bank',
  'Other Bank',
  'Cash',
  '',
]);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isSafeAppsScriptUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'script.google.com' || host === 'script.googleusercontent.com';
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timezone: 'Asia/Colombo',
      currency: 'LKR',
      timestamp: new Date().toISOString(),
    });
  });

  // Server-side accounting validation & duplicate-ID check
  app.post('/api/validate/transaction', (req: Request, res: Response) => {
    const body = req.body as {
      type?: string;
      id?: string;
      date?: string;
      amount?: number;
      grossSales?: number;
      discounts?: number;
      refunds?: number;
      commission?: number;
      otherDeductions?: number;
      amountReceived?: number;
      channel?: string;
      paymentMethod?: string;
      bank?: string;
      description?: string;
      existingIds?: string[];
      closedDates?: string[];
      allowClosedDayEdit?: boolean;
    };

    const errors: string[] = [];

    if (!body || typeof body !== 'object') {
      res.status(400).json({ valid: false, errors: ['Invalid request payload.'] });
      return;
    }

    if (!body.date || !DATE_RE.test(body.date)) {
      errors.push('A valid date in YYYY-MM-DD format is required.');
    }

    if (
      body.date &&
      Array.isArray(body.closedDates) &&
      body.closedDates.includes(body.date) &&
      !body.allowClosedDayEdit
    ) {
      errors.push(`Date ${body.date} is closed. Only an authorized Admin can reopen it before editing.`);
    }

    if (body.id && Array.isArray(body.existingIds) && body.existingIds.includes(body.id)) {
      errors.push(`Duplicate transaction ID detected: ${body.id}.`);
    }

    if (body.type === 'platform') {
      const gross = Number(body.grossSales ?? 0);
      const discounts = Number(body.discounts ?? 0);
      const refunds = Number(body.refunds ?? 0);
      const commission = Number(body.commission ?? 0);
      const otherDeductions = Number(body.otherDeductions ?? 0);
      const received = Number(body.amountReceived ?? 0);

      if (!Number.isFinite(gross) || gross <= 0) {
        errors.push('Gross Sales must be a positive number.');
      }
      if ([discounts, refunds, commission, otherDeductions, received].some((n) => !Number.isFinite(n) || n < 0)) {
        errors.push('Discounts, refunds, commissions, deductions, and received amounts cannot be negative.');
      }
      const netSettlement = Number((gross - discounts - refunds - commission - otherDeductions).toFixed(2));
      if (netSettlement < 0) {
        errors.push('Total deductions exceed Gross Sales; Net Settlement cannot be negative.');
      }
      if (received > netSettlement + 0.01) {
        errors.push('Amount Received cannot exceed Net Settlement.');
      }
    } else {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        errors.push('Amount must be greater than zero.');
      }
      if (amount > 100_000_000) {
        errors.push('Amount exceeds single-entry safety threshold (Rs. 100,000,000).');
      }
    }

    if (body.channel && !VALID_CHANNELS.has(body.channel)) {
      errors.push(`Unsupported sales channel: ${body.channel}.`);
    }
    if (body.paymentMethod && !VALID_PAYMENT_METHODS.has(body.paymentMethod)) {
      errors.push(`Unsupported payment method: ${body.paymentMethod}.`);
    }
    if (body.bank !== undefined && !VALID_BANKS.has(body.bank)) {
      errors.push(`Unsupported bank: ${body.bank}.`);
    }

    if (errors.length > 0) {
      res.status(422).json({ valid: false, errors });
      return;
    }

    res.json({ valid: true, errors: [] });
  });

  // Safe proxy for optional Google Apps Script Web App deployment (strict host allowlist)
  app.post('/api/apps-script/proxy', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authorization Bearer token required.' });
      return;
    }

    const { scriptUrl, method, payload } = req.body as {
      scriptUrl?: string;
      method?: string;
      payload?: unknown;
    };

    if (!scriptUrl || typeof scriptUrl !== 'string' || !isSafeAppsScriptUrl(scriptUrl)) {
      res.status(400).json({
        error: 'Only verified HTTPS Google Apps Script Web App URLs (script.google.com) are allowed.',
      });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const targetMethod = method === 'GET' ? 'GET' : 'POST';
      const upstream = await fetch(scriptUrl, {
        method: targetMethod,
        headers:
          targetMethod === 'POST'
            ? { 'Content-Type': 'application/json' }
            : undefined,
        body: targetMethod === 'POST' ? JSON.stringify(payload ?? {}) : undefined,
        redirect: 'follow',
        signal: controller.signal,
      });

      const text = await upstream.text();
      let data: unknown = text;
      try {
        data = JSON.parse(text);
      } catch {
        // leave raw text if Apps Script returned HTML/text error
      }

      res.status(upstream.status).json({
        ok: upstream.ok,
        status: upstream.status,
        data,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Apps Script request failed.';
      res.status(502).json({ ok: false, error: message });
    } finally {
      clearTimeout(timeout);
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THE NEIGHBOURS CAFE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
