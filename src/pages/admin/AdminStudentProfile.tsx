/**
 * Admin Student Profile Page (Dedicated Full Page — Not a Popup)
 *
 * Connected strictly to confirmed Swagger endpoint:
 * - GET /api/admin/students/{id}
 * Plus account status toggles:
 * - POST /api/admin/students/{id}/activate
 * - POST /api/admin/students/{id}/deactivate
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { StudentProfileResponseDto } from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';

export const AdminStudentProfile: React.FC<{ studentId: number }> = ({ studentId }) => {
  const { showToast } = useAuth();
  const [profile, setProfile] = useState<StudentProfileResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.people.students.getById(studentId);
      setProfile(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load student profile.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    let cancelled = false;
    api.people.students
      .getById(studentId)
      .then(data => {
        if (!cancelled) {
          setProfile(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load student profile.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const handleToggleActive = async () => {
    if (!profile) return;
    setToggling(true);
    try {
      const msg = profile.isActive
        ? await api.people.students.deactivate(profile.id)
        : await api.people.students.activate(profile.id);
      showToast(profile.isActive ? 'Student Deactivated' : 'Student Activated', msg, 'success');
      await loadProfile();
    } catch (err: unknown) {
      showToast('Action Failed', err instanceof Error ? err.message : 'Could not update account status.', 'error');
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        crumbs={[
          { label: 'Admin', href: '#/admin/dashboard' },
          { label: 'Students Directory', href: '#/admin/students' },
          { label: profile?.studentCode || `Student #${studentId}` },
          { label: 'Profile' },
        ]}
        title={profile ? `${profile.fullNameEn || 'Student Profile'}` : `Student #${studentId} Profile`}
        subtitle={
          profile
            ? `${profile.studentCode || ''} · ${profile.departmentName || 'Unassigned Department'} · ${profile.academicStatus || ''}`
            : 'Complete administrative student profile record.'
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/admin/students" className="btn btn-outline btn-sm">
              Back to Students
            </a>
            <a href={`#/admin/students/${studentId}/level`} className="btn btn-primary btn-sm">
              <Icon name="layers" size="sm" /> View Academic Level
            </a>
            {profile && (
              <button
                type="button"
                className={profile.isActive ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm'}
                disabled={toggling}
                onClick={() => void handleToggleActive()}
              >
                {toggling ? 'Updating...' : profile.isActive ? 'Deactivate Account' : 'Activate Account'}
              </button>
            )}
          </div>
        }
      />

      {loading ? (
        <CardSkeleton count={3} />
      ) : error || !profile ? (
        <div className="card card-pad state">
          <div className="state-art danger"><Icon name="alert" size="lg" /></div>
          <h3>Could not load student profile</h3>
          <p className="text-sm muted">{error || 'Student record not found.'}</p>
          <div className="flex gap-2 mt-3">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void loadProfile()}>
              Retry
            </button>
            <a href="#/admin/students" className="btn btn-outline btn-sm">Back to Directory</a>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card card-pad">
              <span className="text-xs muted">Student Code</span>
              <div className="text-2xl font-extrabold font-mono mt-1">{profile.studentCode || '—'}</div>
              <div className="text-xs muted mt-1">User ID #{profile.userId}</div>
            </div>
            <div className="card card-pad">
              <span className="text-xs muted">Cumulative GPA</span>
              <div className="text-2xl font-extrabold mt-1">{profile.cgpa.toFixed(2)}</div>
              <div className="text-xs muted mt-1">{profile.passedCredits} passed credit hours</div>
            </div>
            <div className="card card-pad">
              <span className="text-xs muted">Academic Status</span>
              <div className="mt-2 flex items-center gap-2 flex-wrap">
                <span className="chip chip-primary">{profile.academicStatus || '—'}</span>
                <span className={profile.isActive ? 'chip chip-primary' : 'chip chip-danger'}>
                  {profile.isActive ? 'Account Active' : 'Account Inactive'}
                </span>
              </div>
            </div>
            <div className="card card-pad">
              <span className="text-xs muted">Academic Warnings</span>
              <div className="text-2xl font-extrabold mt-1">{profile.totalWarningsCount}</div>
              <div className="text-xs muted mt-1">{profile.consecutiveWarningsCount} consecutive</div>
            </div>
          </div>

          {/* Personal & Contact Info + Academic Info */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card card-pad space-y-3">
              <h3 className="text-base font-bold pb-2 border-b border-slate-200 dark:border-slate-800">
                Personal &amp; Contact Information
              </h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4"><span className="muted">Full Name (EN)</span><b className="text-right">{profile.fullNameEn || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Full Name (AR)</span><b className="text-right" dir="rtl">{profile.fullNameAr || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">National ID</span><b className="font-mono">{profile.nationalId || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Date of Birth</span><b>{profile.dateOfBirth || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Gender</span><b>{profile.gender || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Nationality</span><b>{profile.nationality || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Email</span><b>{profile.email || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Phone</span><b className="font-mono">{profile.phone || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Governorate</span><b>{profile.governorate || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Address</span><b className="text-right">{profile.address || '—'}</b></div>
              </div>
            </div>

            <div className="card card-pad space-y-3">
              <h3 className="text-base font-bold pb-2 border-b border-slate-200 dark:border-slate-800">
                Enrollment &amp; Admission Record
              </h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4"><span className="muted">Department</span><b>{profile.departmentName || `#${profile.departmentId}`}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Admission Year</span><b>{profile.admissionYear}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Curriculum Version ID</span><b className="font-mono">#{profile.curriculumVersionId}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Academic Advisor</span><b>{profile.academicAdvisorName || 'Unassigned'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Secondary Track</span><b>{profile.secondaryTrack || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Secondary Certificate Year</span><b>{profile.secondaryCertificateYear}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Seat Number</span><b className="font-mono">{profile.seatNumber || '—'}</b></div>
                <div className="flex justify-between gap-4"><span className="muted">Secondary Score</span><b>{profile.secondaryScore}</b></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
