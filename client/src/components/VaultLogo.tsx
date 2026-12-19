import React, { useId } from 'react';

interface VaultLogoProps {
  className?: string;
}

/**
 * Standard Vault Brand Emblem:
 * Security shield + joint V monogram + gold keystone dot in deep emerald-teal.
 * Matches `app/icon.svg`, `app/favicon.ico`, and `app/apple-icon.png`.
 */
export function VaultLogo({ className = 'h-8 w-8 sm:h-9 sm:w-9' }: VaultLogoProps) {
  const uid = useId();
  const bgId = `vaultBg-${uid}`;
  const shieldId = `vaultShield-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 drop-shadow-xs`}
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="52%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#0B4F4A" />
        </linearGradient>
        <linearGradient id={shieldId} x1="32" y1="10" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="15"
        stroke="#5EEAD4"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <path
        d="M32 10L50 15.5V30.5C50 42.2 42.1 50.6 32 54.5C21.9 50.6 14 42.2 14 30.5V15.5L32 10Z"
        fill={`url(#${shieldId})`}
        stroke="#99F6E4"
        strokeOpacity="0.42"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 23L32 45.5L44.5 23"
        stroke="#FFFFFF"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="21" r="4" fill="#FCD34D" />
    </svg>
  );
}
