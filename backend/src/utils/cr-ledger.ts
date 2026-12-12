import {
  CRReason,
  Prisma,
} from "../generated/prisma/client.js";

type TransactionClient = Prisma.TransactionClient;

export function calculateCRContribution(
  value: string,
  intervals: { startMinute: number; endMinute: number }[],
  date: Date,
  isPublicHoliday: boolean,
): { amount: number; reason: CRReason } | null {
  if (value.trim().toUpperCase() === "CR") {
    return { amount: -1, reason: CRReason.RECOVERY_LEAVE };
  }

  let workedMinutes = 0;
  let r3Minutes = 0;

  for (const interval of intervals) {
    if (interval.endMinute <= interval.startMinute) continue;

    workedMinutes += interval.endMinute - interval.startMinute;
    r3Minutes += Math.max(
      0,
      Math.min(interval.endMinute, 240) - Math.max(interval.startMinute, 0),
    );
    r3Minutes += Math.max(
      0,
      Math.min(interval.endMinute, 1440) -
        Math.max(interval.startMinute, 1260),
    );
  }

  if (workedMinutes === 0) return null;

  if (isPublicHoliday) {
    return { amount: 1, reason: CRReason.PUBLIC_HOLIDAY };
  }

  if (date.getUTCDay() === 5) {
    return { amount: 1, reason: CRReason.FRIDAY_WORK };
  }

  return r3Minutes > 0
    ? { amount: 1, reason: CRReason.NIGHT_SHIFT }
    : null;
}

export function calculateCRContributionsForRecords(
  records: {
    id: number;
    value: string;
    date: Date;
    intervals: {
      groupId: string;
      startMinute: number;
      endMinute: number;
    }[];
  }[],
  holidayDates: Set<string>,
): Map<number, { amount: number; reason: CRReason }> {
  const contributions = new Map<
    number,
    { amount: number; reason: CRReason }
  >();
  const intervalsByGroup = new Map<
    string,
    {
      record: (typeof records)[number];
      interval: (typeof records)[number]["intervals"][number];
    }[]
  >();

  for (const record of records) {
    if (record.value.trim().toUpperCase() === "CR") {
      contributions.set(record.id, {
        amount: -1,
        reason: CRReason.RECOVERY_LEAVE,
      });
      continue;
    }

    for (const interval of record.intervals) {
      const group = intervalsByGroup.get(interval.groupId) ?? [];
      group.push({ record, interval });
      intervalsByGroup.set(interval.groupId, group);
    }
  }

  const reasonPriority: Record<CRReason, number> = {
    [CRReason.RECOVERY_LEAVE]: 0,
    [CRReason.NIGHT_SHIFT]: 1,
    [CRReason.FRIDAY_WORK]: 2,
    [CRReason.PUBLIC_HOLIDAY]: 3,
  };

  for (const group of intervalsByGroup.values()) {
    const qualifyingSegments = group.flatMap(({ record, interval }) => {
      const dateKey = record.date.toISOString().slice(0, 10);
      const contribution = calculateCRContribution(
        "",
        [interval],
        record.date,
        holidayDates.has(dateKey),
      );
      return contribution ? [{ record, contribution }] : [];
    });

    qualifyingSegments.sort(
      (a, b) =>
        reasonPriority[b.contribution.reason] -
          reasonPriority[a.contribution.reason] ||
        a.record.date.getTime() - b.record.date.getTime(),
    );

    const selected = qualifyingSegments[0];
    if (!selected) continue;

    const existing = contributions.get(selected.record.id);
    if (!existing || existing.amount === 0) {
      contributions.set(selected.record.id, selected.contribution);
    } else if (
      existing.amount > 0 &&
      reasonPriority[selected.contribution.reason] >
        reasonPriority[existing.reason]
    ) {
      contributions.set(selected.record.id, selected.contribution);
    }
  }

  return contributions;
}

export async function reconcileCRForAttendanceDates(
  tx: TransactionClient,
  employeeId: number,
  dates: Date[],
): Promise<void> {
  const uniqueDates = [
    ...new Map(
      dates.map((date) => [
        date.toISOString().slice(0, 10),
        new Date(`${date.toISOString().slice(0, 10)}T00:00:00.000Z`),
      ]),
    ).values(),
  ];

  if (uniqueDates.length === 0) return;

  const reconciliationDates = new Map<string, Date>();
  for (const date of uniqueDates) {
    for (const offset of [-1, 0, 1]) {
      const relatedDate = new Date(date);
      relatedDate.setUTCDate(relatedDate.getUTCDate() + offset);
      reconciliationDates.set(
        relatedDate.toISOString().slice(0, 10),
        relatedDate,
      );
    }
  }
  const datesToReconcile = [...reconciliationDates.values()];

  const [records, holidays] = await Promise.all([
    tx.attendance.findMany({
      where: { employeeId, date: { in: datesToReconcile } },
      include: { intervals: true },
    }),
    tx.publicHoliday.findMany({
      where: { date: { in: datesToReconcile } },
      select: { date: true },
    }),
  ]);
  const holidayDates = new Set(
    holidays.map((holiday) => holiday.date.toISOString().slice(0, 10)),
  );

  const contributions = calculateCRContributionsForRecords(
    records,
    holidayDates,
  );

  for (const record of records) {
    const contribution = contributions.get(record.id);

    if (!contribution) {
      await tx.cRTransaction.deleteMany({
        where: { attendanceId: record.id },
      });
      continue;
    }

    await tx.cRTransaction.upsert({
      where: { attendanceId: record.id },
      update: {
        employeeId,
        date: record.date,
        amount: contribution.amount,
        reason: contribution.reason,
      },
      create: {
        employeeId,
        attendanceId: record.id,
        date: record.date,
        amount: contribution.amount,
        reason: contribution.reason,
      },
    });
  }
}

export async function hasCRBalanceForLeave(
  tx: TransactionClient,
  employeeId: number,
  date: Date,
): Promise<boolean> {
  const [balance, record] = await Promise.all([
    tx.cRTransaction.aggregate({
      where: { employeeId },
      _sum: { amount: true },
    }),
    tx.attendance.findUnique({
      where: {
        employeeId_date: { employeeId, date },
      },
      include: {
        intervals: true,
        crTransactions: true,
      },
    }),
  ]);

  if (record?.intervals.length) return false;

  const currentRecordContribution = record?.crTransactions[0]?.amount ?? 0;
  const availableBalance =
    (balance._sum.amount ?? 0) - currentRecordContribution;

  return availableBalance > 0;
}
