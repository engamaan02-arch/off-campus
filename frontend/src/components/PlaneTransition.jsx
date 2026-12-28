import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const PlaneTransitionContext = createContext({ flyTo: () => {} });

const FLIGHT_PATH_D = 'M 54 274 C 210 250, 320 124, 540 108 C 668 98, 760 66, 852 24';
const NAVIGATE_AT_MS = 460;
const FLIGHT_START_MS = 110;
const FLIGHT_DURATION_MS = 1480;
const EXIT_START_MS = 1660;
const TOTAL_DURATION_MS = 2160;

// Smooth cinematic acceleration and silky deceleration
function easeInOutQuart(t) {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

export function PlaneTransitionProvider({ children }) {
  const navigate = useNavigate();
  const [state, setState] = useState(null);
  const activeRef = useRef(false);
  const targetRef = useRef('');
  const navigatedRef = useRef(false);
  const timersRef = useRef([]);
  const rafRef = useRef(null);
  const pathRef = useRef(null);
  const trailGlowRef = useRef(null);
  const trailCoreRef = useRef(null);
  const planeGroupRef = useRef(null);
  const shadowRef = useRef(null);
  const startPulseRef = useRef(null);
  const destRingRef = useRef(null);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const finishNow = useCallback(() => {
    clearScheduled();
    if (!navigatedRef.current && targetRef.current) {
      navigatedRef.current = true;
      navigate(targetRef.current);
    }
    setState((prev) => (prev ? { ...prev, phase: 'exiting' } : null));
    timersRef.current.push(
      setTimeout(() => {
        setState(null);
        activeRef.current = false;
        document.body.style.overflow = '';
        clearScheduled();
      }, 360)
    );
  }, [clearScheduled, navigate]);

  useEffect(() => {
    return () => {
      clearScheduled();
      document.body.style.overflow = '';
    };
  }, [clearScheduled]);

  const flyTo = useCallback(
    (targetPath, options = {}) => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (reducedMotion || activeRef.current) {
        navigate(targetPath);
        return;
      }

      activeRef.current = true;
      targetRef.current = targetPath;
      navigatedRef.current = false;
      clearScheduled();
      document.body.style.overflow = 'hidden';

      setState({
        phase: 'entering',
        fromLabel: options.fromLabel || 'ACCOUNT',
        toLabel: options.toLabel || 'ONBOARDING',
        eyebrow: options.eyebrow || 'All set · Welcome aboard',
        title: options.title || 'Taking off to onboarding',
        subtitle: options.subtitle || 'Preparing your Campus Connect profile…',
      });

      // Route swaps invisibly while the atmospheric glass curtain covers the screen
      timersRef.current.push(
        setTimeout(() => {
          if (!navigatedRef.current) {
            navigatedRef.current = true;
            navigate(targetPath);
          }
        }, NAVIGATE_AT_MS)
      );

      // 60fps tangent-aligned aerodynamic glide + dual-layer contrail ribbon
      timersRef.current.push(
        setTimeout(() => {
          const pathEl = pathRef.current;
          const glowEl = trailGlowRef.current;
          const coreEl = trailCoreRef.current;
          const planeEl = planeGroupRef.current;
          const shadowEl = shadowRef.current;
          const startPulseEl = startPulseRef.current;
          const destRingEl = destRingRef.current;
          if (!pathEl || !planeEl) return;

          const totalLen = pathEl.getTotalLength();
          const startTime = performance.now();

          const tick = (now) => {
            const raw = Math.min(1, (now - startTime) / FLIGHT_DURATION_MS);
            const p = easeInOutQuart(raw);
            const dist = totalLen * p;
            const pt = pathEl.getPointAtLength(dist);
            const ptAhead = pathEl.getPointAtLength(Math.min(totalLen, dist + 3));
            const ptBehind = pathEl.getPointAtLength(Math.max(0, dist - 3));
            const angle = (Math.atan2(ptAhead.y - ptBehind.y, ptAhead.x - ptBehind.x) * 180) / Math.PI;

            // Gentle banking scale curve (smooth liftoff -> cruise -> graceful recede)
            const scale =
              raw < 0.14
                ? 0.68 + (raw / 0.14) * 0.44
                : raw > 0.84
                  ? 1.12 - ((raw - 0.84) / 0.16) * 0.24
                  : 1.12;
            const opacity =
              raw < 0.08
                ? raw / 0.08
                : raw > 0.86
                  ? Math.max(0, 1 - (raw - 0.86) / 0.14)
                  : 1;

            planeEl.setAttribute(
              'transform',
              `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}) rotate(${angle.toFixed(2)}) scale(${scale.toFixed(3)})`
            );
            planeEl.style.opacity = opacity.toFixed(3);

            if (shadowEl) {
              const shadowDrop = 22 + Math.sin(raw * Math.PI) * 14;
              shadowEl.setAttribute(
                'transform',
                `translate(${(pt.x - 4).toFixed(2)}, ${(pt.y + shadowDrop).toFixed(2)}) rotate(${angle.toFixed(2)}) scale(${(scale * 0.86).toFixed(3)})`
              );
              shadowEl.style.opacity = (opacity * 0.14).toFixed(3);
            }

            const dashOffset = (100 - p * 100).toFixed(2);
            if (glowEl) glowEl.style.strokeDashoffset = dashOffset;
            if (coreEl) coreEl.style.strokeDashoffset = dashOffset;

            if (startPulseEl) {
              const sp = Math.min(1, raw / 0.35);
              startPulseEl.setAttribute('r', (6 + sp * 28).toFixed(2));
              startPulseEl.style.opacity = ((1 - sp) * 0.55).toFixed(3);
            }

            if (destRingEl) {
              const dp = Math.max(0, Math.min(1, (raw - 0.72) / 0.25));
              destRingEl.setAttribute('r', (8 + dp * 18).toFixed(2));
              destRingEl.style.opacity = (0.3 + (1 - dp * 0.45) * 0.55).toFixed(3);
            }

            if (raw < 1) {
              rafRef.current = requestAnimationFrame(tick);
            }
          };

          rafRef.current = requestAnimationFrame(tick);
        }, FLIGHT_START_MS)
      );

      // Soft mist dissolve revealing the mounted Onboarding Wizard beneath
      timersRef.current.push(
        setTimeout(() => {
          setState((prev) => (prev ? { ...prev, phase: 'exiting' } : null));
        }, EXIT_START_MS)
      );

      timersRef.current.push(
        setTimeout(() => {
          setState(null);
          activeRef.current = false;
          document.body.style.overflow = '';
          clearScheduled();
        }, TOTAL_DURATION_MS)
      );
    },
    [clearScheduled, navigate]
  );

  return (
    <PlaneTransitionContext.Provider value={{ flyTo }}>
      {children}

      {state && (
        <div
          className={`plane-transition-overlay ${state.phase === 'exiting' ? 'exiting' : ''}`}
          role="status"
          aria-live="polite"
          aria-label={state.title}
        >
          {/* Multi-layer parallax sky wisps for fluid forward velocity */}
          <div className="plane-sky-parallax" aria-hidden="true">
            <span className="plane-wisp plane-wisp-1" />
            <span className="plane-wisp plane-wisp-2" />
            <span className="plane-wisp plane-wisp-3" />
            <span className="plane-wisp plane-wisp-4" />
            <span className="plane-wisp plane-wisp-5" />
          </div>

          {/* Faint editorial coordinate grid lines */}
          <div className="plane-grid-backdrop" aria-hidden="true" />

          <div className="plane-transition-stage">
            <div className="plane-route-badge">
              <span className="plane-route-dot" />
              <span className="mono">{state.fromLabel}</span>
              <span className="plane-route-line" />
              <span className="mono">{state.toLabel}</span>
            </div>

            <svg
              className="plane-flight-svg"
              viewBox="0 0 900 320"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="planeTrailGlow" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#E4BD8B" stopOpacity="0" />
                  <stop offset="35%" stopColor="#E4BD8B" stopOpacity="0.45" />
                  <stop offset="70%" stopColor="#CA827C" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#83C5CC" stopOpacity="0.65" />
                </linearGradient>
                <linearGradient id="planeTrailCore" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#E4BD8B" stopOpacity="0.1" />
                  <stop offset="40%" stopColor="#CA827C" stopOpacity="0.78" />
                  <stop offset="100%" stopColor="#292827" stopOpacity="0.92" />
                </linearGradient>
                <linearGradient id="planeUpperWing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#F5EFE7" />
                </linearGradient>
                <linearGradient id="planeLowerWing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F2DDD9" />
                  <stop offset="100%" stopColor="#DCABA6" />
                </linearGradient>
                <filter id="planeSoftBlur" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="5" />
                </filter>
              </defs>

              {/* Delicate guide dotted arc */}
              <path
                ref={pathRef}
                d={FLIGHT_PATH_D}
                stroke="#CFC5B9"
                strokeOpacity="0.52"
                strokeWidth="1.6"
                strokeDasharray="3 9"
                strokeLinecap="round"
              />

              {/* Wide atmospheric contrail glow */}
              <path
                ref={trailGlowRef}
                d={FLIGHT_PATH_D}
                pathLength="100"
                stroke="url(#planeTrailGlow)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset="100"
                filter="url(#planeSoftBlur)"
              />

              {/* Crisp silk core trail */}
              <path
                ref={trailCoreRef}
                d={FLIGHT_PATH_D}
                pathLength="100"
                stroke="url(#planeTrailCore)"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset="100"
              />

              {/* Departure node + expanding pulse */}
              <circle ref={startPulseRef} cx="54" cy="274" r="6" stroke="#CA827C" strokeWidth="2" style={{ opacity: 0.5 }} />
              <circle cx="54" cy="274" r="10" fill="#CA827C" fillOpacity="0.16" />
              <circle cx="54" cy="274" r="4.8" fill="#CA827C" />

              {/* Destination node + arrival halo */}
              <circle ref={destRingRef} cx="852" cy="24" r="8" fill="#83C5CC" fillOpacity="0.28" style={{ opacity: 0.35 }} />
              <circle cx="852" cy="24" r="4.8" fill="#245D64" />

              {/* Soft floating ground shadow */}
              <g ref={shadowRef} transform="translate(54, 296) scale(0.65)" style={{ opacity: 0 }}>
                <path d="M 32 0 L -24 -15 L -12 0 L -24 15 Z" fill="#292827" filter="url(#planeSoftBlur)" />
              </g>

              {/* Sculpted minimalist origami plane (nose along +X for exact tangent angle) */}
              <g ref={planeGroupRef} transform="translate(54, 274) scale(0.72)" style={{ opacity: 0 }}>
                {/* Subtle trailing wind lines */}
                <line x1="-22" y1="-8" x2="-40" y2="-8" stroke="#CA827C" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />
                <line x1="-18" y1="0" x2="-46" y2="0" stroke="#E4BD8B" strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
                <line x1="-22" y1="8" x2="-36" y2="8" stroke="#83C5CC" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />

                {/* Upper sculpted wing */}
                <path
                  d="M 34 0 L -26 -18 L -11 -2 Z"
                  fill="url(#planeUpperWing)"
                  stroke="#292827"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                {/* Lower sculpted wing */}
                <path
                  d="M 34 0 L -26 18 L -11 2 Z"
                  fill="url(#planeLowerWing)"
                  stroke="#292827"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                {/* Center origami keel shadow */}
                <path
                  d="M 34 0 L -11 2 L -19 9 L -11 -2 Z"
                  fill="#CA827C"
                  stroke="#292827"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                {/* Crisp metallic nose ridge */}
                <line x1="34" y1="0" x2="-11" y2="0" stroke="#292827" strokeWidth="1.25" strokeLinecap="round" />
                {/* Accent gold spark near wingtip */}
                <circle cx="16" cy="-6" r="2" fill="#E4BD8B" />
              </g>
            </svg>

            <div className="plane-transition-copy">
              <span className="eyebrow" style={{ color: 'var(--coral-deep)' }}>{state.eyebrow}</span>
              <h2 className="font-display plane-transition-title">{state.title}</h2>
              <p className="muted plane-transition-sub">{state.subtitle}</p>
            </div>

            <div className="plane-progress-track" aria-hidden="true">
              <span className="plane-progress-bar" />
            </div>
          </div>

          <button type="button" className="btn btn-secondary btn-sm plane-skip-btn" onClick={finishNow}>
            Skip
          </button>
        </div>
      )}
    </PlaneTransitionContext.Provider>
  );
}

export function usePlaneTransition() {
  return useContext(PlaneTransitionContext);
}
