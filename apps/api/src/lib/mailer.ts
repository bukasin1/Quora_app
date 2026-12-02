import nodemailer from 'nodemailer';
import { config, isProduction } from '../config';
import { logger } from './logger';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  link?: string;
}

const outbox: (Mail & { sentAt: string })[] = [];
const transport =
  config.MAIL_TRANSPORT === 'smtp' && config.SMTP_URL
    ? nodemailer.createTransport(config.SMTP_URL)
    : null;

export async function sendMail(mail: Mail) {
  if (transport) {
    await transport.sendMail({
      from: config.MAIL_FROM,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
    });
    return;
  }
  if (config.MAIL_TRANSPORT === 'memory') {
    outbox.unshift({ ...mail, sentAt: new Date().toISOString() });
    outbox.length = Math.min(outbox.length, 50);
  }
  // Links carry live single-use tokens, so production logs never include them.
  logger.info(
    { to: mail.to, subject: mail.subject, link: isProduction ? undefined : mail.link },
    'email (not sent)',
  );
}

/** Only populated when MAIL_TRANSPORT=memory (local development, tests, demos). */
export const readOutbox = (to?: string) => (to ? outbox.filter((m) => m.to === to) : outbox);
