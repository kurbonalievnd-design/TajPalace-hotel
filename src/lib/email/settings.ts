// Email is configured on the server, through environment variables (see .env.example).

export interface EmailSettings {
  adminEmail: string;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
}

export const getEmailSettings = (): EmailSettings => ({
  adminEmail: process.env.ADMIN_NOTIFICATION_EMAIL || 'tajpalace2026@gmail.com',
  fromEmail: process.env.EMAIL_FROM || '',
  fromName: 'Taj Palace Hotel & Spa',
  replyTo: process.env.EMAIL_REPLY_TO || '',
  smtpHost: process.env.SMTP_HOST || 'smtp.gmail.com',
  smtpPort: Number(process.env.SMTP_PORT) || 465,
  smtpUser: process.env.SMTP_USER || '',
});

/** 'log' means nothing is configured: messages are recorded but not sent. */
export function resolveProvider(settings: EmailSettings): 'resend' | 'smtp' | 'log' {
  if (process.env.RESEND_API_KEY) return 'resend';
  if (settings.smtpUser && process.env.SMTP_PASSWORD) return 'smtp';
  return 'log';
}
