
import { PeriodStartLock } from "../generated/prisma/client.js";

export interface AttendancePeriodDates {
  startDate: Date;
  endDate: Date;
}

const BUSINESS_TIME_ZONE = "Africa/Algiers";

/**
 * Returns a date key in YYYY-MM-DD format using UTC calendar components.
 * Attendance dates are stored as UTC midnight dates in the database.
 */
function toDateKey(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid attendance date.");
  }

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * Returns today's date in the business timezone (Algeria).
 */
export function getAlgeriaTodayDateKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Could not determine the current Algeria date.");
  }

  return `${year}-${month}-${day}`;
}

/**
 * Attendance can be saved only for today or a past date.
 * Tomorrow and all future dates are rejected.
 */
export function isAttendanceDateSaveable(
  attendanceDate: Date,
  now: Date = new Date()
): boolean {
  return toDateKey(attendanceDate) <= getAlgeriaTodayDateKey(now);
}

/**
 * Returns the attendance period for a selected month.
 *
 * Example:
 * month = 6, year = 2027
 * Period = 21 May 2027 → 20 June 2027
 *
 * Months use JavaScript indexing:
 * January = 0, December = 11.
 */
export function getAttendancePeriod(
  month: number,
  year: number
): AttendancePeriodDates {
  if (
    !Number.isInteger(month) ||
    month < 0 ||
    month > 11 ||
    !Number.isInteger(year) ||
    year < 2000
  ) {
    throw new Error("Invalid attendance period month or year.");
  }

  return {
    startDate: new Date(Date.UTC(year, month - 1, 21)),
    endDate: new Date(Date.UTC(year, month, 20)),
  };
}

/**
 * Officers can modify attendance until the end of the third
 * calendar day after the period end.
 */
export function getAttendancePeriodLockDate(endDate: Date): Date {
  return new Date(
    Date.UTC(
      endDate.getUTCFullYear(),
      endDate.getUTCMonth(),
      endDate.getUTCDate() + 4
    )
  );
}

export function getPartialAttendancePeriodLockDates(startDate: Date): {
  startDate: string;
  endDate: string;
  effectiveDate: string;
} {
  return {
    startDate: toDateKey(startDate),
    endDate: toDateKey(
      new Date(
        Date.UTC(
          startDate.getUTCFullYear(),
          startDate.getUTCMonth() + 1,
          0
        )
      )
    ),
    effectiveDate: toDateKey(
      new Date(
        Date.UTC(
          startDate.getUTCFullYear(),
          startDate.getUTCMonth() + 1,
          5
        )
      )
    ),
  };
}

export function isPartialAttendancePeriodLockActive(
  startDate: Date,
  periodStartLock: PeriodStartLock,
  now: Date = new Date()
): boolean {
  if (periodStartLock === PeriodStartLock.LOCKED) return true;
  if (periodStartLock === PeriodStartLock.UNLOCKED) return false;

  return (
    getAlgeriaTodayDateKey(now) >=
    getPartialAttendancePeriodLockDates(startDate).effectiveDate
  );
}


/**
 * Returns the attendance period containing the supplied date.
 */
export function getAttendancePeriodForDate(
  date: Date
): AttendancePeriodDates {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();

  // A date from the 21st belongs to the following month's period.
  const selectedMonth = new Date(
    Date.UTC(year, month + (date.getUTCDate() >= 21 ? 1 : 0), 1)
  );

  return getAttendancePeriod(
    selectedMonth.getUTCMonth(),
    selectedMonth.getUTCFullYear()
  );
}
