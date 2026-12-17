// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { addCourse, deleteAllData, listCourses } from "./repositories";
import { installDatabaseHandlers, useDatabaseReady, useMananQuery } from "./client";

beforeEach(async () => {
  await deleteAllData();
  installDatabaseHandlers();
});

afterEach(() => {
  cleanup();
});

describe("useMananQuery", () => {
  it("starts on the initial value, then follows the table", async () => {
    const { result } = renderHook(() =>
      useMananQuery(() => listCourses(), [], []),
    );
    expect(result.current.data).toEqual([]);
    expect(result.current.loading).toBe(true);

    await addCourse({
      code: "biology",
      title: "Biology",
      nesaCode: null,
      preliminaryCode: null,
      color: "moss",
      syllabusVersionId: null,
      topics: [],
    });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("re-runs the querier when a hosted write announces manan:data-changed", async () => {
    let value = 0;
    const { result } = renderHook(() =>
      useMananQuery(async () => [value], [], [] as number[]),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual([0]);

    value = 1;
    act(() => {
      window.dispatchEvent(new CustomEvent("manan:data-changed"));
    });
    await waitFor(() => expect(result.current.data).toEqual([1]));
    expect(result.current.error).toBeNull();
  });

  it("surfaces a query error and recovers on reload", async () => {
    let fail = true;
    const { result } = renderHook(() =>
      useMananQuery(
        () => (fail ? Promise.reject(new Error("unreadable")) : Promise.resolve(["ok"])),
        [],
        [],
      ),
    );

    await waitFor(() => expect(result.current.error?.message).toBe("unreadable"));
    expect(result.current.loading).toBe(false);

    fail = false;
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toEqual(["ok"]));
    expect(result.current.error).toBeNull();
  });
});

describe("useDatabaseReady", () => {
  it("opens the manan database", async () => {
    const { result } = renderHook(() => useDatabaseReady());
    expect(result.current).toBe(false);
    await waitFor(() => expect(result.current).toBe(true));
  });
});
