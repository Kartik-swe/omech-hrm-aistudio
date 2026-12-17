/**
 * Attendance API Service (FID 2)
 * Connects Attendance Calendar, Muster Matrix, Daily List, Manual Entry, Bulk Mark, and Day Detail
 * directly to live Omech HRM endpoints.
 */

import {
  ApiAttendanceDayDetail,
  ApiAttendanceDepartmentOption,
  ApiAttendanceLookups,
  ApiAttendanceSaveInput,
  ApiAttendanceSaveResult,
  ApiAttendanceStatusOption,
  ApiAttendanceWorkerOption,
  ApiDailyAttendanceResult,
  ApiDailyAttendanceRow,
  ApiDailyAttendanceSummary,
  ApiMusterCell,
  ApiMusterDay,
  ApiMusterLegendItem,
  ApiMusterRollResult,
  ApiMusterWorkerRow,
} from '../../types';
import { apiDateToInput, inputDateToApi, todayInputDate } from '../../utils/date';
import { apiGet, apiPost } from './client';

export const ATTENDANCE_FID = 2;

function isYesFlag(value: unknown): boolean {
  return String(value || '').trim().toLowerCase() === 'yes';
}

// Mapper: Pl_At_Attendance -> ApiAttendanceLookups
function mapAttendanceLookups(tables: {
  T0?: any[];
  T1?: any[];
  T2?: any[];
  T3?: any[];
}): ApiAttendanceLookups {
  const statuses: ApiAttendanceStatusOption[] = (tables.T0 || []).map((row) => ({
    statusSrno: Number(row.ATT_STATUS_SRNO ?? 0),
    statusName: String(row.ATT_STATUS_NAME || ''),
    shortName: String(row.SHORT_NAME || ''),
    colorHex: String(row.COLOR_HEX || '#78716c'),
    dayValue: Number(row.DAY_VALUE ?? 0),
  }));

  const departments: ApiAttendanceDepartmentOption[] = (tables.T1 || []).map((row) => ({
    departmentSrno: Number(row.DEPARTMENT_SRNO ?? 0),
    departmentCode: String(row.DEPARTMENT_CODE || ''),
    departmentName: String(row.DEPARTMENT_NAME || ''),
  }));

  const metaRow = tables.T2?.[0] || {};
  const todayApi = String(metaRow.TODAY || '');
  const todayInput = apiDateToInput(todayApi) || todayInputDate();
  const [yPart, mPart] = todayInput.split('-').map(Number);

  const meta = {
    today: todayApi || inputDateToApi(todayInput),
    todayInput,
    currentMonth: Number(metaRow.CURRENT_MONTH || mPart || new Date().getMonth() + 1),
    currentYear: Number(metaRow.CURRENT_YEAR || yPart || new Date().getFullYear()),
    graceMin: Number(metaRow.GRACE_MIN ?? 0),
  };

  const workers: ApiAttendanceWorkerOption[] = (tables.T3 || []).map((row) => ({
    employeeSrno: Number(row.EMPLOYEE_SRNO ?? 0),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    employeeName: String(row.EMPLOYEE_NAME || ''),
    departmentSrno: Number(row.DEPARTMENT_SRNO ?? 0),
    departmentName: String(row.DEPARTMENT_NAME || ''),
    shiftName: String(row.SHIFT_NAME || ''),
    shiftTime: String(row.SHIFT_TIME || ''),
  }));

  return { statuses, departments, meta, workers };
}

// Mapper: Dg_At_Attendance row -> ApiDailyAttendanceRow
function mapDailyAttendanceRow(row: any): ApiDailyAttendanceRow {
  return {
    employeeSrno: Number(row.EMPLOYEE_SRNO ?? 0),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    employeeName: String(row.EMPLOYEE_NAME || ''),
    designation: String(row.DESIGNATION || ''),
    departmentName: String(row.DEPARTMENT_NAME || ''),
    shiftName: String(row.SHIFT_NAME || ''),
    shiftTime: String(row.SHIFT_TIME || ''),
    attendanceSrno: Number(row.ATTENDANCE_SRNO ?? 0),
    attStatusSrno: Number(row.ATT_STATUS_SRNO ?? 0),
    attStatusName: String(row.ATT_STATUS_NAME || ''),
    shortName: String(row.SHORT_NAME || '-'),
    colorHex: String(row.COLOR_HEX || '#78716c'),
    inTime: String(row.IN_TIME || ''),
    outTime: String(row.OUT_TIME || ''),
    lateMin: Number(row.LATE_MIN ?? 0),
    isLate: isYesFlag(row.IS_LATE),
    workHours: Number(row.WORK_HOURS ?? 0),
    otHours: Number(row.OT_HOURS ?? 0),
    remarks: String(row.REMARKS || ''),
    isMarked: isYesFlag(row.IS_MARKED),
    canEditDelete: isYesFlag(row.CAN_EDIT_DELETE),
  };
}

// Mapper: Dg_At_Attendance T1[0] -> ApiDailyAttendanceSummary
function mapDailySummary(row?: any): ApiDailyAttendanceSummary | null {
  if (!row) return null;
  return {
    attDate: String(row.ATT_DATE || ''),
    dayName: String(row.DAY_NAME || ''),
    isHoliday: isYesFlag(row.IS_HOLIDAY),
    holidayName: String(row.HOLIDAY_NAME || ''),
    totalCount: Number(row.TOTAL_COUNT ?? 0),
    presentCount: Number(row.PRESENT_COUNT ?? 0),
    absentCount: Number(row.ABSENT_COUNT ?? 0),
    halfDayCount: Number(row.HALF_DAY_COUNT ?? 0),
    leaveCount: Number(row.LEAVE_COUNT ?? 0),
    offCount: Number(row.OFF_COUNT ?? 0),
    notMarkedCount: Number(row.NOT_MARKED_COUNT ?? 0),
    lateCount: Number(row.LATE_COUNT ?? 0),
  };
}

// Mapper: Disp_At_Attendance T0[0] -> ApiAttendanceDayDetail
function mapDayDetail(row: any): ApiAttendanceDayDetail {
  return {
    employeeSrno: Number(row.EMPLOYEE_SRNO ?? 0),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    employeeName: String(row.EMPLOYEE_NAME || ''),
    departmentName: String(row.DEPARTMENT_NAME || ''),
    attDate: String(row.ATT_DATE || ''),
    attendanceSrno: Number(row.ATTENDANCE_SRNO ?? 0),
    shiftName: String(row.SHIFT_NAME || ''),
    shiftTime: String(row.SHIFT_TIME || ''),
    attStatusSrno: Number(row.ATT_STATUS_SRNO ?? 0),
    attStatusName: String(row.ATT_STATUS_NAME || ''),
    shortName: String(row.SHORT_NAME || '-'),
    colorHex: String(row.COLOR_HEX || '#78716c'),
    inTime: String(row.IN_TIME || ''),
    outTime: String(row.OUT_TIME || ''),
    lateMin: Number(row.LATE_MIN ?? 0),
    workHours: Number(row.WORK_HOURS ?? 0),
    otHours: Number(row.OT_HOURS ?? 0),
    remarks: String(row.REMARKS || ''),
    holidayName: String(row.HOLIDAY_NAME || ''),
    isMarked: isYesFlag(row.IS_MARKED),
    lastSavedOn: String(row.LAST_SAVED_ON || ''),
  };
}

// Mapper: Iu_At_Attendance T0[0] -> ApiAttendanceSaveResult
function mapSaveResult(row: any, fallback: ApiAttendanceSaveInput): ApiAttendanceSaveResult {
  return {
    attendanceSrno: Number(row?.ATTENDANCE_SRNO ?? 0),
    employeeCode: String(row?.EMPLOYEE_CODE || ''),
    attDate: String(row?.ATT_DATE || inputDateToApi(fallback.attDate)),
    attStatusName: String(row?.ATT_STATUS_NAME || ''),
    shortName: String(row?.SHORT_NAME || ''),
    colorHex: String(row?.COLOR_HEX || '#78716c'),
    lateMin: Number(row?.LATE_MIN ?? 0),
    workHours: Number(row?.WORK_HOURS ?? 0),
    otHours: Number(row?.OT_HOURS ?? 0),
    actionFlag: String(row?.ACTION_FLAG || ''),
  };
}

// Mapper: Rpt_At_Muster_Roll -> ApiMusterRollResult
function mapMusterRoll(tables: {
  T0?: any[];
  T1?: any[];
  T2?: any[];
  T3?: any[];
}): ApiMusterRollResult {
  const days: ApiMusterDay[] = (tables.T0 || []).map((row) => ({
    dayNo: Number(row.DAY_NO ?? 0),
    attDate: String(row.ATT_DATE || ''),
    dayName: String(row.DAY_NAME || ''),
    isHoliday: isYesFlag(row.IS_HOLIDAY),
    holidayName: String(row.HOLIDAY_NAME || ''),
    isSunday: isYesFlag(row.IS_SUNDAY),
  }));

  const workers: ApiMusterWorkerRow[] = (tables.T1 || []).map((row) => ({
    employeeSrno: Number(row.EMPLOYEE_SRNO ?? 0),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    employeeName: String(row.EMPLOYEE_NAME || ''),
    designation: String(row.DESIGNATION || ''),
    departmentName: String(row.DEPARTMENT_NAME || ''),
    empCategoryName: String(row.EMP_CATEGORY_NAME || ''),
    presentDays: Number(row.PRESENT_DAYS ?? 0),
    absentDays: Number(row.ABSENT_DAYS ?? 0),
    halfDays: Number(row.HALF_DAYS ?? 0),
    leaveDays: Number(row.LEAVE_DAYS ?? 0),
    holidayDays: Number(row.HOLIDAY_DAYS ?? 0),
    weeklyOffDays: Number(row.WEEKLY_OFF_DAYS ?? 0),
    notMarkedDays: Number(row.NOT_MARKED_DAYS ?? 0),
    payableDays: Number(row.PAYABLE_DAYS ?? 0),
    lateCount: Number(row.LATE_COUNT ?? 0),
    otHours: Number(row.OT_HOURS ?? 0),
  }));

  const cells: ApiMusterCell[] = (tables.T2 || []).map((row) => ({
    employeeSrno: Number(row.EMPLOYEE_SRNO ?? 0),
    dayNo: Number(row.DAY_NO ?? 0),
    attStatusSrno: Number(row.ATT_STATUS_SRNO ?? 0),
    shortName: String(row.SHORT_NAME || '-'),
    colorHex: String(row.COLOR_HEX || '#78716c'),
    inTime: String(row.IN_TIME || ''),
    outTime: String(row.OUT_TIME || ''),
    isLate: isYesFlag(row.IS_LATE),
    isMarked: isYesFlag(row.IS_MARKED),
  }));

  const legend: ApiMusterLegendItem[] = (tables.T3 || []).map((row) => ({
    attStatusSrno: Number(row.ATT_STATUS_SRNO ?? 0),
    attStatusName: String(row.ATT_STATUS_NAME || ''),
    shortName: String(row.SHORT_NAME || ''),
    colorHex: String(row.COLOR_HEX || '#78716c'),
  }));

  return { days, workers, cells, legend };
}

export const attendanceApi = {
  async getLookups(): Promise<ApiAttendanceLookups> {
    const res = await apiGet('/api/Hrm/Pl_At_Attendance', { FID: ATTENDANCE_FID });
    return mapAttendanceLookups(res);
  },

  async getDailyList(
    dateInput: string,
    departmentSrno = 0,
    search = ''
  ): Promise<ApiDailyAttendanceResult> {
    const res = await apiGet('/api/Hrm/Dg_At_Attendance', {
      FID: ATTENDANCE_FID,
      ATT_DATE: inputDateToApi(dateInput),
      DEPARTMENT_SRNO: departmentSrno,
      COM_SEARCH: search.trim(),
    });
    return {
      rows: (res.T0 || []).map(mapDailyAttendanceRow),
      summary: mapDailySummary(res.T1?.[0]),
    };
  },

  async getDayDetail(employeeSrno: number, dateInput: string): Promise<ApiAttendanceDayDetail> {
    const res = await apiGet('/api/Hrm/Disp_At_Attendance', {
      FID: ATTENDANCE_FID,
      EMPLOYEE_SRNO: employeeSrno,
      ATT_DATE: inputDateToApi(dateInput),
    });
    const row = res.T0?.[0];
    if (!row) {
      throw new Error('Attendance day record not found.');
    }
    return mapDayDetail(row);
  },

  async saveOne(input: ApiAttendanceSaveInput): Promise<ApiAttendanceSaveResult> {
    const res = await apiPost('/api/Hrm/Iu_At_Attendance', {
      FID: ATTENDANCE_FID,
      EMPLOYEE_SRNO: Number(input.employeeSrno),
      ATT_DATE: inputDateToApi(input.attDate),
      IN_TIME: input.inTime || '',
      OUT_TIME: input.outTime || '',
      ATT_STATUS_SRNO: Number(input.attStatusSrno),
      REMARKS: (input.remarks || '').trim(),
    });
    return mapSaveResult(res.T0?.[0], input);
  },

  async saveBulk(entries: ApiAttendanceSaveInput[]): Promise<{ savedCount: number }> {
    const res = await apiPost('/api/Hrm/Iu_At_Attendance_Bulk', {
      FID: ATTENDANCE_FID,
      ENTRIES: entries.map((e) => ({
        EMPLOYEE_SRNO: Number(e.employeeSrno),
        ATT_DATE: inputDateToApi(e.attDate),
        IN_TIME: e.inTime || '',
        OUT_TIME: e.outTime || '',
        ATT_STATUS_SRNO: Number(e.attStatusSrno),
        REMARKS: (e.remarks || '').trim(),
      })),
    });
    const row = res.T0?.[0];
    return {
      savedCount: Number(row?.SAVED_COUNT ?? entries.length),
    };
  },

  async deleteMark(attendanceSrno: number): Promise<void> {
    await apiPost('/api/Hrm/Del_At_Attendance', {
      FID: ATTENDANCE_FID,
      ATTENDANCE_SRNO: Number(attendanceSrno),
    });
  },

  async getMusterRoll(
    month: number,
    year: number,
    departmentSrno = 0,
    search = ''
  ): Promise<ApiMusterRollResult> {
    const res = await apiGet('/api/Hrm/Rpt_At_Muster_Roll', {
      FID: ATTENDANCE_FID,
      MONTH_NO: month,
      YEAR_NO: year,
      DEPARTMENT_SRNO: departmentSrno,
      COM_SEARCH: search.trim(),
    });
    return mapMusterRoll(res);
  },
};
