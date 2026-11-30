import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openclawCompatTesting, runDetachedWebhookWork } from "../wecom/openclaw-compat.js";

// The dev dependency pins the minimum supported host (openclaw 2026.3.23-2),
// which has no `plugin-sdk/webhook-request-guards`, so these cover the fallback.
describe("runDetachedWebhookWork (fallback without SDK helper)", () => {
  it("does not find the SDK helper on the minimum supported host", async () => {
    await openclawCompatTesting.webhookGuardsReady;
    assert.equal(openclawCompatTesting.hasSdkRunDetachedWebhookWork(), false);
  });

  it("runs the work asynchronously and resolves with its result", async () => {
    let ran = false;
    const pending = runDetachedWebhookWork(async () => {
      ran = true;
      return "done";
    });
    assert.equal(ran, false, "work must not run synchronously inside the request handler");
    assert.equal(await pending, "done");
    assert.equal(ran, true);
  });

  it("accepts synchronous work", async () => {
    assert.equal(await runDetachedWebhookWork(() => 42), 42);
  });

  it("propagates rejections to the caller", async () => {
    await assert.rejects(
      runDetachedWebhookWork(async () => {
        throw new Error("boom");
      }),
      /boom/,
    );
  });

  it("turns synchronous throws into rejections", async () => {
    await assert.rejects(
      runDetachedWebhookWork(() => {
        throw new Error("sync boom");
      }),
      /sync boom/,
    );
  });
});
