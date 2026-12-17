/**
 * Worker Add / Edit Modal (FID 4)
 * Uses Pl_M_Employee lookups, Disp_M_Employee detail load on edit,
 * and Iu_M_Employee for saving new or updated workers.
 */

import React, { useEffect, useState } from 'react';
import { ApiWorkerLookups } from '../../types';
import { useSaveWorker, useWorker } from '../../hooks/useApi';
import { useToast } from '../../context/ToastContext';
import { ApiError } from '../../services/api/client';
import { todayInputDate } from '../../utils/date';
import {
  X,
  UserCheck,
  HardHat,
  Building,
  CreditCard,
  Loader2,
  Phone,
} from 'lucide-react';

interface WorkerModalProps {
  isOpen: boolean;
  onClose: () => void;
  lookups?: ApiWorkerLookups;
  editingEmployeeSrno?: number | null;
}

const WEEKDAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

export function WorkerModal({
  isOpen,
  onClose,
  lookups,
  editingEmployeeSrno,
}: WorkerModalProps) {
  const { success, error } = useToast();
  const isEdit = Boolean(editingEmployeeSrno && editingEmployeeSrno > 0);

  const { data: detail, isLoading: isLoadingDetail } = useWorker(
    isEdit ? editingEmployeeSrno : null
  );
  const saveMutation = useSaveWorker();

  const categories = lookups?.categories || [];
  const departments = lookups?.departments || [];
  const shifts = lookups?.shifts || [];

  // Form State (empty defaults for new worker, today for joining date)
  const [employeeCode, setEmployeeCode] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [categorySrno, setCategorySrno] = useState<number>(0);
  const [departmentSrno, setDepartmentSrno] = useState<number>(0);
  const [shiftSrno, setShiftSrno] = useState<number>(0);
  const [wageAmount, setWageAmount] = useState<string>('');
  const [joiningDate, setJoiningDate] = useState<string>(todayInputDate());
  const [mobileNo, setMobileNo] = useState('');
  const [email, setEmail] = useState('');
  const [weeklyOffDay, setWeeklyOffDay] = useState<number>(0);
  const [isActive, setIsActive] = useState<boolean>(true);

  // Statutory & Bank (all empty by default)
  const [uanNo, setUanNo] = useState('');
  const [pfNo, setPfNo] = useState('');
  const [esiNo, setEsiNo] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccNo, setBankAccNo] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  // Initialize default dropdowns on Add once lookups arrive
  useEffect(() => {
    if (!isEdit && lookups) {
      if (!categorySrno && lookups.categories.length > 0) {
        setCategorySrno(lookups.categories[0].id);
      }
      if (!departmentSrno && lookups.departments.length > 0) {
        setDepartmentSrno(lookups.departments[0].id);
      }
      if (!shiftSrno && lookups.shifts.length > 0) {
        setShiftSrno(lookups.shifts[0].id);
      }
    }
  }, [isEdit, lookups, categorySrno, departmentSrno, shiftSrno]);

  // Populate form from Disp_M_Employee on Edit
  useEffect(() => {
    if (isEdit && detail) {
      setEmployeeCode(detail.employeeCode);
      setName(detail.name);
      setDesignation(detail.designation);
      setCategorySrno(detail.categorySrno);
      setDepartmentSrno(detail.departmentSrno);
      setShiftSrno(detail.shiftSrno);
      setWageAmount(detail.wageAmount > 0 ? String(detail.wageAmount) : '');
      setJoiningDate(detail.joiningDate || todayInputDate());
      setMobileNo(detail.mobileNo);
      setEmail(detail.email);
      setWeeklyOffDay(detail.weeklyOffDay ?? 0);
      setUanNo(detail.uanNo);
      setPfNo(detail.pfNo);
      setEsiNo(detail.esiNo);
      setBankName(detail.bankName);
      setBankAccNo(detail.bankAccNo);
      setIfscCode(detail.ifscCode);
      setIsActive(detail.isActive);
    }
  }, [isEdit, detail]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      error('Worker name is required.');
      return;
    }
    if (!categorySrno) {
      error('Workforce category is required.');
      return;
    }
    if (!departmentSrno) {
      error('Department is required.');
      return;
    }
    if (!shiftSrno) {
      error('Shift is required.');
      return;
    }

    const numericWage = Number(wageAmount);
    if (!wageAmount || Number.isNaN(numericWage) || numericWage <= 0) {
      error('Wage / salary must be greater than 0.');
      return;
    }
    if (!joiningDate) {
      error('Joining date is required.');
      return;
    }

    const cleanMobile = mobileNo.trim();
    if (cleanMobile && !/^\d{10}$/.test(cleanMobile)) {
      error('Mobile number must be 10 digits.');
      return;
    }

    const cleanUan = uanNo.trim();
    if (cleanUan && !/^\d{12}$/.test(cleanUan)) {
      error('UAN must be 12 digits.');
      return;
    }

    const cleanIfsc = ifscCode.trim();
    if (cleanIfsc && cleanIfsc.length !== 11) {
      error('IFSC code must be 11 characters.');
      return;
    }

    try {
      const saved = await saveMutation.mutateAsync({
        isEdit,
        employeeSrno: isEdit ? Number(editingEmployeeSrno) : 0,
        name: name.trim(),
        designation: designation.trim(),
        categorySrno,
        departmentSrno,
        shiftSrno,
        wageAmount: numericWage,
        joiningDate,
        mobileNo: cleanMobile,
        email: email.trim(),
        weeklyOffDay,
        uanNo: cleanUan,
        pfNo: pfNo.trim(),
        esiNo: esiNo.trim(),
        bankName: bankName.trim(),
        bankAccNo: bankAccNo.trim(),
        ifscCode: cleanIfsc.toUpperCase(),
        isActive,
      });

      const codeText = saved.employeeCode || employeeCode;
      success(`Worker ${name.trim()} saved as ${codeText}`);
      onClose();
    } catch (err: any) {
      if (!(err instanceof ApiError)) {
        error(err?.message || 'Failed to save worker.');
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
              Workforce Master
            </div>
            <h3 className="font-display font-bold text-lg text-stone-100">
              {isEdit ? `Edit Worker${employeeCode ? `: ${employeeCode}` : ''}` : 'Enrol New Workforce Member'}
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
            <span>Loading worker profile...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
            {/* Section 1: Basic Identity */}
            <div className="space-y-3">
              <div className="text-stone-400 font-mono uppercase text-[11px] font-semibold flex items-center gap-1.5 pb-1 border-b border-stone-800">
                <HardHat className="w-3.5 h-3.5 text-amber-500" />
                <span>Identity & Plant Placement</span>
              </div>

              {isEdit && (
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Worker Code (Server Assigned)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={employeeCode}
                    className="w-full sm:w-56 bg-stone-950/60 border border-stone-800 p-2 text-amber-400 font-mono font-bold text-xs cursor-not-allowed"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Full Legal Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Yadav"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Plant Designation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Welder"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Workforce Category <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={categorySrno}
                    disabled={isEdit}
                    required
                    onChange={(e) => setCategorySrno(Number(e.target.value))}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {categories.length === 0 && <option value={0}>Loading categories...</option>}
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Assigned Department <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={departmentSrno}
                    required
                    onChange={(e) => setDepartmentSrno(Number(e.target.value))}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                  >
                    {departments.length === 0 && <option value={0}>Loading departments...</option>}
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} {d.code ? `(${d.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Default Shift <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={shiftSrno}
                    required
                    onChange={(e) => setShiftSrno(Number(e.target.value))}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                  >
                    {shifts.length === 0 && <option value={0}>Loading shifts...</option>}
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime} - {s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    {categorySrno === 1 ? 'Monthly gross salary' : 'Daily wage'}{' '}
                    <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="any"
                    placeholder={categorySrno === 1 ? 'e.g. 28000' : 'e.g. 650'}
                    value={wageAmount}
                    onChange={(e) => setWageAmount(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-amber-400 font-mono font-bold text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Joining Date <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Weekly Off
                  </label>
                  <select
                    value={weeklyOffDay}
                    onChange={(e) => setWeeklyOffDay(Number(e.target.value))}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                  >
                    {WEEKDAYS.map((day) => (
                      <option key={day.value} value={day.value}>
                        {day.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Contact Details */}
            <div className="space-y-3 pt-2">
              <div className="text-stone-400 font-mono uppercase text-[11px] font-semibold flex items-center gap-1.5 pb-1 border-b border-stone-800">
                <Phone className="w-3.5 h-3.5 text-amber-500" />
                <span>Contact Details</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 digit mobile number"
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
                    placeholder="Optional email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Statutory Numbers */}
            <div className="space-y-3 pt-2">
              <div className="text-stone-400 font-mono uppercase text-[11px] font-semibold flex items-center gap-1.5 pb-1 border-b border-stone-800">
                <Building className="w-3.5 h-3.5 text-amber-500" />
                <span>Statutory Compliance Numbers (Indian Labour Codes)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Universal A/C (UAN)
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    placeholder="12 digit UAN"
                    value={uanNo}
                    onChange={(e) => setUanNo(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    PF Number
                  </label>
                  <input
                    type="text"
                    placeholder="PF account number"
                    value={pfNo}
                    onChange={(e) => setPfNo(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    ESI IP Number
                  </label>
                  <input
                    type="text"
                    placeholder="ESI IP number"
                    value={esiNo}
                    onChange={(e) => setEsiNo(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Bank Disbursal Details */}
            <div className="space-y-3 pt-2">
              <div className="text-stone-400 font-mono uppercase text-[11px] font-semibold flex items-center gap-1.5 pb-1 border-b border-stone-800">
                <CreditCard className="w-3.5 h-3.5 text-amber-500" />
                <span>Direct Bank Disbursal Account</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    placeholder="Bank name"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    Account Number
                  </label>
                  <input
                    type="text"
                    placeholder="Account number"
                    value={bankAccNo}
                    onChange={(e) => setBankAccNo(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-stone-400 uppercase mb-1">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    placeholder="11 char IFSC"
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    className="w-full bg-stone-950 border border-stone-700 p-2 text-stone-200 font-mono text-xs uppercase"
                  />
                </div>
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
                <span>{isEdit ? 'Save Changes' : 'Complete Enrollment'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
