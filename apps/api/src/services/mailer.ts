import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

/** Sends an email via SMTP, or logs it in development so links can be clicked from the console. */
export async function sendMail(to: string, subject: string, text: string, html?: string): Promise<void> {
  if (!transport) {
    if (!env.isTest) logger.info({ to, subject }, `\n----- EMAIL (dev, not sent) -----\n${text}\n---------------------------------`);
    return;
  }
  try {
    await transport.sendMail({ from: env.MAIL_FROM, to, subject, text, html });
  } catch (err) {
    logger.error({ err, to, subject }, 'Failed to send email');
  }
}

export function emailLayout(title: string, body: string, cta?: { label: string; url: string }): string {
  return `<!doctype html><html><body style="margin:0;background:#07080A;font-family:Inter,Arial,sans-serif;color:#F2F4F7">
  <div style="max-width:520px;margin:0 auto;padding:40px 24px">
    <div style="font-weight:800;font-size:20px;letter-spacing:-.02em">Fit<span style="color:#C8FF3D">Forge</span></div>
    <h1 style="font-size:24px;margin:32px 0 12px">${title}</h1>
    <p style="color:#98A2B3;line-height:1.6;font-size:15px">${body}</p>
    ${cta ? `<a href="${cta.url}" style="display:inline-block;margin-top:20px;background:#C8FF3D;color:#07080A;padding:12px 20px;border-radius:12px;font-weight:700;text-decoration:none">${cta.label}</a>` : ''}
  </div></body></html>`;
}
