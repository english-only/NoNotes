import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  completeHostedAiRun,
  HostedRunsError,
  isHostedRunsConfigured,
  reserveHostedAiRun,
  type HostedRunsClient,
} from "./hosted-runs";

function fakeClient(result: {
  data: unknown;
  error: { message?: string } | string | null | undefined;
}) {
  const rpc = vi.fn(async () => result);
  const client: HostedRunsClient = { rpc };
  return { client, rpc };
}

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;
const originalEnv: Record<string, string | undefined> = {};
let envSaved = false;

beforeEach(() => {
  if (!envSaved) {
    for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
    envSaved = true;
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

describe("isHostedRunsConfigured", () => {
  it("is true only when service-role credentials are present", () => {
    for (const key of ENV_KEYS) delete process.env[key];
    expect(isHostedRunsConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
    expect(isHostedRunsConfigured()).toBe(false);

    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test-value";
    expect(isHostedRunsConfigured()).toBe(true);
  });
});

describe("reserveHostedAiRun", () => {
  it("reserves a new run with a trimmed idempotency key", async () => {
    const { client, rpc } = fakeClient({
      data: { state: "reserved", run_id: "run-1", status: "pending" },
      error: null,
    });

    const result = await reserveHostedAiRun(
      {
        userId: "user-1",
        kind: "tutorHint",
        model: "particle-1",
        idempotencyKey: " key-1 ",
      },
      { client },
    );

    expect(result).toEqual({
      state: "reserved",
      runId: "run-1",
      status: "pending",
    });
    expect(rpc).toHaveBeenCalledWith("reserve_ai_run", {
      p_user_id: "user-1",
      p_kind: "tutorHint",
      p_model: "particle-1",
      p_idempotency_key: "key-1",
    });
  });

  it("maps the retried flag on a reserved run", async () => {
    const { client } = fakeClient({
      data: {
        state: "reserved",
        run_id: "run-2",
        status: "pending",
        retried: true,
      },
      error: null,
    });

    await expect(
      reserveHostedAiRun(
        { userId: "user-1", kind: "explanation", model: "particle-1" },
        { client },
      ),
    ).resolves.toEqual({
      state: "reserved",
      runId: "run-2",
      status: "pending",
      retried: true,
    });
  });

  it("maps an in-progress run and passes null when no idempotency key is given", async () => {
    const { client, rpc } = fakeClient({
      data: { state: "in_progress", run_id: "run-3", status: "streaming" },
      error: null,
    });

    await expect(
      reserveHostedAiRun(
        { userId: "user-1", kind: "tutorHint", model: "particle-1", idempotencyKey: null },
        { client },
      ),
    ).resolves.toEqual({
      state: "in_progress",
      runId: "run-3",
      status: "streaming",
    });
    expect(rpc).toHaveBeenCalledWith("reserve_ai_run", {
      p_user_id: "user-1",
      p_kind: "tutorHint",
      p_model: "particle-1",
      p_idempotency_key: null,
    });
  });

  it("maps a completed replay with stored text and usage", async () => {
    const { client } = fakeClient({
      data: {
        state: "completed",
        run_id: "run-4",
        status: "completed",
        model: "particle-1",
        credits: 2,
        input_tokens: 15,
        output_tokens: 7,
        raw_output: "Stored answer",
        raw_kind: "tutor",
      },
      error: null,
    });

    await expect(
      reserveHostedAiRun(
        {
          userId: "user-1",
          kind: "explanation",
          model: "particle-1",
          idempotencyKey: "key-4",
        },
        { client },
      ),
    ).resolves.toEqual({
      state: "completed",
      runId: "run-4",
      status: "completed",
      text: "Stored answer",
      model: "particle-1",
      credits: 2,
      inputTokens: 15,
      outputTokens: 7,
      rawKind: "tutor",
    });
  });

  it("maps malformed responses to a safe typed error", async () => {
    const { client } = fakeClient({
      data: { state: "completed", run_id: "run-5", status: "completed" },
      error: null,
    });
    await expect(
      reserveHostedAiRun(
        { userId: "user-1", kind: "tutorHint", model: "particle-1" },
        { client },
      ),
    ).rejects.toMatchObject({ code: "invalid_response", operation: "reserve" });

    const unknownState = fakeClient({
      data: { state: "weird", run_id: "run-6", status: "pending" },
      error: null,
    });
    await expect(
      reserveHostedAiRun(
        { userId: "user-1", kind: "tutorHint", model: "particle-1" },
        { client: unknownState.client },
      ),
    ).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("maps RPC errors to a typed error without leaking raw text", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "duplicate key violates secret_constraint_ai_runs" },
    });

    let caught: unknown;
    try {
      await reserveHostedAiRun(
        { userId: "user-1", kind: "tutorHint", model: "particle-1" },
        { client },
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HostedRunsError);
    expect(caught).toMatchObject({ code: "rpc_error", operation: "reserve" });
    expect((caught as Error).message).not.toContain("secret_constraint");
  });

  it("validates arguments locally", async () => {
    const { client, rpc } = fakeClient({
      data: { state: "reserved", run_id: "run-1", status: "pending" },
      error: null,
    });
    await expect(
      reserveHostedAiRun(
        { userId: "", kind: "tutorHint", model: "particle-1" },
        { client },
      ),
    ).rejects.toMatchObject({ code: "invalid_args" });
    await expect(
      reserveHostedAiRun(
        { userId: "user-1", kind: "tutorHint", model: "particle-1", idempotencyKey: "  " },
        { client },
      ),
    ).rejects.toMatchObject({ code: "invalid_args" });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("completeHostedAiRun", () => {
  it("sends the exact complete_ai_run payload including internal audit fields", async () => {
    const { client, rpc } = fakeClient({ data: null, error: null });

    await completeHostedAiRun(
      {
        runId: "run-1",
        userId: "user-1",
        status: "completed",
        credits: 2,
        inputTokens: 15,
        outputTokens: 7,
        providerCostAud: 0.000027,
        latencyMs: 1234.6,
        errorCode: null,
        rawOutput: "Full answer",
        rawKind: "tutor",
      },
      { client },
    );

    expect(rpc).toHaveBeenCalledWith("complete_ai_run", {
      p_run_id: "run-1",
      p_user_id: "user-1",
      p_status: "completed",
      p_credits: 2,
      p_input_tokens: 15,
      p_output_tokens: 7,
      p_provider_cost_aud: 0.000027,
      p_latency_ms: 1235,
      p_error_code: null,
      p_raw_output: "Full answer",
      p_raw_kind: "tutor",
    });
  });

  it("sends nulls for omitted optional fields on failures", async () => {
    const { client, rpc } = fakeClient({ data: null, error: null });
    await completeHostedAiRun(
      {
        runId: "run-2",
        userId: "user-1",
        status: "failed",
        credits: 0,
        inputTokens: 0,
        outputTokens: 0,
        providerCostAud: null,
        latencyMs: 0,
        errorCode: "provider_error",
      },
      { client },
    );
    expect(rpc).toHaveBeenCalledWith("complete_ai_run", {
      p_run_id: "run-2",
      p_user_id: "user-1",
      p_status: "failed",
      p_credits: 0,
      p_input_tokens: 0,
      p_output_tokens: 0,
      p_provider_cost_aud: null,
      p_latency_ms: 0,
      p_error_code: "provider_error",
      p_raw_output: null,
      p_raw_kind: null,
    });
  });

  it("rejects invalid status and negative counters locally", async () => {
    const { client, rpc } = fakeClient({ data: null, error: null });
    const base = {
      runId: "run-1",
      userId: "user-1",
      status: "completed" as const,
      credits: 1,
      inputTokens: 1,
      outputTokens: 1,
      providerCostAud: null,
      latencyMs: 10,
    };
    await expect(
      completeHostedAiRun(
        { ...base, status: "streaming" as unknown as "completed" },
        { client },
      ),
    ).rejects.toMatchObject({ code: "invalid_args", operation: "complete" });
    await expect(
      completeHostedAiRun({ ...base, credits: -1 }, { client }),
    ).rejects.toMatchObject({ code: "invalid_args" });
    await expect(
      completeHostedAiRun({ ...base, providerCostAud: -0.1 }, { client }),
    ).rejects.toMatchObject({ code: "invalid_args" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("maps RPC errors to a typed error", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "raw postgres detail" },
    });
    let caught: unknown;
    try {
      await completeHostedAiRun(
        {
          runId: "run-1",
          userId: "user-1",
          status: "cancelled",
          credits: 0,
          inputTokens: 0,
          outputTokens: 0,
          providerCostAud: null,
          latencyMs: 5,
          errorCode: "aborted",
        },
        { client },
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HostedRunsError);
    expect(caught).toMatchObject({ code: "rpc_error", operation: "complete" });
    expect((caught as Error).message).not.toContain("raw postgres detail");
  });

  it("throws a config error without service-role env", async () => {
    for (const key of ENV_KEYS) delete process.env[key];
    await expect(
      completeHostedAiRun({
        runId: "run-1",
        userId: "user-1",
        status: "failed",
        credits: 0,
        inputTokens: 0,
        outputTokens: 0,
        providerCostAud: null,
        latencyMs: 0,
      }),
    ).rejects.toMatchObject({ code: "config" });
  });
});
