import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button, Alert } from '@janaseva/ui';
import { UserPlus, Lock, Mail, Phone, User } from 'lucide-react';

export function RegisterPage() {
  const { register, authError, clearAuthError } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    clearAuthError();
  }, []);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    agreeTerms: true
  });
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleChange = (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFormData((prev) => ({ ...prev, [e.target.name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearAuthError();
    setLocalError('');

    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setLocalError('Please enter your full name (at least 2 characters).');
      return;
    }

    const emailRegex = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    if (!formData.agreeTerms) {
      setLocalError('Please agree to the Terms and Conditions to proceed.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    if (formData.password.length < 8) {
      setLocalError('Password must be at least 8 characters long.');
      return;
    }

    let cleanPhone = formData.phone.trim().replace(/\s+/g, '');
    let cleanDigits = cleanPhone.replace(/\D/g, '');
    if (cleanDigits.length < 10 || cleanDigits.length > 15) {
      setLocalError('Please enter a valid 10-digit mobile phone number.');
      return;
    }
    let formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanDigits.slice(-10)}`;

    try {
      setSubmitting(true);
      const res = await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formattedPhone,
        password: formData.password
      });

      if (res?.requiresVerification) {
        navigate('/verify-contact', {
          state: {
            email: formData.email.trim(),
            emailMasked: res?.emailMasked,
            phone: formattedPhone,
            phoneMasked: res?.phoneMasked,
            otpExpiresAt: res?.otpExpiresAt,
            resendCooldownSeconds: res?.resendCooldownSeconds,
            message: `We've sent a verification code to your registered email address (${res?.emailMasked || formData.email.trim()}).`
          }
        });
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      // Handled by context
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F3F6F2',
        backgroundImage: "url('/backImage.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'flex-end',
        padding: '32px clamp(24px, 8vw, 120px)',
      }}
    >
      <div style={{ maxWidth: '480px', width: '100%' }}>
        {/* Register Card */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '28px 26px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.06)',
            border: '1px solid #E1E7E2'
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <h1 style={{ fontSize: 'var(--font-size-h2, 1.75rem)', fontWeight: 'var(--font-weight-bold, 700)', color: 'var(--color-text-primary, #26372F)', margin: '0 0 6px 0', letterSpacing: '-0.02em', lineHeight: 'var(--line-height-h2, 1.3)' }}>
              Create your account
            </h1>
            <p style={{ fontSize: 'var(--font-size-secondary, 0.875rem)', color: 'var(--color-text-secondary, #68766E)', margin: 0, lineHeight: 'var(--line-height-secondary, 1.5)' }}>
              Join our community of changemakers.
            </p>
          </div>

          {(authError || localError) && (
            <div style={{ marginBottom: '18px' }}>
              <Alert variant="error" message={localError || authError} />
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                Full name
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#68766E' }}>
                  <User size={16} />
                </span>
                <input
                  type="text"
                  name="name"
                  className="input"
                  style={{
                    paddingLeft: '40px',
                    width: '100%',
                    borderRadius: '10px',
                    height: '42px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                  placeholder="Enter your full name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                Email address
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#68766E' }}>
                  <Mail size={16} />
                </span>
                <input
                  type="email"
                  name="email"
                  className="input"
                  style={{
                    paddingLeft: '40px',
                    width: '100%',
                    borderRadius: '10px',
                    height: '42px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                Mobile phone
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#68766E' }}>
                  <Phone size={16} />
                </span>
                <input
                  type="tel"
                  name="phone"
                  className="input"
                  style={{
                    paddingLeft: '40px',
                    width: '100%',
                    borderRadius: '10px',
                    height: '42px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                  placeholder="+91 XXXXX-XXXX"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                Password (min 8 chars)
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#68766E' }}>
                  <Lock size={16} />
                </span>
                <input
                  type="password"
                  name="password"
                  className="input"
                  style={{
                    paddingLeft: '40px',
                    width: '100%',
                    borderRadius: '10px',
                    height: '42px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                  placeholder="Create your password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#26372F', marginBottom: '4px' }}>
                Confirm password
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#68766E' }}>
                  <Lock size={16} />
                </span>
                <input
                  type="password"
                  name="confirmPassword"
                  className="input"
                  style={{
                    paddingLeft: '40px',
                    width: '100%',
                    borderRadius: '10px',
                    height: '42px',
                    border: '1px solid #E1E7E2',
                    fontSize: '14px',
                    color: '#26372F',
                    boxSizing: 'border-box'
                  }}
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            {/* Terms Checkbox */}
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#26372F', marginTop: '4px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                name="agreeTerms"
                checked={formData.agreeTerms}
                onChange={handleChange}
                style={{ accentColor: '#214B3D', width: '16px', height: '16px' }}
              />
              <span>I agree to the Terms and Conditions</span>
            </label>

            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={submitting}
              icon={<UserPlus size={16} />}
              style={{
                width: '100%',
                borderRadius: '9999px',
                height: '44px',
                marginTop: '6px',
                fontWeight: 700,
                fontSize: '14px',
                backgroundColor: '#214B3D',
                boxShadow: '0 2px 8px rgba(33, 75, 61, 0.25)'
              }}
            >
              Create Account
            </Button>
          </form>

          <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '13px', color: '#68766E' }}>
            Already have an account?{' '}
            <NavLink to="/login" style={{ color: '#214B3D', fontWeight: 700, textDecoration: 'none' }}>
              Sign In
            </NavLink>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '20px' }}>
          <NavLink to="/" style={{ color: '#68766E', fontSize: '12px', textDecoration: 'none' }}>
            ← Back to Home
          </NavLink>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;
