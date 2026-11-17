export interface DateSegments {
  day: string;
  month: string;
  year: string;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isoToSegments(value: string): DateSegments {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return { day: "", month: "", year: "" };
  }

  return { day: match[3], month: match[2], year: match[1] };
}

export function isCompleteSegments(segments: DateSegments): boolean {
  return (
    segments.day.length === 2 &&
    segments.month.length === 2 &&
    segments.year.length === 4
  );
}

export function isValidCalendarDate(
  year: number,
  month: number,
  day: number,
): boolean {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }

  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function segmentsToIso(segments: DateSegments): string {
  if (!isCompleteSegments(segments)) {
    return "";
  }

  const year = Number(segments.year);
  const month = Number(segments.month);
  const day = Number(segments.day);

  if (!isValidCalendarDate(year, month, day)) {
    return "";
  }

  return `${segments.year}-${segments.month}-${segments.day}`;
}

export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  return isValidCalendarDate(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  );
}

export function compareIsoDates(left: string, right: string): number {
  if (!isValidIsoDate(left) || !isValidIsoDate(right)) {
    return 0;
  }

  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

export function formatDisplay(value: string): string {
  const segments = isoToSegments(value);
  if (!isCompleteSegments(segments)) {
    return "";
  }

  return `${segments.day}/${segments.month}/${segments.year}`;
}

export function distributePastedDate(value: string): DateSegments {
  const text = value.trim();
  const separated = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(text);

  if (separated) {
    const year =
      separated[3].length === 2 ? `20${separated[3]}` : separated[3];

    return {
      day: separated[1].padStart(2, "0"),
      month: separated[2].padStart(2, "0"),
      year,
    };
  }

  const digits = text.replace(/\D/g, "");
  if (digits.length === 8) {
    return {
      day: digits.slice(0, 2),
      month: digits.slice(2, 4),
      year: digits.slice(4),
    };
  }

  return { day: "", month: "", year: "" };
}
