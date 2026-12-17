/**
 * Add / Edit User Modal (FID 9)
 * Connects to Pl_M_User lookups, Disp_M_User detail fetch, and Iu_M_User save.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { ApiUserLookups } from '../../types';
import { useSaveUser, useUser } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../services/api/client';
import { X, UserCheck, Shield, Loader2, KeyRound } from 'lucide-react';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  lookups?: ApiUserLookups;
  editingUserSrno?: number | null;
}

export function UserModal({
  isOpen,
  onClose,
  lookups,
  editingUserSrno,
}: UserModalProps) {
  const { success, error } = useToast();
  const isEdit = Boolean(editingUserSrno && editingUserSrno > 0);

  const { data: detail, isLoading: isLoadingDetail } = useUser(
    isEdit ? editingUserSrno : null
  );
  const saveMutation = useSaveUser();

  const roles = lookups?.roles || [];
  const unlinkedWorkers = lookups?.workers || [];

  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [roleSrno, setRoleSrno] = useState<number>(2); // Default HR
  const [employeeSrno, setEmployeeSrno] = useState<number>(0);
  const [mobileNo, setMobileNo] = useState('');
  const [email, setEmail] = useState('');
  const [isActive, setIsActive] = useState(true);

  // Set default role from Pl_M_User T0 (prefer HR = 2)
  useEffect(() => {
    if (!isEdit && roles.length > 0) {
      const hrRole = roles.find((r) => r.roleSrno === 2);
      if (hrRole) {
        setRoleSrno(hrRole.roleSrno);
      } else {
        setRoleSrno(roles[0].roleSrno);
      }
    }
  }, [isEdit, roles]);

  // Populate form on Edit from Disp_M_User
  useEffect(() => {
    if (isEdit && detail) {
      setUserName(detail.userName);
      setPassword('');
      setConfirmPassword('');
      setDisplayName(detail.displayName);
      setRoleSrno(detail.roleSrno);
      setEmployeeSrno(detail.employeeSrno || 0);
      setMobileNo(detail.mobileNo);
      setEmail(detail.email);
      setIsActive(detail.isActive);
    }
  }, [isEdit, detail]);

  // Include currently linked worker in dropdown on Edit if not already in unlinkedWorkers
  const workerOptions = useMemo(() => {
    const list = [...unlinkedWorkers];
    if (isEdit && detail && detail.employeeSrno > 0) {
      const exists = list.some((w) => w.employeeSrno === detail.employeeSrno);
      if (!exists) {
        list.unshift({
          employeeSrno: detail.employeeSrno,
          employeeCode: detail.employeeCode,
          employeeName: detail.employeeName,
          mobileNo: detail.mobileNo,
          email: detail.email,
        });
      }
    }
    return list;
  }, [unlinkedWorkers, isEdit, detail]);

  if (!isOpen) return null;

  const handleLinkedWorkerChange = (selectedId: number) => {
    setEmployeeSrno(selectedId);
    if (selectedId > 0) {
      const worker = workerOptions.find((w) => w.employeeSrno === selectedId);
      if (worker) {
        if (!displayName.trim() && worker.employeeName) {
          setDisplayName(worker.employeeName);
        }
        if (!mobileNo.trim() && worker.mobileNo) {
          setMobileNo(worker.mobileNo);
        }
        if (!email.trim() && worker.email) {
          setEmail(worker.email);
        }
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!userName.trim()) {
      error('User name is required.');
      return;
    }
    if (!displayName.trim()) {
      error('Display name is required.');
      return;
    }
    if (!roleSrno) {
      error('Role is required.');
      return;
    }

    if (!isEdit) {
      if (!password || password.length < 8) {
        error('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        error('Password and Confirm password do not match.');
        return;
      }
    } else if (password || confirmPassword) {
      if (password.length < 8) {
        error('New password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        error('Password and Confirm password do not match.');
        return;
      }
    }

    const cleanMobile = mobileNo.trim();
    if (cleanMobile && !/^\d{10}$/.test(cleanMobile)) {
      error('Mobile number must be 10 digits.');
      return;
    }

    try {
      const saved = await saveMutation.mutateAsync({
        isEdit,
        userSrno: isEdit ? Number(editingUserSrno) : 0,
        userName: userName.trim(),
        password: password,
        displayName: displayName.trim(),
        email: email.trim(),
        mobileNo: cleanMobile,
        roleSrno,
        employeeSrno,
        isActive,
      });

      success(`User ${saved.userName || userName.trim()} saved`);
      onClose();
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to save user.');
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-stone-900 border border-stone-700 w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-stone-950 px-5 py-4 border-b border-stone-800 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-amber-500 uppercase tracking-wider">
              Access Control
            </div>
            <h3 className="font-display font-bold text-lg text-stone-100">
              {isEdit ? `Edit user: ${detail?.userName || ''}` : 'Add user'}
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
        {isEdit && isLoadingDetail ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-stone-400 text-xs font-mono">
            <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
            <span>Loading user details...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
            {/* Credentials */}
            <div className="space-y-3">
              <div className="text-stone-400 font-mono uppercase text-[11px] font-semibold flex items-center gap-1.5 pb-1 border-b border-stone-800">
                <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                <span>Login Credentials</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    User name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    readOnly={isEdit}
                    autoComplete="off"
                    placeholder="e.g. priya.hr"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className={`w-full border p-2 font-mono text-xs ${
                      isEdit
                        ? 'bg-stone-950/60 border-stone-800 text-stone-400 cursor-not-allowed'
                        : 'bg-stone-950 border-stone-700 text-stone-200'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Role <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={roleSrno}
                    required
                    onChange={(e) => setRoleSrno(Number(e.target.value))}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs font-semibold"
                  >
                    {roles.length === 0 && <option value={2}>HR</option>}
                    {roles.map((r) => (
                      <option key={r.roleSrno} value={r.roleSrno}>
                        {r.roleName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Password {!isEdit && <span className="text-red-400">*</span>}
                  </label>
                  <input
                    type="password"
                    required={!isEdit}
                    autoComplete="new-password"
                    placeholder={
                      isEdit ? 'Leave empty to keep the current password' : 'Min 8 characters'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Confirm password {!isEdit && <span className="text-red-400">*</span>}
                  </label>
                  <input
                    type="password"
                    required={!isEdit}
                    autoComplete="new-password"
                    placeholder={
                      isEdit ? 'Leave empty to keep the current password' : 'Re-enter password'
                    }
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                  />
                </div>
              </div>
              {isEdit && (
                <div className="text-[10px] text-stone-500 font-mono">
                  Leave empty to keep the current password.
                </div>
              )}
            </div>

            {/* Profile & Worker Link */}
            <div className="space-y-3 pt-1">
              <div className="text-stone-400 font-mono uppercase text-[11px] font-semibold flex items-center gap-1.5 pb-1 border-b border-stone-800">
                <Shield className="w-3.5 h-3.5 text-amber-500" />
                <span>Profile & Worker Mapping</span>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                  Linked worker
                </label>
                <select
                  value={employeeSrno}
                  onChange={(e) => handleLinkedWorkerChange(Number(e.target.value))}
                  className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                >
                  <option value={0}>None</option>
                  {workerOptions.map((w) => (
                    <option key={w.employeeSrno} value={w.employeeSrno}>
                      {w.employeeCode} - {w.employeeName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                  Display name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Priya Sharma"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Mobile
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 digit mobile"
                    value={mobileNo}
                    onChange={(e) => setMobileNo(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    placeholder="Optional email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                  />
                </div>
              </div>

              {/* Active Toggle */}
              <div className="flex items-center justify-between p-3 bg-stone-950 border border-stone-800">
                <div>
                  <div className="font-semibold text-stone-200">Account Active</div>
                  <div className="text-[10px] text-stone-500">
                    Inactive users are blocked from signing in.
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span className="font-mono text-xs text-stone-300">
                    {isActive ? 'Active' : 'Inactive'}
                  </span>
                </label>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 flex items-center justify-end gap-2 border-t border-stone-800">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-stone-400 hover:text-stone-200 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 font-semibold text-xs uppercase tracking-wider flex items-center gap-1.5"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5" />
                )}
                <span>{isEdit ? 'Save User' : 'Create User'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
