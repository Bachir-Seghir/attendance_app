const holidayNameKeys: Record<string, string> = {
  "new years day": "publicHolidayNames.newYear",
  "jour de lan": "publicHolidayNames.newYear",
  "amazigh new year": "publicHolidayNames.amazighNewYear",
  yennayer: "publicHolidayNames.amazighNewYear",
  "labour day": "publicHolidayNames.labourDay",
  "labor day": "publicHolidayNames.labourDay",
  "fete du travail": "publicHolidayNames.labourDay",
  "independence day": "publicHolidayNames.independenceDay",
  "fete de lindependance": "publicHolidayNames.independenceDay",
  "revolution day": "publicHolidayNames.revolutionDay",
  "islamic new year": "publicHolidayNames.islamicNewYear",
  "nouvel an heg irien": "publicHolidayNames.islamicNewYear",
  ashura: "publicHolidayNames.ashura",
  achoura: "publicHolidayNames.ashura",
  mawlid: "publicHolidayNames.mawlid",
  mouloud: "publicHolidayNames.mawlid",
  "mawlid ennabaoui": "publicHolidayNames.mawlid",
  "eid al fitr": "publicHolidayNames.eidAlFitr",
  "eid el fitr": "publicHolidayNames.eidAlFitr",
  "aid el fitr": "publicHolidayNames.eidAlFitr",
  "aid el fitre": "publicHolidayNames.eidAlFitr",
  "eid al adha": "publicHolidayNames.eidAlAdha",
  "eid el adha": "publicHolidayNames.eidAlAdha",
  "aid el adha": "publicHolidayNames.eidAlAdha",
};

function normalizeHolidayName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function getPublicHolidayNameTranslationKey(
  name: string
): string | undefined {
  return holidayNameKeys[normalizeHolidayName(name)];
}
