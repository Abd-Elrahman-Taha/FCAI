/**
 * Employee Portal Dashboard
 *
 * 100% Live Backend Integration (Zero static/mock data):
 * - GET /api/semesters/active (via ActiveSemesterCard)
 * - GET /api/employees/me
 */

import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { EmployeeProfileResponseDto } from '../../types/api';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { ActiveSemesterCard } from '../../components/common/ActiveSemesterCard';
import { useAuth } from '../../context/AuthContext';
import { pickLocalized } from '../../i18n/localize';

export const EmployeeDashboard: React.FC = () => {
  const { currentUser, profile: authProfile, language } = useAuth();
  const [profile, setProfile] = useState<EmployeeProfileResponseDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.profile.employee
      .getMe()
      .then(data => {
        if (!cancelled) setProfile(data);
      })
      .catch(() => {
        if (!cancelled) setProfile(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <CardSkeleton count={3} />;

  const empDisplayName =
    pickLocalized(profile?.fullNameEn || authProfile?.fullNameEn || currentUser?.name, profile?.fullNameAr || authProfile?.fullNameAr, language) ||
    (language === 'ar' ? 'موظف' : 'Staff Member');
  const departmentDisplay = pickLocalized(profile?.departmentName, profile?.departmentNameAr, language);

  return (
    <div className="space-y-6">
      <div className="hero">
        <div className="row-between wrap">
          <div>
            <div className="hero-chip mb-2">
              <Icon name="idCard" size="sm" /> Staff Portal · FCAI BSU
            </div>
            <h1 style={{ fontSize: '26px', fontWeight: 750 }}>
              {language === 'ar' ? `مرحباً، ${empDisplayName}` : `Welcome, ${empDisplayName}`}
            </h1>
            <p className="sub mt-2" style={{ fontSize: '14px' }}>
              {profile?.jobTitle || 'Administrative Staff'} · {departmentDisplay || 'FCAI BSU'}
            </p>
          </div>
          <div className="row gap-2 mt-2 wrap">
            <a href="#/employee/profile" className="btn btn-ice">
              <Icon name="user" /> My Profile
            </a>
            <a href="#/account-security" className="btn btn-hero-glass">
              <Icon name="shield" /> Account Security
            </a>
          </div>
        </div>
      </div>

      <ActiveSemesterCard />

      {profile && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">Department</span>
              <span className="kpi-ico info"><Icon name="building" /></span>
            </div>
            <div className="kpi-value" style={{ fontSize: '20px' }}>{departmentDisplay || '—'}</div>
            <div className="kpi-meta">{profile.jobTitle || '—'}</div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">Hire Date</span>
              <span className="kpi-ico primary"><Icon name="calendar" /></span>
            </div>
            <div className="kpi-value" style={{ fontSize: '20px' }}>{profile.hireDate}</div>
            <div className="kpi-meta">{profile.phoneNumber || 'No phone on file'}</div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">Account Status</span>
              <span className="kpi-ico info"><Icon name="shield" /></span>
            </div>
            <div className="kpi-value" style={{ fontSize: '20px' }}>{profile.isActive ? 'Active' : 'Inactive'}</div>
            <div className="kpi-meta">{profile.email}</div>
          </div>
        </div>
      )}
    </div>
  );
};
