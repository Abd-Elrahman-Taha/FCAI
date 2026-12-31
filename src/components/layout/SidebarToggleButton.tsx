import React from 'react';
import { motion } from 'framer-motion';

interface SidebarToggleButtonProps {
  isCollapsed: boolean;
  onToggle: () => void;
  isRtl?: boolean;
  className?: string;
}

/**
 * Frosted-glass animated sidebar toggle button for desktop & tablet screens.
 * Smoothly morphs the sidebar rail width and rotates the directional chevron
 * with spring physics whenever the sidebar expands or collapses.
 * Automatically mirrors horizontally in Arabic RTL so the rail sits on the right.
 */
export const SidebarToggleButton: React.FC<SidebarToggleButtonProps> = ({
  isCollapsed,
  onToggle,
  isRtl = false,
  className = '',
}) => {
  const label = isRtl
    ? isCollapsed
      ? 'توسيع القائمة الجانبية'
      : 'طي القائمة الجانبية'
    : isCollapsed
    ? 'Expand sidebar'
    : 'Collapse sidebar';

  return (
    <motion.button
      type="button"
      className={`icon-btn sb-toggle-btn ${isCollapsed ? 'is-collapsed' : 'is-expanded'} ${className}`.trim()}
      onClick={onToggle}
      aria-label={label}
      aria-expanded={!isCollapsed}
      title={label}
      whileTap={{ scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 460, damping: 28 }}
    >
      <svg
        className="sb-toggle-svg"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={isRtl ? { transform: 'scaleX(-1)' } : undefined}
        aria-hidden="true"
      >
        {/* Outer frame */}
        <rect x="3" y="4" width="18" height="16" rx="3.5" />

        {/* Soft glowing active sidebar rail fill */}
        <motion.rect
          x="3.75"
          y="4.75"
          height="14.5"
          rx="2.6"
          stroke="none"
          fill="currentColor"
          initial={false}
          animate={{
            width: isCollapsed ? 3.6 : 6.4,
            opacity: isCollapsed ? 0.16 : 0.28,
          }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        />

        {/* Animated divider line gliding between expanded & collapsed rail */}
        <motion.line
          y1="4.5"
          y2="19.5"
          initial={false}
          animate={{
            x1: isCollapsed ? 7.6 : 10.2,
            x2: isCollapsed ? 7.6 : 10.2,
          }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        />

        {/* Directional micro-chevron rotating smoothly 180deg */}
        <motion.path
          d="M16.2 9.2 L13.4 12 L16.2 14.8"
          initial={false}
          animate={{
            rotate: isCollapsed ? 180 : 0,
            x: isCollapsed ? -0.4 : 0.3,
          }}
          style={{ transformOrigin: '14.8px 12px' }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        />
      </svg>
    </motion.button>
  );
};

interface MobileMenuMorphIconProps {
  isOpen: boolean;
}

/**
 * Silky 3-bar <-> X morphing icon for the mobile bottom-dock Menu button.
 */
export const MobileMenuMorphIcon: React.FC<MobileMenuMorphIconProps> = ({ isOpen }) => {
  const spring = { type: 'spring' as const, stiffness: 420, damping: 30 };

  return (
    <svg
      className="sb-mobile-morph-svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {/* Top bar -> upper diagonal of X */}
      <motion.line
        x1="4"
        x2="20"
        y1="7"
        y2="7"
        initial={false}
        animate={isOpen ? { y: 5, rotate: 45 } : { y: 0, rotate: 0 }}
        style={{ transformOrigin: '12px 7px' }}
        transition={spring}
      />
      {/* Middle bar -> contracts smoothly */}
      <motion.line
        x1="4"
        x2="17"
        y1="12"
        y2="12"
        initial={false}
        animate={isOpen ? { scaleX: 0, opacity: 0 } : { scaleX: 1, opacity: 1 }}
        style={{ transformOrigin: '12px 12px' }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      />
      {/* Bottom bar -> lower diagonal of X */}
      <motion.line
        x1="4"
        x2="20"
        y1="17"
        y2="17"
        initial={false}
        animate={isOpen ? { y: -5, rotate: -45 } : { y: 0, rotate: 0 }}
        style={{ transformOrigin: '12px 17px' }}
        transition={spring}
      />
    </svg>
  );
};
