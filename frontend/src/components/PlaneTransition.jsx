import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const PlaneTransitionContext = createContext({ flyTo: () => {} });

const FLIGHT_PATH_D = 'M 36 226 C 170 202, 245 104, 412 88 C 494 80, 558 58, 628 24';
const NAVIGATE_AT_MS = 380;
const FLIGHT_START_MS = 120;
const FLIGHT_DURATION_MS = 1200;
const EXIT_START_MS = 1420;
const TOTAL_DURATION_MS = 1860;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function PlaneTransitionProvider({ children }) {
  const navigate = useNavigate();
  const [state, setState] = useState(null); // null | { phase: 'entering' | 'exiting', eyebrow, title, subtitle }
  const activeRef = useRef(false);
  const timersRef = useRef([]);
  const rafRef = useRef(null);
  const pathRef = useRef(null);
  const trailRef = useRef(null);
  const planeGroupRef = useRef(null);
  const shadowRef = useRef(null);
  const destRingRef = useRef(null);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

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
      clearScheduled();
      document.body.style.overflow = 'hidden';

      setState({
        phase: 'entering',
        eyebrow: options.eyebrow || 'All set · Welcome aboard',
        title: options.title || 'Taking off to onboarding',
        subtitle: options.subtitle || 'Preparing your Campus Connect profile…',
      });

      // Perform the actual route swap seamlessly while the warm curtain covers the viewport
      timersRef.current.push(
        setTimeout(() => {
          navigate(targetPath);
        }, NAVIGATE_AT_MS)
      );

      // Drive exact tangent-aligned plane motion + synchronized dashed flight trail
      timersRef.current.push(
        setTimeout(() => {
          const pathEl = pathRef.current;
          const trailEl = trailRef.current;
          const planeEl = planeGroupRef.current;
          const shadowEl = shadowRef.current;
          const destRingEl = destRingRef.current;
          if (!pathEl || !planeEl) return;

          const totalLen = pathEl.getTotalLength();
          const startTime = performance.now();

          const tick = (now) => {
            const raw = Math.min(1, (now - startTime) / FLIGHT_DURATION_MS);
            const p = easeInOutCubic(raw);
            const dist = totalLen * p;
            const pt = pathEl.getPointAtLength(dist);
            const ptAhead = pathEl.getPointAtLength(Math.min(totalLen, dist + 2));
            const ptBehind = pathEl.getPointAtLength(Math.max(0, dist - 2));
            const angle = (Math.atan2(ptAhead.y - ptBehind.y, ptAhead.x - ptBehind.x) * 180) / Math.PI;

            const scale =
              raw < 0.1
                ? 0.72 + (raw / 0.1) * 0.28
                : raw > 0.88
                  ? 1 - ((raw - 0.88) / 0.12) * 0.18
                  : 1;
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
              shadowEl.setAttribute(
                'transform',
                `translate(${pt.x.toFixed(2)}, ${(pt.y + 18).toFixed(2)}) rotate(${angle.toFixed(2)}) scale(${(scale * 0.88).toFixed(3)})`
              );
              shadowEl.style.opacity = (opacity * 0.16).toFixed(3);
            }

            if (trailEl) {
              trailEl.style.strokeDashoffset = (100 - p * 100).toFixed(2);
            }

            if (destRingEl) {
              const ringProgress = Math.max(0, Math.min(1, (raw - 0.68) / 0.26));
              destRingEl.style.opacity = (0.35 + ringProgress * 0.65).toFixed(3);
              destRingEl.setAttribute('r', (7 + ringProgress * 7).toFixed(2));
            }

            if (raw < 1) {
              rafRef.current = requestAnimationFrame(tick);
            }
          };

          rafRef.current = requestAnimationFrame(tick);
        }, FLIGHT_START_MS)
      );

      // Gentle curtain dissolve revealing the loaded onboarding page underneath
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
          {/* Soft editorial atmospheric drifts */}
          <span className="plane-cloud plane-cloud-1" aria-hidden="true" />
          <span className="plane-cloud plane-cloud-2" aria-hidden="true" />
          <span className="plane-cloud plane-cloud-3" aria-hidden="true" />

          <div className="plane-transition-stage">
            <svg
              className="plane-flight-svg"
              viewBox="0 0 660 260"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="planeTrailGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#E4BD8B" stopOpacity="0.25" />
                  <stop offset="45%" stopColor="#CA827C" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#292827" stopOpacity="0.85" />
                </linearGradient>
                <linearGradient id="planeWingTop" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#F5EFE7" />
                </linearGradient>
                <linearGradient id="planeWingBottom" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F2DDD9" />
                  <stop offset="100%" stopColor="#E4C1BC" />
                </linearGradient>
              </defs>

              {/* Ghost reference path for exact geometry calculations */}
              <path ref={pathRef} d={FLIGHT_PATH_D} stroke="#E2DAD1" strokeOpacity="0.5" strokeWidth="1.5" strokeDasharray="3 8" />

              {/* Animated dashed flight trail */}
              <path
                ref={trailRef}
                d={FLIGHT_PATH_D}
                pathLength="100"
                stroke="url(#planeTrailGrad)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset="100"
              />

              {/* Departure node */}
              <circle cx="36" cy="226" r="11" fill="#CA827C" fillOpacity="0.16" />
              <circle cx="36" cy="226" r="4.5" fill="#CA827C" />

              {/* Destination node (expands smoothly as plane arrives) */}
              <circle
                ref={destRingRef}
                cx="628"
                cy="24"
                r="7"
                fill="#BDBB7C"
                fillOpacity="0.28"
                style={{ opacity: 0.35 }}
              />
              <circle cx="628" cy="24" r="4" fill="#4E4D23" />

              {/* Soft depth shadow beneath plane */}
              <g ref={shadowRef} transform="translate(36, 244) scale(0.7)" style={{ opacity: 0 }}>
                <path d="M 24 0 L -20 -11 L -12 0 L -20 11 Z" fill="#292827" />
              </g>

              {/* Geometric editorial paper plane (nose pointing +X for exact tangent rotation) */}
              <g ref={planeGroupRef} transform="translate(36, 226) scale(0.72)" style={{ opacity: 0 }}>
                {/* Upper wing */}
                <path
                  d="M 26 0 L -20 -14 L -10 0 Z"
                  fill="url(#planeWingTop)"
                  stroke="#292827"
                  strokeWidth="1.65"
                  strokeLinejoin="round"
                />
                {/* Lower wing */}
                <path
                  d="M 26 0 L -20 14 L -10 0 Z"
                  fill="url(#planeWingBottom)"
                  stroke="#292827"
                  strokeWidth="1.65"
                  strokeLinejoin="round"
                />
                {/* Inner coral crease fold */}
                <path
                  d="M 26 0 L -10 0 L -15 7 Z"
                  fill="#CA827C"
                  stroke="#292827"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
                {/* Crisp fuselage ridge */}
                <line x1="26" y1="0" x2="-10" y2="0" stroke="#292827" strokeWidth="1.3" strokeLinecap="round" />
                {/* Subtle golden glint */}
                <circle cx="14" cy="-5" r="1.4" fill="#E4BD8B" />
              </g>
            </svg>

            <div className="plane-transition-copy">
              <span className="eyebrow">{state.eyebrow}</span>
              <h2 className="font-display plane-transition-title">{state.title}</h2>
              <p className="muted plane-transition-sub">{state.subtitle}</p>
            </div>

            <div className="plane-progress-track" aria-hidden="true">
              <span className="plane-progress-bar" />
            </div>
          </div>
        </div>
      )}
    </PlaneTransitionContext.Provider>
  );
}

export function usePlaneTransition() {
  return useContext(PlaneTransitionContext);
}
