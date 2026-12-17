/**
 * Manual Attendance Entry Modal (FID 2)
 * Single Worker Punch -> Disp_At_Attendance + Iu_At_Attendance
 * Daily Floor Roster (Batch Entry) -> Dg_At_Attendance + Iu_At_Attendance_Bulk (changed rows only)
 * Server performs all calculations (late, work hours, OT, status when Auto = 0).
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ApiAttendanceLookups,
  ApiAttendanceSaveInput,
} from '../../types';
import {
  useAttendanceDayDetail,
  useDailyAttendanceApi,
  useSaveAttendance,
  useSaveAttendanceBulk,
} from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../services/api/client';
import { badgeStyleFromHex } from '../../utils/color';
import { todayInputDate } from '../../utils/date';
import {
  Calendar,
  Clock,
  Loader2,
  RotateCcw,
  Save,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';

const TIME_DISABLED_STATUSES = new Set([2, 4, 5, 6]); // Absent, Leave, Holiday, Weekly off

interface ManualAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  lookups?: ApiAttendanceLookups;
  defaultDate?: string;
  initialEmployeeSrno?: number;
  defaultDeptSrno?: number;
}

interface BatchEditState {
  inTime: string;
  outTime: string;
  attStatusSrno: number;
  remarks: string;
}

function nowHHmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function ManualAttendanceModal({
  isOpen,
  onClose,
  lookups,
  defaultDate,
  initialEmployeeSrno,
  defaultDeptSrno = 0,
}: ManualAttendanceModalProps) {
  const { success, error } = useToast();

  const maxDate = lookups?.meta?.todayInput || todayInputDate();
  const workers = lookups?.workers || [];
  const departments = lookups?.departments || [];
  const statuses = lookups?.statuses || [];

  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single');
  const [selectedDate, setSelectedDate] = useState<string>(defaultDate || maxDate);

  useEffect(() => {
    if (!isOpen) return;
    const clamped =
      defaultDate && defaultDate <= maxDate ? defaultDate : maxDate;
    setSelectedDate(clamped);
    if (initialEmployeeSrno) {
      setSingleEmpSrno(initialEmployeeSrno);
      setActiveTab('single');
    }
  }, [isOpen, defaultDate, maxDate, initialEmployeeSrno]);

  // ==========================================
  // TAB 1: SINGLE WORKER STATE
  // ==========================================
  const [singleDeptSrno, setSingleDeptSrno] = useState<number>(defaultDeptSrno);
  const [empSearch, setEmpSearch] = useState('');
  const [singleEmpSrno, setSingleEmpSrno] = useState<number>(
    initialEmployeeSrno || workers[0]?.employeeSrno || 0
  );
  const [singleInTime, setSingleInTime] = useState<string>('');
  const [singleOutTime, setSingleOutTime] = useState<string>('');
  const [singleStatusSrno, setSingleStatusSrno] = useState<number>(0); // Default Auto (0)
  const [singleRemarks, setSingleRemarks] = useState<string>('');

  const filteredSingleWorkers = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return workers.filter((w) => {
      const matchDept = singleDeptSrno === 0 || w.departmentSrno === singleDeptSrno;
      const matchSearch =
        !q ||
        w.employeeName.toLowerCase().includes(q) ||
        w.employeeCode.toLowerCase().includes(q) ||
        w.departmentName.toLowerCase().includes(q);
      return matchDept && matchSearch;
    });
  }, [workers, singleDeptSrno, empSearch]);

  useEffect(() => {
    if (
      filteredSingleWorkers.length > 0 &&
      !filteredSingleWorkers.some((w) => w.employeeSrno === singleEmpSrno)
    ) {
      setSingleEmpSrno(filteredSingleWorkers[0].employeeSrno);
    }
  }, [filteredSingleWorkers, singleEmpSrno]);

  const selectedWorker = useMemo(
    () => workers.find((w) => w.employeeSrno === singleEmpSrno) || workers[0],
    [workers, singleEmpSrno]
  );

  const {
    data: dayDetail,
    isLoading: isLoadingSingleDetail,
  } = useAttendanceDayDetail(
    singleEmpSrno,
    selectedDate,
    isOpen && activeTab === 'single'
  );

  useEffect(() => {
    if (!dayDetail) return;
    setSingleStatusSrno(dayDetail.isMarked ? dayDetail.attStatusSrno : 0);
    setSingleInTime(dayDetail.inTime || '');
    setSingleOutTime(dayDetail.outTime || '');
    setSingleRemarks(dayDetail.remarks || '');
  }, [dayDetail]);

  const singleTimesDisabled = TIME_DISABLED_STATUSES.has(singleStatusSrno);
  const saveOneMutation = useSaveAttendance();

  const handleSingleStatusChange = (nextStatus: number) => {
    setSingleStatusSrno(nextStatus);
    if (TIME_DISABLED_STATUSES.has(nextStatus)) {
      setSingleInTime('');
      setSingleOutTime('');
    }
  };

  const handleSaveSingle = async () => {
    if (!singleEmpSrno) {
      error('Please select a worker.');
      return;
    }
    if (!selectedDate || selectedDate > maxDate) {
      error('Future dates cannot be marked.');
      return;
    }

    try {
      const res = await saveOneMutation.mutateAsync({
        employeeSrno: singleEmpSrno,
        attDate: selectedDate,
        inTime: singleTimesDisabled ? '' : singleInTime,
        outTime: singleTimesDisabled ? '' : singleOutTime,
        attStatusSrno: singleStatusSrno,
        remarks: singleRemarks.slice(0, 250),
      });

      const lateSuffix = res.lateMin > 0 ? ` late ${res.lateMin} min` : '';
      success(`Saved: ${res.employeeCode} ${res.attDate} ${res.attStatusName}${lateSuffix}`);
      onClose();
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to save attendance.');
      }
    }
  };

  // ==========================================
  // TAB 2: BATCH DAILY FLOOR ROSTER STATE
  // ==========================================
  const [batchDeptSrno, setBatchDeptSrno] = useState<number>(defaultDeptSrno);
  const [batchSearch, setBatchSearch] = useState<string>('');
  const [batchCommonIn, setBatchCommonIn] = useState<string>('08:00');
  const [batchCommonOut, setBatchCommonOut] = useState<string>('17:00');
  const [editsByEmp, setEditsByEmp] = useState<Record<number, BatchEditState>>({});

  const {
    data: dailyBatchData,
    isLoading: isLoadingBatch,
    isFetching: isFetchingBatch,
  } = useDailyAttendanceApi(
    selectedDate,
    batchDeptSrno,
    '',
    isOpen && activeTab === 'batch'
  );

  const serverRows = dailyBatchData?.rows || [];

  // Reset local edits whenever date/dept changes or fresh server data loads
  useEffect(() => {
    setEditsByEmp({});
  }, [selectedDate, batchDeptSrno, dailyBatchData]);

  const visibleBatchRows = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    return serverRows.filter(
      (r) =>
        !q ||
        r.employeeName.toLowerCase().includes(q) ||
        r.employeeCode.toLowerCase().includes(q) ||
        r.departmentName.toLowerCase().includes(q)
    );
  }, [serverRows, batchSearch]);

  const getEffectiveRow = (empSrno: number): BatchEditState => {
    const edited = editsByEmp[empSrno];
    if (edited) return edited;
    const base = serverRows.find((r) => r.employeeSrno === empSrno);
    return {
      inTime: base?.inTime || '',
      outTime: base?.outTime || '',
      attStatusSrno: base?.isMarked ? base.attStatusSrno : 0,
      remarks: base?.remarks || '',
    };
  };

  const isRowDirty = (empSrno: number): boolean => {
    const edited = editsByEmp[empSrno];
    if (!edited) return false;
    const base = serverRows.find((r) => r.employeeSrno === empSrno);
    if (!base) return false;
    const baseStatus = base.isMarked ? base.attStatusSrno : 0;
    return (
      edited.inTime !== (base.inTime || '') ||
      edited.outTime !== (base.outTime || '') ||
      edited.attStatusSrno !== baseStatus ||
      edited.remarks !== (base.remarks || '')
    );
  };

  const dirtyRowsCount = useMemo(
    () => serverRows.filter((r) => isRowDirty(r.employeeSrno)).length,
    [serverRows, editsByEmp]
  );

  const updateBatchField = (
    empSrno: number,
    patch: Partial<BatchEditState>
  ) => {
    setEditsByEmp((prev) => {
      const current = prev[empSrno] || getEffectiveRow(empSrno);
      const next: BatchEditState = { ...current, ...patch };
      if (TIME_DISABLED_STATUSES.has(next.attStatusSrno)) {
        next.inTime = '';
        next.outTime = '';
      }
      return { ...prev, [empSrno]: next };
    });
  };

  const resetBatchRow = (empSrno: number) => {
    setEditsByEmp((prev) => {
      const copy = { ...prev };
      delete copy[empSrno];
      return copy;
    });
  };

  const applyCommonTimesToVisible = () => {
    setEditsByEmp((prev) => {
      const next = { ...prev };
      for (const r of visibleBatchRows) {
        if (!r.canEditDelete) continue;
        const cur = next[r.employeeSrno] || getEffectiveRow(r.employeeSrno);
        const keepStatus = TIME_DISABLED_STATUSES.has(cur.attStatusSrno)
          ? 0
          : cur.attStatusSrno;
        next[r.employeeSrno] = {
          ...cur,
          inTime: batchCommonIn,
          outTime: batchCommonOut,
          attStatusSrno: keepStatus,
        };
      }
      return next;
    });
    success(`Applied ${batchCommonIn || '--:--'} - ${batchCommonOut || '--:--'} to visible rows.`);
  };

  const applyStatusToVisible = (nextStatusSrno: number) => {
    setEditsByEmp((prev) => {
      const next = { ...prev };
      const clearTimes = TIME_DISABLED_STATUSES.has(nextStatusSrno);
      for (const r of visibleBatchRows) {
        if (!r.canEditDelete) continue;
        const cur = next[r.employeeSrno] || getEffectiveRow(r.employeeSrno);
        next[r.employeeSrno] = {
          ...cur,
          attStatusSrno: nextStatusSrno,
          inTime: clearTimes ? '' : cur.inTime,
          outTime: clearTimes ? '' : cur.outTime,
        };
      }
      return next;
    });
  };

  const saveBulkMutation = useSaveAttendanceBulk();

  const handleSaveBatch = async () => {
    if (!selectedDate || selectedDate > maxDate) {
      error('Future dates cannot be marked.');
      return;
    }

    const dirtyEntries: ApiAttendanceSaveInput[] = [];
    for (const r of serverRows) {
      if (!isRowDirty(r.employeeSrno)) continue;
      const eff = getEffectiveRow(r.employeeSrno);
      const disabled = TIME_DISABLED_STATUSES.has(eff.attStatusSrno);
      dirtyEntries.push({
        employeeSrno: r.employeeSrno,
        attDate: selectedDate,
        inTime: disabled ? '' : eff.inTime,
        outTime: disabled ? '' : eff.outTime,
        attStatusSrno: eff.attStatusSrno,
        remarks: eff.remarks.slice(0, 250),
      });
    }

    if (dirtyEntries.length === 0) {
      error('No rows modified. Change at least one row before saving.');
      return;
    }

    if (dirtyEntries.length > 1000) {
      error('Select fewer workers or a shorter date range (max 1000 marks at a time)');
      return;
    }

    try {
      const res = await saveBulkMutation.mutateAsync(dirtyEntries);
      success(`Saved ${res.savedCount} marks`);
      onClose();
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to save batch attendance');
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
      <div className="bg-stone-900 border border-stone-700 w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] my-auto">
        {/* Header */}
        <div className="bg-stone-950 px-5 py-4 border-b border-stone-800 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-amber-500 text-stone-950 uppercase">
                Manual Attendance Entry
              </span>
              <span className="text-stone-400 font-mono text-xs">
                Server-Calculated Shift, Late & OT
              </span>
            </div>
            <h2 className="font-display font-bold text-lg text-stone-100 mt-1">
              Shop Floor Log In & Log Out Time Register
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-200 border border-stone-800 hover:bg-stone-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Date & Mode Bar */}
        <div className="bg-stone-950/80 px-5 py-2.5 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-stone-900 border border-stone-700 px-2.5 py-1 text-xs">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-stone-400 font-mono">Date:</span>
              <input
                type="date"
                max={maxDate}
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="bg-transparent text-stone-100 font-mono text-xs focus:outline-none"
              />
            </div>
            {lookups?.meta?.graceMin !== undefined && (
              <span className="text-[11px] font-mono text-stone-500 hidden sm:inline">
                Grace: {lookups.meta.graceMin} min
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 bg-stone-900 border border-stone-800 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('single')}
              className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition ${
                activeTab === 'single'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Single Worker Punch</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('batch')}
              className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 transition ${
                activeTab === 'batch'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Daily Floor Roster (Batch)</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* TAB 1: SINGLE WORKER */}
          {activeTab === 'single' && (
            <div className="space-y-4 max-w-2xl mx-auto">
              {/* Worker Selection */}
              <div className="bg-stone-950 p-4 border border-stone-800 space-y-3">
                <label className="block text-[11px] font-mono text-stone-300 uppercase tracking-wider">
                  1. Select Worker
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={singleDeptSrno}
                    onChange={(e) => setSingleDeptSrno(Number(e.target.value))}
                    className="bg-stone-900 border border-stone-700 p-2 text-stone-200 text-xs"
                  >
                    <option value={0}>All Departments</option>
                    {departments.map((d) => (
                      <option key={d.departmentSrno} value={d.departmentSrno}>
                        {d.departmentName}
                      </option>
                    ))}
                  </select>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Filter by code or name..."
                      value={empSearch}
                      onChange={(e) => setEmpSearch(e.target.value)}
                      className="w-full bg-stone-900 border border-stone-700 pl-8 pr-3 py-1.5 text-stone-200 text-xs"
                    />
                  </div>
                </div>

                <select
                  value={singleEmpSrno}
                  onChange={(e) => setSingleEmpSrno(Number(e.target.value))}
                  className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-100 text-xs font-medium"
                >
                  {filteredSingleWorkers.map((w) => (
                    <option key={w.employeeSrno} value={w.employeeSrno}>
                      {w.employeeCode} - {w.employeeName} ({w.departmentName} | {w.shiftName}{' '}
                      {w.shiftTime})
                    </option>
                  ))}
                </select>

                {/* Current Server Info */}
                {selectedWorker && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-stone-800/80 text-[11px]">
                    <div className="p-2 bg-stone-900/60 border border-stone-800">
                      <span className="text-stone-500 block font-mono uppercase text-[10px]">
                        Worker
                      </span>
                      <span className="text-stone-200 font-semibold">
                        {selectedWorker.employeeName}
                      </span>
                      <div className="text-[10px] text-stone-400 font-mono">
                        {selectedWorker.employeeCode} • {selectedWorker.departmentName}
                      </div>
                    </div>

                    <div className="p-2 bg-stone-900/60 border border-stone-800">
                      <span className="text-stone-500 block font-mono uppercase text-[10px]">
                        Assigned Shift
                      </span>
                      <span className="text-stone-200 font-semibold">
                        {dayDetail?.shiftName || selectedWorker.shiftName || 'Standard'}
                      </span>
                      <div className="text-[10px] text-stone-400 font-mono">
                        {dayDetail?.shiftTime || selectedWorker.shiftTime || '—'}
                      </div>
                    </div>

                    <div className="p-2 bg-stone-900/60 border border-stone-800">
                      <span className="text-stone-500 block font-mono uppercase text-[10px]">
                        Saved on {dayDetail?.attDate || selectedDate}
                      </span>
                      {isLoadingSingleDetail ? (
                        <span className="text-stone-400 inline-flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" /> Loading...
                        </span>
                      ) : dayDetail?.isMarked ? (
                        <span
                          style={badgeStyleFromHex(dayDetail.colorHex)}
                          className="inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-semibold uppercase border"
                        >
                          {dayDetail.attStatusName} ({dayDetail.inTime || '--:--'} -{' '}
                          {dayDetail.outTime || '--:--'})
                        </span>
                      ) : (
                        <span className="text-stone-400 italic">Not marked</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Status & Times */}
              <div className="bg-stone-950 p-4 border border-stone-800 space-y-4">
                <label className="block text-[11px] font-mono text-stone-300 uppercase tracking-wider">
                  2. Status & Punch Times
                </label>

                <div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSingleStatusChange(0)}
                      className={`p-2 border text-center font-mono text-[11px] uppercase transition ${
                        singleStatusSrno === 0
                          ? 'border-amber-500 bg-amber-500/20 text-amber-300 font-bold'
                          : 'border-stone-800 bg-stone-900/60 text-stone-400 hover:border-stone-700'
                      }`}
                    >
                      Auto (From Time)
                    </button>

                    {statuses.map((s) => {
                      const active = singleStatusSrno === s.statusSrno;
                      return (
                        <button
                          key={s.statusSrno}
                          type="button"
                          onClick={() => handleSingleStatusChange(s.statusSrno)}
                          style={active ? badgeStyleFromHex(s.colorHex) : undefined}
                          className={`p-2 border text-center font-mono text-[11px] uppercase transition ${
                            active
                              ? 'font-bold'
                              : 'border-stone-800 bg-stone-900/60 text-stone-400 hover:border-stone-700'
                          }`}
                        >
                          {s.statusName} ({s.shortName})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-800">
                  <div className="p-3 bg-stone-900 border border-stone-700/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-mono text-xs text-stone-300 uppercase font-semibold flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-emerald-400" />
                        <span>In Time (24h HH:mm)</span>
                      </label>
                      {!singleTimesDisabled && (
                        <button
                          type="button"
                          onClick={() => setSingleInTime(nowHHmm())}
                          className="text-[10px] text-amber-400 hover:underline font-mono"
                        >
                          Set Now
                        </button>
                      )}
                    </div>
                    <input
                      type="time"
                      disabled={singleTimesDisabled}
                      value={singleTimesDisabled ? '' : singleInTime}
                      onChange={(e) => setSingleInTime(e.target.value)}
                      className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-100 font-mono text-base font-semibold focus:border-amber-500 focus:outline-none disabled:opacity-35"
                    />
                  </div>

                  <div className="p-3 bg-stone-900 border border-stone-700/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-mono text-xs text-stone-300 uppercase font-semibold flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Out Time (24h HH:mm)</span>
                      </label>
                      {!singleTimesDisabled && (
                        <button
                          type="button"
                          onClick={() => setSingleOutTime(nowHHmm())}
                          className="text-[10px] text-amber-400 hover:underline font-mono"
                        >
                          Set Now
                        </button>
                      )}
                    </div>
                    <input
                      type="time"
                      disabled={singleTimesDisabled}
                      value={singleTimesDisabled ? '' : singleOutTime}
                      onChange={(e) => setSingleOutTime(e.target.value)}
                      className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-100 font-mono text-base font-semibold focus:border-amber-500 focus:outline-none disabled:opacity-35"
                    />
                  </div>
                </div>

                {singleTimesDisabled && (
                  <div className="text-[11px] font-mono text-stone-500">
                    Times are cleared and disabled for the selected status.
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Remarks (max 250 chars)
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={singleRemarks}
                    onChange={(e) => setSingleRemarks(e.target.value)}
                    placeholder="e.g. Gate register entry, night shift crossover"
                    className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-200 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DAILY FLOOR ROSTER (BATCH) */}
          {activeTab === 'batch' && (
            <div className="space-y-4">
              <div className="bg-stone-950 p-3.5 border border-stone-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-stone-400 font-mono text-[11px]">Department:</span>
                      <select
                        value={batchDeptSrno}
                        onChange={(e) => setBatchDeptSrno(Number(e.target.value))}
                        className="bg-stone-900 border border-stone-700 p-1.5 text-stone-200 text-xs"
                      >
                        <option value={0}>All Departments</option>
                        {departments.map((d) => (
                          <option key={d.departmentSrno} value={d.departmentSrno}>
                            {d.departmentName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="relative min-w-[180px]">
                      <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2 top-2" />
                      <input
                        type="text"
                        placeholder="Search worker..."
                        value={batchSearch}
                        onChange={(e) => setBatchSearch(e.target.value)}
                        className="bg-stone-900 border border-stone-700 pl-7 pr-2 py-1 text-stone-200 text-xs w-full"
                      />
                    </div>
                  </div>

                  <div className="font-mono text-xs text-stone-400 flex items-center gap-2">
                    {isFetchingBatch && !isLoadingBatch && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                    )}
                    <span>
                      Modified: <strong className="text-amber-400">{dirtyRowsCount}</strong> of{' '}
                      {serverRows.length} rows
                    </span>
                  </div>
                </div>

                {/* Quick Fill Bar */}
                <div className="pt-2 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2 text-xs bg-stone-900/40 p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-stone-400 font-mono text-[11px]">
                      Apply Times to Visible:
                    </span>
                    <div className="flex items-center gap-1 bg-stone-950 border border-stone-700 px-2 py-0.5">
                      <span className="text-stone-400 text-[10px] font-mono">In:</span>
                      <input
                        type="time"
                        value={batchCommonIn}
                        onChange={(e) => setBatchCommonIn(e.target.value)}
                        className="bg-transparent text-stone-200 font-mono text-xs"
                      />
                      <span className="text-stone-400 text-[10px] font-mono">Out:</span>
                      <input
                        type="time"
                        value={batchCommonOut}
                        onChange={(e) => setBatchCommonOut(e.target.value)}
                        className="bg-transparent text-stone-200 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={applyCommonTimesToVisible}
                        className="px-2 py-0.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-[10px] uppercase font-mono"
                      >
                        Apply
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-stone-500 text-[10px] font-mono mr-1">
                      Set Status:
                    </span>
                    <button
                      type="button"
                      onClick={() => applyStatusToVisible(0)}
                      className="px-2 py-0.5 bg-stone-800 text-stone-200 border border-stone-700 text-[10px] font-mono uppercase"
                    >
                      Auto
                    </button>
                    {statuses.map((s) => (
                      <button
                        key={s.statusSrno}
                        type="button"
                        onClick={() => applyStatusToVisible(s.statusSrno)}
                        style={badgeStyleFromHex(s.colorHex)}
                        className="px-2 py-0.5 border text-[10px] font-mono uppercase"
                      >
                        {s.shortName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Roster Table */}
              <div className="bg-stone-950 border border-stone-800 shadow-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-stone-900 border-b border-stone-800 text-stone-300 font-mono text-[11px] uppercase">
                      <th className="p-2.5">Worker</th>
                      <th className="p-2.5">Shift</th>
                      <th className="p-2.5">In Time</th>
                      <th className="p-2.5">Out Time</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Remarks</th>
                      <th className="p-2.5 text-right">Reset</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800/60 font-mono">
                    {isLoadingBatch ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-stone-400">
                          <div className="inline-flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                            <span>Loading daily roster...</span>
                          </div>
                        </td>
                      </tr>
                    ) : visibleBatchRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-stone-500">
                          No workers found.
                        </td>
                      </tr>
                    ) : (
                      visibleBatchRows.map((r) => {
                        const eff = getEffectiveRow(r.employeeSrno);
                        const dirty = isRowDirty(r.employeeSrno);
                        const rowDisabled = !r.canEditDelete;
                        const timesDisabled =
                          rowDisabled || TIME_DISABLED_STATUSES.has(eff.attStatusSrno);

                        return (
                          <tr
                            key={r.employeeSrno}
                            className={`transition ${
                              dirty
                                ? 'bg-amber-500/10'
                                : 'hover:bg-stone-900/40'
                            }`}
                          >
                            <td className="p-2.5 font-sans">
                              <div className="font-semibold text-stone-200 flex items-center gap-1.5">
                                <span>{r.employeeName}</span>
                                {dirty && (
                                  <span className="px-1 py-0.2 bg-amber-500 text-stone-950 font-mono text-[9px] font-bold uppercase">
                                    Edited
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-stone-500 font-mono">
                                {r.employeeCode} • {r.departmentName}
                              </div>
                            </td>

                            <td className="p-2.5 text-stone-300">
                              <span className="text-[11px] block">{r.shiftName || '—'}</span>
                              <span className="text-[10px] text-stone-500">
                                {r.shiftTime}
                              </span>
                            </td>

                            <td className="p-2.5">
                              <input
                                type="time"
                                disabled={timesDisabled}
                                value={timesDisabled ? '' : eff.inTime}
                                onChange={(e) =>
                                  updateBatchField(r.employeeSrno, {
                                    inTime: e.target.value,
                                  })
                                }
                                className="bg-stone-900 border border-stone-700 p-1 text-stone-100 font-mono text-xs w-28 disabled:opacity-35"
                              />
                            </td>

                            <td className="p-2.5">
                              <input
                                type="time"
                                disabled={timesDisabled}
                                value={timesDisabled ? '' : eff.outTime}
                                onChange={(e) =>
                                  updateBatchField(r.employeeSrno, {
                                    outTime: e.target.value,
                                  })
                                }
                                className="bg-stone-900 border border-stone-700 p-1 text-stone-100 font-mono text-xs w-28 disabled:opacity-35"
                              />
                            </td>

                            <td className="p-2.5">
                              <select
                                disabled={rowDisabled}
                                value={eff.attStatusSrno}
                                onChange={(e) =>
                                  updateBatchField(r.employeeSrno, {
                                    attStatusSrno: Number(e.target.value),
                                  })
                                }
                                className="bg-stone-900 border border-stone-700 p-1 text-stone-200 text-xs font-sans disabled:opacity-40"
                              >
                                <option value={0}>Auto</option>
                                {statuses.map((s) => (
                                  <option key={s.statusSrno} value={s.statusSrno}>
                                    {s.statusName} ({s.shortName})
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="p-2.5">
                              <input
                                type="text"
                                disabled={rowDisabled}
                                maxLength={250}
                                value={eff.remarks}
                                placeholder="Remarks..."
                                onChange={(e) =>
                                  updateBatchField(r.employeeSrno, {
                                    remarks: e.target.value,
                                  })
                                }
                                className="bg-stone-900 border border-stone-700 p-1 text-stone-200 text-xs font-sans w-36 disabled:opacity-40"
                              />
                            </td>

                            <td className="p-2.5 text-right">
                              {dirty && (
                                <button
                                  type="button"
                                  onClick={() => resetBatchRow(r.employeeSrno)}
                                  className="p-1 bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700"
                                  title="Revert row changes"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-stone-950 px-5 py-3 border-t border-stone-800 flex items-center justify-between shrink-0">
          <div className="text-xs text-stone-400 font-mono">
            {activeTab === 'single' ? (
              <span>
                Target:{' '}
                {selectedWorker
                  ? `${selectedWorker.employeeName} (${selectedDate})`
                  : 'None'}
              </span>
            ) : (
              <span>
                {dirtyRowsCount} modified row(s) will be sent for {selectedDate}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-stone-400 hover:text-stone-200 text-xs"
            >
              Cancel
            </button>

            {activeTab === 'single' ? (
              <button
                type="button"
                onClick={handleSaveSingle}
                disabled={saveOneMutation.isPending}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5"
              >
                {saveOneMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{saveOneMutation.isPending ? 'Saving...' : 'Save Punch'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveBatch}
                disabled={saveBulkMutation.isPending || dirtyRowsCount === 0}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5"
              >
                {saveBulkMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>
                  {saveBulkMutation.isPending
                    ? 'Saving...'
                    : `Save all (${dirtyRowsCount})`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
