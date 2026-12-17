/**
 * Workers API Service (FID 4)
 * Connects Workers Directory & Modal directly to live Omech HRM endpoints.
 */

import {
  ApiWorkerCategoryOption,
  ApiWorkerDepartmentOption,
  ApiWorkerDetail,
  ApiWorkerGridItem,
  ApiWorkerLookups,
  ApiWorkerSaveInput,
  ApiWorkerShiftOption,
} from '../../types';
import { apiDateToInput, inputDateToApi } from '../../utils/date';
import { apiGet, apiPost } from './client';

const WORKERS_FID = 4;

// Mapper: Pl_M_Employee -> ApiWorkerLookups
function mapWorkerLookups(tables: { T0?: any[]; T1?: any[]; T2?: any[] }): ApiWorkerLookups {
  const categories: ApiWorkerCategoryOption[] = (tables.T0 || []).map((row) => ({
    id: Number(row.EMP_CATEGORY_SRNO),
    name: String(row.EMP_CATEGORY_NAME || ''),
  }));

  const departments: ApiWorkerDepartmentOption[] = (tables.T1 || []).map((row) => ({
    id: Number(row.DEPARTMENT_SRNO),
    code: String(row.DEPARTMENT_CODE || ''),
    name: String(row.DEPARTMENT_NAME || ''),
  }));

  const shifts: ApiWorkerShiftOption[] = (tables.T2 || []).map((row) => ({
    id: Number(row.SHIFT_SRNO),
    code: String(row.SHIFT_CODE || ''),
    name: String(row.SHIFT_NAME || ''),
    startTime: String(row.START_TIME || ''),
    endTime: String(row.END_TIME || ''),
  }));

  return { categories, departments, shifts };
}

// Mapper: Dg_M_Employee row -> ApiWorkerGridItem
function mapWorkerGridItem(row: any): ApiWorkerGridItem {
  const statusName = String(row.STATUS_NAME || 'Active');
  return {
    id: Number(row.EMPLOYEE_SRNO),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    name: String(row.EMPLOYEE_NAME || ''),
    designation: String(row.DESIGNATION || ''),
    categoryName: String(row.EMP_CATEGORY_NAME || ''),
    departmentName: String(row.DEPARTMENT_NAME || ''),
    shiftName: String(row.SHIFT_NAME || ''),
    wageAmount: Number(row.WAGE_AMT || 0),
    joiningDate: String(row.JOINING_DATE || ''),
    mobileNo: String(row.MOBILE_NO || ''),
    statusName,
    isActive: statusName.toLowerCase() === 'active',
    canEditDelete: String(row.CAN_EDIT_DELETE || '').toLowerCase() === 'yes',
  };
}

// Mapper: Disp_M_Employee row -> ApiWorkerDetail
function mapWorkerDetail(row: any): ApiWorkerDetail {
  return {
    id: Number(row.EMPLOYEE_SRNO),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    name: String(row.EMPLOYEE_NAME || ''),
    designation: String(row.DESIGNATION || ''),
    categorySrno: Number(row.EMP_CATEGORY_SRNO || 1),
    categoryName: String(row.EMP_CATEGORY_NAME || ''),
    departmentSrno: Number(row.DEPARTMENT_SRNO || 0),
    departmentName: String(row.DEPARTMENT_NAME || ''),
    shiftSrno: Number(row.SHIFT_SRNO || 0),
    shiftName: String(row.SHIFT_NAME || ''),
    wageAmount: Number(row.WAGE_AMT || 0),
    joiningDate: apiDateToInput(row.JOINING_DATE),
    mobileNo: String(row.MOBILE_NO || ''),
    email: String(row.EMAIL || ''),
    weeklyOffDay: row.WEEKLY_OFF_DAY !== undefined && row.WEEKLY_OFF_DAY !== null ? Number(row.WEEKLY_OFF_DAY) : 0,
    uanNo: String(row.UAN_NO || ''),
    pfNo: String(row.PF_NO || ''),
    esiNo: String(row.ESI_NO || ''),
    bankName: String(row.BANK_NAME || ''),
    bankAccNo: String(row.BANK_ACC_NO || ''),
    ifscCode: String(row.IFSC_CODE || ''),
    isActive: String(row.IS_ACTIVE || 'Y').toUpperCase() === 'Y',
  };
}

export const workersApi = {
  async getLookups(): Promise<ApiWorkerLookups> {
    const res = await apiGet('/api/Hrm/Pl_M_Employee', { FID: WORKERS_FID });
    return mapWorkerLookups(res);
  },

  async getWorkers(search = ''): Promise<ApiWorkerGridItem[]> {
    const res = await apiGet('/api/Hrm/Dg_M_Employee', {
      FID: WORKERS_FID,
      COM_SEARCH: search.trim(),
    });
    return (res.T0 || []).map(mapWorkerGridItem);
  },

  async getWorkerById(employeeSrno: number): Promise<ApiWorkerDetail> {
    const res = await apiGet('/api/Hrm/Disp_M_Employee', {
      FID: WORKERS_FID,
      EMPLOYEE_SRNO: employeeSrno,
    });
    const row = res.T0?.[0];
    if (!row) {
      throw new Error('Worker record not found.');
    }
    return mapWorkerDetail(row);
  },

  async saveWorker(input: ApiWorkerSaveInput): Promise<{ employeeSrno: number; employeeCode: string }> {
    const res = await apiPost('/api/Hrm/Iu_M_Employee', {
      FID: WORKERS_FID,
      V_FLAG: input.isEdit ? 'E' : 'A',
      EMPLOYEE_SRNO: input.isEdit ? input.employeeSrno : 0,
      EMPLOYEE_NAME: input.name.trim(),
      DESIGNATION: input.designation.trim(),
      EMP_CATEGORY_SRNO: input.categorySrno,
      DEPARTMENT_SRNO: input.departmentSrno,
      SHIFT_SRNO: input.shiftSrno,
      WAGE_AMT: Number(input.wageAmount),
      JOINING_DATE: inputDateToApi(input.joiningDate),
      MOBILE_NO: input.mobileNo.trim(),
      EMAIL: input.email.trim(),
      WEEKLY_OFF_DAY: Number(input.weeklyOffDay),
      UAN_NO: input.uanNo.trim(),
      PF_NO: input.pfNo.trim(),
      ESI_NO: input.esiNo.trim(),
      BANK_NAME: input.bankName.trim(),
      BANK_ACC_NO: input.bankAccNo.trim(),
      IFSC_CODE: input.ifscCode.trim().toUpperCase(),
      IS_ACTIVE: input.isActive ? 'Y' : 'N',
    });

    const saved = res.T0?.[0];
    return {
      employeeSrno: Number(saved?.EMPLOYEE_SRNO || input.employeeSrno || 0),
      employeeCode: String(saved?.EMPLOYEE_CODE || ''),
    };
  },

  async toggleWorkerStatus(employeeSrno: number): Promise<{ employeeSrno: number; employeeCode: string; isActive: boolean; name: string }> {
    const detail = await this.getWorkerById(employeeSrno);
    const nextActive = !detail.isActive;
    const saved = await this.saveWorker({
      isEdit: true,
      employeeSrno: detail.id,
      name: detail.name,
      designation: detail.designation,
      categorySrno: detail.categorySrno,
      departmentSrno: detail.departmentSrno,
      shiftSrno: detail.shiftSrno,
      wageAmount: detail.wageAmount,
      joiningDate: detail.joiningDate,
      mobileNo: detail.mobileNo,
      email: detail.email,
      weeklyOffDay: detail.weeklyOffDay,
      uanNo: detail.uanNo,
      pfNo: detail.pfNo,
      esiNo: detail.esiNo,
      bankName: detail.bankName,
      bankAccNo: detail.bankAccNo,
      ifscCode: detail.ifscCode,
      isActive: nextActive,
    });

    return {
      ...saved,
      isActive: nextActive,
      name: detail.name,
    };
  },
};
