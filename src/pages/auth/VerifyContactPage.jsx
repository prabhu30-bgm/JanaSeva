import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/authService';
import { Card, Button, Alert } from '@janaseva/ui';
import { ShieldCheck, ArrowRight, RotateCw, Mail, Clock } from 'lucide-react';

const DEFAULT_OTP_VALIDITY_SECONDS = 5 * 60;
const DEFAULT_RESEND_COOLDOWN_SECONDS = 60;

function formatMmSs(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function VerifyContactPage() {
  const { verifyContact, authError, clearAuthError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const initialExpiresAtMs = location.state?.otpExpiresAt
    ? new Date(location.state.otpExpiresAt).getTime()
    : Date.now() + DEFAULT_OTP_VALIDITY_SECONDS * 1000;

  const [email, setEmail] = useState(location.state?.email || '');
  const [emailMasked, setEmailMasked] = useState(
    location.state?.emailMasked ||
    (location.state?.email ? location.state.email.replace(/(.{2})(.*)(?=@)/, '$1••••') : '')
  );
  const [phone, setPhone] = useState(location.state?.phone || '');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState('');
  const [verifySuccess, setVerifySuccess] = useState('');
  const [localError, setLocalError] = useState('');
  const [countdown, setCountdown] = useState(
    Number(location.state?.resendCooldownSeconds) || DEFAULT_RESEND_COOLDOWN_SECONDS
  );
  const [otpExpiresAtMs, setOtpExpiresAtMs] = useState(initialExpiresAtMs);
  const [otpSecondsRemaining, setOtpSecondsRemaining] = useState(() =>
    Math.max(0, Math.ceil((initialExpiresAtMs - Date.now()) / 1000))
  );

  useEffect(() => {
    clearAuthError();
  }, []);

  // Countdown timer for resending OTP
  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  // Live 5-minute OTP expiration countdown timer
  useEffect(() => {
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((otpExpiresAtMs - Date.now()) / 1000));
      setOtpSecondsRemaining(remaining);
    };
    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    return () => clearInterval(interval);
  }, [otpExpiresAtMs]);

  const isOtpExpired = otpSecondsRemaining <= 0;

  const handleVerify = async (e) => {
    e.preventDefault();
    clearAuthError();
    setLocalError('');

    if (isOtpExpired) {
      setLocalError('Verification code has expired after 5 minutes. Please click Resend OTP to receive a new code.');
      return;
    }

    const trimmedCode = code.trim();
    if (!trimmedCode) {
      setLocalError('Please enter the 6-digit verification security code sent to your email.');
      return;
    }

    if (trimmedCode.length !== 6) {
      setLocalError('Verification code must be exactly 6 digits.');
      return;
    }

    try {
      setSubmitting(true);
      setResendStatus('');
      await verifyContact({
        email: email.trim(),
        phone: phone.trim(),
        otp: trimmedCode,
        code: trimmedCode
      });
      setVerifySuccess('Email verified successfully! Your account has been created. Redirecting to dashboard...');
      setTimeout(() => {
        navigate('/dashboard', { replace: true });
      }, 900);
    } catch (err) {
      // Auth error is captured in context
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;

    if (!email.trim() && !phone.trim()) {
      setLocalError('Please enter your email address to request a new verification code.');
      return;
    }

    try {
      setResending(true);
      setResendStatus('');
      setLocalError('');
      clearAuthError();
      const res = await authService.resendVerification({
        email: email.trim(),
        phone: phone.trim()
      });

      if (res?.data?.emailMasked) {
        setEmailMasked(res.data.emailMasked);
      }
      const nextExpiryMs = res?.data?.otpExpiresAt
        ? new Date(res.data.otpExpiresAt).getTime()
        : Date.now() + DEFAULT_OTP_VALIDITY_SECONDS * 1000;
      setOtpExpiresAtMs(nextExpiryMs);
      setOtpSecondsRemaining(Math.max(0, Math.ceil((nextExpiryMs - Date.now()) / 1000)));
      setCode('');
      setResendStatus(res.message || "We've sent a fresh 6-digit verification code to your registered email address.");
      setCountdown(Number(res?.data?.resendCooldownSeconds) || DEFAULT_RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setLocalError(err.response?.data?.error?.message || 'Failed to resend email verification code. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-app, #F8FAFC)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px 16px'
      }}
    >
      <div style={{ maxWidth: '440px', width: '100%' }}>
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              backgroundColor: 'var(--color-primary-soft, #D7E3DA)',
              color: 'var(--color-primary, #214B3D)',
              marginBottom: '14px'
            }}
          >
            <ShieldCheck size={30} />
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text-primary, #0F172A)', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
            Verify Volunteer Email
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--color-text-secondary, #64748B)', margin: 0, lineHeight: 1.5 }}>
            Enter the 6-digit security code sent to your registered email address
          </p>
        </div>

        <Card style={{ padding: '28px 24px', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)', borderRadius: '18px' }}>
          {/* Email Notification Banner */}
          <div
            style={{
              marginBottom: '20px',
              padding: '14px 16px',
              borderRadius: '12px',
              backgroundColor: '#F0FDF4',
              border: '1px solid #BBF7D0',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px'
            }}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#DCFCE7',
                color: '#15803D',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '2px'
              }}
            >
              <Mail size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#166534', marginBottom: '2px' }}>
                Verification Code Sent to Email
              </div>
              <div style={{ fontSize: '12px', color: '#15803D', lineHeight: 1.4 }}>
                We've sent a verification code to your registered email address:
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#14532D', marginTop: '2px', letterSpacing: '0.02em' }}>
                {emailMasked || email || 'your registered email address'}
              </div>
              <div style={{ fontSize: '11px', color: '#166534', marginTop: '4px', opacity: 0.9 }}>
                Please check your inbox (and spam/junk folder).
              </div>
            </div>
          </div>

          {(authError || localError) && (
            <div style={{ marginBottom: '16px' }}>
              <Alert variant="error" message={localError || authError} />
            </div>
          )}

          {verifySuccess && (
            <div style={{ marginBottom: '16px' }}>
              <Alert variant="success" message={verifySuccess} />
            </div>
          )}

          {resendStatus && !verifySuccess && (
            <div style={{ marginBottom: '16px' }}>
              <Alert variant="success" message={resendStatus} />
            </div>
          )}

          <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* If email wasn't provided via route state, allow manual entry */}
            {!location.state?.email && (
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary, #0F172A)', marginBottom: '5px' }}>
                  Registered Email
                </label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }}>
                    <Mail size={16} />
                  </span>
                  <input
                    type="email"
                    className="input"
                    style={{ paddingLeft: '38px', width: '100%', height: '42px', borderRadius: '10px' }}
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (localError) setLocalError('');
                      if (authError) clearAuthError();
                    }}
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text-primary, #0F172A)' }}>
                  6-Digit Email Verification Code
                </label>
                <span
                  data-testid="otp-expiry-timer"
                  style={{
                    fontSize: '12px',
                    color: isOtpExpired ? '#B91C1C' : '#15803D',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    backgroundColor: isOtpExpired ? '#FEF2F2' : '#F0FDF4',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    border: `1px solid ${isOtpExpired ? '#FECACA' : '#BBF7D0'}`
                  }}
                >
                  <Clock size={12} />
                  {isOtpExpired ? 'Expired (00:00)' : `Expires in ${formatMmSs(otpSecondsRemaining)}`}
                </span>
              </div>

              <input
                type="text"
                inputMode="numeric"
                className="input"
                style={{
                  width: '100%',
                  height: '52px',
                  textAlign: 'center',
                  fontSize: '24px',
                  letterSpacing: '10px',
                  fontWeight: 800,
                  fontFamily: 'monospace',
                  borderRadius: '12px',
                  border: `1.5px solid ${isOtpExpired ? '#FCA5A5' : '#CBD5E1'}`,
                  color: '#0F172A',
                  backgroundColor: '#FFFFFF',
                  boxSizing: 'border-box'
                }}
                maxLength={6}
                placeholder="••••••"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, ''));
                  if (localError) setLocalError('');
                  if (authError) clearAuthError();
                }}
                autoFocus
                required
              />

              <div style={{ fontSize: '12px', color: isOtpExpired ? '#B91C1C' : 'var(--color-text-secondary, #64748B)', marginTop: '6px', textAlign: 'center', fontWeight: isOtpExpired ? 600 : 400 }}>
                {isOtpExpired
                  ? 'Your verification code has expired after 5 minutes. Click Resend OTP below.'
                  : 'Code expires in 5 minutes. Enter the 6-digit code sent to your email.'}
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={submitting}
              disabled={submitting || isOtpExpired || Boolean(verifySuccess)}
              icon={<ArrowRight size={16} />}
              style={{
                width: '100%',
                height: '46px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 700,
                marginTop: '4px'
              }}
            >
              Verify OTP
            </Button>
          </form>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '22px',
              paddingTop: '16px',
              borderTop: '1px solid #F1F5F9',
              fontSize: '13px'
            }}
          >
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || countdown > 0}
              style={{
                background: 'none',
                border: 'none',
                color: countdown > 0 ? '#94A3B8' : 'var(--color-primary, #15803D)',
                fontWeight: 600,
                cursor: countdown > 0 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: 0,
                transition: 'color 0.15s ease'
              }}
            >
              <RotateCw size={13} className={resending ? 'animate-spin' : ''} />
              {countdown > 0 ? `Resend OTP (${countdown}s)` : 'Resend OTP'}
            </button>

            <NavLink to="/login" style={{ color: '#64748B', textDecoration: 'none', fontWeight: 500 }}>
              Back to Sign In
            </NavLink>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default VerifyContactPage;
