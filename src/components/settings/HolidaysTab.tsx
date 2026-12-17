/**
 * Settings > Holidays Tab (FID 10)
 * Connects to Dg_M_Holiday, Iu_M_Holiday, and Del_M_Holiday.
 */

import React, { useState } from 'react';
import { ApiHolidayItem } from '../../types';
import {
  useDeleteHolidayApi,
  useHolidaysApi,
  useSaveHolidayApi,
} from '../../hooks/useApi';
import { usePermission } from '../../hooks/usePermission';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../services/api/client';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { todayInputDate } from '../../utils/date';
import {
  Calendar,
  Edit2,
  Loader2,
  PlusCircle,
  Trash2,
  X,
} from 'lucide-react';

const HOLIDAYS_FID = 10;

export function HolidaysTab() {
  const currentYear = new Date().getFullYear();
  const { success, error } = useToast();
  const { canAdd, canEdit, canDelete } = usePermission(HOLIDAYS_FID);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const { data: holidays = [], isLoading, isFetching } = useHolidaysApi(selectedYear);

  const saveMutation = useSaveHolidayApi();
  const deleteMutation = useDeleteHolidayApi();

  // Add / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ApiHolidayItem | null>(null);
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState(todayInputDate());
  const [isPaid, setIsPaid] = useState(true);

  // Delete Confirm State
  const [deleteTarget, setDeleteTarget] = useState<ApiHolidayItem | null>(null);

  const yearOptions = Array.from(
    new Set([currentYear - 1, currentYear, currentYear + 1, currentYear + 2])
  );

  const openAddModal = () => {
    setEditingItem(null);
    setHolidayName('');
    setHolidayDate(`${selectedYear}-01-26`);
    setIsPaid(true);
    setModalOpen(true);
  };

  const openEditModal = (item: ApiHolidayItem) => {
    setEditingItem(item);
    setHolidayName(item.holidayName);
    setHolidayDate(item.holidayDateInput || todayInputDate());
    setIsPaid(item.isPaid);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayName.trim()) {
      error('Holiday name is required.');
      return;
    }
    if (!holidayDate) {
      error('Holiday date is required.');
      return;
    }

    try {
      await saveMutation.mutateAsync({
        isEdit: Boolean(editingItem),
        holidaySrno: editingItem ? editingItem.holidaySrno : 0,
        holidayDate,
        holidayName: holidayName.trim(),
        isPaid,
      });
      success(
        editingItem
          ? `Holiday "${holidayName.trim()}" updated.`
          : `Holiday "${holidayName.trim()}" added.`
      );
      setModalOpen(false);
      setEditingItem(null);
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to save holiday.');
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.holidaySrno);
      success(`Deleted holiday "${deleteTarget.holidayName}".`);
      setDeleteTarget(null);
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to delete holiday.');
      }
    }
  };

  return (
    <div className="bg-stone-950 border border-stone-800 shadow-xl overflow-hidden p-4 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-stone-200 text-sm uppercase">
            Year {selectedYear} Declared Holidays
          </h3>
          <p className="text-xs text-stone-400">
            Official plant and statutory holidays synced with live attendance rules
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-stone-900 border border-stone-700 px-2.5 py-1 text-xs">
            <Calendar className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-stone-400 font-mono">Year:</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent text-stone-100 font-mono font-bold focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y} className="bg-stone-900 text-stone-100">
                  {y}
                </option>
              ))}
            </select>
          </div>

          {canAdd && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add Holiday</span>
            </button>
          )}
        </div>
      </div>

      {/* Holidays Table */}
      <div className="overflow-x-auto border border-stone-800">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-stone-900 border-b border-stone-800 text-stone-300 font-mono text-[11px] uppercase">
              <th className="p-3">Date</th>
              <th className="p-3">Day</th>
              <th className="p-3">Holiday Name</th>
              <th className="p-3">Paid</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/60 font-mono">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-stone-400">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>Loading holidays...</span>
                  </div>
                </td>
              </tr>
            ) : holidays.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-stone-500">
                  No holidays configured for {selectedYear}
                </td>
              </tr>
            ) : (
              holidays.map((h) => {
                const allowEdit = h.canEditDelete && canEdit;
                const allowDelete = h.canEditDelete && canDelete;
                return (
                  <tr key={h.holidaySrno} className="hover:bg-stone-900/40">
                    <td className="p-3 text-amber-400 font-semibold">{h.holidayDate}</td>
                    <td className="p-3 text-stone-300">{h.dayName}</td>
                    <td className="p-3 font-sans font-semibold text-stone-200">
                      {h.holidayName}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] uppercase font-semibold border ${
                          h.isPaid
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            : 'bg-stone-800 text-stone-400 border-stone-700'
                        }`}
                      >
                        {h.isPaid ? 'Paid' : 'Unpaid'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {allowEdit && (
                          <button
                            type="button"
                            onClick={() => openEditModal(h)}
                            className="p-1 text-stone-400 hover:text-stone-200 border border-stone-800 hover:bg-stone-800"
                            title="Edit holiday"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {allowDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(h)}
                            className="p-1 text-stone-400 hover:text-red-400 border border-stone-800 hover:bg-stone-800"
                            title="Delete holiday"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      <div className="flex items-center justify-between text-[11px] font-mono text-stone-500">
        <span>Total Holidays ({selectedYear}): {holidays.length}</span>
        {isFetching && !isLoading && (
          <span className="inline-flex items-center gap-1 text-amber-400">
            <Loader2 className="w-3 h-3 animate-spin" />
            Refreshing...
          </span>
        )}
      </div>

      {/* Add / Edit Holiday Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-stone-900 border border-stone-700 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="bg-stone-950 px-5 py-4 border-b border-stone-800 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-mono text-amber-500 uppercase tracking-wider">
                  Holiday Master
                </div>
                <h3 className="font-display font-bold text-lg text-stone-100">
                  {editingItem ? 'Edit Holiday' : 'Add Holiday'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-200 border border-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                  Holiday Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="e.g. Republic Day, Diwali"
                  value={holidayName}
                  onChange={(e) => setHolidayName(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                  Date <span className="text-red-400">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={holidayDate}
                  onChange={(e) => setHolidayDate(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-stone-950 border border-stone-800">
                <div>
                  <div className="font-semibold text-stone-200">Paid Holiday</div>
                  <div className="text-[10px] text-stone-500">
                    Counts as a paid day in attendance and muster calculations.
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPaid}
                    onChange={(e) => setIsPaid(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span className="font-mono text-xs text-stone-300">
                    {isPaid ? 'Yes' : 'No'}
                  </span>
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 text-stone-400 hover:text-stone-200 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5"
                >
                  {saveMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingItem ? 'Update Holiday' : 'Save Holiday'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Holiday"
        message={
          deleteTarget
            ? `Delete holiday "${deleteTarget.holidayName}" on ${deleteTarget.holidayDate}?`
            : ''
        }
        confirmLabel="Delete Holiday"
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
