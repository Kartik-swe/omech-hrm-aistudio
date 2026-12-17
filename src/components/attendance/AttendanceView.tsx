/**
 * Attendance Main View (FID 2)
 * Tabbed operational view connecting:
 * - Interactive Calendar
 * - Muster-Roll Matrix
 * - Daily Punch List
 * All powered by Pl_At_Attendance + live FID 2 endpoints and usePermission(2).
 */

import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAttendanceLookups } from '../../hooks/useApi';
import { usePermission } from '../../hooks/usePermission';
import { AttendanceCalendar } from './AttendanceCalendar';
import { AttendanceGrid } from './AttendanceGrid';
import { AttendanceList } from './AttendanceList';
import { BulkMarkModal } from './BulkMarkModal';
import { ManualAttendanceModal } from './ManualAttendanceModal';
import { todayInputDate } from '../../utils/date';
import {
  CalendarDays,
  Clock,
  Grid,
  Layers,
  List,
  Loader2,
} from 'lucide-react';

const ATTENDANCE_FID = 2;

export function AttendanceView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { canAdd, canEdit } = usePermission(ATTENDANCE_FID);
  const canModify = canAdd || canEdit;

  const { data: lookups, isLoading: isLookupsLoading } = useAttendanceLookups();

  const [activeTab, setActiveTab] = useState<'calendar' | 'grid' | 'list'>('calendar');
  const [currentDate, setCurrentDate] = useState<string>(todayInputDate());
  const [hasSyncedToday, setHasSyncedToday] = useState<boolean>(false);
  const [selectedDeptSrno, setSelectedDeptSrno] = useState<number>(0);

  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualModalInitialEmpSrno, setManualModalInitialEmpSrno] = useState<number | undefined>(
    undefined
  );

  // Start on server TODAY from Pl_At_Attendance T2[0]
  useEffect(() => {
    if (!hasSyncedToday && lookups?.meta?.todayInput) {
      setCurrentDate(lookups.meta.todayInput);
      setHasSyncedToday(true);
    }
  }, [lookups?.meta?.todayInput, hasSyncedToday]);

  // Check URL query param for quick manual entry trigger
  useEffect(() => {
    if (searchParams.get('action') === 'manual' && canModify) {
      setShowManualModal(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, canModify]);

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-950 border border-stone-800 p-4">
        <div>
          <div className="text-[11px] font-mono text-amber-500 uppercase tracking-wider flex items-center gap-2">
            <span>Floor Attendance & Muster</span>
            {isLookupsLoading && <Loader2 className="w-3 h-3 animate-spin" />}
          </div>
          <h1 className="font-display font-bold text-xl text-stone-100 tracking-tight">
            Attendance & Muster Operations
          </h1>
        </div>

        {canModify && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setManualModalInitialEmpSrno(undefined);
                setShowManualModal(true);
              }}
              className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition"
              title="Manual check-in and check-out time entry"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Manual Time Entry (In & Out)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5 text-stone-400" />
              <span>Bulk Status Mark</span>
            </button>
          </div>
        )}
      </div>

      {/* View Switcher Tabs */}
      <div className="flex items-center border-b border-stone-800 gap-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`px-4 py-2.5 font-semibold uppercase tracking-wider flex items-center gap-2 border-b-2 transition ${
            activeTab === 'calendar'
              ? 'border-amber-500 text-amber-400 bg-stone-950/60'
              : 'border-transparent text-stone-400 hover:text-stone-200'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>Interactive Calendar</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('grid')}
          className={`px-4 py-2.5 font-semibold uppercase tracking-wider flex items-center gap-2 border-b-2 transition ${
            activeTab === 'grid'
              ? 'border-amber-500 text-amber-400 bg-stone-950/60'
              : 'border-transparent text-stone-400 hover:text-stone-200'
          }`}
        >
          <Grid className="w-4 h-4" />
          <span>Muster-Roll Matrix</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('list')}
          className={`px-4 py-2.5 font-semibold uppercase tracking-wider flex items-center gap-2 border-b-2 transition ${
            activeTab === 'list'
              ? 'border-amber-500 text-amber-400 bg-stone-950/60'
              : 'border-transparent text-stone-400 hover:text-stone-200'
          }`}
        >
          <List className="w-4 h-4" />
          <span>Daily Punch List</span>
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'calendar' && (
        <AttendanceCalendar
          lookups={lookups}
          selectedDeptSrno={selectedDeptSrno}
          onDeptChange={setSelectedDeptSrno}
        />
      )}

      {activeTab === 'grid' && (
        <AttendanceGrid
          lookups={lookups}
          selectedDeptSrno={selectedDeptSrno}
          onDeptChange={setSelectedDeptSrno}
        />
      )}

      {activeTab === 'list' && (
        <AttendanceList
          lookups={lookups}
          currentDate={currentDate}
          onDateChange={setCurrentDate}
          selectedDeptSrno={selectedDeptSrno}
          onDeptChange={setSelectedDeptSrno}
          onOpenManualAttendance={(empSrno) => {
            setManualModalInitialEmpSrno(empSrno);
            setShowManualModal(true);
          }}
        />
      )}

      {/* Modals */}
      {showBulkModal && (
        <BulkMarkModal
          isOpen={showBulkModal}
          onClose={() => setShowBulkModal(false)}
          lookups={lookups}
          defaultStartDate={currentDate}
          defaultEndDate={currentDate}
          defaultDeptSrno={selectedDeptSrno}
        />
      )}

      {showManualModal && (
        <ManualAttendanceModal
          isOpen={showManualModal}
          onClose={() => {
            setShowManualModal(false);
            setManualModalInitialEmpSrno(undefined);
          }}
          lookups={lookups}
          defaultDate={currentDate}
          initialEmployeeSrno={manualModalInitialEmpSrno}
          defaultDeptSrno={selectedDeptSrno}
        />
      )}
    </div>
  );
}
