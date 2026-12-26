import { expect, test } from "playwright/test";
import { allowsAnalytics, fragmentLinkUrl, readLinkParams } from "./link-token";

const at = (href: string) => new URL(href, "https://www.example.com");

test("analytics never runs where a link token can be in the address", () => {
  for (const href of [
    "/reset-password",
    "/reset-password/",
    "/reset-password#token=abc",
    "/verify-email?token=abc",
    "/login#token=abc",
    "/login?next=%2Faccept-invitation%3Ftoken%3Dabc",
    "/login?next=%252Faccept-invitation%253Ftoken%253Dabc",
  ]) {
    expect(allowsAnalytics(at(href)), href).toBe(false);
  }
});

test("analytics still runs on ordinary pages", () => {
  for (const href of ["/", "/login?passwordReset=1", "/signup?email=a%40example.com", "/templates", "/create"]) {
    expect(allowsAnalytics(at(href)), href).toBe(true);
  }
});

test("reads the token from the new and the older link form", () => {
  expect(readLinkParams(at("/reset-password#token=a_b-c")).get("token")).toBe("a_b-c");
  expect(readLinkParams(at("/reset-password?token=a_b-c")).get("token")).toBe("a_b-c");
  expect(readLinkParams(at("/verify-email?email=a%40example.com")).get("email")).toBe("a@example.com");
  expect(readLinkParams(at("/reset-password")).get("token")).toBeNull();
});

test("moves an older link's token out of the query string", () => {
  expect(fragmentLinkUrl("https://www.example.com/reset-password?token=abc")).toBe(
    "https://www.example.com/reset-password#token=abc",
  );
  expect(fragmentLinkUrl("https://www.example.com/reset-password")).toBeNull();
  expect(fragmentLinkUrl("https://www.example.com/login?token=abc")).toBeNull();
});
