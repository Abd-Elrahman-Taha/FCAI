/**
 * Module B — My Availability Preferences (Doctor & Teaching Assistant)
 *
 * 100% Live Backend Integration (2 Confirmed Swagger Endpoints, Zero static/fakeApi):
 * - GET /api/preferences/me
 * - PUT /api/preferences/me
 *
 * Single-stage submission flow (no artificial lock/confirm workflow).
 * Editing is enabled strictly when `canEdit === true`.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import { getErrorCodes, getPhase4CodeLabel } from '../../services/phase4Errors';
import {
  DAYS_OF_WEEK,
  formatTimeRange,
  getDayLabel,
  toApiTime,
  toInputTime,
  type DayOfWeekName,
  type MyPreferencesDto,
} from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { ApiValidationList, FieldRules } from '../../components/common/FieldRules';
import { endTimeAfterStartRules } from '../../utils/validationRules';
import { useAuth } from '../../context/AuthContext';
import { formatDateTimeLocalized } from '../../i18n/localize';

interface DayRow {
  dayOfWeek: DayOfWeekName;
  startTime: string;
  endTime: string;
}

function getWindowBadge(status: string | null | undefined): string {
  switch (status) {
    case 'Open':
      return 'badge-success';
    case 'Upcoming':
      return 'badge-info';
    case 'Closed':
      return 'badge-danger';
    default:
      return 'badge-neutral';
  }
}

export const FacultyPreferences: React.FC = () => {
  const { role, showToast, language } = useAuth();
  const isAr = language === 'ar';

  const [prefs, setPrefs] = useState<MyPreferencesDto | null>(null);
  const [serverBannerMsg, setServerBannerMsg] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [rows, setRows] = useState<DayRow[]>([]);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveApiError, setSaveApiError] = useState<ApiError | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setSaveApiError(null);
    setClientError(null);
    try {
      const res = await api.preferences.me.get();
      setPrefs(res.data);
      setServerBannerMsg(res.message || '');
      const initialRows: DayRow[] = (res.data.days ?? []).map(d => ({
        dayOfWeek: (d.dayOfWeek as DayOfWeekName) || 'Saturday',
        startTime: toInputTime(d.startTime) || '09:00',
        endTime: toInputTime(d.endTime) || '15:00',
      }));
      setRows(initialRows);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load availability preferences.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadPreferences();
    });
    return () => {
      active = false;
    };
  }, [loadPreferences]);

  const usedDays = new Set(rows.map(r => r.dayOfWeek));

  const handleAddDay = () => {
    const nextDay = DAYS_OF_WEEK.find(d => !usedDays.has(d.value));
    if (!nextDay) return;
    setRows(prev => [...prev, { dayOfWeek: nextDay.value, startTime: '09:00', endTime: '15:00' }]);
  };

  const handleRemoveDay = (index: number) => {
    setRows(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateRow = (index: number, patch: Partial<DayRow>) => {
    setRows(prev => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefs?.canEdit) return;
    setSaveApiError(null);
    setClientError(null);

    // Validate unique days and valid time intervals
    const seen = new Set<string>();
    for (const r of rows) {
      if (seen.has(r.dayOfWeek)) {
        setClientError(
          isAr
            ? `اليوم "${getDayLabel(r.dayOfWeek, 'ar')}" مكرر؛ يجب اختيار كل يوم مرة واحدة فقط.`
            : `Day "${r.dayOfWeek}" is duplicated. Each day can appear only once.`
        );
        return;
      }
      seen.add(r.dayOfWeek);
      if (!r.startTime || !r.endTime || r.startTime >= r.endTime) {
        setClientError(
          isAr
            ? `وقت النهاية يجب أن يكون بعد وقت البداية في يوم ${getDayLabel(r.dayOfWeek, 'ar')}.`
            : `End time must be after start time for ${r.dayOfWeek}.`
        );
        return;
      }
    }

    setSaving(true);
    try {
      const res = await api.preferences.me.submit({
        semesterId: prefs.semesterId,
        days: rows.map(r => ({
          dayOfWeek: r.dayOfWeek,
          startTime: toApiTime(r.startTime),
          endTime: toApiTime(r.endTime),
        })),
      });
      setPrefs(res.data);
      setServerBannerMsg(res.message || '');
      setRows(
        (res.data.days ?? []).map(d => ({
          dayOfWeek: (d.dayOfWeek as DayOfWeekName) || 'Saturday',
          startTime: toInputTime(d.startTime) || '09:00',
          endTime: toInputTime(d.endTime) || '15:00',
        }))
      );
      showToast(isAr ? 'تم حفظ الرغبات بنجاح' : 'Preferences Saved', res.message, 'success');
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setSaveApiError(err);
      } else {
        setClientError(err instanceof Error ? err.message : 'Unable to submit preferences.');
      }
    } finally {
      setSaving(false);
    }
  };

  const portalLabel = role === 'ta' ? 'TA Portal' : 'Doctor Portal';
  const dashboardHref = role === 'ta' ? '#/ta/dashboard' : '#/doctor/dashboard';
  const errCodes = saveApiError ? getErrorCodes(saveApiError) : [];

  return (
    <div className="space-y-5">
      <PageHead
        title="My Availability Preferences"
        subtitle="Submit your preferred teaching days and time ranges for the active semester while the preference window is open."
        breadcrumbs={[
          { label: portalLabel, href: dashboardHref },
          { label: 'Availability Preferences' },
        ]}
        actions={
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadPreferences()}>
            <Icon name="refresh" size="sm" /> {isAr ? 'تحديث' : 'Refresh'}
          </button>
        }
      />

      {loading ? (
        <CardSkeleton count={3} />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>{isAr ? 'تعذر تحميل رغبات المواعيد' : 'Could Not Load Preferences'}</h3>
          <p className="text-sm muted">{loadError}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadPreferences()}>
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : prefs ? (
        <>
          {/* Semester & Window Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card kpi">
              <div className="kpi-top">
                <span className="kpi-label">{isAr ? 'الفصل الدراسي' : 'Semester'}</span>
                <span className="kpi-ico info"><Icon name="calendar" size="sm" /></span>
              </div>
              <div className="kpi-value" style={{ fontSize: '18px' }}>{prefs.semesterName || `#${prefs.semesterId}`}</div>
              <div className="kpi-meta text-xs">
                {prefs.preferenceStart
                  ? `${formatDateTimeLocalized(prefs.preferenceStart, language)} → ${formatDateTimeLocalized(prefs.preferenceEnd, language)}`
                  : isAr
                  ? 'لم تُحدَّد فترة الرغبات بعد'
                  : 'Preference window not scheduled'}
              </div>
            </div>

            <div className="card kpi">
              <div className="kpi-top">
                <span className="kpi-label">{isAr ? 'حالة فترة الرغبات' : 'Window Status'}</span>
                <span className="kpi-ico primary"><Icon name="clock" size="sm" /></span>
              </div>
              <div className="mt-2">
                <span className={`badge no-dot ${getWindowBadge(prefs.windowStatus)}`}>
                  {prefs.windowStatus || 'NotConfigured'}
                </span>
              </div>
              <div className="kpi-meta mt-2">
                {prefs.canEdit
                  ? isAr
                    ? 'التعديل متاح الآن'
                    : 'Editing is currently open'
                  : isAr
                  ? 'التعديل مغلق حالياً'
                  : 'Read-only right now'}
              </div>
            </div>

            <div className="card kpi">
              <div className="kpi-top">
                <span className="kpi-label">{isAr ? 'حالة التقديم' : 'Submission Status'}</span>
                <span className="kpi-ico info"><Icon name="checkCircle" size="sm" /></span>
              </div>
              <div className="mt-2 flex items-center gap-2 flex-wrap">
                <span className={`badge no-dot ${prefs.hasSubmitted ? 'badge-success' : 'badge-warning'}`}>
                  {prefs.hasSubmitted
                    ? isAr
                      ? 'تم التقديم'
                      : 'Submitted'
                    : isAr
                    ? 'لم يتم التقديم بعد'
                    : 'Not Submitted'}
                </span>
                {prefs.enteredByAdmin && (
                  <span className="badge badge-info no-dot">
                    {isAr ? 'أُدخلت بواسطة الإدارة' : 'Entered by Admin'}
                  </span>
                )}
              </div>
              <div className="kpi-meta mt-2">
                {(prefs.days ?? []).length} {isAr ? 'أيام محددة' : 'preferred days'}
              </div>
            </div>

            <div className="card kpi">
              <div className="kpi-top">
                <span className="kpi-label">{isAr ? 'إمكانية التعديل' : 'Can Edit'}</span>
                <span className="kpi-ico primary"><Icon name={prefs.canEdit ? 'unlock' : 'lock'} size="sm" /></span>
              </div>
              <div className="kpi-value" style={{ fontSize: '18px' }}>
                {prefs.canEdit ? (isAr ? 'نعم' : 'Yes') : isAr ? 'لا' : 'No'}
              </div>
              <div className="kpi-meta">
                {prefs.canEdit
                  ? isAr
                    ? 'يمكنك حفظ أو استبدال رغباتك'
                    : 'You may save or replace your days'
                  : isAr
                  ? 'يُسمح بالتعديل فقط أثناء فتح الفترة'
                  : 'Editing requires an open preference window'}
              </div>
            </div>
          </div>

          {/* Read-only explanation when canEdit === false */}
          {!prefs.canEdit && (
            <div className="alert alert-warning" role="status">
              <Icon name="lock" size="sm" />
              <div>
                <strong>{isAr ? 'التعديل غير متاح حالياً' : 'Editing Is Currently Disabled'}</strong>
                <p className="text-xs mt-0.5">
                  {serverBannerMsg ||
                    (isAr
                      ? `فترة تقديم الرغبات في حالة "${prefs.windowStatus || 'غير مفعلة'}". يمكنك استعراض رغباتك المسجلة فقط، وللتعديل خارج الفترة يرجى التواصل مع إدارة الكلية.`
                      : `The preference submission window is currently "${prefs.windowStatus || 'NotConfigured'}". You can review your recorded preferences below; contact College Administration for changes outside the window.`)}
                </p>
              </div>
            </div>
          )}

          {/* Submitted Preferences Summary / Single-Stage Editor */}
          <form className="card overflow-hidden" onSubmit={handleSave} noValidate>
            <div className="card-head wrap gap-3">
              <div>
                <h3>{isAr ? 'الأيام والأوقات المفضلة أسبوعياً' : 'Weekly Preferred Days & Time Ranges'}</h3>
                <p className="text-xs muted mt-0.5">
                  {isAr
                    ? 'اختر أيامك المفضلة من السبت إلى الجمعة مع تحديد وقت البداية والنهاية لكل يوم.'
                    : 'Select your preferred days (Saturday through Friday) and specify start/end times for each day.'}
                </p>
              </div>
              {prefs.canEdit && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={rows.length >= DAYS_OF_WEEK.length}
                  onClick={handleAddDay}
                >
                  <Icon name="plus" size="sm" /> {isAr ? 'إضافة يوم' : 'Add Day'}
                </button>
              )}
            </div>

            <div className="card-body space-y-4">
              {(clientError || saveApiError) && (
                <div className="alert alert-danger" role="alert">
                  <Icon name="alertCircle" size="sm" />
                  <div className="space-y-1">
                    {errCodes.length > 0 && (
                      <div className="flex gap-1.5 flex-wrap">
                        {errCodes.map(c => (
                          <span key={c} className="badge badge-danger no-dot text-xs">
                            {getPhase4CodeLabel(c, language)} ({c})
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-sm">{clientError || saveApiError?.message}</p>
                    <ApiValidationList error={saveApiError} />
                  </div>
                </div>
              )}

              {rows.length === 0 ? (
                <div className="state" style={{ padding: '28px 16px' }}>
                  <Icon name="calendar" size="lg" className="muted" />
                  <p className="text-sm muted">
                    {isAr
                      ? 'لم تقم بإضافة أي أيام مفضلة لهذا الفصل الدراسي بعد.'
                      : 'No preferred availability days have been added for this semester yet.'}
                  </p>
                  {prefs.canEdit && (
                    <button type="button" className="btn btn-primary btn-sm mt-2" onClick={handleAddDay}>
                      <Icon name="plus" size="sm" /> {isAr ? 'إضافة أول يوم' : 'Add First Day'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {prefs.canEdit && (
                    <FieldRules
                      rules={[
                        {
                          en: 'No duplicate days selected',
                          ar: 'عدم تكرار نفس اليوم أكثر من مرة',
                          met: new Set(rows.map(r => r.dayOfWeek)).size === rows.length,
                        },
                        {
                          en: 'Every day has End Time after Start Time',
                          ar: 'وقت النهاية بعد وقت البداية في كل يوم',
                          met: rows.every(r => Boolean(r.startTime && r.endTime && r.endTime > r.startTime)),
                        },
                      ]}
                      compact
                    />
                  )}
                  {rows.map((row, idx) => (
                    <div
                      key={`${row.dayOfWeek}-${idx}`}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                    >
                      <div className="sm:col-span-4">
                        <label className="label text-xs">{isAr ? 'اليوم' : 'Day of Week'}</label>
                        <select
                          className="select w-full"
                          value={row.dayOfWeek}
                          disabled={!prefs.canEdit || saving}
                          onChange={e => handleUpdateRow(idx, { dayOfWeek: e.target.value as DayOfWeekName })}
                        >
                          {DAYS_OF_WEEK.map(d => {
                            const takenByOther = usedDays.has(d.value) && d.value !== row.dayOfWeek;
                            return (
                              <option key={d.value} value={d.value} disabled={takenByOther}>
                                {isAr ? d.ar : d.en}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="label text-xs">{isAr ? 'من الساعة' : 'Start Time'}</label>
                        <input
                          type="time"
                          className="input w-full"
                          value={row.startTime}
                          disabled={!prefs.canEdit || saving}
                          onChange={e => handleUpdateRow(idx, { startTime: e.target.value })}
                          required
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="label text-xs">{isAr ? 'إلى الساعة' : 'End Time'}</label>
                        <input
                          type="time"
                          className="input w-full"
                          value={row.endTime}
                          disabled={!prefs.canEdit || saving}
                          onChange={e => handleUpdateRow(idx, { endTime: e.target.value })}
                          required
                        />
                        {prefs.canEdit && (
                          <FieldRules rules={endTimeAfterStartRules(row.startTime, row.endTime)} compact />
                        )}
                      </div>

                      <div className="sm:col-span-2 flex justify-end">
                        {prefs.canEdit ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            disabled={saving}
                            onClick={() => handleRemoveDay(idx)}
                          >
                            <Icon name="trash" size="sm" /> {isAr ? 'حذف' : 'Remove'}
                          </button>
                        ) : (
                          <span className="text-xs muted font-mono">
                            {formatTimeRange(toApiTime(row.startTime), toApiTime(row.endTime), language)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {prefs.canEdit && (
              <div className="card-foot flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs muted">
                  {isAr
                    ? 'الحفظ يستبدل قائمة الأيام المسجلة بالكامل فوراً (خطوة واحدة).'
                    : 'Saving submits or replaces your weekly availability preferences in a single step.'}
                </span>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  <Icon name="checkCircle" size="sm" />{' '}
                  {saving
                    ? isAr
                      ? 'جارٍ الحفظ…'
                      : 'Saving…'
                    : isAr
                    ? 'حفظ رغبات المواعيد'
                    : 'Save Preferences'}
                </button>
              </div>
            )}
          </form>
        </>
      ) : null}
    </div>
  );
};
