

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type {
  Employee,
  AttendanceRecord,
  AttendancePeriodLockStatus,
} from "../services/api";

import {
  calculateCRContributionsByDate,
  calculateDailyIntervalTotals,
getDefaultAttendanceCode,
  formatMinutesAsHours,

} from "../utils/attendanceCalculation";

import type { DateKey } from "../utils/attendancePeriod";
import {
  getAlgeriaDateKey,
  isAttendanceDateLocked,
} from "../utils/attendancePeriodLock";



interface LogicalInterval {

  groupId: string;

  employeeId: number;

  date: string;

  startMinute: number;

  endMinute: number;

  duration: number;

}



interface AttendanceTableProps {

  startDate: string;

  endDate: string;

  department: string;

  employees: Employee[];

  attendance: AttendanceRecord[];
publicHolidayDates: Set<string>;

  hasUnsavedChanges: boolean;

  isSaving: boolean;

  saveMessage: string;



  isLoadingEmployees: boolean;

  employeesError: string;

  isLoadingAttendance: boolean;

  attendanceError: string;



  canEditAttendance: boolean;
  canBypassAttendanceLocks: boolean;
  attendancePeriodLocks: AttendancePeriodLockStatus[];
  isLoadingAttendancePeriodLocks: boolean;
  attendancePeriodLocksError: string;

  onCreateInterval: (

    employeeId: number,

    date: string,

    startMinute: number,

    endMinute: number

  ) => void;



  onUpdateInterval: (

    groupId: string,

    employeeId: number,

    date: string,

    startMinute: number,

    endMinute: number

  ) => void;



  onDeleteInterval: (groupId: string) => void;

  onSaveAttendance: () => void;
onSaveCode: (
  employeeId: number,
  date: string,
  value: string
  ) => void;
}



function addDays(date: string, days: number): string {

  const result = new Date(`${date.slice(0, 10)}T00:00:00.000Z`);

  result.setUTCDate(result.getUTCDate() + days);

  return result.toISOString().slice(0, 10);

}



function getDates(startDate: string, endDate: string): string[] {

  const dates: string[] = [];



  for (

    let current = startDate.slice(0, 10);

    current <= endDate.slice(0, 10);

    current = addDays(current, 1)

  ) {

    dates.push(current);

  }



  return dates;

}



function formatTime(minute: number): string {

  const normalized = minute % 1440;

  const hours = Math.floor(normalized / 60);

  const minutes = normalized % 60;



  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

}



function parseTime(value: string): number | null {

  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);



  if (!match) return null;



  return Number(match[1]) * 60 + Number(match[2]);

}



function buildLogicalIntervals(

  attendance: AttendanceRecord[]

): LogicalInterval[] {

  const groups = new Map<

    string,

    {

      employeeId: number;

      segments: {

        date: string;

        startMinute: number;

        endMinute: number;

      }[];

    }

  >();



  for (const record of attendance) {

    for (const interval of record.intervals ?? []) {

      const group = groups.get(interval.groupId) ?? {

        employeeId: record.employeeId,

        segments: [],

      };



      group.segments.push({

        date: record.date.slice(0, 10),

        startMinute: interval.startMinute,

        endMinute: interval.endMinute,

      });



      groups.set(interval.groupId, group);

    }

  }



  return Array.from(groups.entries()).map(([groupId, group]) => {

    const segments = [...group.segments].sort((a, b) =>

      a.date.localeCompare(b.date)

    );



    const first = segments[0];

    const last = segments[segments.length - 1];



    const dayDifference =

      (Date.parse(`${last.date}T00:00:00.000Z`) -

        Date.parse(`${first.date}T00:00:00.000Z`)) /

      86400000;



    const startMinute = first.startMinute;

    const endMinute = dayDifference * 1440 + last.endMinute;



    return {

      groupId,

      employeeId: group.employeeId,

      date: first.date,

      startMinute,

      endMinute,

      duration: segments.reduce(

        (total, segment) =>

          total + segment.endMinute - segment.startMinute,

        0

      ),

    };

  });

}



function AttendanceTable({

  startDate,

  endDate,

  department,

  employees,

  attendance,

  hasUnsavedChanges,

  isSaving,

  saveMessage,

  isLoadingEmployees,

  employeesError,

  isLoadingAttendance,

  attendanceError,

  canEditAttendance,
  canBypassAttendanceLocks,
  attendancePeriodLocks,
  isLoadingAttendancePeriodLocks,
  attendancePeriodLocksError,

  onCreateInterval,

  onUpdateInterval,

  onDeleteInterval,

  onSaveAttendance,
  publicHolidayDates,
onSaveCode,

}: AttendanceTableProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("fr") ? "fr-FR" : "en-US";

  const dates = useMemo(

    () => getDates(startDate, endDate),

    [startDate, endDate]

  );



  const logicalIntervals = useMemo(

    () => buildLogicalIntervals(attendance),

    [attendance]

  );



  const [activeCell, setActiveCell] = useState<string | null>(null);
const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
const [codeValues, setCodeValues] = useState<Record<string, string>>({});
  const [focusedCell, setFocusedCell] = useState<string | null>(null);
  const codeInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

useEffect(() => {
  if (focusedCell) {
    codeInputRefs.current[focusedCell]?.focus();
  }
}, [focusedCell]);
  
  const [tableZoom, setTableZoom] = useState(1);
  const tableViewportRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);



  const [startTime, setStartTime] = useState("08:00");

  const [endTime, setEndTime] = useState("16:00");



  const filteredEmployees = useMemo(
    () =>
      department === "all"
        ? employees
        : employees.filter(
            (employee) => employee.department?.name === department
          ),
    [department, employees]
  );



  const getCellKey = (employeeId: number, date: string) =>

    `${employeeId}-${date}`;

  const fitTableToWidth = () => {
    const viewportWidth = tableViewportRef.current?.clientWidth;
    const renderedTableWidth = tableRef.current?.getBoundingClientRect().width;

    if (!viewportWidth || !renderedTableWidth) return;

    setTableZoom((currentZoom) =>
      Math.max(
        0.35,
        Math.min(1.5, currentZoom * (viewportWidth / renderedTableWidth)),
      ),
    );
  };

  const todayDateKey = getAlgeriaDateKey();

  const projectedCRBalances = useMemo(() => {
    const balances = new Map(
      employees.map((employee) => [employee.id, employee.crBalance ?? 0]),
    );
    const currentContributions = calculateCRContributionsByDate(
      attendance.map((record) => ({
        employeeId: record.employeeId,
        date: record.date.slice(0, 10) as DateKey,
        value: record.value,
        intervals: record.intervals,
      })),
      publicHolidayDates,
    );

    for (const record of attendance) {
      const date = record.date.slice(0, 10) as DateKey;
      const currentContribution =
        currentContributions.get(`${record.employeeId}-${date}`) ?? 0;
      const savedContribution = (record.crTransactions ?? []).reduce(
        (total, transaction) => total + transaction.amount,
        0,
      );

      balances.set(
        record.employeeId,
        (balances.get(record.employeeId) ?? 0) +
          currentContribution -
          savedContribution,
      );
    }

    return balances;
  }, [attendance, employees, publicHolidayDates]);

  const validationErrors = useMemo(() => {
    const errors = new Map<string, Set<string>>();
    const visibleDates = new Set(dates);
    const visibleEmployeeIds = new Set(
      filteredEmployees.map((employee) => employee.id)
    );

    const addError = (employeeId: number, date: string, message: string) => {
      if (!visibleEmployeeIds.has(employeeId) || !visibleDates.has(date)) {
        return;
      }

      const key = getCellKey(employeeId, date);
      const cellErrors = errors.get(key) ?? new Set<string>();
      cellErrors.add(message);
      errors.set(key, cellErrors);
    };

    for (const record of attendance) {
      const date = record.date.slice(0, 10);

      if (
        date > todayDateKey &&
        (record.value.trim() !== "" || record.intervals.length > 0)
      ) {
        addError(
          record.employeeId,
          date,
          t("attendanceTable.futureDateError")
        );
      }
    }

    const intervalsByEmployee = new Map<number, LogicalInterval[]>();

    for (const interval of logicalIntervals) {
      const employeeIntervals =
        intervalsByEmployee.get(interval.employeeId) ?? [];
      employeeIntervals.push(interval);
      intervalsByEmployee.set(interval.employeeId, employeeIntervals);
    }

    for (const [employeeId, intervals] of intervalsByEmployee) {
      for (let firstIndex = 0; firstIndex < intervals.length; firstIndex += 1) {
        const first = intervals[firstIndex];
        const firstStart =
          Date.parse(`${first.date}T00:00:00.000Z`) / 60_000 +
          first.startMinute;
        const firstEnd =
          Date.parse(`${first.date}T00:00:00.000Z`) / 60_000 +
          first.endMinute;

        for (
          let secondIndex = firstIndex + 1;
          secondIndex < intervals.length;
          secondIndex += 1
        ) {
          const second = intervals[secondIndex];
          const secondStart =
            Date.parse(`${second.date}T00:00:00.000Z`) / 60_000 +
            second.startMinute;
          const secondEnd =
            Date.parse(`${second.date}T00:00:00.000Z`) / 60_000 +
            second.endMinute;
          const overlapStart = Math.max(firstStart, secondStart);
          const overlapEnd = Math.min(firstEnd, secondEnd);

          if (overlapStart >= overlapEnd) continue;

          const firstOverlapDay = Math.floor(overlapStart / 1440);
          const lastOverlapDay = Math.ceil(overlapEnd / 1440) - 1;

          for (
            let day = firstOverlapDay;
            day <= lastOverlapDay;
            day += 1
          ) {
            const date = new Date(day * 86_400_000)
              .toISOString()
              .slice(0, 10);
            addError(employeeId, date, t("attendanceTable.overlapError"));
          }
        }
      }
    }

    for (const record of attendance) {
      if (record.value.trim().toUpperCase() !== "CR") continue;

      const projectedBalance = projectedCRBalances.get(record.employeeId) ?? 0;
      if (projectedBalance + 1 <= 0) {
        addError(
          record.employeeId,
          record.date.slice(0, 10),
          t("attendanceTable.insufficientCRBalance"),
        );
      }
    }

    return errors;
  }, [
    attendance,
    dates,
    filteredEmployees,
    logicalIntervals,
    projectedCRBalances,
    t,
    todayDateKey,
  ]);

  const hasValidationErrors = validationErrors.size > 0;

  const periodLockStatusReady =
    canBypassAttendanceLocks ||
    (!isLoadingAttendancePeriodLocks &&
      !attendancePeriodLocksError &&
      dates.every((date) =>
        attendancePeriodLocks.some(
          (period) => date >= period.startDate && date <= period.endDate
        )
      ));


 const getCellIntervals = (employeeId: number, date: string) =>

  logicalIntervals.filter((interval) => {

    if (interval.employeeId !== employeeId) return false;



    const intervalStartDate = new Date(

      `${interval.date}T00:00:00.000Z`

    );



    const cellDate = new Date(`${date}T00:00:00.000Z`);



    const dayOffset = Math.round(

      (cellDate.getTime() - intervalStartDate.getTime()) /

        86_400_000

    );



    //* Minutes of this calendar day relative to the interval's start date*

    const dayStart = dayOffset * 1440;

    const dayEnd = dayStart + 1440;



    //* Check whether the interval overlaps this day*

    return (

      interval.startMinute < dayEnd &&

      interval.endMinute > dayStart

    );

  });



  const getIntervalSegmentForDate = (

  interval: (typeof logicalIntervals)[number],

  date: string

) => {

  const intervalStartDate = new Date(

    `${interval.date}T00:00:00.000Z`

  );



  const cellDate = new Date(`${date}T00:00:00.000Z`);



  const dayOffset = Math.round(

    (cellDate.getTime() - intervalStartDate.getTime()) /

      86_400_000

  );



  const dayStart = dayOffset * 1440;

  const dayEnd = dayStart + 1440;



  return {

    startMinute:

      Math.max(interval.startMinute, dayStart) - dayStart,

    endMinute:

      Math.min(interval.endMinute, dayEnd) - dayStart,

  };

};



const formatSegmentTime = (minute: number) =>

  minute === 1440 ? "24:00" : formatTime(minute);

  const getDailyTotals = (employeeId: number, date: string) => {

    const record = attendance.find(

      (item) =>

        item.employeeId === employeeId &&

        item.date.slice(0, 10) === date

    );

    if (record?.value.trim().toUpperCase() === "CR") {
      return {
        r1Minutes: 0,
        r2Minutes: 0,
        r3Minutes: 0,
        totalMinutes: 0,
      };
    }

    return calculateDailyIntervalTotals(

      record?.intervals ?? [],

      date as DateKey,
publicHolidayDates,
    );

  };

 
  


  const getEmployeeTotals = (employeeId: number) => {

    return dates.reduce(

      (totals, date) => {

        const daily = getDailyTotals(employeeId, date);



        totals.r1 += daily.r1Minutes;

        totals.r2 += daily.r2Minutes;

        totals.r3 += daily.r3Minutes;



        return totals;

      },

      { r1: 0, r2: 0, r3: 0 }

    );

  };



  const openNewInterval = (employeeId: number, date: string) => {

    setActiveCell(getCellKey(employeeId, date));

    setEditingGroupId(null);

    setStartTime("08:00");

    setEndTime("16:00");

  };



  const openEditInterval = (interval: LogicalInterval) => {

    setActiveCell(getCellKey(interval.employeeId, interval.date));

    setEditingGroupId(interval.groupId);

    setStartTime(formatTime(interval.startMinute));

    setEndTime(formatTime(interval.endMinute));

  };



  const saveIntervalDraft = (

    employeeId: number,

    date: string

  ) => {

    const start = parseTime(startTime);

    const end = parseTime(endTime);



    if (start === null || end === null) {

      window.alert(t("attendanceTable.invalidTime"));

      return;

    }



    //* An end time earlier than or equal to the start*

    //* means the interval finishes on the following day.*

    const absoluteEnd = end <= start ? end + 1440 : end;



    if (absoluteEnd - start <= 0) return;



    if (editingGroupId) {

      onUpdateInterval(

        editingGroupId,

        employeeId,

        date,

        start,

        absoluteEnd

      );

    } else {

      onCreateInterval(employeeId, date, start, absoluteEnd);

    }



    setEditingGroupId(null);

    setActiveCell(null);

  };



  


const handleCellEntry = (
  employeeId: number,
  date: string
) => {
  const key = getCellKey(employeeId, date);
  const value = codeValues[key]?.trim().toUpperCase();

  if (!value) return;

  // Numeric shortcut: 1–8 hours.
  if (/^[1-8]$/.test(value)) {
    onCreateInterval(
      employeeId,
      date,
      480,
      480 + Number(value) * 60
    );
  } else {
    const validCodes = [
      "R", "F", "CA", "CR", "CF", "FO", "AA", "AI",
    ];

    if (!validCodes.includes(value)) {
      window.alert(t("attendanceTable.invalidEntry"));
      return;
    }

    onSaveCode(employeeId, date, value);
  }

  setCodeValues((previous) => ({
    ...previous,
    [key]: "",
  }));

  setActiveCell(null);
};
  
  const isWeekend = (date: string) => {

    const day = new Date(

      `${date}T00:00:00.000Z`

    ).getUTCDay();



    return day === 5 || day === 6;

  };



  if (isLoadingEmployees || isLoadingAttendance) {
    return <p className="p-6">{t("attendanceTable.loadingAttendance")}</p>;
  }



  if (employeesError || attendanceError) {

    return (

      <div className="p-6 text-red-600">

        {employeesError || attendanceError}

      </div>

    );

  }



  return (

    <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#084b54] to-[#084b54] text-white shadow-lg shadow-slate-400">

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">

        <div>

          <h2 className="text-lg font-bold tracking-tight text-white">

            {t("attendanceTable.title")}

          </h2>

          <p className="mt-1 text-sm text-white">

            {startDate} — {endDate}

          </p>

        </div>



        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 p-1">
            <button
              type="button"
              aria-label={t("attendanceTable.zoomOut")}
              title={t("attendanceTable.zoomOut")}
              onClick={() =>
                setTableZoom((current) =>
                  Math.max(0.35, Math.round((current - 0.1) * 10) / 10),
                )
              }
              disabled={tableZoom <= 0.35}
              className="h-8 w-8 rounded-md text-lg font-bold text-white hover:bg-white/15 disabled:opacity-40"
            >
              −
            </button>
            <span className="min-w-12 text-center text-xs font-semibold text-white">
              {Math.round(tableZoom * 100)}%
            </span>
            <button
              type="button"
              aria-label={t("attendanceTable.zoomIn")}
              title={t("attendanceTable.zoomIn")}
              onClick={() =>
                setTableZoom((current) =>
                  Math.min(1.5, Math.round((current + 0.1) * 10) / 10),
                )
              }
              disabled={tableZoom >= 1.5}
              className="h-8 w-8 rounded-md text-lg font-bold text-white hover:bg-white/15 disabled:opacity-40"
            >
              +
            </button>
            <button
              type="button"
              onClick={fitTableToWidth}
              className="rounded-md px-2 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
            >
              {t("attendanceTable.fitTable")}
            </button>
          </div>
          {canEditAttendance && (
            <button
              type="button"
              onClick={onSaveAttendance}
              disabled={
                !hasUnsavedChanges ||
                isSaving ||
                hasValidationErrors ||
                !periodLockStatusReady
              }
              className="rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-90"
            >
              {isSaving ? t("attendanceTable.saving") : t("attendanceTable.save")}
            </button>
          )}
        </div>

      </div>



      {saveMessage && (

        <p className=" text-end font-semibold  bg-blue-50 px-6 py-3 text-md text-orange-500">

          {saveMessage}

        </p>

      )}

      {attendancePeriodLocksError && !canBypassAttendanceLocks && (
        <p className="text-end font-semibold bg-red-50 px-6 py-3 text-sm text-red-700">
          {t("attendanceTable.couldNotVerifyLocks")}
          {" "}{attendancePeriodLocksError}
        </p>
      )}

      <div ref={tableViewportRef} className="overflow-x-auto">

        <table
          ref={tableRef}
          style={{ zoom: tableZoom }}
          className="w-full min-w-max border-separate border-spacing-0 text-sm"
        >

          <thead className="">

  {/* Master headers */}
          <tr className="bg-gradient-to-r from-[#084b54] to-[#084b54] text-white">
            <th
              rowSpan={2}
              className="sticky left-0 z-30 min-w-52 border-r border-white/15 px-4 py-4 text-left font-semibold bg-gradient-to-r from-[#0d9b8d] to-[#17827d]"
            >
              {t("attendanceTable.employee")}
            </th>
            <th colSpan={1} className="min-w-16 border-r border-white/15 px-3 py-3 text-center font-bold bg-gradient-to-r from-[#0d9b8d] to-[#17827d]">
              {t("attendanceTable.normalHours")}
            </th>
            <th colSpan={2} className="min-w-32 border-r border-white/15 px-3 py-3 text-center font-bold bg-gradient-to-r from-[#0d9b8d] to-[#17827d]">
              {t("attendanceTable.overtimeHours")}
            </th>
            <th rowSpan={2} className="min-w-20 border-r border-white/15 px-3 py-3 text-center font-bold bg-gradient-to-r from-[#0d9b8d] to-[#17827d]">
              {t("attendanceTable.totalHours")}
            </th>
            <th rowSpan={2} className="min-w-16 border-r border-white/15 px-3 py-3 text-center font-bold bg-gradient-to-r from-[#0d9b8d] to-[#17827d]">
              {t("attendanceTable.crBalance")}
            </th>
            {dates.map((date) => {
              const weekday = new Date(
                `${date}T00:00:00.000Z`
              ).toLocaleDateString(locale, {
                weekday: "short",
                timeZone: "UTC",
              });

              return (
                <th
                  key={date}
                  rowSpan={2}
                  className={`min-w-16 border-l border-white/10 px-2 py-3 text-center ${
                    isWeekend(date) ? "bg-orange-500" : ""
                  }`}
                >
                  <div className="text-sm font-bold">
                    {Number(date.slice(8, 10))}
                  </div>
                  <div className="text-xs font-medium text-blue-100">
                    {weekday.charAt(0).toUpperCase()}
                  </div>
                </th>
              );
            })}
          </tr>

          {/* Slave headers */}
          <tr className="bg-blue-50 text-slate-700">
            <th className="min-w-16 border-b border-r border-blue-100 px-3 py-2 text-center text-xs font-bold">
              R1
            </th>
            <th className="min-w-16 border-b border-r border-blue-100 px-3 py-2 text-center text-xs font-bold">
              R2
            </th>
            <th className="min-w-16 border-b border-r border-blue-100 px-3 py-2 text-center text-xs font-bold">
              R3
            </th>
          </tr>

          </thead>



          <tbody>

            {filteredEmployees.map((employee, employeeIndex) => {

              const totals = getEmployeeTotals(employee.id);



              return (

                <tr
                  key={employee.id}
                  className="group transition-colors hover:bg-blue-50/40"
                >
                  <td className="sticky left-0 z-10 border-b border-slate-100 bg-white px-4 py-3 group-hover:bg-blue-100">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                        {employee.name
                          .split(" ")
                          .map((part) => part[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </div>
                      <div className="flex min-w-0 flex-col items-start">
                        <span className="whitespace-nowrap font-semibold text-slate-700">
                          {employee.name}
                        </span>
                        {employee.post?.trim() && (
                          <span className="whitespace-nowrap text-xs font-medium text-slate-500">
                            {employee.post}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* R1 = HN */}
                  <td className="border-r border-b border-slate-300 px-3 py-3 text-center font-semibold text-slate-700 bg-slate-100">
                    {formatMinutesAsHours(totals.r1)}
                  </td>

                  {/* R2 = part of HS */}
                  <td className="border-r border-b border-slate-300 px-3 py-3 text-center font-semibold text-slate-700 bg-slate-100">
                    {formatMinutesAsHours(totals.r2)}
                  </td>

                  {/* R3 = part of HS */}
                  <td className="border-r border-b border-slate-300 px-3 py-3 text-center font-semibold text-slate-700 bg-slate-100">
                    {formatMinutesAsHours(totals.r3)}
                  </td>

                  {/* All = R1 + R2 + R3 */}
                  <td className="border-r border-b border-slate-300 bg-blue-50/60 px-3 py-3 text-center font-bold text-emerald-900 bg-orange-100">
                    {formatMinutesAsHours(
                      totals.r1 + totals.r2 + totals.r3
                    )}
                  </td>

                  <td className="border-b border-r border-slate-100 bg-slate-100 px-3 py-3 text-center font-semibold text-slate-700">
                    {projectedCRBalances.get(employee.id) ?? employee.crBalance ?? 0}
                  </td>



                  {dates.map((date, dateIndex) => {

                    const key = getCellKey(employee.id, date);
                    const cellValidationErrors = validationErrors.get(key);
                    const isDateLocked = isAttendanceDateLocked(
                      date,
                      attendancePeriodLocks
                    );
                    const hasPeriodLockStatus = attendancePeriodLocks.some(
                      (period) =>
                        date >= period.startDate && date <= period.endDate
                    );
                    const canEditThisCell =
                      canEditAttendance &&
                      (canBypassAttendanceLocks ||
                        (!isLoadingAttendancePeriodLocks &&
                          !attendancePeriodLocksError &&
                          hasPeriodLockStatus &&
                          !isDateLocked));

                    const intervals = getCellIntervals(

                      employee.id,

                      date

                    );

                    const record = attendance.find(
  (item) =>
    item.employeeId === employee.id &&
    item.date.slice(0, 10) === date
);

const defaultCode =
  intervals.length === 0 && !record?.value?.trim()
    ? getDefaultAttendanceCode(
        date as DateKey,
        publicHolidayDates
      )
    : null;

                    const totalsForDay = getDailyTotals(

                      employee.id,

                      date

                    );



                    const isActive = activeCell === key;






                    return (
											<td
												key={date}
                        data-attendance-cell={key}
                        data-attendance-row={employeeIndex}
                        data-attendance-column={dateIndex}
                        tabIndex={
                          focusedCell === key ||
                          (!focusedCell && employeeIndex === 0 && dateIndex === 0)
                            ? 0
                            : -1
                        }
												title={
													cellValidationErrors
														? Array.from(cellValidationErrors).join(" ")
														: isDateLocked
															? t("attendanceTable.lockedDate")
															: undefined
												}
												className={`border-b border-l border-slate-100 p-1 text-center align-top ${
													cellValidationErrors
														? "bg-red-50 ring-2 ring-inset ring-red-500"
														: isDateLocked
															? "bg-slate-100 ring-1 ring-inset ring-slate-400"
														: isWeekend(date)
															? "bg-orange-100"
															: "bg-white"
												}`}
                        onFocusCapture={() => setFocusedCell(key)}
                        onKeyDown={(event) => {
                          if (
                            (event.target as HTMLElement).closest('[role="dialog"]')
                          ) {
                            return;
                          }

                          const rowDelta =
                            event.key === "ArrowUp"
                              ? -1
                              : event.key === "ArrowDown"
                                ? 1
                                : 0;
                          const columnDelta =
                            event.key === "ArrowLeft"
                              ? -1
                              : event.key === "ArrowRight"
                                ? 1
                                : 0;

                          if (rowDelta !== 0 || columnDelta !== 0) {
                            const nextRow = employeeIndex + rowDelta;
                            const nextColumn = dateIndex + columnDelta;
                            const nextCell = tableRef.current?.querySelector<HTMLElement>(
                              `[data-attendance-row="${nextRow}"][data-attendance-column="${nextColumn}"]`,
                            );

                            if (nextCell) {
                              event.preventDefault();
                              nextCell.focus();
                            }
                            return;
                          }

                          if (
                            event.key !== "Backspace" ||
                            !canEditThisCell ||
                            isSaving
                          ) {
                            return;
                          }

                          const hasSavedCode = Boolean(record?.value.trim());
                          const hasDraftCode = Boolean(codeValues[key]?.trim());
                          const recordGroupIds = new Set(
                            (record?.intervals ?? []).map(
                              (interval) => interval.groupId,
                            ),
                          );
                          const intervalGroupIds = new Set(
                            intervals.map((interval) => interval.groupId),
                          );

                          if (
                            !hasSavedCode &&
                            !hasDraftCode &&
                            intervalGroupIds.size === 0
                          ) {
                            return;
                          }

                          event.preventDefault();
                          setCodeValues((previous) => ({
                            ...previous,
                            [key]: "",
                          }));

                          if (hasSavedCode) {
                            onSaveCode(employee.id, date, "");
                          }

                          for (const groupId of intervalGroupIds) {
                            if (!hasSavedCode || !recordGroupIds.has(groupId)) {
                              onDeleteInterval(groupId);
                            }
                          }
                        }}
												onBlur={(event) => {
													if (
														!event.currentTarget.contains(event.relatedTarget)
													) {
														setActiveCell((current) =>
															current === key ? null : current,
														);
													}
												}}
											>
												{!isActive ? (
  <div className="flex flex-col items-center gap-1">
    {intervals.length > 0 ? (
      <div className="relative flex flex-col">
        <button
          type="button"
          className="text-lg rounded-md bg-emerald-50 px-2.5 py-2 font-bold text-emerald-700 transition hover:bg-emerald-100"
          onClick={() => setActiveCell(key)}
        >
          {formatMinutesAsHours(totalsForDay.totalMinutes)}
        </button>

        <span className="text-[10px] font-medium text-slate-400">
          {t("attendanceTable.periodCount", { count: intervals.length })}
        </span>

        {canEditThisCell && (
          <button
            title={t("attendanceTable.addOvertime")}
            type="button"
            onClick={() => openNewInterval(employee.id, date)}
            className="absolute top-0 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-base text-white shadow-sm hover:bg-orange-500"
          >
            +
          </button>
        )}
      </div>
    ) : record?.value?.trim() || defaultCode ? (
      <button
        type="button"
        disabled={!canEditThisCell}
        onClick={() => {
          setCodeValues((previous) => ({
            ...previous,
            [key]: record?.value?.trim() || defaultCode || "",
          }));
          setActiveCell(key);
        }}
        className={`inline-flex h-12 min-w-12 items-center justify-center rounded-lg px-2 text-lg font-bold ${
          record?.value?.trim() === "F" || defaultCode === "F"
            ? "bg-red-100 text-red-700"
            : "bg-orange-100 text-orange-700"
        } disabled:cursor-default`}
      >
        {record?.value?.trim() || defaultCode}
      </button>
    ) : canEditThisCell ? (
      <div className="relative h-12 w-12">
        <input
                                      title={t("attendanceTable.timeEntryHint")}
                                      ref={(element) => {
    codeInputRefs.current[key] = element;
                                      }}
                                      
          type="text"
          value={codeValues[key] ?? ""}
          placeholder={t("attendanceTable.hourShort")}
          maxLength={2}
          className="h-12 w-12 rounded-lg border border-slate-200 bg-white text-center text-sm font-semibold uppercase text-slate-700 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-blue-100"
          onChange={(event) =>
            setCodeValues((previous) => ({
              ...previous,
              [key]: event.target.value.toUpperCase(),
            }))
          }
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              handleCellEntry(employee.id, date);
            }
          }}
          onBlur={() => {
            if (codeValues[key]?.trim()) {
              handleCellEntry(employee.id, date);
            }
          }}
        />

        <button
          title={t("attendanceTable.addOvertime")}
          type="button"
          onClick={() => openNewInterval(employee.id, date)}
          className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/50 text-base text-white shadow-sm hover:bg-orange-500"
        >
          +
        </button>
      </div>
    ) : (
      <span className="text-slate-800">—</span>
    )}
  </div>
) : (
													<div
  className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
  onClick={() => {
    setActiveCell(null);
    setEditingGroupId(null);
  }}
>
  <div
    role="dialog"
    aria-modal="true"
    aria-label={t("attendanceTable.editAttendance")}
    onClick={(event) => event.stopPropagation()}
    className="max-h-[85vh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-800 shadow-2xl"
  >
														<div className="flex items-center justify-between border-b border-slate-200 pb-3">
  <div>
    <h3 className="text-lg font-bold text-slate-800">
      {t("attendanceTable.editAttendance")}
    </h3>
    <p className="text-sm text-slate-500">
      {employee.name} — {date}
    </p>
  </div>

  <button
    type="button"
    onClick={() => {
      setActiveCell(null);
      setEditingGroupId(null);
    }}
    className="rounded-lg px-3 py-1 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
  >
    ×
  </button>
</div>

														{intervals.map((interval) => {
															const segment = getIntervalSegmentForDate(
																interval,
																date,
															);

															return (
																<div
																	key={interval.groupId}
																	className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-2 text-xmd text-slate-700 font-semibold"
																>
																	<span>
																		{formatSegmentTime(segment.startMinute)}

																		{" – "}

																		{formatSegmentTime(segment.endMinute)}
																	</span>

																	{canEditThisCell && (
																		<span className="flex gap-1">
																			<button
																				type="button"
																				className="font-semibold text-blue-600 transition hover:text-blue-800"
																				onClick={() =>
																					openEditInterval(interval)
																				}
																			>
																				{t("common.edit")}
																			</button>

																			<button
																				type="button"
																				className="font-semibold text-red-600 transition hover:text-red-800"
																				onClick={() =>
																					onDeleteInterval(interval.groupId)
																				}
																			>
																				{t("common.delete")}
																			</button>
																		</span>
																	)}
																</div>
															);
														})}

														<div className="rounded-lg border-t border-slate-100 pt-3 text-xs font-bold text-slate-600">
															R1: {formatMinutesAsHours(totalsForDay.r1Minutes)}
															{" | "}
															R2: {formatMinutesAsHours(totalsForDay.r2Minutes)}
															{" | "}
															R3: {formatMinutesAsHours(totalsForDay.r3Minutes)}
														</div>
{canEditThisCell && (
  <div className="space-y-2 border-t border-slate-200 pt-2">
    <label className="block text-xs font-semibold text-slate-700">
      {t("attendanceTable.attendanceCode")}
    </label>

    <div
      role="radiogroup"
      aria-label={t("attendanceTable.attendanceCode")}
      className="grid grid-cols-4 gap-2"
    >
      {["R", "F", "CA", "CR", "CF", "FO", "AA", "AI"].map((code) => {
        const selectedCode =
          (codeValues[key] ?? record?.value ?? "").toUpperCase();

        const isSelected = selectedCode === code;

        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() =>
              setCodeValues((previous) => ({
                ...previous,
                [key]: code,
              }))
            }
            className={`rounded-md border px-3 py-2 text-sm font-bold transition-colors ${
              isSelected
                ? "border-orange-500 bg-orange-500 text-white shadow-sm"
                : "border-slate-300 bg-white text-slate-700 hover:border-orange-400 hover:bg-orange-50"
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>

    <div className="flex gap-2">
  <button
    type="button"
    onClick={() => {
      onSaveCode(employee.id, date, "");

      setCodeValues((previous) => ({
        ...previous,
        [key]: "",
      }));

      setActiveCell(null);
      setEditingGroupId(null);
    }}
    className="flex-1 rounded-lg border border-red-300 bg-white py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
  >
    {t("attendanceTable.clearCode")}
  </button>

  <button
    type="button"
    onClick={() => handleCellEntry(employee.id, date)}
    className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
  >
    {t("attendanceTable.saveCode")}
  </button>
</div>
  </div>
)}
														{canEditThisCell && (
															<>
																<div className="flex gap-2">
																	<label className="flex-1 text-xs font-semibold text-green-500">
																		{t("attendanceTable.start")}
																		<input
																			type="time"
																			value={startTime}
																			onChange={(event) =>
																				setStartTime(event.target.value)
																			}
																			className="mt-1 w-full rounded-lg border border-green-500 p-2 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-green-700"
																		/>
																	</label>

																	<label className="flex-1 text-xs font-semibold text-red-500">
																		{t("attendanceTable.end")}
																		<input
																			type="time"
																			value={endTime}
																			onChange={(event) =>
																				setEndTime(event.target.value)
																			}
																			className="mt-1 w-full rounded-lg border border-red-500 p-2 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 text-red-500"
																		/>
																	</label>
																</div>

																<div className="flex gap-2">
																	<button
																		type="button"
																		onClick={() =>
																			saveIntervalDraft(
																				employee.id,

																				editingGroupId
																					? (logicalIntervals.find(
																							(item) =>
																								item.groupId === editingGroupId,
																						)?.date ?? date)
																					: date,
																			)
																		}
																		className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
																	>
																		{editingGroupId
																			? t("attendanceTable.update")
																			: t("attendanceTable.addInterval")}
																	</button>

																	<button
																		type="button"
																		onClick={() => {
																			setEditingGroupId(null);

																			setActiveCell(null);
																		}}
																		className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50"
																	>
																		{t("attendanceTable.cancel")}
																	</button>
																</div>
															</>
														)}
  </div>
</div>
)}
											</td>
										);

                  })}

                </tr>

              );

            })}

          </tbody>

        </table>

      </div>

    </section>

  );

}



export default AttendanceTable;
