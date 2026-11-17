import { expect, test } from "playwright/test";
import {
  compareIsoDates,
  distributePastedDate,
  formatDisplay,
  isCompleteSegments,
  isValidIsoDate,
  isoToSegments,
  segmentsToIso,
} from "./dateInput";

test("converts ISO dates to and from display segments", () => {
  const segments = isoToSegments("2026-11-17");

  expect(segments).toEqual({ day: "17", month: "11", year: "2026" });
  expect(segmentsToIso(segments)).toBe("2026-11-17");
  expect(formatDisplay("2026-11-17")).toBe("17/11/2026");
});

test("returns empty segments for invalid or partial ISO input", () => {
  expect(isoToSegments("17/11/2026")).toEqual({
    day: "",
    month: "",
    year: "",
  });
  expect(isoToSegments("2026-11")).toEqual({ day: "", month: "", year: "" });
});

test("partial segments stay neutral and never produce an ISO date", () => {
  expect(isCompleteSegments({ day: "", month: "11", year: "2026" })).toBe(
    false,
  );
  expect(segmentsToIso({ day: "", month: "11", year: "2026" })).toBe("");
  expect(segmentsToIso({ day: "17", month: "", year: "2026" })).toBe("");
  expect(segmentsToIso({ day: "17", month: "11", year: "" })).toBe("");
});

test("rejects calendar-invalid dates including leap year rules", () => {
  expect(isValidIsoDate("2026-02-29")).toBe(false);
  expect(isValidIsoDate("2024-02-29")).toBe(true);
  expect(isValidIsoDate("2026-04-31")).toBe(false);
  expect(isValidIsoDate("2026-13-01")).toBe(false);
  expect(isValidIsoDate("2026-00-10")).toBe(false);
  expect(isValidIsoDate("0000-01-01")).toBe(false);
});

test("a complete but invalid segment set produces no ISO date", () => {
  expect(segmentsToIso({ day: "29", month: "02", year: "2026" })).toBe("");
});

test("distributes pasted dates across segments", () => {
  expect(distributePastedDate("17/11/2026")).toEqual({
    day: "17",
    month: "11",
    year: "2026",
  });
  expect(distributePastedDate("7-2-26")).toEqual({
    day: "07",
    month: "02",
    year: "2026",
  });
  expect(distributePastedDate("17112026")).toEqual({
    day: "17",
    month: "11",
    year: "2026",
  });
  expect(distributePastedDate("hello")).toEqual({
    day: "",
    month: "",
    year: "",
  });
});

test("compares valid ISO dates for due-before-issue validation", () => {
  expect(compareIsoDates("2026-11-01", "2026-11-14")).toBe(-1);
  expect(compareIsoDates("2026-11-14", "2026-11-01")).toBe(1);
  expect(compareIsoDates("2026-11-01", "2026-11-01")).toBe(0);
  expect(compareIsoDates("", "2026-11-01")).toBe(0);
});
