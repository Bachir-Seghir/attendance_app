import type { AttendancePeriodLockStatus } from "../services/api";

export function getAlgeriaDateKey(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Algiers",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function isAttendanceDateLocked(
  date: string,
  periods: AttendancePeriodLockStatus[]
): boolean {
  const period = periods.find(
    (item) => date >= item.startDate && date <= item.endDate
  );

  if (!period) return false;

  const isPartialSegment =
    date >= period.partialStartDate && date <= period.partialEndDate;

  return (
    period.wholePeriodLocked ||
    (isPartialSegment && period.partialLockActive)
  );
}