import nodemailer from 'nodemailer';
import logger from '../utils/logger.js';

let transporter = null;

/**
 * Initialize or get cached Nodemailer transporter
 */
function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.EMAIL_PORT || '587', 10);
  const secure = process.env.EMAIL_SECURE === 'true' || port === 465;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS || process.env.EMAIL_PASSWORD;

  if (user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass }
    });
    logger.info(`[EmailService] SMTP transporter configured for ${user} on ${host}:${port}`);
  }

  return transporter;
}

/**
 * Send 6-Digit Email Verification Security Code
 * @param {string} toEmail Recipient email address
 * @param {string} code 6-digit OTP code
 * @param {string} [recipientName] Name of the volunteer
 */
export async function sendVerificationEmail(toEmail, code, recipientName = 'Volunteer') {
  const fromAddress = process.env.EMAIL_FROM || `"JanaSeva Community" <${process.env.EMAIL_USER || 'no-reply@janaseva.org'}>`;

  // Always log clearly to console for instant terminal accessibility and debugging
  console.log('\n================================================================');
  console.log('📧  [JANASEVA EMAIL VERIFICATION CODE DISPATCH]');
  console.log(`To:          ${toEmail}`);
  console.log(`Volunteer:   ${recipientName}`);
  console.log(`OTP Code:    ${code}`);
  console.log(`Validity:    15 Minutes`);
  console.log('================================================================\n');

  const mailOptions = {
    from: fromAddress,
    to: toEmail,
    subject: `Your JanaSeva Verification Code: ${code}`,
    text: `Hello ${recipientName},\n\nYour 6-digit JanaSeva account verification code is: ${code}\n\nThis code will expire in 15 minutes. For your security, do not share this code with anyone.\n\nThank you for joining JanaSeva Community Resource Redistribution Platform.`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px; }
          .card { max-width: 500px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #E2E8F0; padding: 36px 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03); }
          .header { text-align: center; margin-bottom: 24px; }
          .logo { font-size: 24px; font-weight: 800; color: #214B3D; letter-spacing: -0.02em; }
          .subtitle { font-size: 13px; color: #64748B; margin-top: 4px; }
          .greeting { font-size: 16px; color: #1E293B; font-weight: 600; margin-bottom: 12px; }
          .body-text { font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 24px; }
          .code-box { background-color: #F0FDF4; border: 2px dashed #86EFAC; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0; }
          .code { font-size: 38px; font-weight: 800; color: #15803D; letter-spacing: 8px; font-family: 'Courier New', Courier, monospace; margin: 0; }
          .expiry { font-size: 12px; color: #15803D; margin-top: 6px; font-weight: 600; }
          .footer { font-size: 12px; color: #94A3B8; text-align: center; border-top: 1px solid #E2E8F0; padding-top: 20px; margin-top: 24px; line-height: 1.5; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <div class="logo">🌿 JanaSeva</div>
            <div class="subtitle">Community Resource Redistribution Platform</div>
          </div>
          <div class="greeting">Hello ${recipientName},</div>
          <div class="body-text">
            Thank you for registering on JanaSeva. Please use the 6-digit security code below to verify your email address and activate your volunteer portal account.
          </div>
          <div class="code-box">
            <div class="code">${code}</div>
            <div class="expiry">Valid for 15 minutes • Do not share with anyone</div>
          </div>
          <div class="body-text" style="font-size: 13px; color: #64748B;">
            If you did not request this verification code, you can safely ignore this email.
          </div>
          <div class="footer">
            © ${new Date().getFullYear()} JanaSeva Platform • Autonomous Decentralized Community Redistribution
          </div>
        </div>
      </body>
      </html>
    `
  };

  const client = getTransporter();
  if (client) {
    try {
      const info = await client.sendMail(mailOptions);
      logger.info(`[EmailService] Verification email sent to ${toEmail}. MessageId: ${info.messageId}`);
      return { success: true, messageId: info.messageId, provider: 'smtp' };
    } catch (err) {
      logger.error(`[EmailService] SMTP send error to ${toEmail}: ${err.message}`);
      // Return success with terminal fallback so workflow never blocks user registration
      return { success: true, messageId: 'terminal_fallback', error: err.message };
    }
  } else {
    logger.info(`[EmailService] No SMTP keys set yet; verification code logged to terminal for ${toEmail}.`);
    return { success: true, messageId: 'console_logged' };
  }
}

export default {
  sendVerificationEmail
};
