import React from 'react';

interface LogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
  showTagline?: boolean;
}

export const Logo: React.FC<LogoProps> = ({
  variant = 'dark',
  compact = false,
  showTagline = false,
}) => {
  const isLightOnDark = variant === 'light';

  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={compact ? 32 : 38}
        height={compact ? 32 : 38}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Document backdrop */}
        <rect
          x="13"
          y="7"
          width="22"
          height="24"
          rx="4"
          stroke={isLightOnDark ? '#FFFFFF' : '#0B1E42'}
          strokeWidth="2.5"
          fill={isLightOnDark ? '#152D5B' : '#FFFFFF'}
        />
        {/* Rising bars inside document */}
        <rect x="18" y="21" width="3.2" height="6" rx="1" fill="#FF7A18" />
        <rect x="23" y="17" width="3.2" height="10" rx="1" fill="#FF7A18" />
        <rect x="28" y="13" width="3.2" height="14" rx="1" fill="#FF7A18" />
        {/* Open book base */}
        <path
          d="M6 27C11.5 27 18.5 29.5 24 35C29.5 29.5 36.5 27 42 27V39C36.5 39 29.5 41 24 44C18.5 41 11.5 39 6 39V27Z"
          fill={isLightOnDark ? '#FFFFFF' : '#0B1E42'}
        />
        <path
          d="M9 30C13.5 30 19 32 23 36.2V41C18.5 38.5 13.5 37 9 37V30Z"
          fill={isLightOnDark ? '#0B1E42' : '#FFFFFF'}
          fillOpacity={isLightOnDark ? '0.18' : '0.25'}
        />
        <path
          d="M39 30C34.5 30 29 32 25 36.2V41C29.5 38.5 34.5 37 39 37V30Z"
          fill={isLightOnDark ? '#0B1E42' : '#FFFFFF'}
          fillOpacity={isLightOnDark ? '0.18' : '0.25'}
        />
        {/* Orange Plus mark */}
        <path
          d="M37 4V12M33 8H41"
          stroke="#FF7A18"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-extrabold tracking-tight ${
            compact ? 'text-lg' : 'text-xl'
          } ${isLightOnDark ? 'text-white' : 'text-[#0B1E42]'}`}
        >
          Exposé<span className="text-[#FF7A18]">+</span>
        </span>
        {showTagline && (
          <span
            className={`text-[11px] font-medium mt-0.5 ${
              isLightOnDark ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            Ton exposé prêt, avec les sources
          </span>
        )}
      </div>
    </div>
  );
};
