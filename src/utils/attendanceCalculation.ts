import {
  type DateKey,
  getAttendanceKey,
  isWeekendDate,
} from "./attendancePeriod";


export type DefaultAttendanceCode = "R" | "F" | null;

export function getDefaultAttendanceCode(
  date: DateKey,
  publicHolidayDates: Set<string>
): DefaultAttendanceCode {
  // Public holiday takes priority over rest day.
  if (publicHolidayDates.has(date)) {
    return "F";
  }

  if (isWeekendDate(date)) {
    return "R";
  }

  return null;
}

export interface DailyHours {
  normalHours: number;
  overtimeHours: number;
}

export function calculateDailyHours(
  value: string,
  isWeekend: boolean
): DailyHours {
  const hours = Math.max(0, Number(value) || 0);
  const normalizedValue = value.trim().toUpperCase();
// Night shift: N6, N7, N8
  // All hours count as overtime, regardless of the day.
  if (/^N(?:[1-9]|1[0-2])$/.test(normalizedValue)) {
    return {
      normalHours: 0,
      overtimeHours: Number(normalizedValue.substring(1)),
    };
  }
  if (isWeekend) {
    return {
      normalHours: 0,
      overtimeHours: hours,
    };
  }

  return {
    normalHours: Math.min(hours, 8),
    overtimeHours: Math.max(hours - 8, 0),
  };
}



export interface MonthlyHours {
  normalHours: number;
  overtimeHours: number;
}

export function calculatePeriodTotals(
  employeeId: number,
  attendance: Record<string, string>,
  dates: DateKey[]
): MonthlyHours {
  let normalHours = 0;
  let overtimeHours = 0;

  for (const date of dates) {
    const key = getAttendanceKey(employeeId, date);
    const value = attendance[key] ?? "";

    const dailyHours = calculateDailyHours(
      value,
      isWeekendDate(date)
    );

    normalHours += dailyHours.normalHours;
    overtimeHours += dailyHours.overtimeHours;
  }

  return {
    normalHours,
    overtimeHours,
  };
}


export interface IntervalTotals {
  r1Minutes: number;
  r2Minutes: number;
  r3Minutes: number;
  totalMinutes: number;
}

function getOverlapMinutes(
  start: number,
  end: number,
  rangeStart: number,
  rangeEnd: number
): number {
  return Math.max(
    0,
    Math.min(end, rangeEnd) - Math.max(start, rangeStart)
  );
}

export function calculateDailyIntervalTotals(
  intervals: {
    startMinute: number;
    endMinute: number;
  }[],
  date: DateKey,
  publicHolidayDates: Set<string> = new Set()
): IntervalTotals {
  const totals: IntervalTotals = {
    r1Minutes: 0,
    r2Minutes: 0,
    r3Minutes: 0,
    totalMinutes: 0,
  };

  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();

  const isR3Day =
    day === 5 || publicHolidayDates.has(date);

  for (const interval of intervals) {
    const { startMinute, endMinute } = interval;

    if (endMinute <= startMinute) continue;

    if (isR3Day) {
      totals.r3Minutes += endMinute - startMinute;
      continue;
    }

    // R3: 00:00–05:00 and 21:00–24:00
    totals.r3Minutes += getOverlapMinutes(
      startMinute, endMinute, 0, 300
    );

    totals.r3Minutes += getOverlapMinutes(
      startMinute, endMinute, 1260, 1440
    );

    if (day === 6) {
      // Saturday: 05:00–21:00 = R2
      totals.r2Minutes += getOverlapMinutes(
        startMinute, endMinute, 300, 1260
      );
      continue;
    }

    // Sunday–Thursday
    totals.r2Minutes += getOverlapMinutes(
      startMinute, endMinute, 300, 480
    );

    totals.r1Minutes += getOverlapMinutes(
      startMinute, endMinute, 480, 960
    );

    totals.r2Minutes += getOverlapMinutes(
      startMinute, endMinute, 960, 1260
    );
  }

  totals.totalMinutes =
    totals.r1Minutes +
    totals.r2Minutes +
    totals.r3Minutes;

  return totals;
}

export function formatMinutesAsHours(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes === 0
    ? `${hours}`
    : `${hours}h${String(remainingMinutes).padStart(2, "0")}`;
}

type CRWorkReason = "PUBLIC_HOLIDAY" | "FRIDAY_WORK" | "NIGHT_SHIFT";

function getDailyCRReason(
  intervals: { startMinute: number; endMinute: number }[],
  date: DateKey,
  publicHolidayDates: Set<string>
): CRWorkReason | null {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  const isFriday = day === 5;
  const isPublicHoliday = publicHolidayDates.has(date);
  let workedMinutes = 0;
  let r3Minutes = 0;

  for (const interval of intervals) {
    if (interval.endMinute <= interval.startMinute) continue;

    workedMinutes += interval.endMinute - interval.startMinute;
    r3Minutes += getOverlapMinutes(
      interval.startMinute,
      interval.endMinute,
      0,
      240
    );
    r3Minutes += getOverlapMinutes(
      interval.startMinute,
      interval.endMinute,
      1260,
      1440
    );
  }

  if (workedMinutes === 0) return null;
  if (isPublicHoliday) return "PUBLIC_HOLIDAY";
  if (isFriday) return "FRIDAY_WORK";
  return r3Minutes > 0 ? "NIGHT_SHIFT" : null;
}

export function calculateDailyCR(
  intervals: { startMinute: number; endMinute: number }[],
  date: DateKey,
  publicHolidayDates: Set<string> = new Set()
): number {
  return getDailyCRReason(intervals, date, publicHolidayDates) ? 1 : 0;
}

export function calculateCRContributionsByDate(
  records: {
    employeeId: number;
    date: DateKey;
    value: string;
    intervals: {
      groupId: string;
      startMinute: number;
      endMinute: number;
    }[];
  }[],
  publicHolidayDates: Set<string>
): Map<string, number> {
  const contributions = new Map<string, number>();
  const intervalsByGroup = new Map<
    string,
    {
      employeeId: number;
      date: DateKey;
      interval: { startMinute: number; endMinute: number };
      reason: CRWorkReason;
    }[]
  >();

  for (const record of records) {
    const key = getAttendanceKey(record.employeeId, record.date);
    const isRecoveryLeave = record.value.trim().toUpperCase() === "CR";
    contributions.set(key, isRecoveryLeave ? -1 : 0);

    if (isRecoveryLeave) continue;

    for (const interval of record.intervals) {
      const reason = getDailyCRReason(
        [interval],
        record.date,
        publicHolidayDates,
      );
      if (!reason) continue;

      const groupKey = `${record.employeeId}-${interval.groupId}`;
      const group = intervalsByGroup.get(groupKey) ?? [];
      group.push({
        employeeId: record.employeeId,
        date: record.date,
        interval,
        reason,
      });
      intervalsByGroup.set(groupKey, group);
    }
  }

  const reasonPriority: Record<CRWorkReason, number> = {
    NIGHT_SHIFT: 1,
    FRIDAY_WORK: 2,
    PUBLIC_HOLIDAY: 3,
  };

  for (const group of intervalsByGroup.values()) {
    group.sort(
      (a, b) =>
        reasonPriority[b.reason] - reasonPriority[a.reason] ||
        a.date.localeCompare(b.date),
    );

    const selected = group[0];
    const key = getAttendanceKey(selected.employeeId, selected.date);
    if (contributions.get(key) === 0) {
      contributions.set(key, 1);
    }
  }

  return contributions;
}