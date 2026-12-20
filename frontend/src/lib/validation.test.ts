import { describe, expect, it } from "vitest";
import {
  QUESTION_MAX,
  QUESTION_MIN,
  validateQuestion,
} from "@/lib/validation";

describe("validateQuestion", () => {
  it("rejects empty and whitespace-only questions", () => {
    expect(validateQuestion("")).toBe("Enter a research question to begin.");
    expect(validateQuestion("    \n\t ")).toBe("Enter a research question to begin.");
  });

  it("enforces the 5 character minimum after trimming", () => {
    expect(validateQuestion("abcd")).toContain("at least 5 characters");
    expect(validateQuestion("  abcd  ")).toContain("at least 5 characters");
    expect(validateQuestion("abcde")).toBeNull();
    expect(validateQuestion("  abcde  ")).toBeNull();
  });

  it("enforces the 500 character maximum after trimming", () => {
    expect(QUESTION_MIN).toBe(5);
    expect(QUESTION_MAX).toBe(500);
    expect(validateQuestion("a".repeat(500))).toBeNull();
    expect(validateQuestion(`  ${"a".repeat(500)}  `)).toBeNull();
    expect(validateQuestion("a".repeat(501))).toContain("500 characters or fewer");
  });
});
