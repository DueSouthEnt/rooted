import { afterEach, describe, expect, it, vi } from "vitest";
import { notifyNewSignup } from "@/lib/notify";

const originalFetch = globalThis.fetch;
const originalKey = process.env.RESEND_API_KEY;
const originalTo = process.env.ADMIN_EMAIL;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = originalKey;
  if (originalTo === undefined) delete process.env.ADMIN_EMAIL;
  else process.env.ADMIN_EMAIL = originalTo;
  vi.restoreAllMocks();
});

describe("notifyNewSignup", () => {
  it("warns when either setting is missing and does not call Resend", async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.ADMIN_EMAIL;
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await notifyNewSignup("rowan@example.com", ["flowers"]);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("RESEND_API_KEY is not set"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("ADMIN_EMAIL is not set"));
  });

  it("logs the status and Resend's body when the send is refused, without the API key", async () => {
    process.env.RESEND_API_KEY = "re_secret_key_value";
    process.env.ADMIN_EMAIL = "owner@example.com";
    globalThis.fetch = vi.fn(async () => new Response("re_secret_key_value is not allowed", { status: 403 }));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await notifyNewSignup("rowan@example.com", ["veg"]);

    expect(error).toHaveBeenCalledTimes(1);
    const line = String(error.mock.calls[0]?.[0]);
    expect(line).toContain("403");
    expect(line).toContain("rowan@example.com");
    expect(line).toContain("[redacted] is not allowed");
    expect(line).not.toContain("re_secret_key_value");
  });

  it("logs a thrown error and still resolves", async () => {
    process.env.RESEND_API_KEY = "re_secret_key_value";
    process.env.ADMIN_EMAIL = "owner@example.com";
    globalThis.fetch = vi.fn(async () => {
      throw new Error("connect ECONNREFUSED re_secret_key_value");
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(notifyNewSignup("rowan@example.com", ["flowers", "veg"])).resolves.toBeUndefined();

    const line = String(error.mock.calls[0]?.[0]);
    expect(line).toContain("the send failed");
    expect(line).toContain("[redacted]");
    expect(line).not.toContain("re_secret_key_value");
  });

  it("stays quiet when Resend accepts the message", async () => {
    process.env.RESEND_API_KEY = "re_secret_key_value";
    process.env.ADMIN_EMAIL = "owner@example.com";
    globalThis.fetch = vi.fn(async () => new Response("{}", { status: 200 }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await notifyNewSignup("rowan@example.com", ["flowers"]);

    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
