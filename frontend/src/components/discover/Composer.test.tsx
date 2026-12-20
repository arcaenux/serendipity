import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Composer } from "@/components/discover/Composer";
import { EXAMPLE_QUESTIONS } from "@/lib/format";
import { resetAllData, updatePrefs } from "@/lib/store";

vi.mock("@/lib/runner", () => ({
  beginInvestigation: vi.fn(),
}));

import { beginInvestigation } from "@/lib/runner";

const beginMock = vi.mocked(beginInvestigation);

beforeEach(() => {
  window.localStorage.clear();
  resetAllData();
  beginMock.mockReset();
});

afterEach(() => {
  resetAllData();
});

describe("Composer", () => {
  it("blocks empty, too-short and too-long questions with specific messages", async () => {
    const user = userEvent.setup();
    render(<Composer />);
    const textarea = screen.getByLabelText("Your question");
    const submit = screen.getByRole("button", { name: /Start investigation/i });

    await user.click(submit);
    expect(screen.getByText("Enter a research question to begin.")).toBeInTheDocument();
    expect(textarea).toHaveAttribute("aria-invalid", "true");
    expect(beginMock).not.toHaveBeenCalled();

    await user.type(textarea, "Four");
    await user.click(submit);
    expect(screen.getByText(/at least 5 characters/)).toBeInTheDocument();
    expect(beginMock).not.toHaveBeenCalled();

    fireEvent.change(textarea, { target: { value: "a".repeat(501) } });
    expect(screen.getByText("501 / 500")).toBeInTheDocument();
    await user.click(submit);
    expect(screen.getByText(/500 characters or fewer/)).toBeInTheDocument();
    expect(beginMock).not.toHaveBeenCalled();
  });

  it("starts the investigation with the trimmed question and saved default limit", async () => {
    const user = userEvent.setup();
    updatePrefs({ limit: 10 });
    render(<Composer />);
    const textarea = screen.getByLabelText("Your question");

    await user.type(textarea, "  abcde  ");
    expect(await screen.findByText("5 / 500")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Start investigation/i }));

    expect(beginMock).toHaveBeenCalledTimes(1);
    expect(beginMock).toHaveBeenCalledWith("abcde", 10);
  });

  it("fills examples and submits them with Ctrl+Enter", async () => {
    const user = userEvent.setup();
    updatePrefs({ limit: 6 });
    render(<Composer />);
    const textarea = screen.getByLabelText("Your question");
    const example = EXAMPLE_QUESTIONS[0];

    await user.click(
      screen.getByRole("button", { name: `Use example question: ${example}` })
    );
    expect(textarea).toHaveValue(example);
    expect(screen.getByText(`${example.length} / 500`)).toBeInTheDocument();

    fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true });
    expect(beginMock).toHaveBeenCalledWith(example, 6);
  });
});
