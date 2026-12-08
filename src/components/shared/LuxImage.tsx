import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface LuxImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClass?: string;
}

export const LuxImage: React.FC<LuxImageProps> = ({
  src,
  alt,
  className = '',
  aspectClass = 'aspect-[4/3]',
}) => {
  const [failed, setFailed] = useState(false);

  if (src.startsWith('editorial:') || failed || !src) {
    const isStone = src.includes('stone');
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative overflow-hidden flex items-center justify-center ${aspectClass} ${className}`}
        style={{
          background: isStone
            ? 'linear-gradient(135deg, #EAE0D5 0%, #D9C8B8 55%, #C7B09C 100%)'
            : 'linear-gradient(135deg, #F3E9E2 0%, #E7D4CE 55%, #D6B9B4 100%)',
        }}
      >
        <svg
          viewBox="0 0 240 180"
          className="w-full h-full opacity-55"
          aria-hidden="true"
        >
          <circle cx="120" cy="90" r="56" fill="none" stroke="#6E4E59" strokeWidth="0.8" />
          <circle cx="120" cy="90" r="38" fill="none" stroke="#A6824B" strokeWidth="0.7" strokeDasharray="3 3" />
          <path
            d="M120 34 C132 58, 132 122, 120 146 C108 122, 108 58, 120 34 Z"
            fill="none"
            stroke="#593B45"
            strokeWidth="0.9"
          />
          <path
            d="M64 90 C88 78, 152 78, 176 90 C152 102, 88 102, 64 90 Z"
            fill="none"
            stroke="#593B45"
            strokeWidth="0.9"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-end p-4 bg-gradient-to-t from-black/25 via-transparent to-transparent">
          <span className="text-[11px] tracking-wide text-white/95 font-medium text-center line-clamp-1">
            {alt}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[var(--bg-champagne)] ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-500 ease-out"
      />
    </div>
  );
};

export const EmptyVisualIcon: React.FC = () => (
  <div className="w-12 h-12 rounded-full flex items-center justify-center bg-[var(--bg-champagne)] text-[var(--accent-mauve)]">
    <Sparkles className="w-5 h-5" />
  </div>
);
