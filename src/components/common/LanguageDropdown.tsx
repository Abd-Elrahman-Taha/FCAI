import React, { useEffect, useRef, useState } from 'react';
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
  const { language, setLanguage } = useAuth();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = LANGUAGE_OPTIONS.find(o => o.code === language) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="lang-dropdown"
      data-no-translate="true"
    >
      <button
        type="button"
        className={`lang-dropdown-trigger ${open ? 'is-open' : ''}`}
        onClick={() => setOpen(prev => !prev)}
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

      {open && (
        <div
          className={`popover menu lang-dropdown-menu ${align === 'start' ? 'align-start' : 'align-end'}`}
          role="listbox"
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
        </div>
      )}
    </div>
  );
};
