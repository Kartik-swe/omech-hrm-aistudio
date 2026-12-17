/**
 * React Query Hooks for Live Omech HRM Backend APIs
 * Used strictly by Login, Workers (FID 4), and Settings > Users (FID 9).
 */

import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../services/api/client';
import { workersApi } from '../services/api/workers.api';
import { usersApi } from '../services/api/users.api';
import { attendanceApi } from '../services/api/attendance.api';
import { holidaysApi } from '../services/api/holidays.api';
import {
  ApiAttendanceSaveInput,
  ApiHolidaySaveInput,
  ApiUserSaveInput,
  ApiWorkerSaveInput,
} from '../types';

function shouldRetryApiQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError) return false;
  return failureCount < 1;
}

// ==========================================
// WORKERS (FID 4)
// ==========================================

export function useWorkerLookups() {
  return useQuery({
    queryKey: ['api', 'workerLookups'],
    queryFn: () => workersApi.getLookups(),
    retry: shouldRetryApiQuery,
  });
}

export function useWorkers(search = '') {
  return useQuery({
    queryKey: ['api', 'workers', search],
    queryFn: () => workersApi.getWorkers(search),
    retry: shouldRetryApiQuery,
  });
}

export function useWorker(srno: number | null | undefined) {
  return useQuery({
    queryKey: ['api', 'worker', srno],
    queryFn: () => workersApi.getWorkerById(srno!),
    enabled: Boolean(srno && srno > 0),
    retry: shouldRetryApiQuery,
    staleTime: 0,
  });
}

export function useSaveWorker() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ApiWorkerSaveInput) => workersApi.saveWorker(input),
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api', 'workers'] });
      qc.invalidateQueries({ queryKey: ['api', 'workerLookups'] });
      qc.invalidateQueries({ queryKey: ['api', 'worker'] });
      qc.invalidateQueries({ queryKey: ['api', 'userLookups'] });
      qc.invalidateQueries({ queryKey: ['api', 'attendance'] });
    },
  });
}

export function useToggleWorkerStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (employeeSrno: number) => workersApi.toggleWorkerStatus(employeeSrno),
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api', 'workers'] });
      qc.invalidateQueries({ queryKey: ['api', 'workerLookups'] });
      qc.invalidateQueries({ queryKey: ['api', 'worker'] });
      qc.invalidateQueries({ queryKey: ['api', 'userLookups'] });
      qc.invalidateQueries({ queryKey: ['api', 'attendance'] });
    },
  });
}

// ==========================================
// USERS (FID 9)
// ==========================================

export function useUserLookups() {
  return useQuery({
    queryKey: ['api', 'userLookups'],
    queryFn: () => usersApi.getLookups(),
    retry: shouldRetryApiQuery,
  });
}

export function useUsers(search = '') {
  return useQuery({
    queryKey: ['api', 'users', search],
    queryFn: () => usersApi.getUsers(search),
    retry: shouldRetryApiQuery,
  });
}

export function useUser(srno: number | null | undefined) {
  return useQuery({
    queryKey: ['api', 'user', srno],
    queryFn: () => usersApi.getUserById(srno!),
    enabled: Boolean(srno && srno > 0),
    retry: shouldRetryApiQuery,
    staleTime: 0,
  });
}

export function useSaveUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ApiUserSaveInput) => usersApi.saveUser(input),
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api', 'users'] });
      qc.invalidateQueries({ queryKey: ['api', 'userLookups'] });
      qc.invalidateQueries({ queryKey: ['api', 'user'] });
    },
  });
}

// ==========================================
// ATTENDANCE (FID 2)
// ==========================================

export function useAttendanceLookups() {
  return useQuery({
    queryKey: ['api', 'attendance', 'lookups'],
    queryFn: () => attendanceApi.getLookups(),
    staleTime: 1000 * 60 * 10, // 10 minutes per spec
    retry: shouldRetryApiQuery,
  });
}

export function useDailyAttendanceApi(
  dateInput: string,
  departmentSrno = 0,
  search = '',
  enabled = true
) {
  return useQuery({
    queryKey: ['api', 'attendance', 'daily', dateInput, departmentSrno, search],
    queryFn: () => attendanceApi.getDailyList(dateInput, departmentSrno, search),
    enabled: enabled && Boolean(dateInput),
    retry: shouldRetryApiQuery,
  });
}

export function useMultiDayAttendanceApi(
  dates: string[],
  departmentSrno = 0,
  enabled = true
) {
  return useQueries({
    queries: dates.map((dateInput) => ({
      queryKey: ['api', 'attendance', 'daily', dateInput, departmentSrno, ''],
      queryFn: () => attendanceApi.getDailyList(dateInput, departmentSrno, ''),
      enabled: enabled && Boolean(dateInput),
      retry: shouldRetryApiQuery,
    })),
  });
}

export function useAttendanceDayDetail(
  employeeSrno: number | null | undefined,
  dateInput: string,
  enabled = true
) {
  return useQuery({
    queryKey: ['api', 'attendance', 'detail', employeeSrno, dateInput],
    queryFn: () => attendanceApi.getDayDetail(employeeSrno!, dateInput),
    enabled: enabled && Boolean(employeeSrno && employeeSrno > 0 && dateInput),
    retry: shouldRetryApiQuery,
    staleTime: 0,
  });
}

export function useMusterRoll(
  month: number,
  year: number,
  departmentSrno = 0,
  search = '',
  enabled = true
) {
  return useQuery({
    queryKey: ['api', 'attendance', 'muster', month, year, departmentSrno, search],
    queryFn: () => attendanceApi.getMusterRoll(month, year, departmentSrno, search),
    enabled: enabled && month > 0 && year > 0,
    retry: shouldRetryApiQuery,
  });
}

export function useSaveAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ApiAttendanceSaveInput) => attendanceApi.saveOne(input),
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api', 'attendance'] });
    },
  });
}

export function useSaveAttendanceBulk() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entries: ApiAttendanceSaveInput[]) => attendanceApi.saveBulk(entries),
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api', 'attendance'] });
    },
  });
}

export function useClearAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attendanceSrno: number) => attendanceApi.deleteMark(attendanceSrno),
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api', 'attendance'] });
    },
  });
}

// ==========================================
// HOLIDAYS (FID 10)
// ==========================================

export function useHolidaysApi(year: number) {
  return useQuery({
    queryKey: ['api', 'holidays', year],
    queryFn: () => holidaysApi.getHolidays(year),
    enabled: year > 0,
    retry: shouldRetryApiQuery,
  });
}

export function useSaveHolidayApi() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ApiHolidaySaveInput) => holidaysApi.saveHoliday(input),
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api', 'holidays'] });
      qc.invalidateQueries({ queryKey: ['api', 'attendance'] });
    },
  });
}

export function useDeleteHolidayApi() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (holidaySrno: number) => holidaysApi.deleteHoliday(holidaySrno),
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api', 'holidays'] });
      qc.invalidateQueries({ queryKey: ['api', 'attendance'] });
    },
  });
}

