/**
 * Workers Directory View (FID 4)
 * Connected to live Omech HRM backend APIs (Pl_M_Employee, Dg_M_Employee, Disp_M_Employee, Iu_M_Employee).
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  useWorkerLookups,
  useWorkers,
  useToggleWorkerStatus,
} from '../../hooks/useApi';
import { usePermission } from '../../hooks/usePermission';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../services/api/client';
import { ApiWorkerGridItem } from '../../types';
import { WorkerModal } from './WorkerModal';
import {
  UserPlus,
  Search,
  Edit2,
  Power,
  PowerOff,
  Loader2,
} from 'lucide-react';

const WORKERS_FID = 4;

export function WorkersView() {
  const { canAdd, canEdit } = usePermission(WORKERS_FID);
  const { success, error } = useToast();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // 400ms debounce for COM_SEARCH
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // API Queries
  const { data: lookups } = useWorkerLookups();
  const { data: workers = [], isLoading, isFetching } = useWorkers(debouncedSearch);
  const toggleStatusMutation = useToggleWorkerStatus();

  const categories = lookups?.categories || [];
  const departments = lookups?.departments || [];

  // Client-side filtering by Category name, Department name, and Status
  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (categoryFilter !== 'all' && w.categoryName !== categoryFilter) {
        return false;
      }
      if (deptFilter !== 'all' && w.departmentName !== deptFilter) {
        return false;
      }
      if (statusFilter === 'active' && !w.isActive) {
        return false;
      }
      if (statusFilter === 'inactive' && w.isActive) {
        return false;
      }
      return true;
    });
  }, [workers, categoryFilter, deptFilter, statusFilter]);

  const handleToggleActive = async (worker: ApiWorkerGridItem) => {
    setTogglingId(worker.id);
    try {
      const res = await toggleStatusMutation.mutateAsync(worker.id);
      success(
        res.isActive
          ? `Worker ${res.name} reactivated.`
          : `Worker ${res.name} deactivated.`
      );
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Status update failed');
      }
    } finally {
      setTogglingId(null);
    }
  };

  const isPermanentStaff = (categoryName: string) =>
    categoryName.toLowerCase().includes('permanent');

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-950 border border-stone-800 p-4">
        <div>
          <div className="text-[11px] font-mono text-amber-500 uppercase tracking-wider">
            Workforce Directory
          </div>
          <h1 className="font-display font-bold text-xl text-stone-100 tracking-tight">
            Permanent Staff & Contractual Floor Workers
          </h1>
        </div>

        {canAdd && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setEditingWorkerId(null);
                setIsModalOpen(true);
              }}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Enrol Worker</span>
            </button>
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="bg-stone-950 border border-stone-800 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search */}
          <div className="relative min-w-[200px] max-w-xs flex-1">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search name, code, designation, mobile..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-stone-900 border border-stone-700 pl-8 pr-3 py-1.5 text-stone-200 text-xs"
            />
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-mono">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-stone-900 border border-stone-700 p-1.5 text-stone-200"
            >
              <option value="all">All Workforce Types</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Department Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-mono">Department:</span>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="bg-stone-900 border border-stone-700 p-1.5 text-stone-200"
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-mono">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-stone-900 border border-stone-700 p-1.5 text-stone-200"
            >
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
              <option value="all">All Workers</option>
            </select>
          </div>
        </div>

        <div className="font-mono text-stone-400 text-[11px] flex items-center gap-2">
          {isFetching && !isLoading && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
          )}
          <span>
            Displaying <span className="text-stone-100 font-bold">{filteredWorkers.length}</span> Records
          </span>
        </div>
      </div>

      {/* Workers Table */}
      <div className="bg-stone-950 border border-stone-800 shadow-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-stone-900 border-b border-stone-800 text-stone-300 font-mono text-[11px] uppercase">
              <th className="p-3">Worker</th>
              <th className="p-3">Category</th>
              <th className="p-3">Department & Shift</th>
              <th className="p-3">Wage</th>
              <th className="p-3">Joining Date</th>
              <th className="p-3">Mobile</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/60">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-stone-400 font-mono">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>Loading workers...</span>
                  </div>
                </td>
              </tr>
            ) : filteredWorkers.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-stone-500 font-mono">
                  No workers found
                </td>
              </tr>
            ) : (
              filteredWorkers.map((emp) => {
                const staff = isPermanentStaff(emp.categoryName);
                const allowEdit = emp.canEditDelete && canEdit;
                const isToggling = togglingId === emp.id;

                return (
                  <tr key={emp.id} className="hover:bg-stone-900/40 transition">
                    <td className="p-3">
                      <div className="font-semibold text-stone-200">{emp.name}</div>
                      <div className="text-[10px] text-stone-500 font-mono">
                        {emp.employeeCode}
                        {emp.designation ? ` • ${emp.designation}` : ''}
                      </div>
                    </td>

                    <td className="p-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-mono uppercase font-semibold border ${
                          staff
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                            : 'bg-stone-800 text-stone-300 border-stone-700'
                        }`}
                      >
                        {emp.categoryName}
                      </span>
                    </td>

                    <td className="p-3">
                      <div className="text-stone-300 font-medium">{emp.departmentName || '—'}</div>
                      <div className="text-[10px] text-stone-500 font-mono">
                        {emp.shiftName || '—'}
                      </div>
                    </td>

                    <td className="p-3 font-mono text-stone-200">
                      {staff ? (
                        <div>
                          <span className="font-bold text-stone-100">
                            ₹{emp.wageAmount.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-stone-500 block">/ month</span>
                        </div>
                      ) : (
                        <div>
                          <span className="font-bold text-amber-400">
                            ₹{emp.wageAmount.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-stone-500 block">/ day</span>
                        </div>
                      )}
                    </td>

                    <td className="p-3 font-mono text-stone-300">
                      {emp.joiningDate || '—'}
                    </td>

                    <td className="p-3 font-mono text-stone-300">
                      {emp.mobileNo || '—'}
                    </td>

                    <td className="p-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-mono uppercase font-semibold border ${
                          emp.isActive
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            : 'bg-stone-800 text-stone-500 border-stone-700'
                        }`}
                      >
                        {emp.statusName || (emp.isActive ? 'Active' : 'Inactive')}
                      </span>
                    </td>

                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {allowEdit && (
                          <>
                            <button
                              onClick={() => {
                                setEditingWorkerId(emp.id);
                                setIsModalOpen(true);
                              }}
                              className="p-1 hover:bg-stone-800 text-stone-400 hover:text-stone-200 border border-stone-800"
                              title="Edit Worker Profile"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleToggleActive(emp)}
                              disabled={isToggling}
                              className={`p-1 border disabled:opacity-50 ${
                                emp.isActive
                                  ? 'hover:bg-red-500/20 text-stone-500 hover:text-red-400 border-stone-800'
                                  : 'hover:bg-emerald-500/20 text-stone-500 hover:text-emerald-400 border-stone-800'
                              }`}
                              title={emp.isActive ? 'Deactivate Worker' : 'Reactivate Worker'}
                            >
                              {isToggling ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : emp.isActive ? (
                                <PowerOff className="w-3.5 h-3.5" />
                              ) : (
                                <Power className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Worker Modal */}
      {isModalOpen && (
        <WorkerModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingWorkerId(null);
          }}
          lookups={lookups}
          editingEmployeeSrno={editingWorkerId}
        />
      )}
    </div>
  );
}
