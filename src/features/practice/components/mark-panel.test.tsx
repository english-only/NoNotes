// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Answer, Question } from "@/lib/database/manan/schema";
import { ESTIMATE_LABEL } from "@/features/practice/services/marking";
import { MarkResult, SelfMarkForm } from "./mark-panel";

afterEach(cleanup);

const question: Question = {
  id: "q1",
  courseId: "c1",
  topicId: null,
  paperId: null,
  prompt: "Explain why the treaty failed.",
  type: "short",
  marks: 10,
  criteria: [
    { id: "c1", text: "Names the cause", marks: 4 },
    { id: "c2", text: "Uses evidence", marks: 4 },
    { id: "c3", text: "Reaches a judgement", marks: 2 },
  ],
  modelAnswer: "The Senate refused to ratify it.",
  origin: "imported",
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
};

const answer: Answer = {
  id: "a1",
  questionId: "q1",
  courseId: "c1",
  sessionId: "s1",
  attemptId: null,
  text: "The treaty failed because the Senate refused to ratify it.",
  wordCount: 10,
  seconds: 40,
  markedBy: "ai",
  markAwarded: 7,
  markTotal: 10,
  criterionMarks: [
    { criterionId: "c1", awarded: 4 },
    { criterionId: "c2", awarded: 2 },
    { criterionId: "c3", awarded: 1 },
  ],
  feedback: {
    summary: "Clear cause, thin evidence.",
    quoted: "The treaty failed because the Senate refused to ratify it.",
    nextStep: "Add one more piece of evidence about the Senate.",
  },
  errorKinds: ["no-evidence"],
  isEstimate: true,
  rawResponseId: "raw1",
  createdAt: 0,
  updatedAt: 0,
};

describe("MarkResult", () => {
  it("shows the estimate label at the top and beside the number", () => {
    render(
      <MarkResult
        answer={answer}
        onEditMark={() => {}}
        onToggleError={() => {}}
        question={question}
      />,
    );
    expect(screen.getByText(ESTIMATE_LABEL)).toBeTruthy();
    expect(screen.getAllByText("Estimate").length).toBe(2);
    expect(screen.getByText("7")).toBeTruthy();
    expect(screen.getByText("/ 10")).toBeTruthy();
  });

  it("shows the rubric, the quoted sentence and one next step", () => {
    render(
      <MarkResult answer={answer} onEditMark={() => {}} onToggleError={() => {}} question={question} />,
    );
    expect(screen.getByText("Names the cause")).toBeTruthy();
    expect(screen.getByText(/Senate refused to ratify/)).toBeTruthy();
    expect(screen.getByText(/Add one more piece of evidence/)).toBeTruthy();
  });

  it("reports an error tag toggle", () => {
    const onToggleError = vi.fn();
    render(
      <MarkResult
        answer={answer}
        onEditMark={() => {}}
        onToggleError={onToggleError}
        question={question}
      />,
    );
    const tagged = screen.getByRole("button", { name: "No evidence" });
    expect(tagged.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Structure" }));
    expect(onToggleError).toHaveBeenCalledWith("structure", true);
  });

  it("sends an edited mark", () => {
    const onEditMark = vi.fn();
    render(
      <MarkResult answer={answer} onEditMark={onEditMark} onToggleError={() => {}} question={question} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Change mark" }));
    const input = screen.getByLabelText("Your mark out of 10");
    fireEvent.change(input, { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Save mark" }));
    expect(onEditMark).toHaveBeenCalledWith(8);
  });
});

describe("SelfMarkForm", () => {
  it("shows the model answer and sends per-criterion marks", () => {
    const onSubmit = vi.fn();
    render(
      <SelfMarkForm
        initialErrorKinds={[]}
        onCancel={() => {}}
        onSubmit={onSubmit}
        question={question}
        saving={false}
      />,
    );
    expect(screen.getByText(/Senate refused to ratify/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Names the cause mark, out of 4"), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByLabelText("Uses evidence mark, out of 4"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save this mark" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const input = onSubmit.mock.calls[0][0] as {
      criterionMarks: Array<{ criterionId: string; awarded: number }>;
      errorKinds: string[];
    };
    expect(input.criterionMarks.reduce((sum, mark) => sum + mark.awarded, 0)).toBe(5);
    expect(input.errorKinds).toEqual([]);
  });

  it("tags an error kind before saving", () => {
    const onSubmit = vi.fn();
    render(
      <SelfMarkForm
        initialErrorKinds={[]}
        onCancel={() => {}}
        onSubmit={onSubmit}
        question={question}
        saving={false}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Unfinished" }));
    fireEvent.click(screen.getByRole("button", { name: "Save this mark" }));
    const input = onSubmit.mock.calls[0][0] as { errorKinds: string[] };
    expect(input.errorKinds).toEqual(["unfinished"]);
  });
});
