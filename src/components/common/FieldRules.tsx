import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../icons/Icon';
import { passwordRules, type ValidationRule } from '../../utils/validationRules';
import type { ApiError } from '../../services/api';

const CONTROL_SELECTOR = 'input, select, textarea';

function findAssociatedControls(anchor: HTMLElement): HTMLElement[] {
  // 1. Walk backward through preceding sibling elements inside the same field wrapper
  //    (covers both direct `<input /><FieldRules />` and wrapped `<div class="relative"><input /></div><FieldRules />`)
  let prev = anchor.previousElementSibling;
  while (prev) {
    if (prev.matches(CONTROL_SELECTOR)) {
      return [prev as HTMLElement];
    }
    if (!prev.classList.contains('field-rules-anchor')) {
      const nested = Array.from(prev.querySelectorAll<HTMLElement>(CONTROL_SELECTOR));
      if (nested.length > 0) {
        return nested;
      }
    }
    prev = prev.previousElementSibling;
  }

  // 2. Fallback: look for controls inside the direct parent that do not belong to another nested field
  const parent = anchor.parentElement;
  if (!parent) return [];

  const ownControls: HTMLElement[] = [];
  for (const child of Array.from(parent.children)) {
    if (child === anchor || child.classList.contains('field-rules-anchor')) continue;
    if (child.matches(CONTROL_SELECTOR)) {
      ownControls.push(child as HTMLElement);
    } else if (!child.querySelector('.field-rules-anchor')) {
      ownControls.push(...Array.from(child.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)));
    }
  }
  return ownControls;
}

/**
 * Tracks whether the user has focused and started typing/changing the exact
 * input associated with this validation block, or submitted its form.
 * - Hidden initially so forms and edit modals stay clean and uncluttered.
 * - Appears the moment the user focuses & starts typing/changing THAT input.
 * - Hides smoothly on blur once all rules are satisfied; stays visible in red
 *   if the user left an unmet requirement after typing or attempting submit.
 */
function useFieldInteraction(
  anchorRef: React.RefObject<HTMLDivElement | null>,
  allMet: boolean,
  alwaysShow: boolean
): boolean {
  const [isFocused, setIsFocused] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  useEffect(() => {
    if (alwaysShow) return;
    const anchor = anchorRef.current;
    if (!anchor) return;

    const controls = findAssociatedControls(anchor);
    const form = anchor.closest('form');

    const handleFocus = () => setIsFocused(true);
    const handleBlur = () => setIsFocused(false);
    const handleInputOrChange = () => setHasInteracted(true);
    const handleSubmit = () => setHasSubmitted(true);
    const handleReset = () => {
      setIsFocused(false);
      setHasInteracted(false);
      setHasSubmitted(false);
    };

    for (const ctrl of controls) {
      ctrl.addEventListener('focus', handleFocus);
      ctrl.addEventListener('blur', handleBlur);
      ctrl.addEventListener('input', handleInputOrChange);
      ctrl.addEventListener('change', handleInputOrChange);
    }
    if (form) {
      form.addEventListener('submit', handleSubmit, true);
      form.addEventListener('reset', handleReset);
    }

    return () => {
      for (const ctrl of controls) {
        ctrl.removeEventListener('focus', handleFocus);
        ctrl.removeEventListener('blur', handleBlur);
        ctrl.removeEventListener('input', handleInputOrChange);
        ctrl.removeEventListener('change', handleInputOrChange);
      }
      if (form) {
        form.removeEventListener('submit', handleSubmit, true);
        form.removeEventListener('reset', handleReset);
      }
    };
  }, [anchorRef, alwaysShow]);

  if (alwaysShow) return true;
  if (hasInteracted && isFocused) return true;
  if ((hasInteracted || hasSubmitted) && !allMet) return true;
  return false;
}

export interface FieldRulesProps {
  rules: ValidationRule[];
  /** Compact inline wrap layout (default true for form fields) */
  compact?: boolean;
  /** Force rules to always remain visible regardless of input interaction */
  alwaysShow?: boolean;
  className?: string;
}

/**
 * FieldRules
 * Displays live validation conditions directly beneath any backend-connected input
 * ONLY once the user clicks and starts typing/interacting with that specific input:
 * - Red while NOT satisfied (`is-unmet`)
 * - Glowing emerald green the instant it IS satisfied (`is-met`)
 * Supports native Arabic & English automatically via AuthContext language.
 */
export const FieldRules: React.FC<FieldRulesProps> = ({
  rules,
  compact = true,
  alwaysShow = false,
  className = '',
}) => {
  const { language } = useAuth();
  const isAr = language === 'ar';
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const allMet = Boolean(rules && rules.length > 0 && rules.every(r => r.met));
  const isVisible = useFieldInteraction(anchorRef, allMet, alwaysShow);

  if (!rules || rules.length === 0) return null;

  return (
    <div
      ref={anchorRef}
      className={`field-rules-anchor field-rules-collapse ${isVisible ? 'is-visible' : ''}`}
      data-no-translate="true"
      aria-hidden={!isVisible}
    >
      <div className="field-rules-collapse-inner">
        <div
          className={`field-rules-list ${compact ? 'is-compact' : ''} ${className}`.trim()}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-live="polite"
        >
          {rules.map((rule, idx) => (
            <span
              key={`${idx}-${rule.en}`}
              className={`field-rule-item ${rule.met ? 'is-met' : 'is-unmet'}`}
            >
              <span className="field-rule-icon" aria-hidden="true">
                <Icon name={rule.met ? 'checkCircle' : 'alertCircle'} size="sm" />
              </span>
              <span>{isAr ? rule.ar : rule.en}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export interface PasswordStrengthRulesProps {
  password: string;
  confirmPassword?: string;
  currentPassword?: string;
  optional?: boolean;
  alwaysShow?: boolean;
  className?: string;
}

/**
 * PasswordStrengthRules
 * Dedicated live password-requirements checklist with animated strength bar:
 * - Hidden until the user starts typing in the password field (or submits invalid).
 * - Every unmet rule glows crisp red.
 * - Every satisfied rule lights up in glowing emerald green immediately as you type.
 */
export const PasswordStrengthRules: React.FC<PasswordStrengthRulesProps> = ({
  password,
  confirmPassword,
  currentPassword,
  optional = false,
  alwaysShow = false,
  className = '',
}) => {
  const { language } = useAuth();
  const isAr = language === 'ar';
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const rules = passwordRules(password, {
    confirmPassword,
    currentPassword,
    isOptional: optional,
  });

  const metCount = rules.filter(r => r.met).length;
  const totalCount = rules.length;
  const percent = totalCount > 0 ? Math.round((metCount / totalCount) * 100) : 0;
  const isEmptyOptional = optional && !password;
  const allMet = metCount === totalCount;
  const isVisible = useFieldInteraction(anchorRef, allMet, alwaysShow);

  const strengthLabel = isEmptyOptional
    ? isAr
      ? 'اختياري — اتركه فارغاً لاستخدام كلمة المرور الافتراضية'
      : 'Optional — leave blank to use default password'
    : allMet
    ? isAr
      ? 'قوية ومطابقة لجميع الشروط ✓'
      : 'Strong — all requirements met ✓'
    : percent >= 60
    ? isAr
      ? `متوسطة (${metCount}/${totalCount})`
      : `Medium (${metCount}/${totalCount})`
    : isAr
    ? `ضعيفة (${metCount}/${totalCount})`
    : `Weak (${metCount}/${totalCount})`;

  const barTone = isEmptyOptional
    ? 'is-neutral'
    : allMet
    ? 'is-strong'
    : percent >= 60
    ? 'is-medium'
    : 'is-weak';

  return (
    <div
      ref={anchorRef}
      className={`field-rules-anchor field-rules-collapse ${isVisible ? 'is-visible' : ''}`}
      data-no-translate="true"
      aria-hidden={!isVisible}
    >
      <div className="field-rules-collapse-inner">
        <div
          className={`pw-rules-box ${allMet ? 'is-all-met' : ''} ${className}`.trim()}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-live="polite"
        >
          <div className="pw-rules-head">
            <span className="pw-rules-title">
              {isAr ? 'شروط كلمة المرور:' : 'Password Requirements:'}
            </span>
            <span className={`pw-strength-badge ${barTone}`}>{strengthLabel}</span>
          </div>

          <div className="pw-strength-track" aria-hidden="true">
            <div
              className={`pw-strength-fill ${barTone}`}
              style={{ width: isEmptyOptional ? '0%' : `${Math.max(percent, password ? 10 : 0)}%` }}
            />
          </div>

          <div className="field-rules-list pw-rules-grid">
            {rules.map((rule, idx) => (
              <span
                key={idx}
                className={`field-rule-item ${rule.met ? 'is-met' : 'is-unmet'}`}
              >
                <span className="field-rule-icon" aria-hidden="true">
                  <Icon name={rule.met ? 'checkCircle' : 'alertCircle'} size="sm" />
                </span>
                <span>{isAr ? rule.ar : rule.en}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/** Renders every backend field-level validation message from an ApiError inside a form alert */
export const ApiValidationList: React.FC<{ error: ApiError | null | undefined }> = ({ error }) => {
  if (!error) return null;
  const msgs = error.getAllValidationMessages();
  if (msgs.length === 0) return null;
  return (
    <ul className="list-disc pl-5 mt-1 text-xs space-y-0.5">
      {msgs.map((m, i) => (
        <li key={i}>{m}</li>
      ))}
    </ul>
  );
};
