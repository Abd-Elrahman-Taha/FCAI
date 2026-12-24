import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import fcaiBgDark from '../../assets/fcai-bg-dark.jpg';
import fcaiBgLight from '../../assets/fcai-bg-light.jpg';

/**
 * AmbientMotionAura
 * Renders the FCAI BSU 3D Sculptural Liquid-Glass Background powered by GSAP:
 * - Continuous silky slow rotation, organic figure-8 floating drift, and gentle
 *   scale breathing on a dedicated hardware-accelerated layer (`contain: strict`).
 * - Continuous 360-degree rotating luminous caustic light halo behind the sculpture.
 * - Buttery mouse-follow parallax (`gsap.quickTo`) for subtle depth as the cursor moves.
 * - Eagerly decoded images so route navigation never delays `backdrop-filter` blur.
 */
export const AmbientMotionAura: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const causticRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const stage = stageRef.current;
    const parallax = parallaxRef.current;
    const caustic = causticRef.current;
    if (!stage || !parallax) return;

    const ctx = gsap.context(() => {
      // 1. Gentle continuous orbital rotation back-and-forth (keeps framing balanced on both themes)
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

      // 2. Uncoupled horizontal floating drift
      gsap.to(stage, {
        xPercent: 2.2,
        duration: 14,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
        force3D: true,
      });

      // 3. Uncoupled vertical floating drift (creates organic non-repeating figure-8 glide)
      gsap.to(stage, {
        yPercent: -2.4,
        duration: 11.5,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
        force3D: true,
      });

      // 4. Slow continuous 360-degree rotating luminous caustic halo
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

    // 5. Silky mouse-parallax sway using gsap.quickTo (zero React re-renders)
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
  }, []);

  return (
    <div
      className="fcai-aurora-bg fixed inset-0 pointer-events-none overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* Rotating Luminous Caustic Halo */}
      <div ref={causticRef} className="fcai-sculpture-caustic" />

      {/* Interactive Parallax Wrapper */}
      <div ref={parallaxRef} className="absolute inset-0 pointer-events-none">
        {/* GSAP Continuously Rotating & Floating 3D Sculpture Stage */}
        <div ref={stageRef} className="fcai-sculpture-stage">
          <img
            src={fcaiBgLight}
            alt=""
            loading="eager"
            decoding="sync"
            className="fcai-sculpture-img fcai-sculpture-img-light"
          />
          <img
            src={fcaiBgDark}
            alt=""
            loading="eager"
            decoding="sync"
            className="fcai-sculpture-img fcai-sculpture-img-dark"
          />
        </div>
      </div>

      {/* Subtle Edge Vignette keeping outer negative space clean & deep */}
      <div className="fcai-aurora-vignette" />
    </div>
  );
};
