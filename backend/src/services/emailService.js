import dns from 'dns';
import nodemailer from 'nodemailer';
import logger from '../utils/logger.js';
import { maskEmail } from './smsService.js';

// Ensure IPv4-first DNS resolution so SMTP connections (Gmail / Ethereal) connect without IPv6 timeout delays
if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

const SINGLE_EMAIL_REGEX = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

let cachedSmtpTransporter = null;
let cachedSmtpSignature = null;
let cachedTestTransporterPromise = null;
let cachedTransportMeta = { provider: null, host: null };

/**
 * Validate and normalize a single recipient email address.
 * Prevents multi-recipient, header-injection, or blank/admin fallback addresses.
 */
export function normalizeSingleEmail(email) {
  if (!email || typeof email !== 'string') {
    return null;
  }
  if (/[\r\n,;<>]/.test(email)) {
    return null;
  }
  const normalized = email.trim().toLowerCase();
  if (!SINGLE_EMAIL_REGEX.test(normalized)) {
    return null;
  }
  return normalized;
}

function buildExplicitSmtpConfig() {
  const explicitHost = process.env.EMAIL_HOST || process.env.SMTP_HOST || '';
  const user = process.env.EMAIL_USER || process.env.SMTP_USER || '';
  const pass =
    process.env.EMAIL_PASS ||
    process.env.EMAIL_PASSWORD ||
    process.env.SMTP_PASS ||
    '';

  if (!explicitHost && !(user && pass)) {
    return null;
  }

  const host = explicitHost || 'smtp.gmail.com';
  const port = parseInt(process.env.EMAIL_PORT || process.env.SMTP_PORT || '587', 10);
  const secure =
    process.env.EMAIL_SECURE === 'true' ||
    process.env.SMTP_SECURE === 'true' ||
    port === 465;

  const isLocalHost = host === '127.0.0.1' || host === 'localhost' || host === '::1';
  if (!isLocalHost && (!user || !pass)) {
    return null;
  }

  const config = { host, port, secure };
  if (user && pass) {
    config.auth = { user, pass };
  } else if (isLocalHost) {
    // Allow unauthenticated local SMTP sinks (e.g., Mailpit / MailHog / dev capture)
    config.tls = { rejectUnauthorized: false };
  }

  return config;
}

async function getTransporter() {
  const explicitConfig = buildExplicitSmtpConfig();

  if (explicitConfig) {
    const signature = JSON.stringify({
      host: explicitConfig.host,
      port: explicitConfig.port,
      secure: explicitConfig.secure,
      user: explicitConfig.auth?.user || ''
    });

    if (!cachedSmtpTransporter || cachedSmtpSignature !== signature) {
      cachedSmtpTransporter = nodemailer.createTransport(explicitConfig);
      cachedSmtpSignature = signature;
      cachedTransportMeta = { provider: 'smtp', host: explicitConfig.host };
      logger.info(
        `[EmailService] Configured SMTP transport on ${explicitConfig.host}:${explicitConfig.port}`
      );
    }

    return {
      transporter: cachedSmtpTransporter,
      provider: 'smtp',
      defaultFrom:
        process.env.EMAIL_FROM ||
        process.env.SMTP_FROM ||
        (explicitConfig.auth?.user
          ? `"JanaSeva Community" <${explicitConfig.auth.user}>`
          : '"JanaSeva Community" <no-reply@janaseva.org>')
    };
  }

  // Deterministic in-memory MIME transport for automated Vitest suites when no SMTP server is set
  if (process.env.NODE_ENV === 'test') {
    const testTransport = nodemailer.createTransport({ jsonTransport: true });
    cachedTransportMeta = { provider: 'json_test', host: 'memory' };
    return {
      transporter: testTransport,
      provider: 'json_test',
      defaultFrom: process.env.EMAIL_FROM || '"JanaSeva Community" <no-reply@janaseva.org>'
    };
  }

  // Production must have explicit SMTP credentials configured; fail closed rather than simulating
  if (process.env.NODE_ENV === 'production') {
    return null;
  }

  // Development fallback: provision a real Ethereal SMTP sandbox mailbox (delivers over TLS SMTP
  // strictly to the specified recipient without ever routing to an admin inbox)
  if (!cachedTestTransporterPromise) {
    cachedTestTransporterPromise = nodemailer
      .createTestAccount()
      .then((account) => {
        const transporter = nodemailer.createTransport({
          host: account.smtp.host,
          port: account.smtp.port,
          secure: account.smtp.secure,
          auth: {
            user: account.user,
            pass: account.pass
          }
        });
        cachedTransportMeta = { provider: 'ethereal', host: account.smtp.host };
        logger.info(`[EmailService] Provisioned Ethereal dev SMTP account on ${account.smtp.host}`);
        return {
          transporter,
          provider: 'ethereal',
          defaultFrom: process.env.EMAIL_FROM || `"JanaSeva Community" <${account.user}>`
        };
      })
      .catch((err) => {
        cachedTestTransporterPromise = null;
        logger.error(`[EmailService] Failed to initialize Ethereal SMTP transport: ${err.message}`);
        return null;
      });
  }

  return cachedTestTransporterPromise;
}

/**
 * Optionally pre-warm the email transport during backend startup in development.
 */
export async function warmupEmailTransport() {
  try {
    await getTransporter();
  } catch (err) {
    logger.warn(`[EmailService] Transport warmup notice: ${err.message}`);
  }
}

export function getEmailTransportInfo() {
  return { ...cachedTransportMeta };
}

const PLACEHOLDER_BREVO_KEYS = new Set([
  'your_brevo_api_key',
  'xkeysib-your-brevo-api-key',
  'placeholder',
  'changeme'
]);

/**
 * Resolve validated Brevo transactional email API configuration from backend env only.
 */
export function getBrevoConfig() {
  const apiKey = String(process.env.BREVO_API_KEY || '').trim();
  const senderEmail = normalizeSingleEmail(process.env.BREVO_SENDER_EMAIL || '');
  const senderName =
    String(process.env.BREVO_SENDER_NAME || 'JanaSeva').replace(/[<>]/g, '').trim() || 'JanaSeva';

  if (!apiKey || PLACEHOLDER_BREVO_KEYS.has(apiKey.toLowerCase()) || !senderEmail) {
    return null;
  }

  return {
    apiKey,
    senderEmail,
    senderName
  };
}

/**
 * Send transactional email via Brevo v3 REST API (`POST https://api.brevo.com/v3/smtp/email`).
 * Credentials are read exclusively from backend environment variables and never logged.
 */
async function sendViaBrevo({ to, recipientName, subject, text, html, brevoConfig }) {
  const safeName = String(recipientName || 'Volunteer').replace(/[<>]/g, '').trim() || 'Volunteer';

  const payload = {
    sender: {
      email: brevoConfig.senderEmail,
      name: brevoConfig.senderName
    },
    to: [
      {
        email: to,
        name: safeName
      }
    ],
    subject,
    htmlContent: html,
    textContent: text
  };

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoConfig.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const rawBody = await res.text();
    let parsedBody = null;
    try {
      parsedBody = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      parsedBody = null;
    }

    if (res.ok) {
      cachedTransportMeta = { provider: 'brevo', host: 'api.brevo.com' };
      logger.info(
        `[EmailService] Dispatched email via brevo from ${maskEmail(brevoConfig.senderEmail)} to ${maskEmail(to)} (messageId: ${parsedBody?.messageId || 'n/a'})`
      );
      return {
        success: true,
        provider: 'brevo',
        messageId: parsedBody?.messageId || null,
        sender: brevoConfig.senderEmail,
        recipient: to
      };
    }

    const apiErrorMsg = parsedBody?.message || parsedBody?.code || `Brevo HTTP ${res.status}`;
    logger.warn(`[EmailService] Brevo API returned status ${res.status} for ${maskEmail(to)}: ${apiErrorMsg}`);
    return {
      success: false,
      provider: 'brevo',
      status: res.status,
      error: `Brevo delivery error: ${apiErrorMsg}`
    };
  } catch (err) {
    logger.error(`[EmailService] Brevo network error for ${maskEmail(to)}: ${err.message}`);
    return {
      success: false,
      provider: 'brevo',
      error: `Brevo network error: ${err.message}`
    };
  }
}

/**
 * Generic recipient-strict email dispatcher used across verification, recovery, and notifications.
 * Uses Brevo Transactional Email API when configured, otherwise explicit/dev SMTP fallback.
 * @param {object} options
 * @param {string} options.to Exact recipient email address
 * @param {string} options.subject Email subject line
 * @param {string} options.text Plain-text email body
 * @param {string} [options.html] HTML email body
 * @param {string} [options.recipientName] Optional recipient display name
 */
export async function sendEmail({ to, subject, text, html, recipientName }) {
  const recipient = normalizeSingleEmail(to);
  if (!recipient) {
    logger.warn('[EmailService] Rejected email dispatch due to invalid or missing recipient address.');
    return { success: false, error: 'A valid single recipient email address is required.' };
  }

  const brevoConfig = process.env.NODE_ENV !== 'test' ? getBrevoConfig() : null;
  if (brevoConfig) {
    const brevoRes = await sendViaBrevo({
      to: recipient,
      recipientName,
      subject,
      text,
      html,
      brevoConfig
    });
    if (brevoRes.success) {
      return brevoRes;
    }
    const explicitSmtp = buildExplicitSmtpConfig();
    if (!explicitSmtp) {
      return brevoRes;
    }
    logger.warn('[EmailService] Falling back to configured SMTP transport after Brevo error.');
  }

  const transportCtx = await getTransporter();
  if (!transportCtx || !transportCtx.transporter) {
    logger.error('[EmailService] Email transport is unavailable.');
    return { success: false, error: 'SMTP email service is not configured.' };
  }

  const fromAddress = process.env.EMAIL_FROM || transportCtx.defaultFrom;

  try {
    const info = await transportCtx.transporter.sendMail({
      from: fromAddress,
      to: recipient,
      envelope: {
        from: fromAddress,
        to: [recipient]
      },
      subject,
      text,
      html
    });

    const acceptedRecipients = Array.isArray(info.accepted)
      ? info.accepted.map((addr) => String(addr).toLowerCase())
      : [recipient];

    logger.info(
      `[EmailService] Dispatched email via ${transportCtx.provider} to ${maskEmail(recipient)} (messageId: ${info.messageId || 'n/a'})`
    );

    return {
      success: true,
      provider: transportCtx.provider,
      messageId: info.messageId,
      recipient,
      accepted: acceptedRecipients
    };
  } catch (err) {
    logger.error(`[EmailService] SMTP delivery failed for ${maskEmail(recipient)}: ${err.message}`);
    return {
      success: false,
      provider: transportCtx.provider,
      error: err.message
    };
  }
}

/**
 * Send 6-Digit Email Verification Security Code strictly to the registered user's email address.
 * Never logs the OTP code or falls back to any admin email.
 * @param {string} toEmail Registered user's email address
 * @param {string} code 6-digit OTP code
 * @param {string} [recipientName] Name of the volunteer
 */
export async function sendVerificationEmail(toEmail, code, recipientName = 'Volunteer') {
  const recipient = normalizeSingleEmail(toEmail);
  if (!recipient) {
    return { success: false, error: 'Valid user email address is required for OTP verification.' };
  }
  const adminEmail = normalizeSingleEmail(process.env.ADMIN_EMAIL || 'basavaprabhukudenatti@gmail.com');
  if (adminEmail && recipient === adminEmail) {
    logger.warn('[EmailService] Blocked attempt to send registration OTP to the administrator email account.');
    return { success: false, error: 'Verification OTPs must never be sent to the administrator email account.' };
  }
  if (!code || typeof code !== 'string') {
    return { success: false, error: 'Verification code is required.' };
  }

  const safeName = String(recipientName || 'Volunteer').replace(/[<>]/g, '').trim() || 'Volunteer';
  const appName =
    String(process.env.BREVO_SENDER_NAME || 'JanaSeva').replace(/[<>]/g, '').trim() || 'JanaSeva';

  return sendEmail({
    to: recipient,
    recipientName: safeName,
    subject: 'Verify Your Email Address – OTP Verification',
    text: [
      `Hello ${safeName},`,
      '',
      `Thank you for registering with ${appName}.`,
      '',
      'To complete your registration, please use the following verification code:',
      '',
      code,
      '',
      'This OTP is valid for 5 minutes. Please do not share this code with anyone.',
      '',
      'If you did not initiate this registration, you can ignore this email.',
      '',
      'Thank you,',
      `${appName} Team`
    ].join('\n'),
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F3F6F2; margin: 0; padding: 24px 12px; color: #1E293B; }
          .wrapper { max-width: 540px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #DCE7DE; overflow: hidden; box-shadow: 0 4px 20px rgba(33, 75, 61, 0.06); }
          .header { background-color: #214B3D; padding: 26px 24px; text-align: center; color: #FFFFFF; }
          .logo-badge { display: inline-block; width: 44px; height: 44px; line-height: 44px; border-radius: 12px; background-color: #DCFCE7; color: #166534; font-size: 20px; font-weight: 800; margin-bottom: 10px; }
          .brand { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; margin: 0; color: #FFFFFF; }
          .tagline { font-size: 12px; color: #D1FAE5; margin-top: 4px; }
          .content { padding: 32px 28px; }
          .greeting { font-size: 17px; font-weight: 700; color: #1E293B; margin: 0 0 12px 0; }
          .body-text { font-size: 14px; color: #475569; line-height: 1.65; margin: 0 0 18px 0; }
          .otp-box { background-color: #F0FDF4; border: 2px dashed #4ADE80; border-radius: 14px; padding: 22px 16px; text-align: center; margin: 24px 0; }
          .otp-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #15803D; margin-bottom: 8px; }
          .otp-code { font-size: 36px; font-weight: 800; color: #14532D; letter-spacing: 10px; font-family: 'Courier New', Courier, monospace; margin: 0; }
          .validity { font-size: 13px; color: #166534; margin-top: 10px; font-weight: 600; }
          .warning-box { background-color: #FEFCE8; border: 1px solid #FDE047; border-radius: 10px; padding: 12px 14px; font-size: 13px; color: #854D0E; margin: 0 0 18px 0; }
          .signoff { font-size: 14px; color: #334155; line-height: 1.6; margin: 16px 0 0 0; }
          .footer { background-color: #F8FAF9; border-top: 1px solid #E2E8F0; padding: 16px 24px; text-align: center; font-size: 12px; color: #64748B; }
        </style>
      </head>
      <body>
        <div class="wrapper">
          <div class="header">
            <div class="logo-badge">JS</div>
            <h1 class="brand">${appName}</h1>
            <div class="tagline">Community Resource Redistribution Platform</div>
          </div>
          <div class="content">
            <p class="greeting">Hello ${safeName},</p>
            <p class="body-text">
              Thank you for registering with <strong>${appName}</strong>.
            </p>
            <p class="body-text">
              To complete your account registration for <strong>${recipient}</strong>, please use the following 6-digit verification code:
            </p>
            <div class="otp-box">
              <div class="otp-label">Account Verification OTP</div>
              <div class="otp-code">${code}</div>
              <div class="validity">Valid for 5 minutes</div>
            </div>
            <div class="warning-box">
              <strong>Security Notice:</strong> This OTP is valid for 5 minutes. Please do not share this code with anyone.
            </div>
            <p class="body-text" style="font-size: 13px; color: #64748B;">
              If you did not initiate this registration, you can safely ignore this email.
            </p>
            <p class="signoff">
              Thank you,<br>
              <strong>${appName} Team</strong>
            </p>
          </div>
          <div class="footer">
            &copy; ${new Date().getFullYear()} ${appName}. Sent for email OTP verification.
          </div>
        </div>
      </body>
      </html>
    `
  });
}

/**
 * Send 6-Digit Password Reset Code strictly to the requesting account's email address.
 * Never logs the reset token or falls back to any admin email.
 */
export async function sendPasswordResetEmail(toEmail, resetCode, recipientName = 'Volunteer') {
  const recipient = normalizeSingleEmail(toEmail);
  if (!recipient) {
    return { success: false, error: 'Valid account email address is required.' };
  }
  if (!resetCode || typeof resetCode !== 'string') {
    return { success: false, error: 'Reset token is required.' };
  }

  const safeName = String(recipientName || 'Volunteer').replace(/[<>]/g, '').trim() || 'Volunteer';

  return sendEmail({
    to: recipient,
    recipientName: safeName,
    subject: 'Your JanaSeva Password Reset Code',
    text: `Hello ${safeName},\n\nYour 6-digit JanaSeva password reset code is: ${resetCode}\n\nThis code is valid for 30 minutes. If you did not request a password reset, please ignore this email.`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:24px;border:1px solid #E2E8F0;border-radius:16px;">
        <h2 style="color:#214B3D;margin-top:0;">JanaSeva Password Reset</h2>
        <p>Hello ${safeName},</p>
        <p>Use the 6-digit security code below to reset the password for <strong>${recipient}</strong>:</p>
        <div style="background:#F0FDF4;border:2px dashed #86EFAC;border-radius:12px;padding:18px;text-align:center;margin:20px 0;">
          <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#15803D;font-family:monospace;">${resetCode}</span>
        </div>
        <p style="font-size:13px;color:#64748B;">Valid for 30 minutes. If you did not initiate this request, ignore this email.</p>
      </div>
    `
  });
}

export default {
  normalizeSingleEmail,
  warmupEmailTransport,
  getEmailTransportInfo,
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail
};
