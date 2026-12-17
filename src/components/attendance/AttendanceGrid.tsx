/**
 * Attendance Muster-Roll Grid (Matrix View, FID 2)
 * Backed by Rpt_At_Muster_Roll: T0 (days), T1 (workers + totals), T2 (cells), T3 (legend).
 * Zero client-side attendance math; cell click opens DayDetailModal.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ApiAttendanceLookups, ApiMusterCell } from '../../types';
import { useMusterRoll } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { exportToExcel } from '../../utils/excelExport';
import { exportReportToPDF } from '../../utils/pdfExport';
import { DayDetailModal } from './DayDetailModal';
import { cellStyleFromHex } from '../../utils/color';
import { apiDateToInput, todayInputDate } from '../../utils/date';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Loader2,
  Search,
} from 'lucide-react';

interface AttendanceGridProps {
  lookups?: ApiAttendanceLookups;
  selectedDeptSrno: number;
  onDeptChange: (deptSrno: number) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function AttendanceGrid({
  lookups,
  selectedDeptSrno,
  onDeptChange,
}: AttendanceGridProps) {
  const { success } = useToast();

  const initialMonth = lookups?.meta?.currentMonth || new Date().getMonth() + 1;
  const initialYear = lookups?.meta?.currentYear || new Date().getFullYear();

  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [hasSyncedMeta, setHasSyncedMeta] = useState<boolean>(Boolean(lookups?.meta));

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [detailTarget, setDetailTarget] = useState<{
    employeeSrno: number;
    dateInput: string;
  } | null>(null);

  useEffect(() => {
    if (!hasSyncedMeta && lookups?.meta) {
      setSelectedMonth(lookups.meta.currentMonth);
      setSelectedYear(lookups.meta.currentYear);
      setHasSyncedMeta(true);
    }
  }, [lookups?.meta, hasSyncedMeta]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: muster, isLoading, isFetching } = useMusterRoll(
    selectedMonth,
    selectedYear,
    selectedDeptSrno,
    debouncedSearch
  );

  const days = muster?.days || [];
  const workers = muster?.workers || [];
  const cells = muster?.cells || [];
  const legend = muster?.legend || [];
  const departments = lookups?.departments || [];
  const statuses = lookups?.statuses || [];
  const todayInput = lookups?.meta?.todayInput || todayInputDate();

  // Fast O(1) cell lookup: `${employeeSrno}-${dayNo}` -> ApiMusterCell
  const cellMap = useMemo(() => {
    const map = new Map<string, ApiMusterCell>();
    for (const c of cells) {
      map.set(`${c.employeeSrno}-${c.dayNo}`, c);
    }
    return map;
  }, [cells]);

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  // Export to Excel from T0-T2
  const handleExportExcel = () => {
    const dataRows = workers.map((w) => {
      const row: Record<string, unknown> = {
        'Employee Code': w.employeeCode,
        'Employee Name': w.employeeName,
        Designation: w.designation,
        Department: w.departmentName,
        Category: w.empCategoryName,
      };

      for (const d of days) {
        const cell = cellMap.get(`${w.employeeSrno}-${d.dayNo}`);
        row[`${d.dayNo} (${d.dayName.slice(0, 2)})`] = cell?.shortName || '-';
      }

      row['P'] = w.presentDays;
      row['A'] = w.absentDays;
      row['HD'] = w.halfDays;
      row['L'] = w.leaveDays;
      row['H'] = w.holidayDays;
      row['WO'] = w.weeklyOffDays;
      row['Not Marked'] = w.notMarkedDays;
      row['Payable Days'] = w.payableDays;
      row['Late Count'] = w.lateCount;
      row['OT Hours'] = w.otHours;
      return row;
    });

    exportToExcel(dataRows, `Muster_Roll_${selectedMonth}_${selectedYear}`, 'Muster Roll');
    success('Muster-Roll exported to Excel (.xlsx)');
  };

  // Export to PDF from T0-T2
  const handleExportPDF = () => {
    const headers = [
      'Code',
      'Name',
      ...days.map((d) => String(d.dayNo)),
      'P',
      'A',
      'HD',
      'L',
      'Pay',
      'OT',
    ];

    const rows = workers.map((w) => [
      w.employeeCode,
      w.employeeName,
      ...days.map((d) => cellMap.get(`${w.employeeSrno}-${d.dayNo}`)?.shortName || '-'),
      w.presentDays,
      w.absentDays,
      w.halfDays,
      w.leaveDays,
      w.payableDays,
      w.otHours,
    ]);

    exportReportToPDF(
      `MUSTER ROLL REGISTER - ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`,
      headers,
      rows,
      `Muster_Roll_${selectedMonth}_${selectedYear}`
    );
    success('Muster-Roll exported to PDF');
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="bg-stone-950 border border-stone-800 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-stone-900 border border-stone-700">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 hover:bg-stone-800 text-stone-300"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 font-display font-bold text-stone-100 min-w-[130px] text-center">
              {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 hover:bg-stone-800 text-stone-300"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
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

          <div className="relative min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search worker..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-stone-900 border border-stone-700 pl-8 pr-3 py-1.5 text-stone-200 text-xs"
            />
          </div>
        </div>

        {/* Export Buttons */}
        <div className="flex items-center gap-2">
          {isFetching && !isLoading && (
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          )}
          <button
            type="button"
            disabled={workers.length === 0}
            onClick={handleExportExcel}
            className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-emerald-400 border border-stone-700 font-semibold uppercase font-mono tracking-wider flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            disabled={workers.length === 0}
            onClick={handleExportPDF}
            className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-amber-400 border border-stone-700 font-semibold uppercase font-mono tracking-wider flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF Muster</span>
          </button>
        </div>
      </div>

      {/* Horizontally Scrollable Matrix Table */}
      <div className="bg-stone-950 border border-stone-800 shadow-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-stone-900 border-b border-stone-800 text-stone-300 font-mono text-[11px] uppercase">
              <th className="p-2.5 sticky left-0 bg-stone-900 z-20 min-w-[190px] border-r border-stone-800">
                Worker Name & Code
              </th>
              <th className="p-2 min-w-[95px] border-r border-stone-800">Dept</th>

              {days.map((d) => {
                const highlight = d.isHoliday || d.isSunday;
                return (
                  <th
                    key={d.dayNo}
                    title={
                      d.isHoliday && d.holidayName
                        ? `${d.attDate} (${d.dayName}) — ${d.holidayName}`
                        : `${d.attDate} (${d.dayName})`
                    }
                    className={`p-1 min-w-[34px] text-center border-r border-stone-800/80 ${
                      d.isHoliday
                        ? 'bg-purple-500/15 text-purple-300'
                        : d.isSunday
                        ? 'bg-stone-900/90 text-red-400'
                        : ''
                    }`}
                  >
                    <div className="leading-tight">{d.dayNo}</div>
                    <div
                      className={`text-[9px] font-normal ${
                        highlight ? 'opacity-90' : 'text-stone-500'
                      }`}
                    >
                      {d.dayName.slice(0, 2)}
                    </div>
                  </th>
                );
              })}

              {/* Sticky Right Summary Columns */}
              <th className="p-2 text-center min-w-[36px] border-l border-stone-800">P</th>
              <th className="p-2 text-center min-w-[36px]">A</th>
              <th className="p-2 text-center min-w-[36px]">HD</th>
              <th className="p-2 text-center min-w-[36px]">L</th>
              <th className="p-2 text-center min-w-[36px]">H</th>
              <th className="p-2 text-center min-w-[38px]">WO</th>
              <th className="p-2 text-center text-amber-400 min-w-[54px] border-l border-stone-800">
                Payable
              </th>
              <th className="p-2 text-center min-w-[40px]">Late</th>
              <th className="p-2 text-center min-w-[48px]">OT</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-stone-800/60 font-mono text-xs">
            {isLoading ? (
              <tr>
                <td colSpan={11 + days.length} className="p-10 text-center text-stone-400">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>Loading muster roll...</span>
                  </div>
                </td>
              </tr>
            ) : workers.length === 0 ? (
              <tr>
                <td colSpan={11 + days.length} className="p-10 text-center text-stone-500">
                  No workers found for {MONTH_NAMES[selectedMonth - 1]} {selectedYear}.
                </td>
              </tr>
            ) : (
              workers.map((w) => (
                <tr key={w.employeeSrno} className="hover:bg-stone-900/40">
                  <td className="p-2.5 sticky left-0 bg-stone-950 z-10 border-r border-stone-800">
                    <div className="font-sans font-semibold text-stone-200 truncate max-w-[180px]">
                      {w.employeeName}
                    </div>
                    <div className="text-[10px] text-stone-500">
                      {w.employeeCode} • {w.empCategoryName || w.designation}
                    </div>
                  </td>

                  <td className="p-2 border-r border-stone-800 text-stone-400 text-[11px] font-sans">
                    {w.departmentName || '—'}
                  </td>

                  {days.map((d) => {
                    const cell = cellMap.get(`${w.employeeSrno}-${d.dayNo}`);
                    const dateInput = apiDateToInput(d.attDate);
                    const timeStr =
                      cell && (cell.inTime || cell.outTime)
                        ? ` | ${cell.inTime || '--:--'} – ${cell.outTime || '--:--'}`
                        : '';
                    const tooltip = `${w.employeeName} (${d.attDate}): ${cell?.shortName || '-'}${timeStr}${
                      cell?.isLate ? ' (Late)' : ''
                    }`;

                    return (
                      <td
                        key={d.dayNo}
                        onClick={() => {
                          if (dateInput) {
                            setDetailTarget({
                              employeeSrno: w.employeeSrno,
                              dateInput,
                            });
                          }
                        }}
                        style={cell ? cellStyleFromHex(cell.colorHex) : undefined}
                        className="p-1 text-center text-[11px] border-r border-stone-800/80 cursor-pointer hover:ring-1 hover:ring-inset hover:ring-amber-400/70 relative font-semibold"
                        title={tooltip}
                      >
                        <span>{cell?.shortName || '-'}</span>
                        {cell?.isLate && (
                          <span
                            className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400"
                            title="Late"
                          />
                        )}
                      </td>
                    );
                  })}

                  <td className="p-2 text-center font-bold border-l border-stone-800 text-stone-200">
                    {w.presentDays}
                  </td>
                  <td className="p-2 text-center text-stone-300">{w.absentDays}</td>
                  <td className="p-2 text-center text-stone-300">{w.halfDays}</td>
                  <td className="p-2 text-center text-stone-300">{w.leaveDays}</td>
                  <td className="p-2 text-center text-stone-300">{w.holidayDays}</td>
                  <td className="p-2 text-center text-stone-400">{w.weeklyOffDays}</td>
                  <td className="p-2 text-center text-amber-400 font-bold border-l border-stone-800">
                    {w.payableDays}
                  </td>
                  <td className="p-2 text-center text-stone-300">{w.lateCount}</td>
                  <td className="p-2 text-center text-stone-300">{w.otHours}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Dynamic Legend from T3 */}
      {legend.length > 0 && (
        <div className="bg-stone-950 border border-stone-800 p-3 flex flex-wrap items-center gap-4 text-xs text-stone-400">
          <span className="font-mono text-[10px] uppercase text-stone-500">Muster Legend:</span>
          {legend.map((item) => (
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
    </div>
  );
}
