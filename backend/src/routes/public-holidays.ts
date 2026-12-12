import {
  Prisma,
  PublicHolidayType,
  Role,
} from "../generated/prisma/client.js";
import express from "express";
import prisma from "../lib/prisma.js";
import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/auth.js";
import {
  fetchAlgerianPublicHolidays,
  publicHolidaySyncSource,
  type PublicHolidayCandidate,
} from "../utils/public-holiday-provider.js";
import { reconcileCRForAttendanceDates } from "../utils/cr-ledger.js";

const router = express.Router();

function parseYear(value: unknown): number | null {
  const year = Number(value);
  return Number.isInteger(year) && year >= 1900 && year <= 2200
    ? year
    : null;
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? date
    : null;
}

function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function ensureYearSynced(year: number): Promise<void> {
  const syncStatus = await prisma.publicHolidaySync.findUnique({
    where: { year },
  });
  if (syncStatus?.source === publicHolidaySyncSource) {
    return;
  }

  const candidates = await fetchAlgerianPublicHolidays(year);
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const nextYearStart = new Date(Date.UTC(year + 1, 0, 1));
  const confirmedHolidays = await prisma.publicHoliday.findMany({
    where: {
      date: { gte: yearStart, lt: nextYearStart },
      isConfirmed: true,
    },
    select: { date: true },
  });
  const confirmedDates = new Set(
    confirmedHolidays.map((holiday) => toDateKey(holiday.date))
  );

  try {
    await prisma.$transaction([
      prisma.publicHoliday.createMany({
        data: candidates
          .filter((candidate) => !confirmedDates.has(candidate.date))
          .map((candidate) => ({
            date: new Date(`${candidate.date}T00:00:00.000Z`),
            name: candidate.name,
            type: candidate.type,
            source: candidate.source,
          })),
        skipDuplicates: true,
      }),
      prisma.publicHolidaySync.upsert({
        where: { year },
        update: { source: publicHolidaySyncSource },
        create: { year, source: publicHolidaySyncSource },
      }),
    ]);

    const candidateDates = candidates.map(
      (candidate) => new Date(`${candidate.date}T00:00:00.000Z`),
    );
    const affectedAttendance = await prisma.attendance.findMany({
      where: { date: { in: candidateDates } },
      select: { employeeId: true, date: true },
    });
    const datesByEmployee = new Map<number, Date[]>();

    for (const attendance of affectedAttendance) {
      const dates = datesByEmployee.get(attendance.employeeId) ?? [];
      dates.push(attendance.date);
      datesByEmployee.set(attendance.employeeId, dates);
    }

    try {
      for (const [employeeId, dates] of datesByEmployee) {
        await prisma.$transaction((tx) =>
          reconcileCRForAttendanceDates(tx, employeeId, dates),
        );
      }
    } catch (error) {
      await prisma.publicHolidaySync.deleteMany({ where: { year } });
      throw error;
    }
  } catch (error) {
    const syncExists = await prisma.publicHolidaySync.findUnique({
      where: { year },
    });
    if (
      !syncExists ||
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== "P2002"
    ) {
      throw error;
    }
  }
}

router.get("/", authenticateToken, async (req, res) => {
  try {
    const year = req.query.year;
    const startDateValue = req.query.startDate;
    const endDateValue = req.query.endDate;
    let startDate: Date;
    let endDate: Date;

    if (year !== undefined) {
      const parsedYear = parseYear(year);
      if (parsedYear === null) {
        return res.status(400).json({
          status: "error",
          message: "A valid year between 1900 and 2200 is required.",
        });
      }

      startDate = new Date(Date.UTC(parsedYear, 0, 1));
      endDate = new Date(Date.UTC(parsedYear + 1, 0, 1));
      await ensureYearSynced(parsedYear);

      const holidays = await prisma.publicHoliday.findMany({
        where: { date: { gte: startDate, lt: endDate } },
        orderBy: { date: "asc" },
      });

      return res.json({
        status: "success",
        data: holidays.map((holiday) => ({
          ...holiday,
          date: toDateKey(holiday.date),
        })),
      });
    }

    const parsedStartDate = parseDate(startDateValue);
    const parsedEndDate = parseDate(endDateValue);
    if (!parsedStartDate || !parsedEndDate) {
      return res.status(400).json({
        status: "error",
        message: "Valid startDate and endDate are required (YYYY-MM-DD).",
      });
    }
    startDate = parsedStartDate;
    endDate = parsedEndDate;
    if (startDate > endDate) {
      return res.status(400).json({
        status: "error",
        message: "startDate must be before or equal to endDate.",
      });
    }

    const rangeDays =
      (endDate.getTime() - startDate.getTime()) / 86_400_000;
    if (rangeDays > 62) {
      return res.status(400).json({
        status: "error",
        message: "The public holiday range cannot exceed 63 days.",
      });
    }

    const years = new Set([startDate.getUTCFullYear(), endDate.getUTCFullYear()]);
    for (const rangeYear of years) {
      await ensureYearSynced(rangeYear);
    }

    const holidays = await prisma.publicHoliday.findMany({
      where: { date: { gte: startDate, lte: endDate } },
      orderBy: { date: "asc" },
    });

    return res.json({
      status: "success",
      data: holidays.map((holiday) => ({
        ...holiday,
        date: toDateKey(holiday.date),
      })),
    });
  } catch (error) {
    console.error("Failed to retrieve public holidays:", error);
    return res.status(502).json({
      status: "error",
      message: "Failed to retrieve public holidays.",
    });
  }
});

router.put(
  "/:year",
  authenticateToken,
  authorizeRoles(Role.SUPER_ADMIN, Role.MANAGER),
  async (req, res) => {
    try {
      const year = parseYear(req.params.year);
      const holidays: unknown = req.body?.holidays;

      if (year === null || !Array.isArray(holidays)) {
        return res.status(400).json({
          status: "error",
          message: "A valid year and holiday list are required.",
        });
      }
      if (holidays.length > 366) {
        return res.status(400).json({
          status: "error",
          message: "Invalid public holiday data.",
        });
      }

      const normalized: PublicHolidayCandidate[] = [];
      const seenDates = new Set<string>();

      for (const holiday of holidays) {
        if (!holiday || typeof holiday !== "object" || Array.isArray(holiday)) {
          return res.status(400).json({
            status: "error",
            message: "Invalid public holiday data.",
          });
        }

        const holidayInput = holiday as {
          date?: unknown;
          name?: unknown;
          type?: unknown;
        };
        const date = parseDate(holidayInput.date);
        const name =
          typeof holidayInput.name === "string"
            ? holidayInput.name.trim()
            : "";
        const type = holidayInput.type;

        if (
          !date ||
          date.getUTCFullYear() !== year ||
          !name ||
          name.length > 120 ||
          (type !== PublicHolidayType.NATIONAL &&
            type !== PublicHolidayType.RELIGIOUS)
        ) {
          return res.status(400).json({
            status: "error",
            message: "Invalid public holiday data.",
          });
        }

        const dateKey = toDateKey(date);
        if (seenDates.has(dateKey)) {
          return res.status(400).json({
            status: "error",
            message: "Public holiday dates must be unique.",
          });
        }
        seenDates.add(dateKey);
        normalized.push({
          date: dateKey,
          name,
          type,
          source: "MANUAL",
        });
      }

      const yearStart = new Date(Date.UTC(year, 0, 1));
      const nextYearStart = new Date(Date.UTC(year + 1, 0, 1));
      const saved = await prisma.$transaction(async (tx) => {
        const existingHolidays = await tx.publicHoliday.findMany({
          where: { date: { gte: yearStart, lt: nextYearStart } },
          select: { date: true },
        });
        const oldHolidayDates = new Set(
          existingHolidays.map((holiday) => toDateKey(holiday.date)),
        );
        const retainedDates = normalized.map(
          (holiday) => new Date(`${holiday.date}T00:00:00.000Z`)
        );
        await tx.publicHoliday.deleteMany({
          where: {
            date: {
              gte: yearStart,
              lt: nextYearStart,
              ...(retainedDates.length > 0 ? { notIn: retainedDates } : {}),
            },
          },
        });

        for (const holiday of normalized) {
          const date = new Date(`${holiday.date}T00:00:00.000Z`);
          await tx.publicHoliday.upsert({
            where: { date },
            update: {
              name: holiday.name,
              type: holiday.type,
              source: holiday.source,
              isConfirmed: true,
            },
            create: {
              date,
              name: holiday.name,
              type: holiday.type,
              source: holiday.source,
              isConfirmed: true,
            },
          });
        }

        await tx.publicHolidaySync.upsert({
          where: { year },
          update: { source: publicHolidaySyncSource },
          create: { year, source: publicHolidaySyncSource },
        });

        const updatedHolidays = await tx.publicHoliday.findMany({
          where: { date: { gte: yearStart, lt: nextYearStart } },
          orderBy: { date: "asc" },
        });
        const newHolidayDates = new Set(
          updatedHolidays.map((holiday) => toDateKey(holiday.date)),
        );
        const changedHolidayDates = [
          ...new Set([...oldHolidayDates, ...newHolidayDates]),
        ]
          .filter(
            (date) =>
              oldHolidayDates.has(date) !== newHolidayDates.has(date),
          )
          .map((date) => new Date(`${date}T00:00:00.000Z`));

        if (changedHolidayDates.length > 0) {
          const affectedAttendance = await tx.attendance.findMany({
            where: { date: { in: changedHolidayDates } },
            select: { employeeId: true, date: true },
          });
          const datesByEmployee = new Map<number, Date[]>();

          for (const attendance of affectedAttendance) {
            const dates = datesByEmployee.get(attendance.employeeId) ?? [];
            dates.push(attendance.date);
            datesByEmployee.set(attendance.employeeId, dates);
          }

          for (const [employeeId, dates] of datesByEmployee) {
            await reconcileCRForAttendanceDates(tx, employeeId, dates);
          }
        }

        return updatedHolidays;
      });

      const attendanceForYear = await prisma.attendance.findMany({
        where: { date: { gte: yearStart, lt: nextYearStart } },
        select: { employeeId: true, date: true },
      });
      const attendanceDatesByEmployee = new Map<number, Date[]>();

      for (const attendance of attendanceForYear) {
        const dates =
          attendanceDatesByEmployee.get(attendance.employeeId) ?? [];
        dates.push(attendance.date);
        attendanceDatesByEmployee.set(attendance.employeeId, dates);
      }

      for (const [employeeId, dates] of attendanceDatesByEmployee) {
        await prisma.$transaction((tx) =>
          reconcileCRForAttendanceDates(tx, employeeId, dates),
        );
      }

      return res.json({
        status: "success",
        data: saved.map((holiday) => ({
          ...holiday,
          date: toDateKey(holiday.date),
        })),
      });
    } catch (error) {
      console.error("Failed to save public holidays:", error);
      return res.status(500).json({
        status: "error",
        message: "Failed to save public holidays.",
      });
    }
  }
);

export default router;
