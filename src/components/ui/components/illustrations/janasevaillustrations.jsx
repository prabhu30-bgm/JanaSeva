import React from 'react';

/**
 * JanaSeva Official Brand Logo
 * Clean, lightweight, self-contained SVG emblem with dual teal leaves and saffron warmth.
 */
export function JanaSevaLogo({ size = 36, showTagline = true, color = 'var(--color-primary, #214B3D)', style = {} }) {
  const isCompact = size <= 32;
  const isLarge = size >= 40;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: isCompact ? '8px' : '12px',
        textDecoration: 'none',
        userSelect: 'none',
        verticalAlign: 'middle',
        ...style
      }}
      aria-label="JanaSeva Logo"
    >
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: `${Math.max(6, Math.round(size * 0.22))}px`,
          backgroundColor: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          flexShrink: 0,
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
          border: '1px solid rgba(0, 0, 0, 0.05)'
        }}
      >
        <img
          src="/logo.png"
          alt="JanaSeva Logo Emblem"
          width={size}
          height={size}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block'
          }}
        />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', lineHeight: 1.1 }}>
        <span
          style={{
            fontSize: isLarge ? '1.5rem' : isCompact ? '1.125rem' : '1.3125rem',
            fontWeight: 'var(--font-weight-bold, 700)',
            color,
            letterSpacing: '-0.02em',
            fontFamily: 'var(--font-family, "Inter", sans-serif)',
            lineHeight: 1.15
          }}
        >
          JanaSeva
        </span>
        {showTagline && (
          <span
            style={{
              fontSize: isLarge ? 'var(--font-size-caption, 0.75rem)' : '0.6875rem',
              fontWeight: 'var(--font-weight-medium, 500)',
              color: 'var(--color-text-secondary, #68766E)',
              marginTop: '2px',
              letterSpacing: '0.01em',
              lineHeight: 1.2,
              whiteSpace: 'nowrap'
            }}
          >
            Together for a better tomorrow
          </span>
        )}
      </div>
    </div>
  );
}

export const JanaSevaLogoImg = '/logo.png';

/**
 * Hero Handover Illustration
 * Vector scene depicting compassionate community resource redistribution at a JanaSeva Point.
 */
export function HeroHandoverIllustration({ width = '100%', height = 'auto', style = {}, className = '', alt = 'JanaSeva Community Redistribution Handover' }) {
  return (
    <img
      src="/Hero.png"
      alt={alt}
      className={className}
      style={{
        width,
        height,
        maxWidth: '100%',
        objectFit: 'cover',
        borderRadius: '16px',
        display: 'block',
        ...style
      }}
    />
  );
}

export const HeroHandoverImg = '/Hero.png';

/**
 * Hands Holding Sapling / Leaves
 * Symbol of community nourishment & sustainable growth
 */
export function SaplingHandsIllustration({ size = 180, style = {} }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ ...style }}
      aria-label="Hands nurturing a growing green plant"
    >
      <circle cx="100" cy="100" r="95" fill="#D7E3DA" />
      <ellipse cx="100" cy="140" rx="50" ry="24" fill="#68766E" opacity="0.6" />
      <ellipse cx="100" cy="138" rx="44" ry="18" fill="#26372F" />
      <path d="M100 135 L 100 80" stroke="#214B3D" strokeWidth="6" strokeLinecap="round" />
      <path d="M100 95 Q 70 70 65 95 Q 85 110 100 95 Z" fill="#8DAA99" />
      <path d="M100 80 Q 130 55 135 80 Q 115 95 100 80 Z" fill="#2F6B48" />
      <path d="M100 70 Q 100 45 115 55 Q 110 70 100 70 Z" fill="#D7E3DA" />
      <path
        d="M45 140 Q 65 165 95 160 Q 98 152 92 144 Q 68 135 55 125 Z"
        fill="#8DAA99"
        stroke="#214B3D"
        strokeWidth="2"
      />
      <path
        d="M155 140 Q 135 165 105 160 Q 102 152 108 144 Q 132 135 145 125 Z"
        fill="#8DAA99"
        stroke="#214B3D"
        strokeWidth="2"
      />
    </svg>
  );
}

/**
 * Hands Holding Heart / Compassion Emblem
 */
export function HandsHeartIllustration({ size = 160, style = {} }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ ...style }}
      aria-label="Hands gently cradling a heart emblem"
    >
      <circle cx="80" cy="80" r="76" fill="#F3F6F2" />
      <path
        d="M80 108 C 45 80 40 55 58 42 C 72 32 80 46 80 46 C 80 46 88 32 102 42 C 120 55 115 80 80 108 Z"
        fill="#214B3D"
      />
      <circle cx="80" cy="62" r="10" fill="#8DAA99" />
      <path
        d="M32 105 Q 55 130 80 126 Q 78 116 70 110 Q 50 100 38 92 Z"
        fill="#8DAA99"
        opacity="0.9"
      />
      <path
        d="M128 105 Q 105 130 80 126 Q 82 116 90 110 Q 110 100 122 92 Z"
        fill="#8DAA99"
        opacity="0.9"
      />
    </svg>
  );
}

export default JanaSevaLogo;
