import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useUI } from '../../context/UIContext';
import { shouldUseMobileLiteMode } from '../../utils/devicePerformance';
import fcaiBgDark from '../../assets/fcai-bg-dark.jpg';
import fcaiBgLight from '../../assets/fcai-bg-light.jpg';

/**
 * AmbientMotionAura
 * Renders the FCAI BSU 3D Sculptural Liquid-Glass Background:
 * - Mounts ONLY the active theme's image (saves 50% VRAM on phones).
 * - On Desktop / High-capability devices: runs silky GSAP continuous gentle
 *   rotation, figure-8 floating drift, 360° rotating caustic light halo, and
 *   smooth cursor-follow parallax (`gsap.quickTo`).
 * - On Phones / Weak devices (<= 767px, coarse pointer, or <= 4 cores / <= 4GB RAM):
 *   disables continuous 60fps transforms & heavy blur(55px) caustic layers so
 *   mobile GPUs cache frosted glass layers cleanly and scroll at a steady 60fps.
 */
export const AmbientMotionAura: React.FC = () => {
  const { theme } = useUI();
  const [isLiteMode, setIsLiteMode] = useState<boolean>(() => shouldUseMobileLiteMode());

  const stageRef = useRef<HTMLDivElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const causticRef = useRef<HTMLDivElement | null>(null);

  // Track viewport switches between desktop & mobile cleanly
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsLiteMode(shouldUseMobileLiteMode());
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Desktop-only silky GSAP sculptural motion & pointer parallax
  useEffect(() => {
    if (isLiteMode) return;

    const stage = stageRef.current;
    const parallax = parallaxRef.current;
    const caustic = causticRef.current;
    if (!stage || !parallax) return;

    const ctx = gsap.context(() => {
      // 1. Gentle continuous orbital rotation & scale breathing
      gsap.fromTo(
        stage,
        { rotation: -7, scale: 1.04 },
        {
          rotation: 8,
          scale: 1.11,
          duration: 18,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          force3D: true,
        }
      );

      // 2. Uncoupled organic figure-8 drift
      gsap.to(stage, {
        xPercent: 2.2,
        duration: 14,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
        force3D: true,
      });
      gsap.to(stage, {
        yPercent: -2.4,
        duration: 11.5,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
        force3D: true,
      });

      // 3. Slow continuous 360-degree rotating luminous caustic halo
      if (caustic) {
        gsap.to(caustic, {
          rotation: 360,
          duration: 46,
          ease: 'none',
          repeat: -1,
          force3D: true,
        });
      }
    });

    // 4. Silky cursor parallax sway via gsap.quickTo
    const quickX = gsap.quickTo(parallax, 'x', { duration: 1.4, ease: 'power3.out' });
    const quickY = gsap.quickTo(parallax, 'y', { duration: 1.4, ease: 'power3.out' });
    const quickRot = gsap.quickTo(parallax, 'rotation', { duration: 1.6, ease: 'power3.out' });

    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      quickX(nx * -28);
      quickY(ny * -20);
      quickRot(nx * 2.2);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      ctx.revert();
    };
  }, [isLiteMode]);

  const activeBgSrc = theme === 'dark' ? fcaiBgDark : fcaiBgLight;

  return (
    <div
      className={`fcai-aurora-bg fixed inset-0 pointer-events-none overflow-hidden z-0 ${isLiteMode ? 'is-mobile-lite' : ''}`}
      aria-hidden="true"
    >
      {/* Heavy blur(55px) rotating caustic rendered on desktop only */}
      {!isLiteMode && <div ref={causticRef} className="fcai-sculpture-caustic" />}

      {/* Interactive Parallax Wrapper */}
      <div ref={parallaxRef} className="absolute inset-0 pointer-events-none">
        <div ref={stageRef} className="fcai-sculpture-stage">
          <img
            src={activeBgSrc}
            alt=""
            loading="eager"
            decoding={isLiteMode ? 'async' : 'sync'}
            className="fcai-sculpture-img fcai-sculpture-img-active"
          />
        </div>
      </div>

      {/* Subtle Edge Vignette keeping outer negative space clean & deep */}
      <div className="fcai-aurora-vignette" />
    </div>
  );
};
