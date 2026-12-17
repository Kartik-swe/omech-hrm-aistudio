/**
 * Attendance Daily List View (FID 2)
 * Uses Dg_At_Attendance for daily worker status & T1 summary counts,
 * Iu_At_Attendance for quick Mark In / Mark Out, and DayDetailModal for inspect/edit/clear.
 */

import React, { useEffect, useState } from 'react';
import { ApiAttendanceLookups, ApiDailyAttendanceRow } from '../../types';
import { useDailyAttendanceApi, useSaveAttendance } from '../../hooks/useApi';
import { usePermission } from '../../hooks/usePermission';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../services/api/client';
import { DayDetailModal } from './DayDetailModal';
import { badgeStyleFromHex } from '../../utils/color';
import { todayInputDate } from '../../utils/date';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Edit3,
  Loader2,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
} from 'lucide-react';

const ATTENDANCE_FID = 2;

interface AttendanceListProps {
  lookups?: ApiAttendanceLookups;
  currentDate: string; // yyyy-MM-dd
  onDateChange: (d: string) => void;
  selectedDeptSrno: number;
  onDeptChange: (deptSrno: number) => void;
  onOpenManualAttendance?: (employeeSrno?: number) => void;
}

function nowHHmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function AttendanceList({
  lookups,
  currentDate,
  onDateChange,
  selectedDeptSrno,
  onDeptChange,
  onOpenManualAttendance,
}: AttendanceListProps) {
  const { success, error } = useToast();
  const { canAdd, canEdit } = usePermission(ATTENDANCE_FID);
  const canModify = canAdd || canEdit;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activeEmpSrno, setActiveEmpSrno] = useState<number | null>(null);
  const [pendingRowId, setPendingRowId] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const maxDate = lookups?.meta?.todayInput || todayInputDate();
  const departments = lookups?.departments || [];
  const statuses = lookups?.statuses || [];

  const { data, isLoading, isFetching } = useDailyAttendanceApi(
    currentDate,
    selectedDeptSrno,
    debouncedSearch
  );

  const saveMutation = useSaveAttendance();

  const rows = data?.rows || [];
  const summary = data?.summary;

  const handleQuickPunch = async (row: ApiDailyAttendanceRow, mode: 'in' | 'out') => {
    const timeNow = nowHHmm();
    setPendingRowId(row.employeeSrno);
    try {
      const res = await saveMutation.mutateAsync({
        employeeSrno: row.employeeSrno,
        attDate: currentDate,
        inTime: mode === 'in' ? timeNow : row.inTime,
        outTime: mode === 'out' ? timeNow : row.outTime,
        attStatusSrno: 0, // Auto: server decides status & late/hours
        remarks: row.remarks || '',
      });
      const lateSuffix = res.lateMin > 0 ? ` late ${res.lateMin} min` : '';
      success(`Saved: ${res.employeeCode} ${res.attDate} ${res.attStatusName}${lateSuffix}`);
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to save punch');
      }
    } finally {
      setPendingRowId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* T1 Summary Strip */}
      {summary && (
        <div className="space-y-2">
          {summary.isHoliday && summary.holidayName && (
            <div className="bg-stone-950 border border-amber-500/40 px-4 py-2 text-xs text-amber-300 flex items-center gap-2 font-mono">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>
                {summary.dayName} ({summary.attDate}) — Plant Holiday: {summary.holidayName}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-xs font-mono">
            <div className="bg-stone-950 border border-stone-800 p-2.5">
              <div className="text-[10px] text-stone-500 uppercase">Total</div>
              <div className="text-base font-bold text-stone-100">{summary.totalCount}</div>
            </div>
            <div className="bg-stone-950 border border-stone-800 p-2.5">
              <div className="text-[10px] text-stone-500 uppercase">Present</div>
              <div className="text-base font-bold text-emerald-400">{summary.presentCount}</div>
            </div>
            <div className="bg-stone-950 border border-stone-800 p-2.5">
              <div className="text-[10px] text-stone-500 uppercase">Absent</div>
              <div className="text-base font-bold text-red-400">{summary.absentCount}</div>
            </div>
            <div className="bg-stone-950 border border-stone-800 p-2.5">
              <div className="text-[10px] text-stone-500 uppercase">Half Day</div>
              <div className="text-base font-bold text-amber-400">{summary.halfDayCount}</div>
            </div>
            <div className="bg-stone-950 border border-stone-800 p-2.5">
              <div className="text-[10px] text-stone-500 uppercase">Leave</div>
              <div className="text-base font-bold text-blue-400">{summary.leaveCount}</div>
            </div>
            <div className="bg-stone-950 border border-stone-800 p-2.5">
              <div className="text-[10px] text-stone-500 uppercase">Off / Hol</div>
              <div className="text-base font-bold text-stone-300">{summary.offCount}</div>
            </div>
            <div className="bg-stone-950 border border-stone-800 p-2.5">
              <div className="text-[10px] text-stone-500 uppercase">Not Marked</div>
              <div className="text-base font-bold text-stone-400">{summary.notMarkedCount}</div>
            </div>
            <div className="bg-stone-950 border border-stone-800 p-2.5">
              <div className="text-[10px] text-stone-500 uppercase">Late</div>
              <div className="text-base font-bold text-amber-400">{summary.lateCount}</div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-stone-950 border border-stone-800 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-mono">Date:</span>
            <input
              type="date"
              max={maxDate}
              value={currentDate}
              onChange={(e) => {
                if (e.target.value) onDateChange(e.target.value);
              }}
              className="bg-stone-900 border border-stone-700 p-1.5 text-stone-200 font-mono"
            />
          </div>

          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search worker name, code..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-stone-900 border border-stone-700 pl-8 pr-3 py-1.5 text-stone-200 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-mono">Department:</span>
            <select
              value={selectedDeptSrno}
              onChange={(e) => onDeptChange(Number(e.target.value))}
              className="bg-stone-900 border border-stone-700 p-1.5 text-stone-200"
            >
              <option value={0}>All Departments</option>
              {departments.map((d) => (
                <option key={d.departmentSrno} value={d.departmentSrno}>
                  {d.departmentName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {canModify && onOpenManualAttendance && (
            <button
              type="button"
              onClick={() => onOpenManualAttendance()}
              className="px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 transition"
              title="Manually enter check-in and check-out times"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Manual Time Log</span>
            </button>
          )}

          <div className="font-mono text-stone-400 flex items-center gap-2">
            {isFetching && !isLoading && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
            )}
            <span>
              Showing <span className="text-stone-100 font-bold">{rows.length}</span> Workers
            </span>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-stone-950 border border-stone-800 shadow-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-stone-900 border-b border-stone-800 text-stone-300 font-mono text-[11px] uppercase">
              <th className="p-3">Worker</th>
              <th className="p-3">Department</th>
              <th className="p-3">Shift</th>
              <th className="p-3">In Time</th>
              <th className="p-3">Out Time</th>
              <th className="p-3">Status</th>
              <th className="p-3">Discipline</th>
              <th className="p-3">Hours / OT</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/60">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-stone-400 font-mono">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>Loading daily attendance...</span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-stone-500 font-mono">
                  No workers found for this filter.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const allowQuickAction = canModify && row.canEditDelete;
                const isRowBusy = pendingRowId === row.employeeSrno && saveMutation.isPending;

                return (
                  <tr key={row.employeeSrno} className="hover:bg-stone-900/40 transition">
                    <td className="p-3">
                      <div className="font-semibold text-stone-200">{row.employeeName}</div>
                      <div className="text-[10px] text-stone-500 font-mono">
                        {row.employeeCode} • {row.designation}
                      </div>
                    </td>

                    <td className="p-3 text-stone-400">{row.departmentName || '—'}</td>

                    <td className="p-3 font-mono text-stone-300">
                      <div>{row.shiftName || '—'}</div>
                      {row.shiftTime && (
                        <div className="text-[10px] text-stone-500">{row.shiftTime}</div>
                      )}
                    </td>

                    <td className="p-3 font-mono text-stone-200">
                      {row.inTime ? (
                        <span className="text-stone-100 font-semibold">{row.inTime}</span>
                      ) : (
                        <span className="text-stone-600">—</span>
                      )}
                    </td>

                    <td className="p-3 font-mono text-stone-200">
                      {row.outTime ? (
                        <span className="text-stone-100 font-semibold">{row.outTime}</span>
                      ) : (
                        <span className="text-stone-600">—</span>
                      )}
                    </td>

                    <td className="p-3">
                      <span
                        style={badgeStyleFromHex(row.colorHex)}
                        className="inline-block px-2 py-0.5 text-[10px] font-semibold uppercase border"
                      >
                        {row.attStatusName || row.shortName}
                      </span>
                    </td>

                    <td className="p-3">
                      {row.isLate ? (
                        <span className="text-amber-400 flex items-center gap-1 font-mono text-[11px]">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Late +{row.lateMin}m</span>
                        </span>
                      ) : row.inTime ? (
                        <span className="text-emerald-400 flex items-center gap-1 font-mono text-[11px]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>On-time</span>
                        </span>
                      ) : (
                        <span className="text-stone-600">—</span>
                      )}
                    </td>

                    <td className="p-3 font-mono text-stone-300">
                      {row.workHours > 0 ? (
                        <div>
                          <span>{row.workHours}h</span>
                          {row.otHours > 0 && (
                            <span className="block text-[10px] text-amber-400">
                              +{row.otHours}h OT
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-stone-600">—</span>
                      )}
                    </td>

                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {allowQuickAction && (
                          <>
                            {!row.inTime ? (
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => handleQuickPunch(row, 'in')}
                                className="px-2 py-1 bg-stone-900 hover:bg-stone-800 text-emerald-400 border border-stone-700 font-mono text-[10px] uppercase font-semibold flex items-center gap-1 disabled:opacity-50"
                                title="Mark current time as In Time"
                              >
                                <LogIn className="w-3 h-3" />
                                <span>Mark in</span>
                              </button>
                            ) : !row.outTime ? (
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => handleQuickPunch(row, 'out')}
                                className="px-2 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-mono text-[10px] uppercase font-semibold flex items-center gap-1 disabled:opacity-50"
                                title="Mark current time as Out Time"
                              >
                                <LogOut className="w-3 h-3" />
                                <span>Mark out</span>
                              </button>
                            ) : (
                              <span className="text-[10px] font-mono text-stone-500 px-1.5 py-0.5">
                                Completed
                              </span>
                            )}

                            {onOpenManualAttendance && (
                              <button
                                type="button"
                                onClick={() => onOpenManualAttendance(row.employeeSrno)}
                                className="p-1 hover:bg-amber-500/20 text-stone-400 hover:text-amber-300 border border-stone-800 hover:border-amber-500/40"
                                title="Manual time entry"
                              >
                                <Clock className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => setActiveEmpSrno(row.employeeSrno)}
                          className="p-1 hover:bg-stone-800 text-stone-400 hover:text-stone-200 border border-stone-800"
                          title="Inspect or Edit Record"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Day Detail Modal */}
      {activeEmpSrno !== null && (
        <DayDetailModal
          isOpen={activeEmpSrno !== null}
          onClose={() => setActiveEmpSrno(null)}
          employeeSrno={activeEmpSrno}
          date={currentDate}
          statuses={statuses}
          todayInput={maxDate}
        />
      )}
    </div>
  );
}
