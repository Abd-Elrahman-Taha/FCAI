import React from 'react';
import { motion } from 'framer-motion';
import { Icon } from '../icons/Icon';
import { useAuth } from '../../context/AuthContext';
import { translateTextToArabic } from '../../i18n/arDictionary';
import type { Role } from '../../types';

export type Crumb = {
  label: string;
  href?: string;
} | [string, string?];

interface PageHeadProps {
  title: string;
  desc?: string;
  subtitle?: string;
  crumbs?: Crumb[];
  breadcrumbs?: Crumb[];
  actions?: React.ReactNode;
}

/** Visual identity per portal role (icon + label shown in the header chip) */
const ROLE_META: Record<Role, { label: string; labelAr: string; icon: string }> = {
  student: { label: 'Student Portal', labelAr: 'بوابة الطالب', icon: 'graduation' },
  doctor: { label: 'Faculty Portal', labelAr: 'بوابة أعضاء هيئة التدريس', icon: 'briefcase' },
  ta: { label: 'Teaching Assistant Portal', labelAr: 'بوابة الهيئة المعاونة', icon: 'users' },
  admin: { label: 'Administration Portal', labelAr: 'بوابة الإدارة', icon: 'shield' },
  employee: { label: 'Staff Portal', labelAr: 'بوابة الموظفين', icon: 'idCard' },
};

const formatToday = (lang: 'en' | 'ar') =>
  new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

export const PageHead: React.FC<PageHeadProps> = ({ title, desc, subtitle, crumbs, breadcrumbs, actions }) => {
  const { role, language } = useAuth();
  const isAr = language === 'ar';
  const rawCrumbs = breadcrumbs || crumbs;
  const effectiveDesc = subtitle || desc;
  const meta = ROLE_META[role] || ROLE_META.student;

  const tr = (text: string) => (isAr ? translateTextToArabic(text) : text);

  const normalizedCrumbs = rawCrumbs?.map(c => (Array.isArray(c) ? { label: c[0], href: c[1] } : c));

  return (
    <motion.section
      className="portal-hero"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Decorative layers */}
      <span className="portal-hero-glow" aria-hidden="true" />
      <span className="portal-hero-grid" aria-hidden="true" />

      <div className="portal-hero-top">
        <span className="portal-hero-chip">
          <Icon name={meta.icon} size="sm" />
          {isAr ? meta.labelAr : meta.label}
        </span>
        <span className="portal-hero-date">
          <span className="portal-hero-pulse" aria-hidden="true" />
          {formatToday(language)}
        </span>
      </div>

      {normalizedCrumbs && normalizedCrumbs.length > 0 && (
        <nav className="crumbs portal-hero-crumbs" aria-label={isAr ? 'مسار التنقل' : 'Breadcrumb'}>
          {normalizedCrumbs.map((crumb, idx) => {
            const isLast = idx === normalizedCrumbs.length - 1;
            const label = tr(crumb.label);
            return (
              <React.Fragment key={crumb.label + idx}>
                {idx > 0 && <Icon name="chevronRight" size="sm" className="sep" />}
                {crumb.href && !isLast ? (
                  <a href={crumb.href}>{label}</a>
                ) : (
                  <span className={isLast ? 'cur' : ''}>{label}</span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      )}

      <div className="page-head portal-hero-body">
        <div>
          <h1 className="portal-hero-title">{tr(title)}</h1>
          {effectiveDesc && <p>{tr(effectiveDesc)}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
    </motion.section>
  );
};
