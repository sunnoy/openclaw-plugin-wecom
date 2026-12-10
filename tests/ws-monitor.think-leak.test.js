/**
 * Regression tests: model thinking (<think>...) content must never leak into
 * the visible text sent to WeCom users via the WS streaming path.
 *
 * Two thinking sources exist:
 * - a dedicated reasoning stream (state.reasoningText)
 * - thinking blocks echoed into the visible text stream (accumulatedText)
 *
 * When BOTH are present, the visible-stream thinking blocks are redundant and
 * MUST be stripped to avoid nested <think> tags and content leaks. When only
 * the visible stream carries thinking (no reasoning stream), the blocks are
 * preserved so the WeCom client renders them as a collapsed "已完成思考" block
 * (the official dynamic thinking stream behavior).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { wsMonitorTesting } from "../wecom/ws-monitor.js";

const {
  buildWsStreamContent,
  finishThinkingStream,
  mergeDeliveredReplyText,
  resolveStreamVisibleText,
  stripThinkTags,
} = wsMonitorTesting;

function createRecordingWsClient() {
  const calls = [];
  return {
    calls,
    isConnected: true,
    async replyStream(frame, streamId, content, finish, msgItem) {
      calls.push({ frame, streamId, content, finish, msgItem });
    },
  };
}

function createState(overrides = {}) {
  return {
    accumulatedText: "",
    reasoningText: "",
    streamId: "stream-1",
    hasMedia: false,
    hasMediaFailed: false,
    mediaErrorSummary: "",
    ...overrides,
  };
}

async function finishWith(stateOverrides) {
  const wsClient = createRecordingWsClient();
  await finishThinkingStream({
    wsClient,
    frame: { body: { from: { userid: "alice" } } },
    accountId: "default",
    state: createState(stateOverrides),
  });
  return wsClient.calls;
}

describe("finishThinkingStream — thinking content must not leak", () => {
  it("strips redundant thinking blocks from the visible reply when a reasoning stream exists", async () => {
    // The model reported reasoning via the reasoning stream (English) AND
    // echoed thinking into the visible text stream (Chinese). The visible
    // thinking blocks must not be forwarded (issue #187).
    const calls = await finishWith({
      accumulatedText: "The user said something.\n<think>我在思考 step3</think>\n好的，现在更新 step3 和 step6。",
      reasoningText: "The user said ok",
    });

    assert.equal(calls.length, 1);
    const content = calls[0].content;
    assert.match(content, /好的，现在更新 step3 和 step6。/);
    assert.doesNotMatch(content, /我在思考 step3/);
    // Exactly one top-level thinking block (the official reasoning stream).
    assert.match(content, /^<think>The user said ok<\/think>/);
    assert.equal(content.match(/<think>/g).length, 1);
  });

  it("strips think-tag variants when a reasoning stream exists", async () => {
    const calls = await finishWith({
      accumulatedText: "<thinking>重复的思考</thinking>\n最终答案",
      reasoningText: "推理",
    });

    assert.equal(calls[0].content, "<think>推理</think>\n最终答案");
  });

  it("keeps think tags quoted inside code even when a reasoning stream exists", async () => {
    const calls = await finishWith({
      accumulatedText: "企业微信用 `<think>` 标签折叠思考，例如：\n```\n<think>示例</think>\n```",
      reasoningText: "推理",
    });

    assert.equal(
      calls[0].content,
      "<think>推理</think>\n企业微信用 `<think>` 标签折叠思考，例如：\n```\n<think>示例</think>\n```",
    );
  });

  it("closes with the reasoning block when the visible text only echoes thinking", async () => {
    const calls = await finishWith({
      accumulatedText: "<think>重复的思考</think>",
      reasoningText: "推理",
    });

    assert.equal(calls[0].content, "<think>推理</think>");
    assert.equal(calls[0].finish, true);
  });

  it("keeps thinking blocks when the model writes them directly into the visible stream", async () => {
    // No reasoning stream: the official dynamic thinking stream behavior is
    // to keep <thinking> and let the WeCom client collapse it.
    const calls = await finishWith({
      accumulatedText: "<thinking>先分析问题，再给出结论</thinking>\n**最终答案**",
      reasoningText: "",
      streamId: "stream-2",
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].content, "<think>先分析问题，再给出结论</think>\n**最终答案**");
  });

  it("still closes silently when there is no reasoning stream and the text is thinking only", async () => {
    const calls = await finishWith({
      accumulatedText: "<think>只有思考</think>",
      reasoningText: "",
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].content, "");
    assert.equal(calls[0].finish, true);
  });
});

describe("resolveStreamVisibleText", () => {
  it("returns the raw text when there is no reasoning stream", () => {
    assert.equal(resolveStreamVisibleText("<think>A</think>B", ""), "<think>A</think>B");
  });

  it("drops an unclosed thinking block while it is still streaming", () => {
    assert.equal(resolveStreamVisibleText("可见<think>还在思考", "推理"), "可见");
  });
});

describe("mergeDeliveredReplyText — duplicate final payloads", () => {
  it("always appends block payloads", () => {
    assert.deepEqual(mergeDeliveredReplyText("好的。", "好的。", "block"), {
      text: "好的。好的。",
      action: "append",
    });
  });

  it("skips a final payload that repeats the streamed blocks", () => {
    assert.deepEqual(
      mergeDeliveredReplyText("好的，现在更新 step3。\n\n继续更新 step6。", "好的，现在更新 step3。\n继续更新 step6。", "final"),
      { text: "好的，现在更新 step3。\n\n继续更新 step6。", action: "skip" },
    );
  });

  it("skips a final payload that repeats only the last assistant message", () => {
    const streamed = "先读取文件。好的，现在更新 step3。";
    assert.deepEqual(mergeDeliveredReplyText(streamed, "好的，现在更新 step3。", "final"), {
      text: streamed,
      action: "skip",
    });
  });

  it("replaces partially streamed text with a final superset", () => {
    assert.deepEqual(mergeDeliveredReplyText("好的，现在更新", "好的，现在更新 step3 和 step6。", "final"), {
      text: "好的，现在更新 step3 和 step6。",
      action: "replace",
    });
  });

  it("appends a final payload with new text", () => {
    assert.deepEqual(mergeDeliveredReplyText("第一段。", "第二段。", "final"), {
      text: "第一段。第二段。",
      action: "append",
    });
  });

  it("appends the first final payload", () => {
    assert.deepEqual(mergeDeliveredReplyText("", "答复", "final"), { text: "答复", action: "append" });
  });
});

describe("buildWsStreamContent — visible text sanitization", () => {
  it("keeps reasoning wrapped and appends pre-stripped visible text", () => {
    const content = buildWsStreamContent({
      reasoningText: "推理",
      visibleText: "真正的内容",
      finish: true,
    });
    assert.equal(content, "<think>推理</think>\n真正的内容");
  });

  it("stripThinkTags remains available as a fallback helper", () => {
    assert.equal(stripThinkTags("A<think>B</think>C"), "AC");
  });
});
