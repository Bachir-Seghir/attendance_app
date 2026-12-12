import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  getPublicHolidaysForYear,
  savePublicHolidays,
  type PublicHoliday,
} from "../services/api";
import { getPublicHolidayNameTranslationKey } from "../utils/publicHolidayTranslation";

interface ManagePublicHolidaysProps {
  year: number;
  onHolidaysSaved: () => void;
}

type HolidayDraft = Pick<PublicHoliday, "date" | "name" | "type"> & {
  isNameEdited: boolean;
};

export default function ManagePublicHolidays({
  year,
  onHolidaysSaved,
}: ManagePublicHolidaysProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [holidays, setHolidays] = useState<HolidayDraft[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    getPublicHolidaysForYear(year)
      .then((data) => {
        if (!cancelled) {
          setHolidays(
            data.map(({ date, name, type }) => ({
              date,
              name,
              type,
              isNameEdited: false,
            }))
          );
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : t("managePublicHolidays.loadError")
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, t, year]);

  const updateHoliday = <K extends keyof HolidayDraft>(
    index: number,
    field: K,
    value: HolidayDraft[K]
  ) => {
    setHolidays((current) =>
      current.map((holiday, holidayIndex) =>
        holidayIndex === index
          ? { ...holiday, [field]: value }
          : holiday
      )
    );
  };

  const addHoliday = () => {
    const firstUnusedDate = new Date(Date.UTC(year, 0, 1));
    while (
      holidays.some(
        (holiday) =>
          holiday.date === firstUnusedDate.toISOString().slice(0, 10)
      ) &&
      firstUnusedDate.getUTCFullYear() === year
    ) {
      firstUnusedDate.setUTCDate(firstUnusedDate.getUTCDate() + 1);
    }

    setHolidays((current) => [
      ...current,
      {
        date:
          firstUnusedDate.getUTCFullYear() === year
            ? firstUnusedDate.toISOString().slice(0, 10)
            : `${year}-01-01`,
        name: "",
        type: "NATIONAL",
        isNameEdited: true,
      },
    ]);
  };

  const handleSave = async () => {
    const dates = new Set<string>();
    for (const holiday of holidays) {
      if (
        !holiday.name.trim() ||
        !new RegExp(`^${year}-\\d{2}-\\d{2}$`).test(holiday.date) ||
        dates.has(holiday.date)
      ) {
        setError(t("managePublicHolidays.invalidInput"));
        return;
      }

      const parsed = new Date(`${holiday.date}T00:00:00.000Z`);
      if (
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== holiday.date
      ) {
        setError(t("managePublicHolidays.invalidInput"));
        return;
      }
      dates.add(holiday.date);
    }

    setIsSaving(true);
    setError("");
    setSuccess("");

    try {
      const saved = await savePublicHolidays(
        year,
        holidays.map(({ date, name, type }) => ({ date, name, type }))
      );
      setHolidays(
        saved.map(({ date, name, type }) => ({
          date,
          name,
          type,
          isNameEdited: false,
        }))
      );
      onHolidaysSaved();
      setSuccess(t("managePublicHolidays.saved"));
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : t("managePublicHolidays.saveError")
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setIsLoading(true);
          setError("");
          setSuccess("");
          setIsOpen(true);
        }}
        className="px-4 py-2 hover:cursor-pointer bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors"
      >
        {t("managePublicHolidays.button")}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 mt-[90px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="public-holidays-title"
            className="max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
              <div>
                <h2
                  id="public-holidays-title"
                  className="text-xl font-semibold text-slate-900"
                >
                  {t("managePublicHolidays.title", { year })}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {t("managePublicHolidays.description")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={t("managePublicHolidays.close")}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <span aria-hidden="true">×</span>
              </button>
            </header>

            <div className="max-h-[calc(90vh-150px)] space-y-4 overflow-y-auto px-6 py-5">
              <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {t("managePublicHolidays.religiousNote")}
              </p>

              {error && (
                <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}
              {success && (
                <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  {success}
                </p>
              )}

              {isLoading ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  {t("managePublicHolidays.loading")}
                </p>
              ) : holidays.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  {t("managePublicHolidays.empty")}
                </p>
              ) : (
                <div className="space-y-3">
                  {holidays.map((holiday, index) => {
                    const translationKey =
                      getPublicHolidayNameTranslationKey(holiday.name);
                    const displayName =
                      !holiday.isNameEdited && translationKey
                        ? t(translationKey)
                        : holiday.name;

                    return (
                      <div
                        key={`${holiday.date}-${index}`}
                        className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(150px,0.8fr)_minmax(180px,1.4fr)_minmax(140px,0.8fr)_auto] sm:items-end"
                      >
                      <label className="block text-xs font-medium text-slate-600">
                        {t("managePublicHolidays.date")}
                        <input
                          type="date"
                          value={holiday.date}
                          onChange={(event) =>
                            updateHoliday(index, "date", event.target.value)
                          }
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                        />
                      </label>
                      <label className="block text-xs font-medium text-slate-600">
                        {t("managePublicHolidays.name")}
                        <input
                          type="text"
                          maxLength={120}
                          value={displayName}
                          onChange={(event) =>
                            setHolidays((current) =>
                              current.map((item, holidayIndex) =>
                                holidayIndex === index
                                  ? {
                                      ...item,
                                      name: event.target.value,
                                      isNameEdited: true,
                                    }
                                  : item
                              )
                            )
                          }
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                        />
                      </label>
                      <label className="block text-xs font-medium text-slate-600">
                        {t("managePublicHolidays.type")}
                        <select
                          value={holiday.type}
                          onChange={(event) =>
                            updateHoliday(
                              index,
                              "type",
                              event.target.value === "RELIGIOUS"
                                ? "RELIGIOUS"
                                : "NATIONAL"
                            )
                          }
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                        >
                          <option value="NATIONAL">
                            {t("managePublicHolidays.national")}
                          </option>
                          <option value="RELIGIOUS">
                            {t("managePublicHolidays.religious")}
                          </option>
                        </select>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setHolidays((current) =>
                            current.filter(
                              (_, holidayIndex) => holidayIndex !== index
                            )
                          )
                        }
                        aria-label={t("managePublicHolidays.remove")}
                        className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
                      >
                        {t("managePublicHolidays.remove")}
                      </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={addHoliday}
                disabled={isLoading || isSaving}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                + {t("managePublicHolidays.add")}
              </button>
            </div>

            <footer className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isLoading || isSaving}
                className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving
                  ? t("managePublicHolidays.saving")
                  : t("common.save")}
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
