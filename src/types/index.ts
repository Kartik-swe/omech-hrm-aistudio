/**
 * Type Definitions for Omech HRM System
 */

export type Role = 'admin' | 'supervisor' | 'worker';

export type WorkforceCategory = 'permanent_staff' | 'contractual' | 'contractual_worker';

export type AttendanceStatus =
  | 'present'
  | 'absent'
  | 'half_day'
  | 'on_leave'
  | 'holiday'
  | 'weekly_off';

export interface Department {
  id: number;
  code: string;
  name: string;
  headSupervisorId?: number;
}

export interface Shift {
  id: number;
  code: string;
  name: string;
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  graceMinutes: number;
}

export interface Employee {
  id: number;
  employeeCode: string;
  name: string;
  email: string;
  phone: string;
  departmentId: number;
  shiftId: number;
  category: WorkforceCategory;
  designation: string;
  dateOfJoining: string; // "YYYY-MM-DD"
  joiningDate?: string;
  basicSalaryOrWage: number; // Monthly gross for staff, daily wage for contractual
  bankDetails: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
  };
  statutory: {
    uan: string;
    pfNumber: string;
    esiNumber: string;
  };
  weeklyOffDay: number; // 0 = Sunday, 1 = Monday, etc.
  supervisorDepartments?: number[]; // IDs of supervised departments
  isActive: boolean;
}

export interface AttendanceRecord {
  id: number;
  employeeId: number;
  date: string; // "YYYY-MM-DD"
  checkIn: string | null;  // "HH:mm"
  checkOut: string | null; // "HH:mm"
  status: AttendanceStatus;
  isLate: boolean;
  lateMinutes: number;
  overtimeHours: number;
  workingHours: number;
  leaveTypeId?: number;
  regularized: boolean;
  remarks?: string;
}

export interface RegularizationRequest {
  id: number;
  employeeId: number;
  attendanceId?: number;
  date: string;
  requestedCheckIn: string;
  requestedCheckOut: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  appliedAt: string;
  actionedBy?: number;
  actionedAt?: string;
  comments?: string;
}

export type LeaveAccrualMethod = 'yearly-upfront' | 'monthly-credit' | 'attendance-based';

export interface LeaveType {
  id: number;
  code: string;
  label: string;
  name?: string;
  color: string;
  annualEntitlement: number;
  daysPerYear?: number;
  accrualMethod: LeaveAccrualMethod;
  attendanceBasedDaysRequired?: number; // e.g. 20 consecutive present days
  carryForwardAllowed: boolean;
  maxCarryForwardDays: number;
  carryForwardMax?: number;
  isEncashable?: boolean;
  applicableTo: 'staff' | 'contractual' | 'both';
}

export interface LeaveBalance {
  id: number;
  employeeId: number;
  leaveTypeId: number;
  year: number;
  openingBalance: number;
  accrued: number;
  taken: number;
  carriedForward: number;
  currentBalance: number;
  closingBalance?: number;
}

export interface LeaveRequest {
  id: number;
  employeeId: number;
  leaveTypeId: number;
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  appliedAt: string;
  actionedBy?: number;
  actionedAt?: string;
  comments?: string;
}

export interface LateMarkConsequence {
  id: number;
  thresholdCount: number;
  consequenceType: 'warning' | 'half_day_deduction' | 'full_day_deduction' | 'custom_amount';
  consequenceValue: number; // 0, 0.5 (half-day wage), 1.0 (full-day wage), or fixed amount
  label: string;
}

export interface LateMarkPolicyConfig {
  graceMinutes: number;
  resetCycle: 'monthly' | 'yearly';
  ladder: LateMarkConsequence[];
}

export interface ProfessionalTaxSlab {
  fromAmount: number;
  toAmount: number;
  taxAmount: number;
}

export interface PayrollConfig {
  basicPercentOfGross: number; // e.g. 45
  hraPercentOfBasic: number;    // e.g. 20
  daPercentOfBasic: number;     // e.g. 15
  pfEmployeePercent: number;    // e.g. 12
  pfEmployerPercent: number;    // e.g. 12
  pfWageCeiling: number;        // e.g. 15000
  esiEmployeePercent: number;   // e.g. 0.75
  esiEmployerPercent: number;   // e.g. 3.25
  esiWageCeiling: number;       // e.g. 21000
  professionalTaxSlabs: ProfessionalTaxSlab[];
  overtimeRatePerHour: number;  // e.g. 120
  overtimeDailyHoursThreshold: number; // e.g. 8.0
  standardWorkingDays: number;  // e.g. 26
  allowNegativeLeaveBalance: boolean;
}

export interface Holiday {
  id: number;
  date: string; // "YYYY-MM-DD"
  name: string;
  isPaid: boolean;
  year?: number;
  isGazetted?: boolean;
}

export interface WeeklyOffRule {
  id: number;
  name: string;
  dayOfWeek: number; // 0=Sun, 1=Mon, ..., 6=Sat
  shiftId?: number;
  isRotational: boolean;
}

export interface ConfigAuditLog {
  id: number;
  changedBy: string;
  entity: 'payroll' | 'leave' | 'late_mark' | 'shift' | 'holiday' | 'department';
  fieldChanged?: string;
  oldValue?: string;
  newValue?: string;
  timestamp: string;
  action?: string;
  details?: any;
}

export interface PayrollEmployeeRecord {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  designation: string;
  category: WorkforceCategory;
  presentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  weeklyOffDays: number;
  paidHolidayDays: number;
  payableDays: number;
  lateMarkCount: number;
  lateMarkDeductionAmount: number;
  lateMarkConsequenceLabel: string;
  overtimeHours: number;
  overtimePay: number;
  grossPayable: number;
  basic: number;
  hra: number;
  da: number;
  otherAllowances: number;
  pfEmployee: number;
  pfEmployer: number;
  esiEmployee: number;
  esiEmployer: number;
  professionalTax: number;
  totalDeductions: number;
  netSalary: number;
  bankName: string;
  accountNumber: string;
  ifsc: string;
  uan: string;
  pfNumber: string;
  esiNumber: string;
}

export interface PayrollRun {
  id: number;
  month: number; // 1-12
  year: number;  // e.g. 2026
  status: 'draft' | 'finalized';
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  employeeCount: number;
  staffCount: number;
  contractualCount: number;
  generatedAt: string;
  finalizedAt?: string;
  records: PayrollEmployeeRecord[];
}

export interface ShiftRosterAssignment {
  id: number;
  employeeId: number;
  date: string; // YYYY-MM-DD
  shiftId: number;
}

export interface ApiUserInfo {
  USER_SRNO: number;
  USER_NAME: string;
  DISPLAY_NAME: string;
  EMAIL: string | null;
  MOBILE_NO: string | null;
  UT_SRNO: number;
  ROLE_SRNO: number;
  ROLE_NAME: string;
  EMPLOYEE_SRNO: number;
}

export interface ApiFormPermission {
  FORM_SRNO: number;
  FORM_NAME: string;
  FORM_URL: string;
  MODULE_SRNO: number;
  MODULE_NAME: string;
  CAN_VIEW: string;
  CAN_ADD: string;
  CAN_EDIT: string;
  CAN_DELETE: string;
}

export interface StoredAuthSession {
  token: string;
  expiresAt: number;
  user: ApiUserInfo;
  forms: ApiFormPermission[];
}

export interface UserSession {
  userId: number;
  userName: string;
  employeeId: number;
  employeeCode: string;
  name: string;
  role: Role;
  roleSrno: number;
  roleName: string;
  departmentId: number;
  supervisorDepartments: number[];
  issuedAt: number;
  expiresAt: number;
}

export interface PermissionFlags {
  canView: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface ApiWorkerCategoryOption {
  id: number;
  name: string;
}

export interface ApiWorkerDepartmentOption {
  id: number;
  code: string;
  name: string;
}

export interface ApiWorkerShiftOption {
  id: number;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
}

export interface ApiWorkerLookups {
  categories: ApiWorkerCategoryOption[];
  departments: ApiWorkerDepartmentOption[];
  shifts: ApiWorkerShiftOption[];
}

export interface ApiWorkerGridItem {
  id: number;
  employeeCode: string;
  name: string;
  designation: string;
  categoryName: string;
  departmentName: string;
  shiftName: string;
  wageAmount: number;
  joiningDate: string; // dd/MM/yyyy from API
  mobileNo: string;
  statusName: 'Active' | 'Inactive' | string;
  isActive: boolean;
  canEditDelete: boolean;
}

export interface ApiWorkerDetail {
  id: number;
  employeeCode: string;
  name: string;
  designation: string;
  categorySrno: number;
  categoryName: string;
  departmentSrno: number;
  departmentName: string;
  shiftSrno: number;
  shiftName: string;
  wageAmount: number;
  joiningDate: string; // yyyy-MM-dd for <input type="date">
  mobileNo: string;
  email: string;
  weeklyOffDay: number;
  uanNo: string;
  pfNo: string;
  esiNo: string;
  bankName: string;
  bankAccNo: string;
  ifscCode: string;
  isActive: boolean;
}

export interface ApiWorkerSaveInput {
  isEdit: boolean;
  employeeSrno: number;
  name: string;
  designation: string;
  categorySrno: number;
  departmentSrno: number;
  shiftSrno: number;
  wageAmount: number;
  joiningDate: string; // yyyy-MM-dd
  mobileNo: string;
  email: string;
  weeklyOffDay: number;
  uanNo: string;
  pfNo: string;
  esiNo: string;
  bankName: string;
  bankAccNo: string;
  ifscCode: string;
  isActive: boolean;
}

export interface ApiRoleOption {
  roleSrno: number;
  roleName: string;
  utSrno: number;
}

export interface ApiUnlinkedWorkerOption {
  employeeSrno: number;
  employeeCode: string;
  employeeName: string;
  mobileNo: string;
  email: string;
}

export interface ApiUserLookups {
  roles: ApiRoleOption[];
  workers: ApiUnlinkedWorkerOption[];
}

export interface ApiUserGridItem {
  userSrno: number;
  userName: string;
  displayName: string;
  roleName: string;
  mobileNo: string;
  email: string;
  employeeCode: string;
  employeeName: string;
  lastLoginDate: string;
  statusName: string;
  isActive: boolean;
  canEditDelete: boolean;
}

export interface ApiUserDetail {
  userSrno: number;
  userName: string;
  displayName: string;
  email: string;
  mobileNo: string;
  roleSrno: number;
  roleName: string;
  employeeSrno: number;
  employeeCode: string;
  employeeName: string;
  isActive: boolean;
}

export interface ApiUserSaveInput {
  isEdit: boolean;
  userSrno: number;
  userName: string;
  password: string;
  displayName: string;
  email: string;
  mobileNo: string;
  roleSrno: number;
  employeeSrno: number;
  isActive: boolean;
}

// ==========================================
// ATTENDANCE (FID 2) & HOLIDAYS (FID 10) API TYPES
// ==========================================

export const ATTENDANCE_STATUS_TO_SRNO: Record<AttendanceStatus, number> = {
  present: 1,
  absent: 2,
  half_day: 3,
  on_leave: 4,
  holiday: 5,
  weekly_off: 6,
};

export interface ApiAttendanceStatusOption {
  statusSrno: number;
  statusName: string;
  shortName: string;
  colorHex: string;
  dayValue: number;
}

export interface ApiAttendanceDepartmentOption {
  departmentSrno: number;
  departmentCode: string;
  departmentName: string;
}

export interface ApiAttendanceServerMeta {
  today: string; // dd/MM/yyyy
  todayInput: string; // yyyy-MM-dd
  currentMonth: number;
  currentYear: number;
  graceMin: number;
}

export interface ApiAttendanceWorkerOption {
  employeeSrno: number;
  employeeCode: string;
  employeeName: string;
  departmentSrno: number;
  departmentName: string;
  shiftName: string;
  shiftTime: string;
}

export interface ApiAttendanceLookups {
  statuses: ApiAttendanceStatusOption[];
  departments: ApiAttendanceDepartmentOption[];
  meta: ApiAttendanceServerMeta;
  workers: ApiAttendanceWorkerOption[];
}

export interface ApiDailyAttendanceRow {
  employeeSrno: number;
  employeeCode: string;
  employeeName: string;
  designation: string;
  departmentName: string;
  shiftName: string;
  shiftTime: string;
  attendanceSrno: number;
  attStatusSrno: number;
  attStatusName: string;
  shortName: string;
  colorHex: string;
  inTime: string;
  outTime: string;
  lateMin: number;
  isLate: boolean;
  workHours: number;
  otHours: number;
  remarks: string;
  isMarked: boolean;
  canEditDelete: boolean;
}

export interface ApiDailyAttendanceSummary {
  attDate: string; // dd/MM/yyyy
  dayName: string;
  isHoliday: boolean;
  holidayName: string;
  totalCount: number;
  presentCount: number;
  absentCount: number;
  halfDayCount: number;
  leaveCount: number;
  offCount: number;
  notMarkedCount: number;
  lateCount: number;
}

export interface ApiDailyAttendanceResult {
  rows: ApiDailyAttendanceRow[];
  summary: ApiDailyAttendanceSummary | null;
}

export interface ApiAttendanceDayDetail {
  employeeSrno: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  attDate: string; // dd/MM/yyyy
  attendanceSrno: number;
  shiftName: string;
  shiftTime: string;
  attStatusSrno: number;
  attStatusName: string;
  shortName: string;
  colorHex: string;
  inTime: string;
  outTime: string;
  lateMin: number;
  workHours: number;
  otHours: number;
  remarks: string;
  holidayName: string;
  isMarked: boolean;
  lastSavedOn: string;
}

export interface ApiAttendanceSaveInput {
  employeeSrno: number;
  attDate: string; // yyyy-MM-dd or dd/MM/yyyy (converted via inputDateToApi)
  inTime: string;
  outTime: string;
  attStatusSrno: number; // 0 = Auto, or 1..6
  remarks: string;
}

export interface ApiAttendanceSaveResult {
  attendanceSrno: number;
  employeeCode: string;
  attDate: string; // dd/MM/yyyy
  attStatusName: string;
  shortName: string;
  colorHex: string;
  lateMin: number;
  workHours: number;
  otHours: number;
  actionFlag: string;
}

export interface ApiMusterDay {
  dayNo: number;
  attDate: string; // dd/MM/yyyy
  dayName: string;
  isHoliday: boolean;
  holidayName: string;
  isSunday: boolean;
}

export interface ApiMusterWorkerRow {
  employeeSrno: number;
  employeeCode: string;
  employeeName: string;
  designation: string;
  departmentName: string;
  empCategoryName: string;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  leaveDays: number;
  holidayDays: number;
  weeklyOffDays: number;
  notMarkedDays: number;
  payableDays: number;
  lateCount: number;
  otHours: number;
}

export interface ApiMusterCell {
  employeeSrno: number;
  dayNo: number;
  attStatusSrno: number;
  shortName: string;
  colorHex: string;
  inTime: string;
  outTime: string;
  isLate: boolean;
  isMarked: boolean;
}

export interface ApiMusterLegendItem {
  attStatusSrno: number;
  attStatusName: string;
  shortName: string;
  colorHex: string;
}

export interface ApiMusterRollResult {
  days: ApiMusterDay[];
  workers: ApiMusterWorkerRow[];
  cells: ApiMusterCell[];
  legend: ApiMusterLegendItem[];
}

export interface ApiHolidayItem {
  holidaySrno: number;
  holidayDate: string; // dd/MM/yyyy
  holidayDateInput: string; // yyyy-MM-dd
  dayName: string;
  holidayName: string;
  isPaid: boolean;
  canEditDelete: boolean;
}

export interface ApiHolidaySaveInput {
  isEdit: boolean;
  holidaySrno: number;
  holidayDate: string; // yyyy-MM-dd or dd/MM/yyyy
  holidayName: string;
  isPaid: boolean;
}


