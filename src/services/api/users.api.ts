/**
 * Users API Service (FID 9)
 * Connects Settings > Users tab directly to live Omech HRM endpoints.
 */

import {
  ApiRoleOption,
  ApiUnlinkedWorkerOption,
  ApiUserDetail,
  ApiUserGridItem,
  ApiUserLookups,
  ApiUserSaveInput,
} from '../../types';
import { apiGet, apiPost } from './client';

const USERS_FID = 9;

// Mapper: Pl_M_User -> ApiUserLookups
function mapUserLookups(tables: { T0?: any[]; T1?: any[] }): ApiUserLookups {
  const roles: ApiRoleOption[] = (tables.T0 || []).map((row) => ({
    roleSrno: Number(row.ROLE_SRNO),
    roleName: String(row.ROLE_NAME || ''),
    utSrno: Number(row.UT_SRNO || 0),
  }));

  const workers: ApiUnlinkedWorkerOption[] = (tables.T1 || []).map((row) => ({
    employeeSrno: Number(row.EMPLOYEE_SRNO),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    employeeName: String(row.EMPLOYEE_NAME || ''),
    mobileNo: String(row.MOBILE_NO || ''),
    email: String(row.EMAIL || ''),
  }));

  return { roles, workers };
}

// Mapper: Dg_M_User row -> ApiUserGridItem
function mapUserGridItem(row: any): ApiUserGridItem {
  const statusName = String(row.STATUS_NAME || 'Active');
  return {
    userSrno: Number(row.USER_SRNO),
    userName: String(row.USER_NAME || ''),
    displayName: String(row.DISPLAY_NAME || ''),
    roleName: String(row.ROLE_NAME || ''),
    mobileNo: String(row.MOBILE_NO || ''),
    email: String(row.EMAIL || ''),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    employeeName: String(row.EMPLOYEE_NAME || ''),
    lastLoginDate: String(row.LAST_LOGIN_DATE || ''),
    statusName,
    isActive: statusName.toLowerCase() === 'active',
    canEditDelete: String(row.CAN_EDIT_DELETE || '').toLowerCase() === 'yes',
  };
}

// Mapper: Disp_M_User row -> ApiUserDetail
function mapUserDetail(row: any): ApiUserDetail {
  return {
    userSrno: Number(row.USER_SRNO),
    userName: String(row.USER_NAME || ''),
    displayName: String(row.DISPLAY_NAME || ''),
    email: String(row.EMAIL || ''),
    mobileNo: String(row.MOBILE_NO || ''),
    roleSrno: Number(row.ROLE_SRNO || 2),
    roleName: String(row.ROLE_NAME || ''),
    employeeSrno: Number(row.EMPLOYEE_SRNO || 0),
    employeeCode: String(row.EMPLOYEE_CODE || ''),
    employeeName: String(row.EMPLOYEE_NAME || ''),
    isActive: String(row.IS_ACTIVE || 'Y').toUpperCase() === 'Y',
  };
}

export const usersApi = {
  async getLookups(): Promise<ApiUserLookups> {
    const res = await apiGet('/api/Hrm/Pl_M_User', { FID: USERS_FID });
    return mapUserLookups(res);
  },

  async getUsers(search = ''): Promise<ApiUserGridItem[]> {
    const res = await apiGet('/api/Hrm/Dg_M_User', {
      FID: USERS_FID,
      COM_SEARCH: search.trim(),
    });
    return (res.T0 || []).map(mapUserGridItem);
  },

  async getUserById(userSrno: number): Promise<ApiUserDetail> {
    const res = await apiGet('/api/Hrm/Disp_M_User', {
      FID: USERS_FID,
      v_USER_SRNO: userSrno,
    });
    const row = res.T0?.[0];
    if (!row) {
      throw new Error('User record not found.');
    }
    return mapUserDetail(row);
  },

  async saveUser(input: ApiUserSaveInput): Promise<{ userSrno: number; userName: string }> {
    const res = await apiPost('/api/Hrm/Iu_M_User', {
      FID: USERS_FID,
      V_FLAG: input.isEdit ? 'E' : 'A',
      v_USER_SRNO: input.isEdit ? input.userSrno : 0,
      USER_NAME: input.userName.trim(),
      PASSWORD: input.password,
      DISPLAY_NAME: input.displayName.trim(),
      EMAIL: input.email.trim(),
      MOBILE_NO: input.mobileNo.trim(),
      v_ROLE_SRNO: Number(input.roleSrno),
      EMPLOYEE_SRNO: Number(input.employeeSrno || 0),
      IS_ACTIVE: input.isActive ? 'Y' : 'N',
    });

    const saved = res.T0?.[0];
    return {
      userSrno: Number(saved?.USER_SRNO || input.userSrno || 0),
      userName: String(saved?.USER_NAME || input.userName),
    };
  },
};
