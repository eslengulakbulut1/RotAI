import React, { useId } from 'react';

export interface BrandBackdropProps {
  variant?: 'hero' | 'subtle' | 'auth';
}

export const BrandBackdrop: React.FC<BrandBackdropProps> = ({ variant = 'subtle' }) => {
  const uid = useId().replace(/:/g, '');
  const routeId = `career-route-${uid}`;
  const gradId = `career-grad-${uid}`;
  const glowId = `career-glow-${uid}`;

  if (variant === 'subtle') {
    return (
      <div aria-hidden="true" className="pointer-events-none select-none overflow-hidden absolute inset-0 z-0">
        <div className="absolute -right-24 -top-24 opacity-[0.04]">
          <svg
            viewBox="0 0 360 360"
            className="h-[22rem] w-[22rem] sm:h-[26rem] sm:w-[26rem] text-[#2563EB] animate-[spin_80s_linear_infinite] motion-reduce:animate-none"
            fill="none"
          >
            <circle cx="180" cy="180" r="168" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
            <circle cx="180" cy="180" r="132" stroke="currentColor" strokeWidth="0.9" />
            <circle cx="180" cy="180" r="88" stroke="#635BFF" strokeWidth="0.75" strokeDasharray="2 6" />
            <line x1="180" y1="8" x2="180" y2="34" stroke="currentColor" strokeWidth="1.25" />
            <line x1="180" y1="326" x2="180" y2="352" stroke="currentColor" strokeWidth="1.25" />
            <line x1="8" y1="180" x2="34" y2="180" stroke="currentColor" strokeWidth="1.25" />
            <line x1="326" y1="180" x2="352" y2="180" stroke="currentColor" strokeWidth="1.25" />
            <polygon points="180,44 187,180 180,166 173,180" fill="currentColor" opacity="0.7" />
            <polygon points="180,316 187,180 180,194 173,180" stroke="currentColor" strokeWidth="1" />
          </svg>
        </div>

        <svg
          viewBox="0 0 1200 400"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full opacity-[0.045]"
          fill="none"
        >
          <path
            d="M 80 340 C 340 290, 560 140, 1140 60"
            stroke="#635BFF"
            strokeWidth="1.5"
            strokeDasharray="6 8"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  if (variant === 'auth') {
    return (
      <div aria-hidden="true" className="pointer-events-none select-none overflow-hidden absolute inset-0 z-0">
        <div className="absolute -right-28 -top-28 opacity-[0.05]">
          <svg
            viewBox="0 0 360 360"
            className="h-[24rem] w-[24rem] text-[#2563EB] animate-[spin_76s_linear_infinite] motion-reduce:animate-none"
            fill="none"
          >
            <circle cx="180" cy="180" r="168" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
            <circle cx="180" cy="180" r="130" stroke="#635BFF" strokeWidth="0.9" />
            <circle cx="180" cy="180" r="84" stroke="currentColor" strokeWidth="0.75" strokeDasharray="2 6" />
            <polygon points="180,44 187,180 180,166 173,180" fill="currentColor" opacity="0.7" />
            <polygon points="180,316 187,180 180,194 173,180" stroke="currentColor" strokeWidth="1" />
          </svg>
        </div>

        <svg
          viewBox="0 0 900 700"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full opacity-15"
          fill="none"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#635BFF" />
            </linearGradient>
          </defs>
          <path
            id={routeId}
            d="M -20 620 C 210 540, 380 340, 560 280 C 720 225, 810 130, 920 60"
            stroke={`url(#${gradId})`}
            strokeWidth="1.5"
            strokeDasharray="6 8"
            strokeLinecap="round"
          />
          <circle cx="295" cy="435" r="7" fill="#2563EB" className="career-route-pulse motion-reduce:animate-none" />
          <circle cx="645" cy="235" r="7" fill="#635BFF" className="career-route-pulse motion-reduce:animate-none" style={{ animationDelay: '1.2s' }} />
        </svg>
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none select-none overflow-hidden absolute inset-0 z-0">
      <div className="absolute right-[-6rem] top-1/2 -translate-y-1/2 lg:right-[4%] opacity-[0.05]">
        <svg
          viewBox="0 0 360 360"
          className="h-[24rem] w-[24rem] sm:h-[30rem] sm:w-[30rem] text-slate-900 animate-[spin_72s_linear_infinite] motion-reduce:animate-none"
          fill="none"
        >
          <circle cx="180" cy="180" r="168" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
          <circle cx="180" cy="180" r="136" stroke="currentColor" strokeWidth="0.9" />
          <circle cx="180" cy="180" r="92" stroke="currentColor" strokeWidth="0.75" strokeDasharray="2 6" />
          <line x1="180" y1="8" x2="180" y2="34" stroke="currentColor" strokeWidth="1.25" />
          <line x1="180" y1="326" x2="180" y2="352" stroke="currentColor" strokeWidth="1.25" />
          <line x1="8" y1="180" x2="34" y2="180" stroke="currentColor" strokeWidth="1.25" />
          <line x1="326" y1="180" x2="352" y2="180" stroke="currentColor" strokeWidth="1.25" />
          <polygon points="180,38 188,180 180,164 172,180" fill="currentColor" opacity="0.7" />
          <polygon points="180,322 188,180 180,196 172,180" stroke="currentColor" strokeWidth="1" />
        </svg>
      </div>

      <svg
        viewBox="0 0 1440 600"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full opacity-15 sm:opacity-25"
        fill="none"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="50%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#635BFF" />
          </linearGradient>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#635BFF" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#2563EB" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path
          id={routeId}
          d="M 40 530 C 310 485, 470 295, 720 265 C 970 235, 1140 120, 1400 72"
          stroke={`url(#${gradId})`}
          strokeWidth="1.75"
          strokeDasharray="6 8"
          strokeLinecap="round"
        />

        <g>
          <circle cx="265" cy="455" r="9" fill="#2563EB" className="career-route-pulse motion-reduce:animate-none" />
          <circle cx="265" cy="455" r="3.5" fill="#2563EB" />
          <text x="265" y="437" textAnchor="middle" className="hidden sm:block fill-slate-500 text-[11px] font-semibold tracking-wider">CV</text>

          <circle cx="720" cy="265" r="9" fill="#635BFF" className="career-route-pulse motion-reduce:animate-none" style={{ animationDelay: '1.1s' }} />
          <circle cx="720" cy="265" r="3.5" fill="#635BFF" />
          <text x="720" y="246" textAnchor="middle" className="hidden sm:block fill-slate-500 text-[11px] font-semibold tracking-wider">Eşleşme</text>

          <circle cx="1185" cy="126" r="9" fill="#2563EB" className="career-route-pulse motion-reduce:animate-none" style={{ animationDelay: '2.2s' }} />
          <circle cx="1185" cy="126" r="3.5" fill="#2563EB" />
          <text x="1185" y="108" textAnchor="middle" className="hidden sm:block fill-slate-500 text-[11px] font-semibold tracking-wider">Hedef</text>
        </g>

        <g className="career-route-mover">
          <circle r="14" fill={`url(#${glowId})`} />
          <path d="M -5 -4 L 7 0 L -5 4 L -2 0 Z" fill="#635BFF" />
          <animateMotion dur="12s" repeatCount="indefinite" rotate="auto">
            <mpath href={`#${routeId}`} />
          </animateMotion>
        </g>
      </svg>
    </div>
  );
};
