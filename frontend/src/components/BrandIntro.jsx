import React, { useEffect, useState } from 'react';

const TOTAL_DURATION_MS = 2850;
const EXIT_START_MS = 2350;

export default function BrandIntro({ onComplete }) {
  const [phase, setPhase] = useState('playing'); // playing | exiting | done

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      setPhase('done');
      onComplete?.();
      return undefined;
    }

    const exitTimer = setTimeout(() => setPhase('exiting'), EXIT_START_MS);
    const doneTimer = setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, TOTAL_DURATION_MS);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setPhase('exiting');
    setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, 240);
  };

  if (phase === 'done') return null;

  return (
    <div
      className={`brand-intro-overlay ${phase === 'exiting' ? 'exiting' : ''}`}
      role="presentation"
      aria-label="Campus Connect brand introduction"
    >
      <div className="brand-intro-stage">
        <svg
          className="brand-intro-svg"
          viewBox="0 0 280 140"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle
            className="intro-glow"
            cx="140"
            cy="70"
            r="56"
            fill="url(#introGlowGrad)"
          />
          <path
            className="intro-arc intro-arc-top"
            d="M78 58 Q140 24 202 58"
            stroke="#E4BD8B"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            className="intro-arc intro-arc-bottom"
            d="M78 82 Q140 116 202 82"
            stroke="#D795B8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect
            className="intro-frame"
            x="118"
            y="28"
            width="44"
            height="84"
            rx="10"
            fill="#FFFCF8"
            stroke="#E2DAD1"
            strokeWidth="2.2"
          />
          <line
            className="intro-phone-detail"
            x1="133"
            y1="38"
            x2="147"
            y2="38"
            stroke="#CFC5B9"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle
            className="intro-pulse"
            cx="140"
            cy="70"
            r="14"
            stroke="#BDBB7C"
            strokeWidth="2"
          />
          <circle
            className="intro-dot-left"
            cx="140"
            cy="70"
            r="18"
            fill="#CA827C"
          />
          <circle
            className="intro-dot-right"
            cx="140"
            cy="70"
            r="18"
            fill="#83C5CC"
            fillOpacity="0.92"
          />

          <defs>
            <radialGradient id="introGlowGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E4BD8B" stopOpacity="0.32" />
              <stop offset="60%" stopColor="#D795B8" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#F3EFE9" stopOpacity="0" />
            </radialGradient>
          </defs>
        </svg>

        <div className="brand-intro-wordmark">
          <div className="font-display brand-intro-title">Campus Connect</div>
          <div className="brand-intro-tagline">
            Different campuses. One connected community.
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-secondary btn-sm brand-intro-skip"
        onClick={handleSkip}
      >
        Skip intro
      </button>
    </div>
  );
}
