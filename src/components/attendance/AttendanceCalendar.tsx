/**
 * Rich Attendance Calendar (FID 2)
 * - Month view uses Rpt_At_Muster_Roll (T0..T3)
 * - Week & Day views use Dg_At_Attendance (one call per day shown)
 * - Zero client-side attendance math; colors & short codes come from API.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ApiAttendanceLookups,
  ApiMusterCell,
} from '../../types';
import { useMusterRoll, useMultiDayAttendanceApi } from '../../hooks/useApi';
import { usePermission } from '../../hooks/usePermission';
import { DayDetailModal } from './DayDetailModal';
import { BulkMarkModal } from './BulkMarkModal';
import { badgeStyleFromHex, cellStyleFromHex } from '../../utils/color';
import { apiDateToInput, todayInputDate } from '../../utils/date';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Loader2,
} from 'lucide-react';

const ATTENDANCE_FID = 2;

interface AttendanceCalendarProps {
  lookups?: ApiAttendanceLookups;
  selectedDeptSrno: number;
  onDeptChange: (deptSrno: number) => void;
}

type CalendarViewMode = 'month' | 'week' | 'day';
type DisplayMode = 'company' | 'employee';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function addDaysToInput(dateInput: string, delta: number): string {
  const [y, m, d] = dateInput.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getWeekDates(centerInput: string): string[] {
  const [y, m, d] = centerInput.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay(); // 0 = Sun
  const sunday = new Date(dt);
  sunday.setDate(dt.getDate() - dow);

  const list: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(sunday);
    cur.setDate(sunday.getDate() + i);
    const yyyy = cur.getFullYear();
    const mm = String(cur.getMonth() + 1).padStart(2, '0');
    const dd = String(cur.getDate()).padStart(2, '0');
    list.push(`${yyyy}-${mm}-${dd}`);
  }
  return list;
}

export function AttendanceCalendar({
  lookups,
  selectedDeptSrno,
  onDeptChange,
}: AttendanceCalendarProps) {
  const { canAdd, canEdit } = usePermission(ATTENDANCE_FID);
  const canModify = canAdd || canEdit;

  const todayInput = lookups?.meta?.todayInput || todayInputDate();
  const [hasSyncedMeta, setHasSyncedMeta] = useState(Boolean(lookups?.meta));

  const [focusedDate, setFocusedDate] = useState<string>(todayInput);
  const [currentYear, setCurrentYear] = useState<number>(
    lookups?.meta?.currentYear || Number(todayInput.slice(0, 4))
  );
  const [currentMonth, setCurrentMonth] = useState<number>(
    lookups?.meta?.currentMonth || Number(todayInput.slice(5, 7))
  );

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('company');
  const [selectedEmpSrno, setSelectedEmpSrno] = useState<number>(0);

  // Overlay Toggles
  const [showHolidays, setShowHolidays] = useState(true);
  const [showWeeklyOffs, setShowWeeklyOffs] = useState(true);
  const [showLeaves, setShowLeaves] = useState(true);

  // Range Select -> Bulk Mark
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeEnd, setRangeEnd] = useState<string | null>(null);
  const [isSelectingRange, setIsSelectingRange] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);

  // Day Detail Modal
  const [detailTarget, setDetailTarget] = useState<{
    employeeSrno: number;
    dateInput: string;
  } | null>(null);

  useEffect(() => {
    if (!hasSyncedMeta && lookups?.meta) {
      setFocusedDate(lookups.meta.todayInput);
      setCurrentYear(lookups.meta.currentYear);
      setCurrentMonth(lookups.meta.currentMonth);
      setHasSyncedMeta(true);
    }
  }, [lookups?.meta, hasSyncedMeta]);

  const workers = lookups?.workers || [];
  const departments = lookups?.departments || [];
  const statuses = lookups?.statuses || [];

  const filteredWorkers = useMemo(() => {
    if (selectedDeptSrno === 0) return workers;
    return workers.filter((w) => w.departmentSrno === selectedDeptSrno);
  }, [workers, selectedDeptSrno]);

  useEffect(() => {
    if (filteredWorkers.length > 0 && !filteredWorkers.some((w) => w.employeeSrno === selectedEmpSrno)) {
      setSelectedEmpSrno(filteredWorkers[0].employeeSrno);
    }
  }, [filteredWorkers, selectedEmpSrno]);

  // Month View Query: Rpt_At_Muster_Roll
  const {
    data: musterData,
    isLoading: isMusterLoading,
  } = useMusterRoll(
    currentMonth,
    currentYear,
    selectedDeptSrno,
    '',
    viewMode === 'month'
  );

  // Week / Day Queries: Dg_At_Attendance per day shown
  const activeDates = useMemo(() => {
    if (viewMode === 'day') return [focusedDate];
    if (viewMode === 'week') return getWeekDates(focusedDate);
    return [];
  }, [viewMode, focusedDate]);

  const multiDayQueries = useMultiDayAttendanceApi(
    activeDates,
    selectedDeptSrno,
    viewMode !== 'month'
  );

  // Month maps
  const days = musterData?.days || [];
  const cells = musterData?.cells || [];
  const legend = musterData?.legend || [];

  const { dayStatsMap, workerCellMap } = useMemo(() => {
    const stats = new Map<
      number,
      {
        present: number;
        absent: number;
        halfDay: number;
        leave: number;
        holiday: number;
        weeklyOff: number;
        notMarked: number;
        late: number;
      }
    >();
    const wCells = new Map<number, ApiMusterCell>();

    for (const c of cells) {
      if (c.employeeSrno === selectedEmpSrno) {
        wCells.set(c.dayNo, c);
      }

      let bucket = stats.get(c.dayNo);
      if (!bucket) {
        bucket = {
          present: 0,
          absent: 0,
          halfDay: 0,
          leave: 0,
          holiday: 0,
          weeklyOff: 0,
          notMarked: 0,
          late: 0,
        };
        stats.set(c.dayNo, bucket);
      }

      if (c.attStatusSrno === 1) bucket.present++;
      else if (c.attStatusSrno === 2) bucket.absent++;
      else if (c.attStatusSrno === 3) bucket.halfDay++;
      else if (c.attStatusSrno === 4) bucket.leave++;
      else if (c.attStatusSrno === 5) bucket.holiday++;
      else if (c.attStatusSrno === 6) bucket.weeklyOff++;
      else bucket.notMarked++;

      if (c.isLate) bucket.late++;
    }

    return { dayStatsMap: stats, workerCellMap: wCells };
  }, [cells, selectedEmpSrno]);

  const firstDayOfWeek = new Date(currentYear, currentMonth - 1, 1).getDay();

  // Navigation Handlers
  const handlePrev = () => {
    if (viewMode === 'month') {
      if (currentMonth === 1) {
        setCurrentMonth(12);
        setCurrentYear((y) => y - 1);
      } else {
        setCurrentMonth((m) => m - 1);
      }
    } else if (viewMode === 'week') {
      const next = addDaysToInput(focusedDate, -7);
      setFocusedDate(next);
      setCurrentYear(Number(next.slice(0, 4)));
      setCurrentMonth(Number(next.slice(5, 7)));
    } else {
      const next = addDaysToInput(focusedDate, -1);
      setFocusedDate(next);
      setCurrentYear(Number(next.slice(0, 4)));
      setCurrentMonth(Number(next.slice(5, 7)));
    }
  };

  const handleNext = () => {
    if (viewMode === 'month') {
      if (currentMonth === 12) {
        setCurrentMonth(1);
        setCurrentYear((y) => y + 1);
      } else {
        setCurrentMonth((m) => m + 1);
      }
    } else if (viewMode === 'week') {
      const next = addDaysToInput(focusedDate, 7);
      setFocusedDate(next);
      setCurrentYear(Number(next.slice(0, 4)));
      setCurrentMonth(Number(next.slice(5, 7)));
    } else {
      const next = addDaysToInput(focusedDate, 1);
      setFocusedDate(next);
      setCurrentYear(Number(next.slice(0, 4)));
      setCurrentMonth(Number(next.slice(5, 7)));
    }
  };

  const jumpToToday = () => {
    setFocusedDate(todayInput);
    setCurrentYear(Number(todayInput.slice(0, 4)));
    setCurrentMonth(Number(todayInput.slice(5, 7)));
  };

  const handleMonthCellClick = (dateInput: string) => {
    if (isSelectingRange) {
      if (!rangeStart || (rangeStart && rangeEnd)) {
        setRangeStart(dateInput);
        setRangeEnd(null);
      } else {
        if (dateInput < rangeStart) {
          setRangeEnd(rangeStart);
          setRangeStart(dateInput);
        } else {
          setRangeEnd(dateInput);
        }
      }
      return;
    }

    if (displayMode === 'employee' && selectedEmpSrno > 0) {
      setDetailTarget({ employeeSrno: selectedEmpSrno, dateInput });
    } else {
      setFocusedDate(dateInput);
      setViewMode('day');
    }
  };

  const statusLegendItems =
    legend.length > 0
      ? legend
      : statuses.map((s) => ({
          attStatusSrno: s.statusSrno,
          attStatusName: s.statusName,
          shortName: s.shortName,
          colorHex: s.colorHex,
        }));

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="bg-stone-950 border border-stone-800 p-3 flex flex-wrap items-center justify-between gap-3">
        {/* Navigator & Today */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-stone-900 border border-stone-700">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 hover:bg-stone-800 text-stone-300"
              title="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="px-3 py-1 font-display font-bold text-sm text-stone-100 tracking-wide min-w-[155px] text-center">
              {viewMode === 'month'
                ? `${MONTH_NAMES[currentMonth - 1]} ${currentYear}`
                : viewMode === 'week'
                ? `${activeDates[0]} → ${activeDates[6]}`
                : focusedDate}
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 hover:bg-stone-800 text-stone-300"
              title="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={jumpToToday}
            className="px-2.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-semibold uppercase tracking-wider border border-stone-700"
          >
            Today ({lookups?.meta?.today || todayInput})
          </button>

          <select
            value={selectedDeptSrno}
            onChange={(e) => onDeptChange(Number(e.target.value))}
            className="bg-stone-900 border border-stone-700 text-xs text-stone-200 p-1.5"
          >
            <option value={0}>All Departments</option>
            {departments.map((d) => (
              <option key={d.departmentSrno} value={d.departmentSrno}>
                {d.departmentName}
              </option>
            ))}
          </select>
        </div>

        {/* Display Mode & View Mode */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-stone-900 border border-stone-800 p-0.5">
            <button
              type="button"
              onClick={() => setDisplayMode('company')}
              className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider transition ${
                displayMode === 'company'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Company Heatmap
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('employee')}
              className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider transition ${
                displayMode === 'employee'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Worker Calendar
            </button>
          </div>

          {displayMode === 'employee' && (
            <select
              value={selectedEmpSrno}
              onChange={(e) => setSelectedEmpSrno(Number(e.target.value))}
              className="bg-stone-900 border border-stone-700 text-xs text-stone-200 p-1.5 font-medium max-w-[220px]"
            >
              {filteredWorkers.map((w) => (
                <option key={w.employeeSrno} value={w.employeeSrno}>
                  {w.employeeName} ({w.employeeCode})
                </option>
              ))}
            </select>
          )}

          <div className="flex bg-stone-900 border border-stone-800 p-0.5">
            {(['month', 'week', 'day'] as CalendarViewMode[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setViewMode(v)}
                className={`px-2.5 py-1 text-xs uppercase font-mono transition ${
                  viewMode === v
                    ? 'bg-stone-800 text-stone-100 font-bold border border-stone-700'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* Range Select & Bulk Mark (FID 2 canAdd || canEdit) */}
        {canModify && viewMode === 'month' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsSelectingRange(!isSelectingRange);
                if (isSelectingRange) {
                  setRangeStart(null);
                  setRangeEnd(null);
                }
              }}
              className={`px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider border flex items-center gap-1.5 transition ${
                isSelectingRange
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500'
                  : 'bg-stone-900 text-stone-300 hover:bg-stone-800 border-stone-700'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>{isSelectingRange ? 'Selecting Range...' : 'Range Select'}</span>
            </button>

            {rangeStart && rangeEnd && (
              <button
                type="button"
                onClick={() => setShowBulkModal(true)}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs uppercase tracking-wider"
              >
                Bulk Mark ({rangeStart.slice(5)} to {rangeEnd.slice(5)})
              </button>
            )}
          </div>
        )}
      </div>

      {/* Overlay Filter Bar */}
      <div className="bg-stone-950/60 border border-stone-800/80 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-stone-500 uppercase font-mono text-[10px] flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-amber-500" />
            <span>Overlays:</span>
          </span>

          <label className="flex items-center gap-1.5 cursor-pointer text-stone-300 select-none">
            <input
              type="checkbox"
              checked={showHolidays}
              onChange={(e) => setShowHolidays(e.target.checked)}
              className="accent-amber-500"
            />
            <span>Plant Holidays</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer text-stone-300 select-none">
            <input
              type="checkbox"
              checked={showWeeklyOffs}
              onChange={(e) => setShowWeeklyOffs(e.target.checked)}
              className="accent-amber-500"
            />
            <span>Weekly Offs</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer text-stone-300 select-none">
            <input
              type="checkbox"
              checked={showLeaves}
              onChange={(e) => setShowLeaves(e.target.checked)}
              className="accent-amber-500"
            />
            <span>Approved Leaves</span>
          </label>
        </div>

        {isSelectingRange && (
          <div className="text-amber-400 font-mono text-[11px]">
            {rangeStart && !rangeEnd
              ? `Range start: ${rangeStart} (Click second date)`
              : rangeStart && rangeEnd
              ? `Range: ${rangeStart} to ${rangeEnd}`
              : 'Click any start date cell on calendar'}
          </div>
        )}
      </div>

      {/* MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="bg-stone-950 border border-stone-800 shadow-xl overflow-hidden">
          <div className="grid grid-cols-7 bg-stone-900/90 border-b border-stone-800 text-center text-[11px] font-mono uppercase tracking-wider text-stone-400 py-2">
            <div className="text-red-400 font-semibold">Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          {isMusterLoading ? (
            <div className="p-12 flex items-center justify-center gap-2 text-stone-400 text-xs font-mono">
              <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
              <span>Loading monthly calendar...</span>
            </div>
          ) : (
            <div className="grid grid-cols-7 divide-x divide-y divide-stone-800/80 bg-stone-950">
              {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-28 bg-stone-900/20 opacity-40 p-2" />
              ))}

              {days.map((d) => {
                const dateStr = apiDateToInput(d.attDate);
                const isToday = dateStr === todayInput;
                const isInRange =
                  rangeStart && rangeEnd
                    ? dateStr >= rangeStart && dateStr <= rangeEnd
                    : rangeStart === dateStr;
                const stats = dayStatsMap.get(d.dayNo);
                const empCell =
                  displayMode === 'employee' ? workerCellMap.get(d.dayNo) : undefined;

                return (
                  <div
                    key={d.dayNo}
                    onClick={() => dateStr && handleMonthCellClick(dateStr)}
                    className={`min-h-[112px] p-2 transition cursor-pointer relative group flex flex-col justify-between ${
                      isInRange
                        ? 'bg-amber-500/15 ring-2 ring-inset ring-amber-500/60'
                        : isToday
                        ? 'bg-stone-900 border-l-2 border-l-amber-500'
                        : 'hover:bg-stone-900/60'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`font-mono font-bold text-xs ${
                          isToday
                            ? 'bg-amber-500 text-stone-950 px-1.5 py-0.5'
                            : d.isSunday
                            ? 'text-red-400'
                            : 'text-stone-300'
                        }`}
                      >
                        {d.dayNo}
                      </span>

                      {isToday && (
                        <span className="text-[9px] font-mono uppercase bg-amber-500/20 text-amber-300 px-1 border border-amber-500/30">
                          TODAY
                        </span>
                      )}

                      {showHolidays && d.isHoliday && d.holidayName && (
                        <span
                          className="text-[9px] font-medium bg-purple-500/20 text-purple-300 px-1 border border-purple-500/30 truncate max-w-[90px]"
                          title={d.holidayName}
                        >
                          {d.holidayName}
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    {displayMode === 'company' ? (
                      <div className="my-1.5 space-y-1 text-[10px] font-mono">
                        {stats ? (
                          <>
                            {stats.present > 0 && (
                              <div className="flex items-center justify-between text-emerald-400">
                                <span>Present</span>
                                <span className="font-bold">{stats.present}</span>
                              </div>
                            )}
                            {stats.absent > 0 && (
                              <div className="flex items-center justify-between text-red-400">
                                <span>Absent</span>
                                <span className="font-bold">{stats.absent}</span>
                              </div>
                            )}
                            {stats.halfDay > 0 && (
                              <div className="flex items-center justify-between text-amber-300">
                                <span>Half Day</span>
                                <span className="font-bold">{stats.halfDay}</span>
                              </div>
                            )}
                            {showLeaves && stats.leave > 0 && (
                              <div className="flex items-center justify-between text-blue-400">
                                <span>Leave</span>
                                <span className="font-bold">{stats.leave}</span>
                              </div>
                            )}
                            {stats.notMarked > 0 && (
                              <div className="flex items-center justify-between text-stone-400">
                                <span>Unmarked</span>
                                <span className="font-bold">{stats.notMarked}</span>
                              </div>
                            )}
                            {stats.late > 0 && (
                              <div className="flex items-center justify-between text-amber-400">
                                <span>Late</span>
                                <span className="font-bold">{stats.late}</span>
                              </div>
                            )}
                            {showWeeklyOffs &&
                              d.isSunday &&
                              stats.present === 0 &&
                              stats.absent === 0 && (
                                <div className="text-stone-500 text-center py-1">Weekly Off</div>
                              )}
                          </>
                        ) : showWeeklyOffs && d.isSunday ? (
                          <div className="text-stone-500 text-center py-2">Weekly Off</div>
                        ) : (
                          <div className="text-stone-600 text-center py-2">—</div>
                        )}
                      </div>
                    ) : (
                      <div className="my-1 text-xs">
                        {empCell ? (
                          <div className="space-y-1">
                            <span
                              style={badgeStyleFromHex(empCell.colorHex)}
                              className="inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase border"
                            >
                              {empCell.shortName}
                            </span>

                            {(empCell.inTime || empCell.outTime) && (
                              <div className="font-mono text-[10px] text-stone-300 flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                                <span>
                                  {empCell.inTime || '--:--'} - {empCell.outTime || '--:--'}
                                </span>
                              </div>
                            )}

                            {empCell.isLate && (
                              <div className="text-[10px] font-mono text-amber-400 flex items-center gap-1">
                                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                <span>Late</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] font-mono text-stone-600">—</span>
                        )}
                      </div>
                    )}

                    <div className="text-[9px] text-stone-500 opacity-0 group-hover:opacity-100 transition text-right">
                      {displayMode === 'employee' ? 'Click to inspect' : 'Open day'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* WEEK VIEW (Dg_At_Attendance for each of 7 days) */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
          {activeDates.map((dInput, idx) => {
            const q = multiDayQueries[idx];
            const summary = q?.data?.summary;
            const dayRows = q?.data?.rows || [];
            const workerRow =
              displayMode === 'employee'
                ? dayRows.find((r) => r.employeeSrno === selectedEmpSrno)
                : null;
            const isToday = dInput === todayInput;

            return (
              <div
                key={dInput}
                className={`bg-stone-950 border p-3 flex flex-col justify-between min-h-[170px] ${
                  isToday ? 'border-amber-500' : 'border-stone-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between border-b border-stone-800 pb-1.5 mb-2">
                    <span className="font-mono text-xs font-bold text-stone-200">
                      {dInput}
                    </span>
                    <span className="font-mono text-[10px] text-stone-400 uppercase">
                      {summary?.dayName?.slice(0, 3) || ''}
                    </span>
                  </div>

                  {summary?.isHoliday && summary.holidayName && (
                    <div className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 mb-2 truncate">
                      {summary.holidayName}
                    </div>
                  )}

                  {q?.isLoading ? (
                    <div className="py-6 flex justify-center">
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    </div>
                  ) : displayMode === 'company' ? (
                    summary ? (
                      <div className="space-y-1 text-[11px] font-mono">
                        <div className="flex justify-between text-emerald-400">
                          <span>Present</span>
                          <span className="font-bold">{summary.presentCount}</span>
                        </div>
                        <div className="flex justify-between text-red-400">
                          <span>Absent</span>
                          <span className="font-bold">{summary.absentCount}</span>
                        </div>
                        <div className="flex justify-between text-amber-300">
                          <span>Half Day</span>
                          <span className="font-bold">{summary.halfDayCount}</span>
                        </div>
                        <div className="flex justify-between text-blue-400">
                          <span>Leave</span>
                          <span className="font-bold">{summary.leaveCount}</span>
                        </div>
                        <div className="flex justify-between text-stone-400">
                          <span>Unmarked</span>
                          <span className="font-bold">{summary.notMarkedCount}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-stone-500 font-mono">No data</div>
                    )
                  ) : workerRow ? (
                    <div
                      onClick={() =>
                        setDetailTarget({
                          employeeSrno: workerRow.employeeSrno,
                          dateInput: dInput,
                        })
                      }
                      className="space-y-2 cursor-pointer hover:bg-stone-900/50 p-1"
                    >
                      <span
                        style={badgeStyleFromHex(workerRow.colorHex)}
                        className="inline-block px-2 py-0.5 text-[10px] font-semibold uppercase border"
                      >
                        {workerRow.attStatusName}
                      </span>
                      <div className="font-mono text-[11px] text-stone-300">
                        {workerRow.inTime || '--:--'} – {workerRow.outTime || '--:--'}
                      </div>
                      {workerRow.isLate && (
                        <div className="text-[10px] font-mono text-amber-400">
                          Late +{workerRow.lateMin}m
                        </div>
                      )}
                      {workerRow.workHours > 0 && (
                        <div className="text-[10px] font-mono text-stone-400">
                          {workerRow.workHours}h {workerRow.otHours > 0 ? `(+${workerRow.otHours}h OT)` : ''}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-stone-500 font-mono">No record</div>
                  )}
                </div>

                {displayMode === 'company' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedDate(dInput);
                      setViewMode('day');
                    }}
                    className="mt-3 w-full py-1 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-[10px] font-mono uppercase text-amber-400"
                  >
                    View Day
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* DAY VIEW (Dg_At_Attendance for focusedDate) */}
      {viewMode === 'day' && (
        <div className="bg-stone-950 border border-stone-800 shadow-xl overflow-hidden">
          {(() => {
            const q = multiDayQueries[0];
            const summary = q?.data?.summary;
            const dayRows = q?.data?.rows || [];
            const visibleRows =
              displayMode === 'employee'
                ? dayRows.filter((r) => r.employeeSrno === selectedEmpSrno)
                : dayRows;

            return (
              <>
                <div className="p-3 bg-stone-900/70 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-stone-100">
                      {summary?.dayName || ''} {summary?.attDate || focusedDate}
                    </span>
                    {summary?.isHoliday && summary.holidayName && (
                      <span className="px-2 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[11px]">
                        Holiday: {summary.holidayName}
                      </span>
                    )}
                  </div>
                  {summary && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px]">
                      <span className="text-emerald-400">P: {summary.presentCount}</span>
                      <span className="text-red-400">A: {summary.absentCount}</span>
                      <span className="text-amber-300">HD: {summary.halfDayCount}</span>
                      <span className="text-blue-400">L: {summary.leaveCount}</span>
                      <span className="text-stone-400">Unmarked: {summary.notMarkedCount}</span>
                    </div>
                  )}
                </div>

                {q?.isLoading ? (
                  <div className="p-10 flex items-center justify-center gap-2 text-stone-400 text-xs font-mono">
                    <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                    <span>Loading day attendance...</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-stone-900 border-b border-stone-800 text-stone-300 font-mono text-[11px] uppercase">
                          <th className="p-3">Worker</th>
                          <th className="p-3">Department</th>
                          <th className="p-3">Shift</th>
                          <th className="p-3">In</th>
                          <th className="p-3">Out</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Hours / Late</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-800/60">
                        {visibleRows.map((row) => (
                          <tr
                            key={row.employeeSrno}
                            onClick={() =>
                              setDetailTarget({
                                employeeSrno: row.employeeSrno,
                                dateInput: focusedDate,
                              })
                            }
                            className="hover:bg-stone-900/40 cursor-pointer"
                          >
                            <td className="p-3">
                              <div className="font-semibold text-stone-200">
                                {row.employeeName}
                              </div>
                              <div className="text-[10px] font-mono text-stone-500">
                                {row.employeeCode}
                              </div>
                            </td>
                            <td className="p-3 text-stone-400">{row.departmentName}</td>
                            <td className="p-3 font-mono text-stone-300">
                              {row.shiftName} ({row.shiftTime})
                            </td>
                            <td className="p-3 font-mono text-stone-200">
                              {row.inTime || '—'}
                            </td>
                            <td className="p-3 font-mono text-stone-200">
                              {row.outTime || '—'}
                            </td>
                            <td className="p-3">
                              <span
                                style={badgeStyleFromHex(row.colorHex)}
                                className="inline-block px-2 py-0.5 text-[10px] font-semibold uppercase border"
                              >
                                {row.attStatusName}
                              </span>
                            </td>
                            <td className="p-3 font-mono text-stone-300">
                              {row.workHours > 0 ? `${row.workHours}h` : '—'}
                              {row.isLate && (
                                <span className="ml-2 text-amber-400">
                                  (Late +{row.lateMin}m)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Dynamic Legend */}
      {statusLegendItems.length > 0 && (
        <div className="bg-stone-950 border border-stone-800 p-3 flex flex-wrap items-center justify-between text-xs text-stone-400 gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono text-[10px] uppercase text-stone-500">Legend:</span>
            {statusLegendItems.map((item) => (
              <span key={item.attStatusSrno} className="flex items-center gap-1.5 font-mono">
                <span
                  style={cellStyleFromHex(item.colorHex)}
                  className="px-1.5 py-0.5 font-bold border border-stone-800"
                >
                  {item.shortName}
                </span>
                <span>{item.attStatusName}</span>
              </span>
            ))}
          </div>
          <div className="font-mono text-[11px] text-stone-500">
            Showing {MONTH_NAMES[currentMonth - 1]} {currentYear}
          </div>
        </div>
      )}

      {/* Day Detail Modal */}
      {detailTarget && (
        <DayDetailModal
          isOpen={Boolean(detailTarget)}
          onClose={() => setDetailTarget(null)}
          employeeSrno={detailTarget.employeeSrno}
          date={detailTarget.dateInput}
          statuses={statuses}
          todayInput={todayInput}
        />
      )}

      {/* Bulk Mark Range Modal */}
      {showBulkModal && rangeStart && rangeEnd && (
        <BulkMarkModal
          isOpen={showBulkModal}
          onClose={() => {
            setShowBulkModal(false);
            setRangeStart(null);
            setRangeEnd(null);
            setIsSelectingRange(false);
          }}
          lookups={lookups}
          defaultStartDate={rangeStart}
          defaultEndDate={rangeEnd}
          defaultDeptSrno={selectedDeptSrno}
        />
      )}
    </div>
  );
}
