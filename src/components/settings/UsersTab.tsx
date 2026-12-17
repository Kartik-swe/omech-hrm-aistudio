/**
 * Settings > Users Tab (FID 9)
 * Connects to Pl_M_User, Dg_M_User, Disp_M_User, and Iu_M_User.
 */

import React, { useEffect, useState } from 'react';
import { useUserLookups, useUsers } from '../../hooks/useApi';
import { usePermission } from '../../hooks/usePermission';
import { UserModal } from './UserModal';
import { Search, UserPlus, Edit2, Loader2 } from 'lucide-react';

const SETTINGS_FID = 9;

export function UsersTab() {
  const { canAdd, canEdit } = usePermission(SETTINGS_FID);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUserSrno, setEditingUserSrno] = useState<number | null>(null);

  // 400ms debounce for COM_SEARCH
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: lookups } = useUserLookups();
  const { data: users = [], isLoading, isFetching } = useUsers(debouncedSearch);

  return (
    <div className="bg-stone-950 border border-stone-800 shadow-xl overflow-hidden p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-stone-200 text-sm uppercase">
            System Users & Role Logins
          </h3>
          <p className="text-xs text-stone-400">
            Manage operator credentials, role assignments, and linked worker profiles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[210px]">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search user name, display name..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-stone-900 border border-stone-700 pl-8 pr-3 py-1.5 text-stone-200 text-xs"
            />
          </div>

          {canAdd && (
            <button
              onClick={() => {
                setEditingUserSrno(null);
                setIsModalOpen(true);
              }}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add user</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto border border-stone-800">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-stone-900 border-b border-stone-800 text-stone-300 font-mono text-[11px] uppercase">
              <th className="p-3">User name</th>
              <th className="p-3">Display name</th>
              <th className="p-3">Role</th>
              <th className="p-3">Linked worker</th>
              <th className="p-3">Mobile</th>
              <th className="p-3">Last login</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800/60">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-stone-400 font-mono">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>Loading users...</span>
                  </div>
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-stone-500 font-mono">
                  No users found
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const allowEdit = u.canEditDelete && canEdit;
                const linkedLabel =
                  u.employeeCode && u.employeeName
                    ? `${u.employeeCode} - ${u.employeeName}`
                    : u.employeeName || u.employeeCode || '—';

                return (
                  <tr key={u.userSrno} className="hover:bg-stone-900/40 transition">
                    <td className="p-3 font-mono font-bold text-amber-400">{u.userName}</td>
                    <td className="p-3 font-medium text-stone-200">{u.displayName}</td>
                    <td className="p-3">
                      <span className="inline-block px-2 py-0.5 text-[10px] font-mono uppercase bg-stone-800 text-stone-200 border border-stone-700">
                        {u.roleName}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-stone-300 text-[11px]">{linkedLabel}</td>
                    <td className="p-3 font-mono text-stone-300">{u.mobileNo || '—'}</td>
                    <td className="p-3 font-mono text-stone-400 text-[11px]">
                      {u.lastLoginDate || '—'}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-mono uppercase font-semibold border ${
                          u.isActive
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            : 'bg-stone-800 text-stone-500 border-stone-700'
                        }`}
                      >
                        {u.statusName || (u.isActive ? 'Active' : 'Inactive')}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      {allowEdit && (
                        <button
                          onClick={() => {
                            setEditingUserSrno(u.userSrno);
                            setIsModalOpen(true);
                          }}
                          className="p-1 hover:bg-stone-800 text-stone-400 hover:text-stone-200 border border-stone-800"
                          title="Edit User"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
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

      <div className="flex items-center justify-between text-[11px] font-mono text-stone-500">
        <span>Total Users: {users.length}</span>
        {isFetching && !isLoading && (
          <span className="inline-flex items-center gap-1 text-amber-400">
            <Loader2 className="w-3 h-3 animate-spin" />
            Refreshing...
          </span>
        )}
      </div>

      {isModalOpen && (
        <UserModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingUserSrno(null);
          }}
          lookups={lookups}
          editingUserSrno={editingUserSrno}
        />
      )}
    </div>
  );
}
