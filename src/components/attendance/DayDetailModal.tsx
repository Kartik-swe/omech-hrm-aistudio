/**
 * Day Detail & Punch Correction Modal (FID 2)
 * Fetches Disp_At_Attendance, saves via Iu_At_Attendance, and clears via Del_At_Attendance.
 * All attendance metrics come from the server; zero client-side calculations.
 */

import React, { useEffect, useState } from 'react';
import { ApiAttendanceStatusOption } from '../../types';
import {
  useAttendanceDayDetail,
  useClearAttendance,
  useSaveAttendance,
} from '../../hooks/useApi';
import { usePermission } from '../../hooks/usePermission';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../services/api/client';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { badgeStyleFromHex } from '../../utils/color';
import { todayInputDate } from '../../utils/date';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';

const ATTENDANCE_FID = 2;
const TIME_DISABLED_STATUSES = new Set([2, 4, 5, 6]); // Absent, Leave, Holiday, Weekly off

interface DayDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeSrno: number | null;
  date: string; // yyyy-MM-dd
  statuses: ApiAttendanceStatusOption[];
  todayInput?: string;
}

export function DayDetailModal({
  isOpen,
  onClose,
  employeeSrno,
  date,
  statuses,
  todayInput,
}: DayDetailModalProps) {
  const { success, error } = useToast();
  const { canAdd, canEdit, canDelete } = usePermission(ATTENDANCE_FID);

  const maxDate = todayInput || todayInputDate();
  const isFutureDate = Boolean(date && maxDate && date > maxDate);
  const canModify = (canAdd || canEdit) && !isFutureDate;
  const canClear = canDelete && !isFutureDate;

  const {
    data: detail,
    isLoading,
    isFetching,
  } = useAttendanceDayDetail(employeeSrno, date, isOpen);

  const saveMutation = useSaveAttendance();
  const clearMutation = useClearAttendance();

  const [isEditing, setIsEditing] = useState(false);
  const [statusSrno, setStatusSrno] = useState<number>(0);
  const [inTime, setInTime] = useState<string>('');
  const [outTime, setOutTime] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Sync local edit state whenever server detail arrives
  useEffect(() => {
    if (!detail) return;
    setStatusSrno(detail.isMarked ? detail.attStatusSrno : 0);
    setInTime(detail.inTime || '');
    setOutTime(detail.outTime || '');
    setRemarks(detail.remarks || '');
    setIsEditing(false);
  }, [detail]);

  if (!isOpen) return null;

  const timesDisabled = TIME_DISABLED_STATUSES.has(statusSrno);

  const handleStatusChange = (nextStatus: number) => {
    setStatusSrno(nextStatus);
    if (TIME_DISABLED_STATUSES.has(nextStatus)) {
      setInTime('');
      setOutTime('');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeSrno) return;
    if (isFutureDate) {
      error('Future dates cannot be marked.');
      return;
    }

    try {
      const res = await saveMutation.mutateAsync({
        employeeSrno,
        attDate: date,
        inTime: timesDisabled ? '' : inTime,
        outTime: timesDisabled ? '' : outTime,
        attStatusSrno: statusSrno,
        remarks: remarks.slice(0, 250),
      });

      const lateSuffix = res.lateMin > 0 ? ` late ${res.lateMin} min` : '';
      success(`Saved: ${res.employeeCode} ${res.attDate} ${res.attStatusName}${lateSuffix}`);
      setIsEditing(false);
      onClose();
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to save attendance.');
      }
    }
  };

  const handleConfirmClear = async () => {
    if (!detail?.attendanceSrno) return;
    try {
      await clearMutation.mutateAsync(detail.attendanceSrno);
      success(`Cleared attendance mark for ${detail.employeeName} on ${detail.attDate}.`);
      setConfirmClearOpen(false);
      onClose();
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to clear attendance mark.');
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-stone-900 border border-stone-700 w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-stone-950 px-5 py-4 border-b border-stone-800 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-amber-500 uppercase tracking-wider">
              Attendance Day Record
            </div>
            <h3 className="font-display font-bold text-lg text-stone-100">
              {detail?.employeeName || 'Loading Worker...'}
            </h3>
            <div className="text-xs text-stone-400 font-mono">
              Date: <span className="text-stone-200 font-semibold">{detail?.attDate || date}</span>
              {detail?.employeeCode && <> • Code: {detail.employeeCode}</>}
              {detail?.departmentName && <> • {detail.departmentName}</>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-200 border border-stone-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {isLoading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-stone-400 text-xs font-mono">
            <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
            <span>Loading attendance details...</span>
          </div>
        ) : !detail ? (
          <div className="p-8 text-center text-stone-400 text-xs font-mono">
            Unable to load day record.
          </div>
        ) : (
          <div className="p-5 space-y-4 text-xs">
            {/* Shift & Holiday Info */}
            <div className="grid grid-cols-2 gap-3 bg-stone-950 p-3 border border-stone-800">
              <div>
                <span className="text-stone-500 block text-[10px] uppercase font-mono">
                  Assigned Shift
                </span>
                <span className="text-stone-200 font-medium">
                  {detail.shiftName || 'Standard'}
                </span>
                {detail.shiftTime && (
                  <span className="block text-[11px] text-stone-400 font-mono">
                    {detail.shiftTime}
                  </span>
                )}
              </div>
              <div>
                <span className="text-stone-500 block text-[10px] uppercase font-mono">
                  Record State
                </span>
                <span className="text-stone-200 font-medium font-mono">
                  {detail.isMarked ? 'Marked' : 'Not marked'}
                </span>
                {detail.lastSavedOn && (
                  <span className="block text-[10px] text-stone-400 font-mono">
                    Saved: {detail.lastSavedOn}
                  </span>
                )}
              </div>
            </div>

            {detail.holidayName && (
              <div className="p-2.5 bg-stone-950 border border-amber-500/40 text-amber-300 flex items-center gap-2 font-mono text-[11px]">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Declared Holiday: {detail.holidayName}</span>
              </div>
            )}

            {isFutureDate && (
              <div className="p-2.5 bg-stone-950 border border-stone-700 text-stone-400 font-mono text-[11px]">
                Future dates cannot be marked or edited.
              </div>
            )}

            {!isEditing ? (
              /* Read-Only View */
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-stone-950 border border-stone-800">
                    <span className="text-stone-500 block text-[10px] uppercase font-mono">
                      Status
                    </span>
                    <span
                      style={badgeStyleFromHex(detail.colorHex)}
                      className="inline-block mt-1 font-semibold uppercase px-2 py-0.5 text-[11px] border"
                    >
                      {detail.attStatusName || 'Not marked'} ({detail.shortName || '-'})
                    </span>
                  </div>

                  <div className="p-3 bg-stone-950 border border-stone-800">
                    <span className="text-stone-500 block text-[10px] uppercase font-mono">
                      Discipline / Late
                    </span>
                    <span className="font-mono text-sm block mt-1">
                      {detail.lateMin > 0 ? (
                        <span className="text-amber-400 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Late ({detail.lateMin} min)</span>
                        </span>
                      ) : detail.inTime ? (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>On Time</span>
                        </span>
                      ) : (
                        <span className="text-stone-500">—</span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-stone-950 border border-stone-800">
                    <span className="text-stone-500 block text-[10px] uppercase font-mono">
                      In Time
                    </span>
                    <span className="font-mono text-sm text-stone-200 block mt-1">
                      {detail.inTime || '—'}
                    </span>
                  </div>
                  <div className="p-3 bg-stone-950 border border-stone-800">
                    <span className="text-stone-500 block text-[10px] uppercase font-mono">
                      Out Time
                    </span>
                    <span className="font-mono text-sm text-stone-200 block mt-1">
                      {detail.outTime || '—'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-stone-950 border border-stone-800">
                    <span className="text-stone-500 block text-[10px] uppercase font-mono">
                      Work Hours
                    </span>
                    <span className="font-mono text-sm text-stone-200 block mt-1">
                      {detail.workHours} hrs
                    </span>
                  </div>
                  <div className="p-3 bg-stone-950 border border-stone-800">
                    <span className="text-stone-500 block text-[10px] uppercase font-mono">
                      Overtime Hours
                    </span>
                    <span className="font-mono text-sm text-amber-400 block mt-1">
                      {detail.otHours} hrs
                    </span>
                  </div>
                </div>

                {detail.remarks && (
                  <div className="p-2.5 bg-stone-950 border border-stone-800 text-stone-300 text-xs">
                    <span className="text-stone-500 block text-[10px] font-mono uppercase mb-0.5">
                      Remarks
                    </span>
                    {detail.remarks}
                  </div>
                )}
              </div>
            ) : (
              /* Edit Form */
              <form
                id="day-detail-edit-form"
                onSubmit={handleSave}
                className="space-y-3 bg-stone-950 p-4 border border-stone-700"
              >
                <div className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Manual Attendance Mark</span>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Status
                  </label>
                  <select
                    value={statusSrno}
                    onChange={(e) => handleStatusChange(Number(e.target.value))}
                    className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-200 text-xs"
                  >
                    <option value={0}>Auto (Server decides from In / Out time)</option>
                    {statuses.map((s) => (
                      <option key={s.statusSrno} value={s.statusSrno}>
                        {s.statusName} ({s.shortName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                      In Time (24h HH:mm)
                    </label>
                    <input
                      type="time"
                      value={timesDisabled ? '' : inTime}
                      disabled={timesDisabled}
                      onChange={(e) => setInTime(e.target.value)}
                      className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-200 font-mono text-xs disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                      Out Time (24h HH:mm)
                    </label>
                    <input
                      type="time"
                      value={timesDisabled ? '' : outTime}
                      disabled={timesDisabled}
                      onChange={(e) => setOutTime(e.target.value)}
                      className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-200 font-mono text-xs disabled:opacity-40"
                    />
                  </div>
                </div>
                {timesDisabled && (
                  <div className="text-[10px] font-mono text-stone-500">
                    Times are cleared and disabled for this status.
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Remarks
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    placeholder="Optional note (max 250 chars)"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-200 text-xs"
                  />
                </div>
              </form>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="bg-stone-950 px-5 py-3 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {detail && !isEditing && canModify && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-medium text-xs border border-amber-500/40 flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{detail.isMarked ? 'Edit Mark' : 'Mark Attendance'}</span>
              </button>
            )}

            {detail?.isMarked && detail.attendanceSrno > 0 && canClear && (
              <button
                type="button"
                disabled={clearMutation.isPending}
                onClick={() => setConfirmClearOpen(true)}
                className="px-3 py-1.5 bg-red-500/15 hover:bg-red-500/25 text-red-300 font-medium text-xs border border-red-500/30 flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear mark</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isFetching && !isLoading && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
            )}

            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 text-stone-400 hover:text-stone-200 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="day-detail-edit-form"
                  disabled={saveMutation.isPending}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5"
                >
                  {saveMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Mark</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>

      {/* In-App Confirm Clear Mark */}
      <ConfirmDialog
        isOpen={confirmClearOpen}
        title="Clear Attendance Mark"
        message={
          detail
            ? `Clear the mark for ${detail.employeeName} on ${detail.attDate}?`
            : ''
        }
        confirmLabel="Clear Mark"
        isPending={clearMutation.isPending}
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
