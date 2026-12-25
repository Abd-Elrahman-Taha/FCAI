/**
 * Module A — Physical Rooms Management (Lecture Halls & Section Rooms)
 *
 * 100% Live Backend Integration (10 Confirmed Swagger Endpoints, Zero static/fakeApi):
 * Lecture Halls (5):
 * - GET    /api/admin/lecture-halls
 * - POST   /api/admin/lecture-halls
 * - GET    /api/admin/lecture-halls/{id}
 * - PUT    /api/admin/lecture-halls/{id}
 * - DELETE /api/admin/lecture-halls/{id}
 *
 * Section Rooms (5):
 * - GET    /api/admin/section-rooms
 * - POST   /api/admin/section-rooms
 * - GET    /api/admin/section-rooms/{id}
 * - PUT    /api/admin/section-rooms/{id}
 * - DELETE /api/admin/section-rooms/{id}
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import { getErrorCodes, getPhase4CodeLabel, hasErrorCode, PHASE4_ERROR_CODES } from '../../services/phase4Errors';
import type {
  LectureHallDto,
  LectureHallListItemDto,
  PaginationMetadata,
  SectionRoomDto,
  SectionRoomListItemDto,
} from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { Modal } from '../../components/common/Modal';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { ApiValidationList, FieldRules } from '../../components/common/FieldRules';
import {
  numberRangeRules,
  optionalTextRules,
  requiredTextRules,
} from '../../utils/validationRules';
import { useAuth } from '../../context/AuthContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { pickLocalized } from '../../i18n/localize';

type RoomTab = 'halls' | 'rooms';

interface RoomFormState {
  name: string;
  nameAr: string;
  capacity: string;
  sectorsCount: string;
  floor: string;
  floorAr: string;
  isActive: boolean;
}

const DEFAULT_FORM: RoomFormState = {
  name: '',
  nameAr: '',
  capacity: '120',
  sectorsCount: '1',
  floor: '',
  floorAr: '',
  isActive: true,
};

export const AdminRooms: React.FC<{ initialTab?: RoomTab }> = ({ initialTab = 'halls' }) => {
  const { showToast, language } = useAuth();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<RoomTab>(initialTab);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [minCapacityFilter, setMinCapacityFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = 15;

  // Separate strongly-typed lists (never merge distinct DTOs)
  const [halls, setHalls] = useState<LectureHallListItemDto[]>([]);
  const [sectionRooms, setSectionRooms] = useState<SectionRoomListItemDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create / Edit Modal
  const [editorMode, setEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<RoomFormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState<boolean>(false);
  const [formApiError, setFormApiError] = useState<ApiError | null>(null);
  const [formClientError, setFormClientError] = useState<string | null>(null);

  // Details Modal
  const [detailHall, setDetailHall] = useState<LectureHallDto | null>(null);
  const [detailRoom, setDetailRoom] = useState<SectionRoomDto | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);

  // Quick Toggle Active / Deactivate Confirmation or Busy State
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<{
    tab: RoomTab;
    id: number;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<ApiError | null>(null);

  const [searchInput, setSearchInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const { triggerImmediateSearch } = useSmartSearch({
    items: activeTab === 'halls' ? halls : sectionRooms,
    query: searchInput,
    clientFilter: (item, q) =>
      (item.name ?? '').toLowerCase().includes(q) ||
      (item.nameAr ?? '').toLowerCase().includes(q) ||
      (item.floor ?? '').toLowerCase().includes(q) ||
      (item.floorAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      setSearchQuery(q);
    },
  });

  const resetSearch = () => {
    setSearchInput('');
    setSearchQuery('');
  };

  const fetchData = useCallback(
    async (targetTab: RoomTab, targetPage: number, targetSearch: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const minCapNum = minCapacityFilter.trim() ? Number(minCapacityFilter.trim()) : undefined;
        const params = {
          IsActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
          MinCapacity: minCapNum !== undefined && !Number.isNaN(minCapNum) && minCapNum > 0 ? minCapNum : undefined,
          Search: targetSearch.trim() || undefined,
          Page: targetPage,
          PageSize: pageSize,
        };

        if (targetTab === 'halls') {
          const res = await api.rooms.lectureHalls.list(params);
          setHalls(res.items ?? []);
          setMeta(res.meta ?? null);
        } else {
          const res = await api.rooms.sectionRooms.list(params);
          setSectionRooms(res.items ?? []);
          setMeta(res.meta ?? null);
        }
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Could not load rooms.');
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, minCapacityFilter]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchData(activeTab, page, searchQuery);
    });
    return () => {
      active = false;
    };
  }, [activeTab, page, searchQuery, fetchData]);

  const handleSwitchTab = (tab: RoomTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setPage(1);
    setDetailHall(null);
    setDetailRoom(null);
  };

  const openCreateModal = () => {
    setFormApiError(null);
    setFormClientError(null);
    setEditingId(null);
    setForm({
      ...DEFAULT_FORM,
      capacity: activeTab === 'halls' ? '150' : '35',
      sectorsCount: '1',
    });
    setEditorMode('create');
  };

  const openEditModal = async (tab: RoomTab, id: number) => {
    setFormApiError(null);
    setFormClientError(null);
    setEditingId(id);
    setEditorMode('edit');
    setSaving(true);
    try {
      if (tab === 'halls') {
        const d = await api.rooms.lectureHalls.getById(id);
        setForm({
          name: d.name || '',
          nameAr: d.nameAr || '',
          capacity: String(d.capacity),
          sectorsCount: String(d.sectorsCount),
          floor: d.floor || '',
          floorAr: d.floorAr || '',
          isActive: d.isActive,
        });
      } else {
        const d = await api.rooms.sectionRooms.getById(id);
        setForm({
          name: d.name || '',
          nameAr: d.nameAr || '',
          capacity: String(d.capacity),
          sectorsCount: '1',
          floor: d.floor || '',
          floorAr: d.floorAr || '',
          isActive: d.isActive,
        });
      }
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Unable to load room details.', 'error');
      setEditorMode(null);
    } finally {
      setSaving(false);
    }
  };

  const openDetailsModal = async (tab: RoomTab, id: number) => {
    setLoadingDetail(true);
    setDetailHall(null);
    setDetailRoom(null);
    try {
      if (tab === 'halls') {
        const d = await api.rooms.lectureHalls.getById(id);
        setDetailHall(d);
      } else {
        const d = await api.rooms.sectionRooms.getById(id);
        setDetailRoom(d);
      }
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Unable to load details.', 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormApiError(null);
    setFormClientError(null);

    const nameTrim = form.name.trim();
    const nameArTrim = form.nameAr.trim();
    const cap = Number(form.capacity);
    const sectors = Number(form.sectorsCount);

    if (!nameTrim || !nameArTrim) {
      setFormClientError(
        isAr
          ? 'يرجى إدخال اسم القاعة باللغتين الإنجليزية والعربية.'
          : 'Please enter both the English and Arabic room names.'
      );
      return;
    }
    if (!Number.isInteger(cap) || cap < 1) {
      setFormClientError(
        isAr ? 'يجب أن تكون السعة عدداً صحيحاً موجباً.' : 'Capacity must be a positive whole number.'
      );
      return;
    }
    if (activeTab === 'halls' && (!Number.isInteger(sectors) || sectors < 1 || sectors > 20)) {
      setFormClientError(
        isAr ? 'يجب أن يكون عدد القطاعات بين 1 و 20.' : 'Sectors count must be a whole number between 1 and 20.'
      );
      return;
    }

    setSaving(true);
    try {
      if (activeTab === 'halls') {
        const payload = {
          name: nameTrim,
          nameAr: nameArTrim,
          capacity: cap,
          sectorsCount: sectors,
          floor: form.floor.trim() || null,
          floorAr: form.floorAr.trim() || null,
          isActive: form.isActive,
        };
        if (editorMode === 'create') {
          const res = await api.rooms.lectureHalls.create(payload);
          showToast(isAr ? 'تم إنشاء المدرج' : 'Lecture Hall Created', res.message, 'success');
        } else if (editingId !== null) {
          const res = await api.rooms.lectureHalls.update(editingId, payload);
          showToast(isAr ? 'تم تحديث المدرج' : 'Lecture Hall Updated', res.message, 'success');
        }
      } else {
        const payload = {
          name: nameTrim,
          nameAr: nameArTrim,
          capacity: cap,
          floor: form.floor.trim() || null,
          floorAr: form.floorAr.trim() || null,
          isActive: form.isActive,
        };
        if (editorMode === 'create') {
          const res = await api.rooms.sectionRooms.create(payload);
          showToast(isAr ? 'تم إنشاء قاعة السكشن' : 'Section Room Created', res.message, 'success');
        } else if (editingId !== null) {
          const res = await api.rooms.sectionRooms.update(editingId, payload);
          showToast(isAr ? 'تم تحديث قاعة السكشن' : 'Section Room Updated', res.message, 'success');
        }
      }
      setEditorMode(null);
      setEditingId(null);
      await fetchData(activeTab, page, searchQuery);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setFormApiError(err);
      } else {
        setFormClientError(err instanceof Error ? err.message : 'Save failed.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (tab: RoomTab, item: LectureHallListItemDto | SectionRoomListItemDto) => {
    setTogglingId(item.id);
    try {
      if (tab === 'halls') {
        const hall = item as LectureHallListItemDto;
        const res = await api.rooms.lectureHalls.update(hall.id, {
          name: hall.name || '',
          nameAr: hall.nameAr || '',
          capacity: hall.capacity,
          sectorsCount: hall.sectorsCount,
          floor: hall.floor,
          floorAr: hall.floorAr,
          isActive: !hall.isActive,
        });
        showToast(
          !hall.isActive ? (isAr ? 'تم تفعيل المدرج' : 'Hall Activated') : (isAr ? 'تم تعطيل المدرج' : 'Hall Deactivated'),
          res.message,
          'success'
        );
      } else {
        const room = item as SectionRoomListItemDto;
        const res = await api.rooms.sectionRooms.update(room.id, {
          name: room.name || '',
          nameAr: room.nameAr || '',
          capacity: room.capacity,
          floor: room.floor,
          floorAr: room.floorAr,
          isActive: !room.isActive,
        });
        showToast(
          !room.isActive ? (isAr ? 'تم تفعيل القاعة' : 'Room Activated') : (isAr ? 'تم تعطيل القاعة' : 'Room Deactivated'),
          res.message,
          'success'
        );
      }
      // Refresh strictly from backend after accepted mutation
      await fetchData(tab, page, searchQuery);
    } catch (err: unknown) {
      const codeLabel = hasErrorCode(err, PHASE4_ERROR_CODES.ROOM_IN_USE)
        ? getPhase4CodeLabel(PHASE4_ERROR_CODES.ROOM_IN_USE, language)
        : isAr
        ? 'تعذر التحديث'
        : 'Update Rejected';
      showToast(codeLabel, err instanceof Error ? err.message : 'Could not update status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const msg =
        deleteTarget.tab === 'halls'
          ? await api.rooms.lectureHalls.remove(deleteTarget.id)
          : await api.rooms.sectionRooms.remove(deleteTarget.id);
      showToast(isAr ? 'تم الحذف بنجاح' : 'Deleted Successfully', msg, 'success');
      setDeleteTarget(null);
      await fetchData(activeTab, page, searchQuery);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setDeleteError(err);
      } else {
        setDeleteError(new ApiError(err instanceof Error ? err.message : 'Delete failed.', 400));
      }
    } finally {
      setDeleting(false);
    }
  };

  const fieldErrors = (field: string): string[] => formApiError?.getFieldErrors(field) ?? [];
  const formCodes = formApiError ? getErrorCodes(formApiError) : [];
  const deleteCodes = deleteError ? getErrorCodes(deleteError) : [];

  const totalCount = meta?.totalCount ?? (activeTab === 'halls' ? halls.length : sectionRooms.length);

  return (
    <div className="space-y-5">
      <PageHead
        title="Physical Rooms Management"
        subtitle="Manage college lecture halls (with exam sectors) and practical section rooms directly with the FCAI BSU backend."
        breadcrumbs={[
          { label: 'College Admin', href: '#/admin/dashboard' },
          { label: 'Physical Rooms' },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/admin/timetable" className="btn btn-secondary btn-sm">
              <Icon name="calendar" size="sm" /> Weekly Timetable
            </a>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Icon name="plus" size="sm" />{' '}
              {activeTab === 'halls'
                ? isAr
                  ? 'إضافة مدرج محاضرات'
                  : 'New Lecture Hall'
                : isAr
                ? 'إضافة قاعة سكشن'
                : 'New Section Room'}
            </button>
          </div>
        }
      />

      {/* Tabs: Lecture Halls vs Section Rooms */}
      <div className="tabs">
        <button
          type="button"
          className={`tab ${activeTab === 'halls' ? 'active' : ''}`}
          onClick={() => handleSwitchTab('halls')}
        >
          <Icon name="building" size="sm" /> {isAr ? 'مدرجات المحاضرات' : 'Lecture Halls'}
        </button>
        <button
          type="button"
          className={`tab ${activeTab === 'rooms' ? 'active' : ''}`}
          onClick={() => handleSwitchTab('rooms')}
        >
          <Icon name="door" size="sm" /> {isAr ? 'قاعات السكاشن والمعامل' : 'Section Rooms'}
        </button>
      </div>

      {/* Filters & Search Bar */}
      <div className="card card-pad">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className="label text-xs">{isAr ? 'بحث بالاسم أو الطابق' : 'Search by name or floor'}</label>
            <div className="flex gap-2">
              <input
                type="text"
                className="input flex-1"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') triggerImmediateSearch();
                }}
                placeholder={
                  activeTab === 'halls'
                    ? isAr
                      ? 'ابحث باسم المدرج أو الطابق...'
                      : 'Search hall name or floor...'
                    : isAr
                    ? 'ابحث باسم القاعة أو المعمل...'
                    : 'Search section room or floor...'
                }
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => triggerImmediateSearch()}
              >
                <Icon name="search" size="sm" />
              </button>
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="label text-xs">{isAr ? 'الحالة' : 'Status'}</label>
            <select
              className="select w-full"
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
                setPage(1);
              }}
            >
              <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
              <option value="active">{isAr ? 'مفعّل فقط' : 'Active Only'}</option>
              <option value="inactive">{isAr ? 'معطّل فقط' : 'Inactive Only'}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="label text-xs">{isAr ? 'أدنى سعة' : 'Min Capacity'}</label>
            <input
              type="number"
              min={1}
              className="input w-full"
              value={minCapacityFilter}
              onChange={e => {
                setMinCapacityFilter(e.target.value);
                setPage(1);
              }}
              placeholder={isAr ? 'مثال: 50' : 'e.g. 50'}
            />
          </div>

          <div className="md:col-span-2 flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                resetSearch();
                setStatusFilter('all');
                setMinCapacityFilter('');
                setPage(1);
              }}
            >
              {isAr ? 'إعادة ضبط' : 'Reset'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void fetchData(activeTab, page, searchQuery)}
              title={isAr ? 'تحديث' : 'Refresh'}
            >
              <Icon name="refresh" size="sm" />
            </button>
          </div>
        </div>
      </div>

      {/* Results Table */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>{isAr ? 'تعذر تحميل القاعات' : 'Could not load rooms'}</h3>
          <p className="text-sm muted">{loadError}</p>
          <button
            type="button"
            className="btn btn-primary btn-sm mt-3"
            onClick={() => void fetchData(activeTab, page, searchQuery)}
          >
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : (activeTab === 'halls' ? halls.length : sectionRooms.length) === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name={activeTab === 'halls' ? 'building' : 'door'} size="lg" />
          </div>
          <h3>
            {activeTab === 'halls'
              ? isAr
                ? 'لا توجد مدرجات محاضرات'
                : 'No Lecture Halls Found'
              : isAr
              ? 'لا توجد قاعات سكاشن'
              : 'No Section Rooms Found'}
          </h3>
          <p className="text-sm muted">
            {isAr
              ? 'لا توجد نتائج مطابقة لعوامل التصفية الحالية. أضف قاعة جديدة للبدء في بناء الجدول والامتحانات.'
              : 'No rooms match your current filters. Create a room to start building timetables and exam committees.'}
          </p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={openCreateModal}>
            <Icon name="plus" size="sm" />{' '}
            {activeTab === 'halls'
              ? isAr
                ? 'إنشاء أول مدرج'
                : 'Create First Lecture Hall'
              : isAr
              ? 'إنشاء أول قاعة سكشن'
              : 'Create First Section Room'}
          </button>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="card-head">
            <h3>
              {activeTab === 'halls'
                ? isAr
                  ? 'مدرجات المحاضرات'
                  : 'Lecture Halls'
                : isAr
                ? 'قاعات السكاشن والمعامل'
                : 'Section Rooms'}{' '}
              <span className="text-xs muted font-normal">
                ({totalCount} {isAr ? 'سجل' : 'records'})
              </span>
            </h3>
          </div>

          <div className="table-responsive">
            <table className="table w-full">
              <thead>
                <tr>
                  <th>{isAr ? 'الاسم (إنجليزي / عربي)' : 'Name (EN / AR)'}</th>
                  <th>{isAr ? 'الطابق' : 'Floor'}</th>
                  <th>{isAr ? 'السعة' : 'Capacity'}</th>
                  {activeTab === 'halls' && <th>{isAr ? 'القطاعات' : 'Sectors'}</th>}
                  <th>{isAr ? 'حصص الفصل النشط' : 'Active Semester Sessions'}</th>
                  <th>{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="text-right">{isAr ? 'الإجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {activeTab === 'halls'
                  ? halls.map(hall => {
                      const primaryName = pickLocalized(hall.name, hall.nameAr, language);
                      const secondaryName = isAr ? hall.name : hall.nameAr;
                      const floorLabel = pickLocalized(hall.floor, hall.floorAr, language);
                      return (
                        <tr key={hall.id}>
                          <td>
                            <div className="font-semibold">{primaryName}</div>
                            {secondaryName && secondaryName !== primaryName && (
                              <div className="text-xs muted">{secondaryName}</div>
                            )}
                          </td>
                          <td className="text-sm">{floorLabel}</td>
                          <td>
                            <span className="badge badge-info no-dot">
                              {hall.capacity} {isAr ? 'مقعد' : 'seats'}
                            </span>
                          </td>
                          <td>
                            <span className="chip text-xs">
                              {hall.sectorsCount} {isAr ? 'قطاع' : hall.sectorsCount === 1 ? 'sector' : 'sectors'}
                            </span>
                          </td>
                          <td className="font-mono text-sm">{hall.activeSemesterSessionsCount}</td>
                          <td>
                            <span className={`badge no-dot ${hall.isActive ? 'badge-success' : 'badge-danger'}`}>
                              {hall.isActive ? (isAr ? 'مفعّل' : 'Active') : isAr ? 'معطّل' : 'Inactive'}
                            </span>
                          </td>
                          <td className="text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                onClick={() => void openDetailsModal('halls', hall.id)}
                              >
                                {isAr ? 'التفاصيل' : 'Details'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() => void openEditModal('halls', hall.id)}
                              >
                                {isAr ? 'تعديل' : 'Edit'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                disabled={togglingId === hall.id}
                                onClick={() => void handleToggleActive('halls', hall)}
                              >
                                {togglingId === hall.id
                                  ? '…'
                                  : hall.isActive
                                  ? isAr
                                    ? 'تعطيل'
                                    : 'Deactivate'
                                  : isAr
                                  ? 'تفعيل'
                                  : 'Activate'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-xs"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget({ tab: 'halls', id: hall.id, label: primaryName });
                                }}
                              >
                                {isAr ? 'حذف' : 'Delete'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  : sectionRooms.map(room => {
                      const primaryName = pickLocalized(room.name, room.nameAr, language);
                      const secondaryName = isAr ? room.name : room.nameAr;
                      const floorLabel = pickLocalized(room.floor, room.floorAr, language);
                      return (
                        <tr key={room.id}>
                          <td>
                            <div className="font-semibold">{primaryName}</div>
                            {secondaryName && secondaryName !== primaryName && (
                              <div className="text-xs muted">{secondaryName}</div>
                            )}
                          </td>
                          <td className="text-sm">{floorLabel}</td>
                          <td>
                            <span className="badge badge-info no-dot">
                              {room.capacity} {isAr ? 'مقعد' : 'seats'}
                            </span>
                          </td>
                          <td className="font-mono text-sm">{room.activeSemesterSessionsCount}</td>
                          <td>
                            <span className={`badge no-dot ${room.isActive ? 'badge-success' : 'badge-danger'}`}>
                              {room.isActive ? (isAr ? 'مفعّل' : 'Active') : isAr ? 'معطّل' : 'Inactive'}
                            </span>
                          </td>
                          <td className="text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                onClick={() => void openDetailsModal('rooms', room.id)}
                              >
                                {isAr ? 'التفاصيل' : 'Details'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() => void openEditModal('rooms', room.id)}
                              >
                                {isAr ? 'تعديل' : 'Edit'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                disabled={togglingId === room.id}
                                onClick={() => void handleToggleActive('rooms', room)}
                              >
                                {togglingId === room.id
                                  ? '…'
                                  : room.isActive
                                  ? isAr
                                    ? 'تعطيل'
                                    : 'Deactivate'
                                  : isAr
                                  ? 'تفعيل'
                                  : 'Activate'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-xs"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget({ tab: 'rooms', id: room.id, label: primaryName });
                                }}
                              >
                                {isAr ? 'حذف' : 'Delete'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="card-pad flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
              <span className="text-xs muted">
                {isAr
                  ? `صفحة ${meta.pageIndex} من ${meta.totalPages} (${meta.totalCount})`
                  : `Page ${meta.pageIndex} of ${meta.totalPages} (${meta.totalCount})`}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={!meta.hasPreviousPage && meta.pageIndex <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  {isAr ? 'السابق' : 'Previous'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={!meta.hasNextPage && meta.pageIndex >= meta.totalPages}
                  onClick={() => setPage(p => p + 1)}
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={editorMode !== null}
        onClose={() => !saving && setEditorMode(null)}
        title={
          editorMode === 'create'
            ? activeTab === 'halls'
              ? isAr
                ? 'إنشاء مدرج محاضرات جديد'
                : 'Create Lecture Hall'
              : isAr
              ? 'إنشاء قاعة سكشن جديدة'
              : 'Create Section Room'
            : activeTab === 'halls'
            ? isAr
              ? `تعديل المدرج #${editingId}`
              : `Edit Lecture Hall #${editingId}`
            : isAr
            ? `تعديل قاعة السكشن #${editingId}`
            : `Edit Section Room #${editingId}`
        }
        subtitle={
          activeTab === 'halls'
            ? isAr
              ? 'أدخل الاسم بالعربية والإنجليزية، السعة، الطابق، وعدد قطاعات الامتحانات.'
              : 'Provide bilingual hall name, capacity, floor, and exam sectors count.'
            : isAr
            ? 'أدخل الاسم بالعربية والإنجليزية، السعة، والطابق لقاعة السكشن أو المعمل.'
            : 'Provide bilingual room name, capacity, and floor for this section room.'
        }
        icon={activeTab === 'halls' ? 'building' : 'door'}
        size="md"
        busy={saving}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={saving}
              onClick={() => setEditorMode(null)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              form="room-editor-form"
              className="btn btn-primary btn-sm"
              disabled={saving}
            >
              {saving ? (isAr ? 'جارٍ الحفظ…' : 'Saving…') : isAr ? 'حفظ' : 'Save'}
            </button>
          </div>
        }
      >
        <form id="room-editor-form" className="space-y-4" onSubmit={handleSubmitForm} noValidate>
          {(formClientError || formApiError) && (
            <div className="alert alert-danger" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="space-y-1">
                {formCodes.length > 0 && (
                  <div className="flex gap-1.5 flex-wrap">
                    {formCodes.map(c => (
                      <span key={c} className="badge badge-danger no-dot text-xs">
                        {getPhase4CodeLabel(c, language)} ({c})
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-sm">{formClientError || formApiError?.message}</p>
                <ApiValidationList error={formApiError} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">{isAr ? 'الاسم بالإنجليزية *' : 'English Name *'}</label>
              <input
                type="text"
                className="input w-full"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder={activeTab === 'halls' ? 'e.g. Hall 1' : 'e.g. Lab 201'}
                required
              />
              <FieldRules rules={requiredTextRules(form.name, 1, 100)} compact />
              {fieldErrors('name').map((m, i) => (
                <p key={i} className="text-xs text-red-600 mt-1">{m}</p>
              ))}
            </div>

            <div>
              <label className="label">{isAr ? 'الاسم بالعربية *' : 'Arabic Name *'}</label>
              <input
                type="text"
                dir="rtl"
                className="input w-full"
                value={form.nameAr}
                onChange={e => setForm(f => ({ ...f, nameAr: e.target.value }))}
                placeholder={activeTab === 'halls' ? 'مثال: مدرج 1' : 'مثال: معمل 201'}
                required
              />
              <FieldRules rules={requiredTextRules(form.nameAr, 1, 100)} compact />
              {fieldErrors('nameAr').map((m, i) => (
                <p key={i} className="text-xs text-red-600 mt-1">{m}</p>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">{isAr ? 'الطابق (إنجليزي)' : 'Floor (EN)'}</label>
              <input
                type="text"
                className="input w-full"
                value={form.floor}
                onChange={e => setForm(f => ({ ...f, floor: e.target.value }))}
                placeholder="e.g. Ground Floor"
              />
              <FieldRules rules={optionalTextRules(form.floor, 60)} compact />
              {fieldErrors('floor').map((m, i) => (
                <p key={i} className="text-xs text-red-600 mt-1">{m}</p>
              ))}
            </div>

            <div>
              <label className="label">{isAr ? 'الطابق (عربي)' : 'Floor (AR)'}</label>
              <input
                type="text"
                dir="rtl"
                className="input w-full"
                value={form.floorAr}
                onChange={e => setForm(f => ({ ...f, floorAr: e.target.value }))}
                placeholder="مثال: الدور الأرضي"
              />
              <FieldRules rules={optionalTextRules(form.floorAr, 60)} compact />
              {fieldErrors('floorAr').map((m, i) => (
                <p key={i} className="text-xs text-red-600 mt-1">{m}</p>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">{isAr ? 'السعة القصوى (مقاعد) *' : 'Capacity (Seats) *'}</label>
              <input
                type="number"
                min={1}
                className="input w-full"
                value={form.capacity}
                onChange={e => setForm(f => ({ ...f, capacity: e.target.value }))}
                required
              />
              <FieldRules rules={numberRangeRules(form.capacity, 1, 2000, { integer: true })} compact />
              {fieldErrors('capacity').map((m, i) => (
                <p key={i} className="text-xs text-red-600 mt-1">{m}</p>
              ))}
            </div>

            {activeTab === 'halls' && (
              <div>
                <label className="label">{isAr ? 'عدد القطاعات (للامتحانات) *' : 'Exam Sectors Count *'}</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  className="input w-full"
                  value={form.sectorsCount}
                  onChange={e => setForm(f => ({ ...f, sectorsCount: e.target.value }))}
                  required
                />
                <FieldRules rules={numberRangeRules(form.sectorsCount, 1, 20, { integer: true })} compact />
                {fieldErrors('sectorsCount').map((m, i) => (
                  <p key={i} className="text-xs text-red-600 mt-1">{m}</p>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
            />
            <span>
              {isAr
                ? 'مفعّل ومتاح للجدول الدراسي ولجان الامتحانات'
                : 'Active and available for timetables & exam committees'}
            </span>
          </label>
        </form>
      </Modal>

      {/* Details Modal */}
      <Modal
        open={loadingDetail || detailHall !== null || detailRoom !== null}
        onClose={() => {
          setDetailHall(null);
          setDetailRoom(null);
        }}
        title={
          detailHall
            ? pickLocalized(detailHall.name, detailHall.nameAr, language)
            : detailRoom
            ? pickLocalized(detailRoom.name, detailRoom.nameAr, language)
            : isAr
            ? 'تفاصيل القاعة'
            : 'Room Details'
        }
        subtitle={
          detailHall
            ? isAr
              ? 'مدرج محاضرات'
              : 'Lecture Hall'
            : detailRoom
            ? isAr
              ? 'قاعة سكشن / معمل'
              : 'Section Room'
            : undefined
        }
        icon="info"
        size="md"
        footer={
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setDetailHall(null);
              setDetailRoom(null);
            }}
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
        }
      >
        {loadingDetail ? (
          <CardSkeleton count={2} />
        ) : (detailHall || detailRoom) && (
          (() => {
            const item = detailHall || detailRoom!;
            return (
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="info-tile">
                    <span className="text-xs muted block">{isAr ? 'الاسم بالإنجليزية' : 'English Name'}</span>
                    <strong>{item.name || '—'}</strong>
                  </div>
                  <div className="info-tile">
                    <span className="text-xs muted block">{isAr ? 'الاسم بالعربية' : 'Arabic Name'}</span>
                    <strong dir="rtl">{item.nameAr || '—'}</strong>
                  </div>
                  <div className="info-tile">
                    <span className="text-xs muted block">{isAr ? 'الطابق (إنجليزي)' : 'Floor (EN)'}</span>
                    <strong>{item.floor || '—'}</strong>
                  </div>
                  <div className="info-tile">
                    <span className="text-xs muted block">{isAr ? 'الطابق (عربي)' : 'Floor (AR)'}</span>
                    <strong dir="rtl">{item.floorAr || '—'}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="card p-3 text-center">
                    <span className="text-xs muted block">{isAr ? 'السعة' : 'Capacity'}</span>
                    <strong className="text-lg font-mono">{item.capacity}</strong>
                  </div>
                  {detailHall && (
                    <div className="card p-3 text-center">
                      <span className="text-xs muted block">{isAr ? 'القطاعات' : 'Sectors'}</span>
                      <strong className="text-lg font-mono">{detailHall.sectorsCount}</strong>
                    </div>
                  )}
                  <div className="card p-3 text-center">
                    <span className="text-xs muted block">{isAr ? 'حصص الفصل النشط' : 'Active Sessions'}</span>
                    <strong className="text-lg font-mono">{item.activeSemesterSessionsCount}</strong>
                  </div>
                  <div className="card p-3 text-center">
                    <span className="text-xs muted block">{isAr ? 'إجمالي الجدول' : 'Timetable Uses'}</span>
                    <strong className="text-lg font-mono">{item.totalTimetableEntriesCount}</strong>
                  </div>
                  <div className="card p-3 text-center">
                    <span className="text-xs muted block">{isAr ? 'لجان الامتحانات' : 'Exam Committees'}</span>
                    <strong className="text-lg font-mono">{item.totalExamCommitteesCount}</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="muted">{isAr ? 'حالة التفعيل' : 'Status'}</span>
                  <span className={`badge no-dot ${item.isActive ? 'badge-success' : 'badge-danger'}`}>
                    {item.isActive ? (isAr ? 'مفعّل' : 'Active') : isAr ? 'معطّل' : 'Inactive'}
                  </span>
                </div>
              </div>
            );
          })()
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={isAr ? 'تأكيد حذف القاعة' : 'Confirm Room Deletion'}
        subtitle={
          isAr
            ? 'لا يمكن حذف القاعة إذا كانت مرتبطة بأي حصة في الجدول أو لجنة امتحان.'
            : 'Rooms referenced by any timetable entry or exam committee cannot be deleted.'
        }
        icon="trash"
        tone="danger"
        size="sm"
        busy={deleting}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? (isAr ? 'جارٍ الحذف…' : 'Deleting…') : isAr ? 'تأكيد الحذف' : 'Confirm Delete'}
            </button>
          </div>
        }
      >
        {deleteTarget && (
          <div className="space-y-3">
            {deleteError && (
              <div className="alert alert-danger" role="alert">
                <Icon name="alertCircle" size="sm" />
                <div className="space-y-1">
                  {deleteCodes.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap">
                      {deleteCodes.map(c => (
                        <span key={c} className="badge badge-danger no-dot text-xs">
                          {getPhase4CodeLabel(c, language)} ({c})
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-sm">{deleteError.message}</p>
                </div>
              </div>
            )}
            <p className="text-sm">
              {isAr ? 'هل أنت متأكد من رغبتك في حذف' : 'Are you sure you want to permanently delete'}{' '}
              <strong>{deleteTarget.label}</strong>?
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};
