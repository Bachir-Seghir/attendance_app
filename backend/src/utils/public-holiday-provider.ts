import type { PublicHolidayType } from "../generated/prisma/client.js";

export interface PublicHolidayCandidate {
  date: string;
  name: string;
  type: PublicHolidayType;
  source: string;
}

interface NagerHoliday {
  date: string;
  localName?: string;
  name?: string;
}

const HOLIDAY_SOURCE = "Nager.Date + Umm al-Qura estimate (3-day Eid)";

function isValidDateInYear(date: unknown, year: number): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date &&
    parsedDate.getUTCFullYear() === year
  );
}

function isReligiousHolidayName(name: string): boolean {
  return /\b(eid|a[iï]d|ashura|muharram|mawlid|mouloud)\b/i.test(name);
}

function getEstimatedReligiousHolidays(year: number): PublicHolidayCandidate[] {
  const formatter = new Intl.DateTimeFormat(
    "en-u-ca-islamic-umalqura-nu-latn",
    {
      day: "numeric",
      month: "numeric",
      timeZone: "UTC",
    }
  );
  const holidayNames = new Map<string, string>([
    ["1-1", "Islamic New Year"],
    ["1-10", "Ashura"],
    ["3-12", "Mawlid"],
    ["10-1", "Eid al-Fitr"],
    ["10-2", "Eid al-Fitr"],
    ["10-3", "Eid al-Fitr"],
    ["12-10", "Eid al-Adha"],
    ["12-11", "Eid al-Adha"],
    ["12-12", "Eid al-Adha"],
  ]);
  const holidays: PublicHolidayCandidate[] = [];

  for (
    let date = new Date(Date.UTC(year, 0, 1));
    date.getUTCFullYear() === year;
    date.setUTCDate(date.getUTCDate() + 1)
  ) {
    const parts = formatter.formatToParts(date);
    const month = Number(parts.find((part) => part.type === "month")?.value);
    const day = Number(parts.find((part) => part.type === "day")?.value);
    const name = holidayNames.get(`${month}-${day}`);

    if (name) {
      holidays.push({
        date: date.toISOString().slice(0, 10),
        name,
        type: "RELIGIOUS",
        source: "Umm al-Qura estimate",
      });
    }
  }

  return holidays;
}

export async function fetchAlgerianPublicHolidays(
  year: number
): Promise<PublicHolidayCandidate[]> {
  const response = await fetch(
    `https://date.nager.at/api/v3/PublicHolidays/${year}/DZ`,
    {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    }
  );

  if (!response.ok) {
    throw new Error(`Nager.Date returned HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error("Nager.Date returned an invalid holiday list");
  }

  const holidaysByDate = new Map<string, PublicHolidayCandidate>();

  for (const value of payload as NagerHoliday[]) {
    const name =
      typeof value?.localName === "string" && value.localName.trim()
        ? value.localName.trim()
        : typeof value?.name === "string"
          ? value.name.trim()
          : "";

    if (!isValidDateInYear(value?.date, year) || !name) {
      throw new Error("Nager.Date returned an invalid holiday entry");
    }

    holidaysByDate.set(value.date, {
      date: value.date,
      name,
      type: isReligiousHolidayName(name) ? "RELIGIOUS" : "NATIONAL",
      source: "Nager.Date",
    });
  }

  for (const holiday of getEstimatedReligiousHolidays(year)) {
    if (!holidaysByDate.has(holiday.date)) {
      holidaysByDate.set(holiday.date, holiday);
    }
  }

  return Array.from(holidaysByDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}

export const publicHolidaySyncSource = HOLIDAY_SOURCE;
