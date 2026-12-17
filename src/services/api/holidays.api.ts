/**
 * Holidays API Service (FID 10)
 * Connects Settings > Holidays directly to live Omech HRM endpoints.
 */

import { ApiHolidayItem, ApiHolidaySaveInput } from '../../types';
import { apiDateToInput, inputDateToApi } from '../../utils/date';
import { apiGet, apiPost } from './client';

export const HOLIDAYS_FID = 10;

function isYesFlag(value: unknown): boolean {
  return String(value || '').trim().toLowerCase() === 'yes';
}

// Mapper: Dg_M_Holiday row -> ApiHolidayItem
function mapHolidayItem(row: any): ApiHolidayItem {
  const holidayDate = String(row.HOLIDAY_DATE || '');
  return {
    holidaySrno: Number(row.HOLIDAY_SRNO ?? 0),
    holidayDate,
    holidayDateInput: apiDateToInput(holidayDate),
    dayName: String(row.DAY_NAME || ''),
    holidayName: String(row.HOLIDAY_NAME || ''),
    isPaid: isYesFlag(row.IS_PAID),
    canEditDelete: isYesFlag(row.CAN_EDIT_DELETE),
  };
}

export const holidaysApi = {
  async getHolidays(year: number): Promise<ApiHolidayItem[]> {
    const res = await apiGet('/api/Hrm/Dg_M_Holiday', {
      FID: HOLIDAYS_FID,
      YEAR_NO: year,
    });
    return (res.T0 || []).map(mapHolidayItem);
  },

  async saveHoliday(input: ApiHolidaySaveInput): Promise<{ holidaySrno: number }> {
    const res = await apiPost('/api/Hrm/Iu_M_Holiday', {
      FID: HOLIDAYS_FID,
      V_FLAG: input.isEdit ? 'E' : 'A',
      HOLIDAY_SRNO: input.isEdit ? Number(input.holidaySrno) : 0,
      HOLIDAY_DATE: inputDateToApi(input.holidayDate),
      HOLIDAY_NAME: input.holidayName.trim(),
      IS_PAID: input.isPaid ? 'Yes' : 'No',
    });
    const row = res.T0?.[0];
    return {
      holidaySrno: Number(row?.HOLIDAY_SRNO ?? input.holidaySrno ?? 0),
    };
  },

  async deleteHoliday(holidaySrno: number): Promise<void> {
    await apiPost('/api/Hrm/Del_M_Holiday', {
      FID: HOLIDAYS_FID,
      HOLIDAY_SRNO: Number(holidaySrno),
    });
  },
};
