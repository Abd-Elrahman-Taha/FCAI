import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../context/AuthContext';
import type { Language } from '../../i18n/languageStore';
import { Icon } from '../icons/Icon';

interface LanguageOption {
  code: Language;
  label: string;
  short: string;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'ar', label: 'العربية', short: 'AR' },
];

export interface LanguageDropdownProps {
  /** Optional alignment override when rendered inside tight drawers */
  align?: 'end' | 'start';
}

export const LanguageDropdown: React.FC<LanguageDropdownProps> = ({ align = 'end' }) => {
  const { language, isRtl, setLanguage } = useAuth();
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = LANGUAGE_OPTIONS.find(o => o.code === language) ?? LANGUAGE_OPTIONS[0];

  const updateMenuPosition = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const menuWidth = 176;
    const top = Math.round(rect.bottom + 6);
    const alignLeftEdge = (align === 'start' && !isRtl) || (align === 'end' && isRtl);
    const preferredLeft = alignLeftEdge ? rect.left : rect.right - menuWidth;
    const clampedLeft = Math.round(Math.max(10, Math.min(preferredLeft, vw - menuWidth - 10)));
    setMenuStyle({
      position: 'fixed',
      top: `${top}px`,
      left: `${clampedLeft}px`,
      right: 'auto',
      width: `${menuWidth}px`,
      zIndex: 1350,
    });
  }, [align, isRtl]);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !rootRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  return (
    <div
      ref={rootRef}
      className="lang-dropdown"
      data-no-translate="true"
    >
      <button
        type="button"
        className={`lang-dropdown-trigger ${open ? 'is-open' : ''}`}
        onClick={() => {
          updateMenuPosition();
          setOpen(prev => !prev);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={language === 'ar' ? `اللغة المختارة: ${selected.label}` : `Selected language: ${selected.label}`}
        title={language === 'ar' ? 'تغيير اللغة' : 'Change language'}
      >
        <Icon name="globe" size="sm" className="lang-dropdown-globe" />
        <span className="lang-dropdown-value">{selected.label}</span>
        <Icon
          name="chevronDown"
          size="sm"
          className={`lang-dropdown-chevron ${open ? 'rotated' : ''}`}
        />
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          className={`popover menu lang-dropdown-menu portal-popover ${align === 'start' ? 'align-start' : 'align-end'}`}
          style={menuStyle}
          role="listbox"
          data-no-translate="true"
          aria-label={language === 'ar' ? 'اختر اللغة' : 'Choose language'}
        >
          {LANGUAGE_OPTIONS.map(opt => {
            const isSelected = opt.code === language;
            return (
              <button
                key={opt.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`lang-dropdown-option ${isSelected ? 'is-selected' : ''}`}
                onClick={() => {
                  setLanguage(opt.code);
                  setOpen(false);
                }}
              >
                <span className="lang-dropdown-option-label">{opt.label}</span>
                <span className="lang-dropdown-option-meta">
                  <span className="lang-dropdown-code">{opt.short}</span>
                  {isSelected && <Icon name="check" size="sm" className="lang-dropdown-check" />}
                </span>
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
};
