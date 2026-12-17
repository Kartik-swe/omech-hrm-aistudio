/**
 * Date Conversion Helpers
 * Converts between backend API format (dd/MM/yyyy) and HTML <input type="date"> format (yyyy-MM-dd).
 */

/**
 * Convert API date string "dd/MM/yyyy" -> HTML input "yyyy-MM-dd".
 */
export function apiDateToInput(apiDate?: string | null): string {
  if (!apiDate) return '';
  const trimmed = apiDate.trim();
  if (!trimmed) return '';

  // Already yyyy-MM-dd
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // ISO datetime yyyy-MM-ddTHH:mm:ss...
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }

  // dd/MM/yyyy
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) {
    const [, dd, mm, yyyy] = match;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }

  return '';
}

/**
 * Convert HTML input "yyyy-MM-dd" -> API date string "dd/MM/yyyy".
 */
export function inputDateToApi(inputDate?: string | null): string {
  if (!inputDate) return '';
  const trimmed = inputDate.trim();
  if (!trimmed) return '';

  // Already dd/MM/yyyy
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }

  // yyyy-MM-dd
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const [, yyyy, mm, dd] = match;
    return `${dd}/${mm}/${yyyy}`;
  }

  return '';
}

/**
 * Return today's local date as "yyyy-MM-dd" for date input defaults.
 */
export function todayInputDate(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Enumerate inclusive yyyy-MM-dd dates between start and end (both yyyy-MM-dd).
 */
export function enumerateInputDates(startInput: string, endInput: string): string[] {
  if (!startInput || !endInput || startInput > endInput) return [];
  const [sy, sm, sd] = startInput.split('-').map(Number);
  const [ey, em, ed] = endInput.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return [];

  const result: string[] = [];
  const cursor = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  let guard = 0;

  while (cursor <= end && guard < 1500) {
    const yyyy = cursor.getFullYear();
    const mm = String(cursor.getMonth() + 1).padStart(2, '0');
    const dd = String(cursor.getDate()).padStart(2, '0');
    result.push(`${yyyy}-${mm}-${dd}`);
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }

  return result;
}

