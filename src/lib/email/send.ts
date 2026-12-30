import type { Db } from '@/lib/db';
import { getEmailSettings, resolveProvider, type EmailSettings } from './settings';

export interface OutgoingEmail {
  kind: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}

export type Transport = (message: OutgoingEmail, settings: EmailSettings) => Promise<'sent' | 'logged'>;

const TIMEOUT = 10_000;
const sender = (settings: EmailSettings, address: string) => `"${settings.fromName}" <${address}>`;

const defaultTransport: Transport = async (message, settings) => {
  const provider = resolveProvider(settings);
  const { kind: _kind, to, ...content } = message;

  if (provider === 'resend') {
    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error('RESEND_API_KEY is not set');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...content,
        // Resend's test sender only delivers to the owner of the Resend account.
        from: sender(settings, settings.fromEmail || 'onboarding@resend.dev'),
        to: [to],
        reply_to: settings.replyTo || undefined,
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!response.ok) throw new Error(`Resend ${response.status}: ${(await response.text()).slice(0, 300)}`);
    return 'sent';
  }

  if (provider === 'smtp') {
    const pass = process.env.SMTP_PASSWORD;
    if (!pass || !settings.smtpUser) throw new Error('SMTP user or SMTP_PASSWORD is not set');
    const { default: nodemailer } = await import('nodemailer');
    await nodemailer
      .createTransport({
        host: settings.smtpHost,
        port: settings.smtpPort,
        secure: settings.smtpPort === 465,
        requireTLS: true,
        auth: { user: settings.smtpUser, pass },
        connectionTimeout: TIMEOUT,
        socketTimeout: TIMEOUT,
      })
      .sendMail({
        ...content,
        from: sender(settings, settings.fromEmail || settings.smtpUser),
        to,
        replyTo: settings.replyTo || undefined,
      });
    return 'sent';
  }

  // The message text holds the guest's secret link, so it is printed only outside production.
  if (process.env.NODE_ENV !== 'production') console.info(`[email not sent: no provider] to ${to}\n${message.text}`);
  return 'logged';
};

/** Sends one message and records the outcome. Never throws for a delivery failure. */
export async function sendEmail(db: Db, message: OutgoingEmail, transport: Transport = defaultTransport): Promise<boolean> {
  let status: 'sent' | 'logged' | 'failed';
  let error = '';
  try {
    status = await transport(message, getEmailSettings());
  } catch (cause) {
    status = 'failed';
    error = (cause instanceof Error ? cause.message : String(cause)).slice(0, 500);
    console.error(`Email "${message.kind}" failed: ${error}`);
  }
  await db.query('INSERT INTO email_log (kind, recipient, subject, status, error) VALUES ($1, $2, $3, $4, $5)',
    [message.kind, message.to, message.subject, status, error]);
  return status !== 'failed';
}
