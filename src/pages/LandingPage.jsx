import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  JanaSevaLogo,
  HeroHandoverIllustration
} from '@janaseva/ui';
import {
  ArrowRight,
  Package,
  MapPin,
  Users,
  Star,
  Heart,
  ChevronRight,
  Building2,
  Menu,
  X
} from 'lucide-react';
import hubService from '../services/hubService';
import '../styles/landing.css';

export function LandingPage() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [publicStats, setPublicStats] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    async function loadStats() {
      try {
        const statsData = await hubService.getPublicStats();
        if (statsData) setPublicStats(statsData);
      } catch (err) {
        console.warn('Could not load public stats, using verified non-numeric descriptors:', err);
      }
    }
    loadStats();
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);

      const sectionIds = ['home', 'impact', 'how-it-works', 'featured'];
      const scrollPos = window.scrollY + 140;

      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const el = document.getElementById(sectionIds[i]);
        if (el && scrollPos >= el.offsetTop) {
          setActiveSection(sectionIds[i]);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const stats = [
    {
      label: 'Verified Volunteers',
      value: publicStats ? `${publicStats.verifiedVolunteers || 0}` : '0',
      icon: Users,
      color: 'var(--color-primary, #214B3D)',
      bg: 'var(--color-primary-soft, #D7E3DA)'
    },
    {
      label: 'Available Stock',
      value: publicStats ? `${publicStats.availableStock || 0} Units` : '0 Units',
      icon: Package,
      color: 'var(--color-warning, #946200)',
      bg: 'var(--color-warning-soft, #FDF4E2)'
    },
    {
      label: 'Active Hub Points',
      value: publicStats ? `${publicStats.activeHubs || 0}` : '0',
      icon: Building2,
      color: 'var(--color-success, #2F6B48)',
      bg: 'var(--color-success-soft, #E2EDE6)'
    },
    {
      label: 'Completed Handovers',
      value: publicStats ? `${publicStats.completedDistributions || 0}` : '0',
      icon: Heart,
      color: 'var(--color-danger, #B42332)',
      bg: 'var(--color-danger-soft, #FBE9EB)'
    }
  ];

  const steps = [
    {
      num: 1,
      title: 'Contribute',
      desc: 'Share resources like food, clothes, books & more with complete dignity.',
      icon: Package
    },
    {
      num: 2,
      title: 'Find & Reserve',
      desc: 'Locate nearby JanaSeva Points and reserve verified batches within 3 km.',
      icon: MapPin
    },
    {
      num: 3,
      title: 'Collect & Distribute',
      desc: 'Pick up from automated terminals and distribute directly to those in need.',
      icon: Users
    },
    {
      num: 4,
      title: 'Earn Points',
      desc: 'Get rewarded with verified community badges for your kindness and consistency.',
      icon: Star
    }
  ];

  const featuredResources = [
    {
      title: 'Food',
      subtitle: 'Nutritious meals & staple grains',
      available: publicStats?.availableStock > 0 ? 'Stock available' : '0 portions available',
      distance: 'No active point',
      status: publicStats?.availableStock > 0 ? 'Available' : 'Depleted',
      statusVariant: publicStats?.availableStock > 0 ? 'success' : 'warning',
      icon: '🍲'
    },
    {
      title: 'Clothes',
      subtitle: 'Wearable apparel & clean blankets',
      available: publicStats?.availableStock > 0 ? 'Stock available' : '0 items available',
      distance: 'No active point',
      status: publicStats?.availableStock > 0 ? 'Available' : 'Depleted',
      statusVariant: publicStats?.availableStock > 0 ? 'success' : 'warning',
      icon: '🧥'
    },
    {
      title: 'Books',
      subtitle: 'Curriculum & educational books',
      available: publicStats?.availableStock > 0 ? 'Stock available' : '0 items available',
      distance: 'No active point',
      status: publicStats?.availableStock > 0 ? 'Available' : 'Depleted',
      statusVariant: publicStats?.availableStock > 0 ? 'success' : 'warning',
      icon: '📚'
    },
    {
      title: 'Other',
      subtitle: 'Care packs & hygiene supplies',
      available: publicStats?.availableStock > 0 ? 'Stock available' : '0 items available',
      distance: 'No active point',
      status: publicStats?.availableStock > 0 ? 'Available' : 'Depleted',
      statusVariant: publicStats?.availableStock > 0 ? 'success' : 'warning',
      icon: '📦'
    }
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--color-surface, #FFFFFF)', color: 'var(--color-text-primary, #26372F)', fontFamily: 'var(--font-family)' }}>
      {/* 1. Refined Glassmorphism Sticky Header */}
      <header className={`landing-header ${isScrolled ? 'scrolled' : ''}`}>
        <div
          style={{
            maxWidth: '1240px',
            margin: '0 auto',
            height: '68px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px'
          }}
        >
          {/* Logo */}
          <NavLink to="/" style={{ textDecoration: 'none' }} aria-label="JanaSeva Home">
            <JanaSevaLogo size={36} showTagline={true} />
          </NavLink>

          {/* Desktop Nav Links */}
          <nav className="landing-desktop-nav" aria-label="Primary Navigation">
            <a
              href="#home"
              className={`landing-nav-link ${activeSection === 'home' ? 'active' : ''}`}
            >
              Home
            </a>
            <a
              href="#impact"
              className={`landing-nav-link ${activeSection === 'impact' ? 'active' : ''}`}
            >
              Our Impact
            </a>
            <a
              href="#how-it-works"
              className={`landing-nav-link ${activeSection === 'how-it-works' ? 'active' : ''}`}
            >
              How It Works
            </a>
            <a
              href="#featured"
              className={`landing-nav-link ${activeSection === 'featured' ? 'active' : ''}`}
            >
              Resources
            </a>
          </nav>

          {/* Desktop Action Buttons: Outlined Log In and Deep Pine Sign-up */}
          <div className="landing-desktop-actions">
            <NavLink
              to="/login"
              className="landing-nav-login"
            >
              Log In
            </NavLink>
            <NavLink
              to="/register"
              className="landing-btn-lift"
              style={{
                borderRadius: 'var(--radius-full, 9999px)',
                padding: '8px 22px',
                fontSize: 'var(--font-size-btn, 0.875rem)',
                fontWeight: 'var(--font-weight-semibold, 600)',
                lineHeight: 'var(--line-height-btn, 1.2)',
                backgroundColor: 'var(--color-primary, #214B3D)',
                color: '#FFFFFF',
                boxShadow: '0 2px 8px rgba(33, 75, 61, 0.25)',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--color-primary, #214B3D)'
              }}
            >
              Sign-up
            </NavLink>
          </div>

          {/* Mobile Navigation Toggle Button */}
          <button
            type="button"
            className="landing-mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="landing-mobile-menu">
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '14px' }} aria-label="Mobile Navigation Drawer">
              <a
                href="#home"
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  textDecoration: 'none',
                  color: 'var(--color-primary, #214B3D)',
                  fontWeight: 'var(--font-weight-bold, 700)',
                  fontSize: 'var(--font-size-body, 1rem)'
                }}
              >
                Home
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  textDecoration: 'none',
                  color: 'var(--color-text-primary, #26372F)',
                  fontWeight: 'var(--font-weight-semibold, 600)',
                  fontSize: 'var(--font-size-body, 1rem)'
                }}
              >
                How It Works
              </a>
              <a
                href="#impact"
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  textDecoration: 'none',
                  color: 'var(--color-text-primary, #26372F)',
                  fontWeight: 'var(--font-weight-semibold, 600)',
                  fontSize: 'var(--font-size-body, 1rem)'
                }}
              >
                Our Impact
              </a>
              <a
                href="#featured"
                onClick={() => setMobileMenuOpen(false)}
                style={{
                  textDecoration: 'none',
                  color: 'var(--color-text-primary, #26372F)',
                  fontWeight: 'var(--font-weight-semibold, 600)',
                  fontSize: 'var(--font-size-body, 1rem)'
                }}
              >
                Resources
              </a>
            </nav>
            <div style={{ display: 'flex', gap: '10px', paddingTop: '14px', borderTop: '1px solid var(--color-border, #E1E7E2)' }}>
              <NavLink
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="landing-nav-login"
                style={{ flex: 1, textAlign: 'center', justifyContent: 'center', display: 'flex' }}
              >
                Log In
              </NavLink>
              <NavLink
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="btn btn-primary btn-sm landing-btn-lift"
                style={{
                  flex: 1,
                  borderRadius: 'var(--radius-full, 9999px)',
                  textAlign: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'var(--color-primary, #214B3D)',
                  color: '#FFFFFF',
                  fontWeight: 'var(--font-weight-semibold, 600)',
                  fontSize: 'var(--font-size-btn, 0.875rem)'
                }}
              >
                Sign-up
              </NavLink>
            </div>
          </div>
        )}
      </header>

      {/* 2. Hero Section */}
      <section
        id="home"
        style={{
          scrollMarginTop: '88px',
          padding: '56px 24px 68px',
          backgroundColor: 'var(--color-bg-app, #F3F6F2)',
          overflow: 'hidden'
        }}
      >
        <div
          className="landing-hero-grid"
          style={{
            maxWidth: '1240px',
            margin: '0 auto'
          }}
        >
          {/* Left Column: Copy & Actions */}
          <div>
            {/* Pill Chip */}
            <div
              className="landing-fade-up-1"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: 'var(--color-primary-soft, #D7E3DA)',
                color: 'var(--color-primary, #214B3D)',
                padding: '6px 14px',
                borderRadius: 'var(--radius-full, 9999px)',
                fontSize: 'var(--font-size-caption, 0.75rem)',
                fontWeight: 'var(--font-weight-medium, 500)',
                lineHeight: 'var(--line-height-caption, 1.4)',
                marginBottom: '20px',
                letterSpacing: '0.04em',
                border: '1px solid rgba(33, 75, 61, 0.12)'
              }}
            >
              <span>🌿 Community • Resources • Hope</span>
            </div>

            <h1
              className="landing-fade-up-2"
              style={{
                fontSize: 'var(--font-size-display, clamp(2.5rem, 4.2vw, 3.5rem))',
                fontWeight: 'var(--font-weight-bold, 700)',
                lineHeight: 'var(--line-height-display, 1.15)',
                color: 'var(--color-text-primary, #26372F)',
                letterSpacing: '-0.025em',
                marginBottom: '18px',
                textWrap: 'balance'
              }}
            >
              Small Actions.<br />
              <span style={{ color: 'var(--color-primary, #214B3D)' }}>Big Impact.</span>
            </h1>

            <p
              className="landing-fade-up-3 text-body"
              style={{
                fontSize: 'var(--font-size-body, 1rem)',
                fontWeight: 'var(--font-weight-regular, 400)',
                lineHeight: 'var(--line-height-body, 1.55)',
                color: 'var(--color-text-secondary, #68766E)',
                marginBottom: '32px',
                maxWidth: 'var(--content-max-width-prose, 68ch)'
              }}
            >
              JanaSeva connects people who have resources with those who need them. Together, we build stronger communities and a brighter future.
            </p>

            {/* CTAs */}
            <div
              className="landing-fade-up-4"
              style={{
                display: 'flex',
                gap: '14px',
                flexWrap: 'wrap',
                marginBottom: '36px',
                alignItems: 'center'
              }}
            >
              <NavLink
                to="/register"
                className="landing-btn-lift"
                style={{
                  borderRadius: 'var(--radius-full, 9999px)',
                  padding: '12px 28px',
                  fontSize: 'var(--font-size-btn-lg, 1rem)',
                  fontWeight: 'var(--font-weight-semibold, 600)',
                  lineHeight: 'var(--line-height-btn, 1.2)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: 'var(--color-primary, #214B3D)',
                  color: '#FFFFFF',
                  boxShadow: '0 4px 14px rgba(33, 75, 61, 0.25)',
                  border: 'none',
                  textDecoration: 'none'
                }}
              >
                Get Started <ArrowRight size={16} />
              </NavLink>
              <a
                href="#featured"
                className="landing-btn-lift"
                style={{
                  borderRadius: 'var(--radius-full, 9999px)',
                  padding: '12px 26px',
                  fontSize: 'var(--font-size-btn-lg, 1rem)',
                  fontWeight: 'var(--font-weight-medium, 500)',
                  lineHeight: 'var(--line-height-btn, 1.2)',
                  backgroundColor: 'var(--color-surface, #FFFFFF)',
                  border: '1px solid var(--color-border, #E1E7E2)',
                  color: 'var(--color-primary, #214B3D)',
                  textDecoration: 'none'
                }}
              >
                Explore Resources
              </a>
            </div>

            {/* 4 Quick Category / Feature Pills */}
            <div
              className="landing-pills-grid landing-fade-up-5"
              style={{
                paddingTop: '24px',
                borderTop: '1px solid var(--color-border, #E1E7E2)'
              }}
            >
              {[
                { title: 'Contribute Resources', icon: Package },
                { title: 'Find Nearby Points', icon: MapPin },
                { title: 'Help Communities', icon: Users },
                { title: 'Earn Rewards', icon: Star }
              ].map(({ title, icon: Icon }) => (
                <div key={title} style={{ textAlign: 'center' }}>
                  <div
                    className="landing-icon-circle"
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--color-primary-soft, #D7E3DA)',
                      color: 'var(--color-primary, #214B3D)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 8px',
                      transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease'
                    }}
                  >
                    <Icon size={18} />
                  </div>
                  <div
                    style={{
                      fontSize: 'var(--font-size-caption, 0.75rem)',
                      fontWeight: 'var(--font-weight-medium, 500)',
                      lineHeight: 'var(--line-height-caption, 1.4)',
                      color: 'var(--color-text-primary, #26372F)'
                    }}
                  >
                    {title}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Hero Illustration with Subtle Elevation */}
          <div
            className="landing-fade-in"
            style={{
              position: 'relative',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center'
            }}
          >
            <div
              className="landing-interactive-card"
              style={{
                width: '100%',
                borderRadius: 'var(--radius-panel, 24px)',
                overflow: 'hidden',
                border: '1px solid var(--color-border, #E1E7E2)',
                boxShadow: '0 16px 36px -8px rgba(33, 75, 61, 0.12)',
                backgroundColor: 'var(--color-surface, #FFFFFF)'
              }}
            >
              <HeroHandoverIllustration
                style={{
                  width: '100%',
                  height: 'auto',
                  maxHeight: '410px',
                  objectFit: 'cover',
                  display: 'block'
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Section: Our Impact (With ShareFood Authentic Image) */}
      <section
        id="impact"
        style={{
          scrollMarginTop: '88px',
          padding: '72px 24px',
          backgroundColor: 'var(--color-surface, #FFFFFF)'
        }}
      >
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div className="landing-impact-grid">
            {/* Left Content */}
            <div>
              <span
                style={{
                  backgroundColor: 'var(--color-primary-soft, #D7E3DA)',
                  color: 'var(--color-primary, #214B3D)',
                  fontSize: 'var(--font-size-caption, 0.75rem)',
                  fontWeight: 'var(--font-weight-medium, 500)',
                  lineHeight: 'var(--line-height-caption, 1.4)',
                  textTransform: 'uppercase',
                  padding: '4px 12px',
                  borderRadius: 'var(--radius-full, 9999px)',
                  letterSpacing: '0.08em'
                }}
              >
                Our Impact
              </span>
              <h2
                style={{
                  fontSize: 'var(--font-size-h2, clamp(1.5rem, 2.4vw, 1.75rem))',
                  fontWeight: 'var(--font-weight-semibold, 600)',
                  lineHeight: 'var(--line-height-h2, 1.3)',
                  color: 'var(--color-text-primary, #26372F)',
                  letterSpacing: '-0.015em',
                  margin: '12px 0 8px',
                  textWrap: 'balance'
                }}
              >
                Real People. Real Change.
              </h2>
              <p
                className="text-body"
                style={{
                  color: 'var(--color-text-secondary, #68766E)',
                  fontSize: 'var(--font-size-body, 1rem)',
                  fontWeight: 'var(--font-weight-regular, 400)',
                  lineHeight: 'var(--line-height-body, 1.55)',
                  marginBottom: '28px',
                  maxWidth: 'var(--content-max-width-prose, 68ch)'
                }}
              >
                Every contribution makes a difference. Together, we help reduce waste, provide nutritious food, and support communities in need across verified local distribution hubs.
              </p>

              {/* 4 Impact Stat Cards */}
              <div className="landing-stats-grid" style={{ alignItems: 'stretch' }}>
                {stats.map((s) => {
                  const Icon = s.icon;
                  return (
                    <div
                      key={s.label}
                      className="landing-interactive-card"
                      style={{
                        padding: '16px 20px',
                        borderRadius: 'var(--radius-card, 16px)',
                        border: '1px solid var(--color-border, #E1E7E2)',
                        backgroundColor: 'var(--color-bg-app, #F3F6F2)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px',
                        height: '100%'
                      }}
                    >
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '12px',
                          backgroundColor: s.bg,
                          color: s.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        <Icon size={22} />
                      </div>
                      <div>
                        <div
                          style={{
                            fontSize: 'var(--font-size-h3, 1.25rem)',
                            fontWeight: 'var(--font-weight-bold, 700)',
                            color: 'var(--color-text-primary, #26372F)',
                            lineHeight: 'var(--line-height-tight, 1.2)'
                          }}
                        >
                          {s.value}
                        </div>
                        <div
                          style={{
                            fontSize: 'var(--font-size-caption, 0.75rem)',
                            fontWeight: 'var(--font-weight-medium, 500)',
                            lineHeight: 'var(--line-height-caption, 1.4)',
                            color: 'var(--color-text-secondary, #68766E)',
                            marginTop: '3px'
                          }}
                        >
                          {s.label}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Script Quote */}
              <div
                style={{
                  fontStyle: 'italic',
                  color: 'var(--color-primary, #214B3D)',
                  fontSize: 'var(--font-size-secondary, 0.875rem)',
                  fontWeight: 'var(--font-weight-medium, 500)',
                  lineHeight: 'var(--line-height-secondary, 1.5)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <span>"Because a little kindness goes a long way..."</span>
              </div>
            </div>

            {/* Right Media: ShareFood authentic photo replacing sapling card */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <div
                className="landing-interactive-card"
                style={{
                  position: 'relative',
                  borderRadius: 'var(--radius-panel, 24px)',
                  overflow: 'hidden',
                  boxShadow: '0 16px 36px -8px rgba(33, 75, 61, 0.14)',
                  border: '1px solid var(--color-border, #E1E7E2)',
                  backgroundColor: 'var(--color-surface, #FFFFFF)',
                  maxWidth: '420px',
                  width: '100%'
                }}
              >
                <img
                  src="/ShareFood.png"
                  alt="Children sharing warm nutritious food through community outreach"
                  style={{
                    width: '100%',
                    height: '380px',
                    objectFit: 'cover',
                    objectPosition: 'center 20%',
                    display: 'block'
                  }}
                />
                {/* Floating Glassmorphic Badge */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '16px',
                    left: '16px',
                    right: '16px',
                    backgroundColor: 'rgba(255, 255, 255, 0.94)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    borderRadius: '14px',
                    padding: '10px 16px',
                    border: '1px solid rgba(225, 231, 226, 0.8)',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                  }}
                >
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--color-success-soft, #E2EDE6)',
                      color: 'var(--color-primary, #214B3D)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Heart size={16} fill="var(--color-primary, #214B3D)" />
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: 'var(--font-size-secondary, 0.875rem)',
                        fontWeight: 'var(--font-weight-semibold, 600)',
                        lineHeight: 1.25,
                        color: 'var(--color-text-primary, #26372F)'
                      }}
                    >
                      Direct Dignified Support
                    </div>
                    <div
                      style={{
                        fontSize: 'var(--font-size-caption, 0.75rem)',
                        fontWeight: 'var(--font-weight-regular, 400)',
                        lineHeight: 1.35,
                        color: 'var(--color-text-secondary, #68766E)',
                        marginTop: '2px'
                      }}
                    >
                      Providing nutritious meals where it matters most
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Section: How It Works */}
      <section
        id="how-it-works"
        style={{
          scrollMarginTop: '88px',
          padding: '72px 24px',
          backgroundColor: 'var(--color-bg-app, #F3F6F2)'
        }}
      >
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '44px' }}>
            <span
              style={{
                backgroundColor: 'var(--color-primary-soft, #D7E3DA)',
                color: 'var(--color-primary, #214B3D)',
                fontSize: 'var(--font-size-caption, 0.75rem)',
                fontWeight: 'var(--font-weight-medium, 500)',
                lineHeight: 'var(--line-height-caption, 1.4)',
                textTransform: 'uppercase',
                padding: '4px 12px',
                borderRadius: 'var(--radius-full, 9999px)',
                letterSpacing: '0.08em'
              }}
            >
              How It Works
            </span>
            <h2
              style={{
                fontSize: 'var(--font-size-h2, clamp(1.5rem, 2.4vw, 1.75rem))',
                fontWeight: 'var(--font-weight-semibold, 600)',
                lineHeight: 'var(--line-height-h2, 1.3)',
                color: 'var(--color-text-primary, #26372F)',
                letterSpacing: '-0.015em',
                margin: '12px 0 8px',
                textWrap: 'balance'
              }}
            >
              Simple Steps. Big Impact.
            </h2>
            <p
              className="text-body"
              style={{
                color: 'var(--color-text-secondary, #68766E)',
                fontSize: 'var(--font-size-body, 1rem)',
                fontWeight: 'var(--font-weight-regular, 400)',
                lineHeight: 'var(--line-height-body, 1.55)',
                maxWidth: '560px',
                margin: '0 auto'
              }}
            >
              Four straightforward steps to redistribute resources transparently with end-to-end audit accountability.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '20px',
              alignItems: 'stretch'
            }}
          >
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="landing-interactive-card"
                  style={{
                    backgroundColor: 'var(--color-surface, #FFFFFF)',
                    borderRadius: 'var(--radius-card, 18px)',
                    padding: '24px',
                    border: '1px solid var(--color-border, #E1E7E2)',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    height: '100%'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--color-primary, #214B3D)',
                          color: '#FFFFFF',
                          fontWeight: 'var(--font-weight-bold, 700)',
                          fontSize: 'var(--font-size-caption, 0.75rem)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        {step.num}
                      </div>
                      <div
                        style={{
                          width: '38px',
                          height: '38px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--color-primary-soft, #D7E3DA)',
                          color: 'var(--color-primary, #214B3D)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <Icon size={18} />
                      </div>
                    </div>

                    <h3
                      style={{
                        fontSize: 'var(--font-size-h4, 1.125rem)',
                        fontWeight: 'var(--font-weight-semibold, 600)',
                        lineHeight: 'var(--line-height-h4, 1.4)',
                        color: 'var(--color-text-primary, #26372F)',
                        marginBottom: '8px'
                      }}
                    >
                      {step.title}
                    </h3>
                    <p
                      style={{
                        fontSize: 'var(--font-size-secondary, 0.875rem)',
                        fontWeight: 'var(--font-weight-regular, 400)',
                        color: 'var(--color-text-secondary, #68766E)',
                        lineHeight: 'var(--line-height-secondary, 1.5)',
                        margin: 0
                      }}
                    >
                      {step.desc}
                    </p>
                  </div>

                  <div
                    style={{
                      paddingTop: '16px',
                      borderTop: '1px solid var(--color-border, #E1E7E2)',
                      marginTop: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      color: 'var(--color-primary, #214B3D)',
                      fontSize: 'var(--font-size-caption, 0.75rem)',
                      fontWeight: 'var(--font-weight-semibold, 600)'
                    }}
                  >
                    <span>Step {step.num} Overview</span>
                    <ChevronRight size={14} style={{ marginLeft: 'auto' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Section: Featured Resources */}
      <section
        id="featured"
        style={{
          scrollMarginTop: '88px',
          padding: '72px 24px',
          backgroundColor: 'var(--color-surface, #FFFFFF)'
        }}
      >
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <h2
                style={{
                  fontSize: 'var(--font-size-h2, clamp(1.5rem, 2.4vw, 1.75rem))',
                  fontWeight: 'var(--font-weight-semibold, 600)',
                  lineHeight: 'var(--line-height-h2, 1.3)',
                  color: 'var(--color-text-primary, #26372F)',
                  letterSpacing: '-0.015em',
                  margin: '0 0 6px 0'
                }}
              >
                Featured Resources
              </h2>
              <p
                style={{
                  color: 'var(--color-text-secondary, #68766E)',
                  fontSize: 'var(--font-size-secondary, 0.875rem)',
                  fontWeight: 'var(--font-weight-regular, 400)',
                  lineHeight: 'var(--line-height-secondary, 1.5)',
                  margin: 0
                }}
              >
                Discover what's available in your community right now.
              </p>
            </div>
            <NavLink
              to="/explore"
              className="btn btn-secondary btn-sm landing-btn-lift"
              style={{
                borderRadius: 'var(--radius-full, 9999px)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: 'var(--font-size-btn, 0.875rem)',
                fontWeight: 'var(--font-weight-medium, 500)',
                lineHeight: 'var(--line-height-btn, 1.2)'
              }}
            >
              View All Resources <ArrowRight size={14} />
            </NavLink>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '20px',
              alignItems: 'stretch'
            }}
          >
            {featuredResources.map((res) => (
              <div
                key={res.title}
                className="landing-interactive-card"
                style={{
                  backgroundColor: 'var(--color-surface, #FFFFFF)',
                  borderRadius: 'var(--radius-card, 18px)',
                  border: '1px solid var(--color-border, #E1E7E2)',
                  padding: '20px',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  height: '100%'
                }}
              >
                <div>
                  <div
                    style={{
                      height: '110px',
                      backgroundColor: 'var(--color-bg-app, #F3F6F2)',
                      borderRadius: 'var(--radius-control, 12px)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '44px',
                      marginBottom: '16px'
                    }}
                  >
                    {res.icon}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <h3
                      style={{
                        fontSize: 'var(--font-size-h4, 1.125rem)',
                        fontWeight: 'var(--font-weight-semibold, 600)',
                        lineHeight: 1.3,
                        color: 'var(--color-text-primary, #26372F)',
                        margin: 0
                      }}
                    >
                      {res.title}
                    </h3>
                    <span
                      style={{
                        backgroundColor: res.statusVariant === 'success' ? 'var(--color-success-soft, #E2EDE6)' : 'var(--color-warning-soft, #FDF4E2)',
                        color: res.statusVariant === 'success' ? 'var(--color-success, #2F6B48)' : 'var(--color-warning, #946200)',
                        fontSize: 'var(--font-size-caption, 0.75rem)',
                        fontWeight: 'var(--font-weight-medium, 500)',
                        lineHeight: 'var(--line-height-caption, 1.4)',
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-full, 9999px)'
                      }}
                    >
                      {res.status}
                    </span>
                  </div>

                  <p
                    style={{
                      fontSize: 'var(--font-size-secondary, 0.875rem)',
                      fontWeight: 'var(--font-weight-regular, 400)',
                      lineHeight: 'var(--line-height-secondary, 1.5)',
                      color: 'var(--color-text-secondary, #68766E)',
                      margin: '0 0 14px 0'
                    }}
                  >
                    {res.subtitle}
                  </p>
                </div>

                <div style={{ paddingTop: '12px', borderTop: '1px solid var(--color-border, #E1E7E2)', marginTop: 'auto' }}>
                  <div
                    style={{
                      fontSize: 'var(--font-size-secondary, 0.875rem)',
                      fontWeight: 'var(--font-weight-semibold, 600)',
                      color: 'var(--color-primary, #214B3D)',
                      marginBottom: '3px'
                    }}
                  >
                    {res.available}
                  </div>
                  <div
                    style={{
                      fontSize: 'var(--font-size-caption, 0.75rem)',
                      fontWeight: 'var(--font-weight-regular, 400)',
                      color: 'var(--color-text-secondary, #68766E)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <MapPin size={12} /> {res.distance}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Closing Call-To-Action (Final Bottom Section — Intentional, Clean Termination) */}
      <section style={{ padding: '0 24px 72px' }}>
        <div
          className="landing-interactive-card"
          style={{
            maxWidth: '1240px',
            margin: '0 auto',
            backgroundColor: 'var(--color-primary, #214B3D)',
            borderRadius: 'var(--radius-panel, 24px)',
            padding: '52px 32px',
            textAlign: 'center',
            color: '#FFFFFF',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 16px 36px -8px rgba(33, 75, 61, 0.25)'
          }}
        >
          {/* Subtle Organic Decorative Elements */}
          <div
            style={{
              position: 'absolute',
              top: '-15px',
              left: '24px',
              fontSize: '76px',
              opacity: 0.08,
              pointerEvents: 'none',
              userSelect: 'none'
            }}
            aria-hidden="true"
          >
            🌿
          </div>
          <div
            style={{
              position: 'absolute',
              bottom: '-15px',
              right: '24px',
              fontSize: '76px',
              opacity: 0.08,
              pointerEvents: 'none',
              userSelect: 'none'
            }}
            aria-hidden="true"
          >
            🌱
          </div>

          <h2
            style={{
              fontSize: 'var(--font-size-h1, clamp(2rem, 3.2vw, 2.25rem))',
              fontWeight: 'var(--font-weight-bold, 700)',
              lineHeight: 'var(--line-height-h1, 1.2)',
              marginBottom: '14px',
              letterSpacing: '-0.02em',
              textWrap: 'balance'
            }}
          >
            Join JanaSeva Today
          </h2>
          <p
            style={{
              fontSize: 'var(--font-size-body, 1rem)',
              fontWeight: 'var(--font-weight-regular, 400)',
              lineHeight: 'var(--line-height-body, 1.55)',
              opacity: 0.92,
              maxWidth: '520px',
              margin: '0 auto 30px'
            }}
          >
            Be a part of something bigger. Contribute. Volunteer. Create real, lasting community impact.
          </p>

          <NavLink
            to="/register"
            className="landing-btn-lift"
            style={{
              backgroundColor: 'var(--color-primary-soft, #D7E3DA)',
              color: 'var(--color-primary, #214B3D)',
              borderRadius: 'var(--radius-full, 9999px)',
              padding: '13px 36px',
              fontSize: 'var(--font-size-btn-lg, 1rem)',
              fontWeight: 'var(--font-weight-semibold, 600)',
              lineHeight: 'var(--line-height-btn, 1.2)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              textDecoration: 'none',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.15)'
            }}
          >
            Sign-up Now <ArrowRight size={16} />
          </NavLink>
        </div>
      </section>
    </div>
  );
}

export default LandingPage;
