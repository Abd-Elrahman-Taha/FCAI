import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../icons/Icon';
import { passwordRules, type ValidationRule } from '../../utils/validationRules';
import type { ApiError } from '../../services/api';

export interface FieldRulesProps {
  rules: ValidationRule[];
  /** Compact inline wrap layout (default true for form fields) */
  compact?: boolean;
  className?: string;
}

/**
 * FieldRules
 * Displays live validation conditions directly beneath any backend-connected input:
 * - Red while NOT satisfied (`is-unmet`)
 * - Glowing emerald green the instant it IS satisfied (`is-met`)
 * Supports native Arabic & English automatically via AuthContext language.
 */
export const FieldRules: React.FC<FieldRulesProps> = ({ rules, compact = true, className = '' }) => {
  const { language } = useAuth();
  const isAr = language === 'ar';
  if (!rules || rules.length === 0) return null;

  return (
    <div
      className={`field-rules-list ${compact ? 'is-compact' : ''} ${className}`.trim()}
      dir={isAr ? 'rtl' : 'ltr'}
      data-no-translate="true"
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
  );
};

export interface PasswordStrengthRulesProps {
  password: string;
  confirmPassword?: string;
  currentPassword?: string;
  optional?: boolean;
  className?: string;
}

/**
 * PasswordStrengthRules
 * Dedicated live password-requirements checklist with animated strength bar:
 * - Every unmet rule glows crisp red.
 * - Every satisfied rule lights up in glowing emerald green immediately as you type.
 */
export const PasswordStrengthRules: React.FC<PasswordStrengthRulesProps> = ({
  password,
  confirmPassword,
  currentPassword,
  optional = false,
  className = '',
}) => {
  const { language } = useAuth();
  const isAr = language === 'ar';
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
      className={`pw-rules-box ${allMet ? 'is-all-met' : ''} ${className}`.trim()}
      dir={isAr ? 'rtl' : 'ltr'}
      data-no-translate="true"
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
