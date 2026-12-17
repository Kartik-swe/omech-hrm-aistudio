/**
 * Bulk Attendance Marking Modal (FID 2)
 * Uses Pl_At_Attendance workers, departments, and statuses;
 * expands worker x date into Iu_At_Attendance_Bulk with 1000-entry guard.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ApiAttendanceLookups, ApiAttendanceSaveInput } from '../../types';
import { useSaveAttendanceBulk } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../services/api/client';
import { enumerateInputDates, todayInputDate } from '../../utils/date';
import { CheckSquare, Loader2, Search, X } from 'lucide-react';

interface BulkMarkModalProps {
  isOpen: boolean;
  onClose: () => void;
  lookups?: ApiAttendanceLookups;
  defaultStartDate?: string;
  defaultEndDate?: string;
  defaultDeptSrno?: number;
}

export function BulkMarkModal({
  isOpen,
  onClose,
  lookups,
  defaultStartDate,
  defaultEndDate,
  defaultDeptSrno = 0,
}: BulkMarkModalProps) {
  const { success, error } = useToast();
  const bulkMutation = useSaveAttendanceBulk();

  const maxDate = lookups?.meta?.todayInput || todayInputDate();
  const workers = lookups?.workers || [];
  const departments = lookups?.departments || [];
  const statuses = lookups?.statuses || [];

  const [startDate, setStartDate] = useState(defaultStartDate || maxDate);
  const [endDate, setEndDate] = useState(defaultEndDate || maxDate);
  const [deptSrno, setDeptSrno] = useState<number>(defaultDeptSrno);
  const [search, setSearch] = useState('');
  const [statusSrno, setStatusSrno] = useState<number>(5); // Default Holiday if available
  const [remarks, setRemarks] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    workers.map((w) => w.employeeSrno)
  );

  // Sync defaults when modal opens or lookups arrive
  useEffect(() => {
    if (!isOpen) return;
    setStartDate(defaultStartDate && defaultStartDate <= maxDate ? defaultStartDate : maxDate);
    setEndDate(defaultEndDate && defaultEndDate <= maxDate ? defaultEndDate : maxDate);
    setDeptSrno(defaultDeptSrno);
  }, [isOpen, defaultStartDate, defaultEndDate, defaultDeptSrno, maxDate]);

  useEffect(() => {
    if (statuses.length > 0 && !statuses.some((s) => s.statusSrno === statusSrno)) {
      const hol = statuses.find((s) => s.statusSrno === 5) || statuses[0];
      if (hol) setStatusSrno(hol.statusSrno);
    }
  }, [statuses, statusSrno]);

  useEffect(() => {
    if (isOpen && workers.length > 0 && selectedIds.length === 0) {
      setSelectedIds(workers.map((w) => w.employeeSrno));
    }
  }, [isOpen, workers, selectedIds.length]);

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      const matchDept = deptSrno === 0 || w.departmentSrno === deptSrno;
      const matchSearch =
        !q ||
        w.employeeName.toLowerCase().includes(q) ||
        w.employeeCode.toLowerCase().includes(q) ||
        w.departmentName.toLowerCase().includes(q);
      return matchDept && matchSearch;
    });
  }, [workers, deptSrno, search]);

  const dateList = useMemo(() => enumerateInputDates(startDate, endDate), [startDate, endDate]);
  const totalMarks = selectedIds.length * dateList.length;

  if (!isOpen) return null;

  const allFilteredSelected =
    filteredWorkers.length > 0 &&
    filteredWorkers.every((w) => selectedIds.includes(w.employeeSrno));

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredWorkers.map((w) => w.employeeSrno);
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleWorker = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleApply = async () => {
    if (selectedIds.length === 0) {
      error('Please select at least one worker.');
      return;
    }
    if (!startDate || !endDate || startDate > endDate) {
      error('Invalid date range.');
      return;
    }
    if (endDate > maxDate) {
      error('Future dates cannot be marked.');
      return;
    }
    if (dateList.length === 0) {
      error('No valid dates in selected range.');
      return;
    }
    if (totalMarks > 1000) {
      error('Select fewer workers or a shorter date range (max 1000 marks at a time)');
      return;
    }

    const entries: ApiAttendanceSaveInput[] = [];
    for (const empSrno of selectedIds) {
      for (const attDate of dateList) {
        entries.push({
          employeeSrno: empSrno,
          attDate,
          inTime: '',
          outTime: '',
          attStatusSrno: statusSrno,
          remarks: remarks.slice(0, 250),
        });
      }
    }

    try {
      const res = await bulkMutation.mutateAsync(entries);
      success(`Marked ${res.savedCount} days`);
      onClose();
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to bulk mark attendance');
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-stone-900 border border-stone-700 w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-stone-950 px-5 py-4 border-b border-stone-800 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-amber-500 uppercase tracking-wider">
              Shop Floor Operations
            </div>
            <h3 className="font-display font-bold text-lg text-stone-100">
              Bulk Attendance Marking
            </h3>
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
        <div className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-stone-950 p-3 border border-stone-800">
            <div>
              <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                Start Date
              </label>
              <input
                type="date"
                max={maxDate}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                End Date
              </label>
              <input
                type="date"
                max={maxDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                Target Status
              </label>
              <select
                value={statusSrno}
                onChange={(e) => setStatusSrno(Number(e.target.value))}
                className="w-full bg-stone-900 border border-stone-700 p-2 text-stone-200 text-xs font-medium"
              >
                {statuses.map((s) => (
                  <option key={s.statusSrno} value={s.statusSrno}>
                    {s.statusName} ({s.shortName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
              Remarks / Reason
            </label>
            <input
              type="text"
              maxLength={250}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Plant maintenance shutdown, declared holiday"
              className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
            />
          </div>

          {/* Filter & Worker Picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={deptSrno}
                  onChange={(e) => setDeptSrno(Number(e.target.value))}
                  className="bg-stone-950 border border-stone-700 p-1.5 text-stone-200 text-xs"
                >
                  <option value={0}>All Departments</option>
                  {departments.map((d) => (
                    <option key={d.departmentSrno} value={d.departmentSrno}>
                      {d.departmentName}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2 top-2" />
                  <input
                    type="text"
                    placeholder="Filter workers..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="bg-stone-950 border border-stone-700 pl-7 pr-2 py-1 text-stone-200 text-xs"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="text-amber-400 hover:text-amber-300 text-[11px] flex items-center gap-1 font-mono"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>
                  {allFilteredSelected
                    ? `Deselect Shown (${filteredWorkers.length})`
                    : `Select Shown (${filteredWorkers.length})`}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
              <span>
                Selected: {selectedIds.length} of {workers.length} workers × {dateList.length} days ={' '}
                <strong className={totalMarks > 1000 ? 'text-red-400' : 'text-amber-400'}>
                  {totalMarks} marks
                </strong>
              </span>
              {totalMarks > 1000 && (
                <span className="text-red-400">Max 1000 marks allowed per save</span>
              )}
            </div>

            <div className="bg-stone-950 border border-stone-800 max-h-52 overflow-y-auto divide-y divide-stone-800/60 p-1">
              {filteredWorkers.length === 0 ? (
                <div className="p-4 text-center text-stone-500 font-mono">
                  No active workers match this filter.
                </div>
              ) : (
                filteredWorkers.map((w) => {
                  const isSelected = selectedIds.includes(w.employeeSrno);
                  return (
                    <label
                      key={w.employeeSrno}
                      className="flex items-center justify-between p-2 hover:bg-stone-900/60 cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleWorker(w.employeeSrno)}
                          className="accent-amber-500"
                        />
                        <div>
                          <div className="font-medium text-stone-200">{w.employeeName}</div>
                          <div className="text-[10px] text-stone-500 font-mono">
                            {w.employeeCode} • {w.departmentName}
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-stone-400">
                        {w.shiftName}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-stone-950 px-5 py-3 border-t border-stone-800 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-stone-400 hover:text-stone-200 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={bulkMutation.isPending || totalMarks > 1000}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5"
          >
            {bulkMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {bulkMutation.isPending
                ? 'Saving...'
                : `Apply to ${selectedIds.length} Workers (${totalMarks} marks)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
