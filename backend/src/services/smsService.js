import logger from '../utils/logger.js';

/**
 * Mask a phone number for user privacy and display
 * e.g., +91 98450 11223 -> +91 ••••• ••223
 */
export const maskPhone = (phone) => {
  if (!phone) return '';
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 10) {
    const last4 = digits.slice(-4);
    const prefix = trimmed.startsWith('+') ? trimmed.slice(0, 3) : '+91';
    return `${prefix} ••••• ••${last4}`;
  }
  return trimmed;
};

/**
 * Mask an email address for privacy and display
 * e.g., user@example.com -> u•••r@example.com
 */
export const maskEmail = (email) => {
  if (!email || !email.includes('@')) return email || '';
  const [user, domain] = email.split('@');
  if (user.length <= 2) return `${user[0]}*@${domain}`;
  return `${user[0]}${'•'.repeat(Math.min(5, user.length - 2))}${user[user.length - 1]}@${domain}`;
};

/**
 * Dispatches a 6-digit OTP verification code to the recipient's mobile phone.
 * Supports:
 *  1. Fast2SMS (Indian carrier SMS gateway)
 *  2. Twilio (Global carrier SMS gateway)
 *  3. 2Factor.in (Indian OTP SMS gateway)
 *  4. Development console dispatcher (fallback when no API key configured)
 */
export const sendVerificationOtp = async (phone, code) => {
  if (!phone) {
    logger.warn('sendVerificationOtp called without phone number');
    return { success: false, reason: 'NO_PHONE' };
  }

  const cleanDigits = phone.replace(/\D/g, '');
  const clean10 = cleanDigits.slice(-10);
  const formattedPhone = phone.startsWith('+') ? phone : `+91${clean10}`;
  const messageText = `[JanaSeva] Your mobile verification code is: ${code}. Valid for 15 minutes. Do not share this code with anyone.`;

  // 1. Check for Fast2SMS (India Bulk & Smart OTP Gateway)
  if (process.env.FAST2SMS_API_KEY) {
    try {
      const otpId = process.env.FAST2SMS_OTP_ID;

      // Method A: Fast2SMS Smart OTP (Recommended modern route)
      if (otpId) {
        const smartRes = await fetch('https://www.fast2sms.com/dev/otp/send', {
          method: 'POST',
          headers: {
            authorization: process.env.FAST2SMS_API_KEY,
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            otp_id: otpId,
            mobile: clean10,
            otp: code,
            otp_expiry: 15
          })
        });

        const smartData = await smartRes.json();
        if (smartData.return) {
          logger.info(`[SMS GATEWAY] Real SMS successfully dispatched via Fast2SMS Smart OTP to ${formattedPhone}`);
          return { success: true, gateway: 'FAST2SMS_SMART_OTP', data: smartData };
        } else {
          logger.warn(`[SMS GATEWAY] Fast2SMS Smart OTP response: ${smartData.message || JSON.stringify(smartData)}`);
        }
      } else {
        // Method B: Fast2SMS Quick SMS Route (route: 'q' - No DLT required)
        const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            authorization: process.env.FAST2SMS_API_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            route: 'q',
            message: `[JanaSeva] Your verification OTP code is: ${code}. Valid for 15 minutes. Do not share.`,
            numbers: clean10
          })
        });

        const data = await response.json();
        if (data.return) {
          logger.info(`[SMS GATEWAY] Real SMS successfully sent via Fast2SMS Quick SMS (route: q) to ${formattedPhone}`);
          return { success: true, gateway: 'FAST2SMS_QUICK', data };
        } else {
          logger.warn(`[SMS GATEWAY] Fast2SMS Quick SMS notice: ${data.message || 'Check Fast2SMS dashboard'}`);
        }
      }
    } catch (err) {
      logger.error(`[SMS GATEWAY] Fast2SMS dispatch failure: ${err.message}`);
    }
  }

  // 2. Check for Twilio (International Gateway)
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ) {
    try {
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;
      const fromNumber = process.env.TWILIO_PHONE_NUMBER;
      const authHeader = 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64');

      const params = new URLSearchParams();
      params.append('To', formattedPhone);
      params.append('From', fromNumber);
      params.append('Body', messageText);

      const twilioRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: params.toString()
        }
      );

      const twilioData = await twilioRes.json();
      if (twilioRes.ok) {
        logger.info(`[SMS GATEWAY] Real SMS successfully sent via Twilio to ${formattedPhone}`);
        return { success: true, gateway: 'TWILIO', data: twilioData };
      } else {
        logger.warn(`[SMS GATEWAY] Twilio error: ${twilioData.message || twilioData.code}`);
      }
    } catch (err) {
      logger.error(`[SMS GATEWAY] Twilio dispatch failure: ${err.message}`);
    }
  }

  // 3. Check for 2Factor.in Gateway
  if (process.env.TWOFACTOR_API_KEY) {
    try {
      const url = `https://2factor.in/v3/${process.env.TWOFACTOR_API_KEY}/SMS/${clean10}/${code}/OTP1`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.Status === 'Success') {
        logger.info(`[SMS GATEWAY] Real SMS successfully sent via 2Factor to ${formattedPhone}`);
        return { success: true, gateway: '2FACTOR', data };
      }
    } catch (err) {
      logger.error(`[SMS GATEWAY] 2Factor dispatch failure: ${err.message}`);
    }
  }

  // 4. Development & Evaluation Dispatcher (Console Stream)
  // Formats and displays the SMS dispatch clearly in the backend logs
  console.log('\n================================================================');
  console.log('📱 [MOBILE SMS GATEWAY DISPATCH]');
  console.log(`To Mobile Phone  : ${formattedPhone}`);
  console.log(`Verification Code: ${code}`);
  console.log(`SMS Content      : ${messageText}`);
  console.log(`Dispatched At    : ${new Date().toISOString()}`);
  console.log('Status           : DISPATCHED');
  console.log('(To enable live carrier delivery, add FAST2SMS_API_KEY in .env)');
  console.log('================================================================\n');

  logger.info(`[SMS DISPATCH SIMULATED] Code ${code} dispatched to mobile ${formattedPhone}`);
  return { success: true, gateway: 'SIMULATOR', phone: formattedPhone };
};

export default {
  sendVerificationOtp,
  maskPhone,
  maskEmail
};
