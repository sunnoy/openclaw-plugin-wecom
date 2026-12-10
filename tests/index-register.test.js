import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { resetStateForTesting } from "../wecom/state.js";

// Minimal mock of the OpenClaw 2026.11.4 plugin API. runtime.config only has
// current/mutateConfigFile/replaceConfigFile (loadConfig/writeConfigFile were
// removed in 2026.8.1).
function createApi() {
  const calls = { channels: [], tools: [], routes: [], hooks: new Map() };
  const cfg = {
    channels: {
      wecom: {
        botId: "b",
        secret: "s",
        agent: {
          corpId: "c",
          callback: { token: "t", encodingAESKey: "a".repeat(43) },
        },
      },
    },
  };
  const api = {
    id: "wecom",
    name: "wecom",
    source: "/fake/wecom",
    config: cfg,
    pluginConfig: {},
    runtime: {
      config: {
        current: () => cfg,
        mutateConfigFile: async () => {},
        replaceConfigFile: async () => {},
      },
    },
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    registerChannel(arg) {
      calls.channels.push(arg);
    },
    registerTool(tool, opts) {
      calls.tools.push({ tool, opts });
    },
    registerHttpRoute(route) {
      calls.routes.push(route);
    },
    registerHook() {},
    registerGatewayMethod() {},
    registerCli() {},
    registerService() {},
    registerProvider() {},
    registerCommand() {},
    resolvePath: (value) => value,
    on(name, handler) {
      calls.hooks.set(name, handler);
    },
  };
  return { api, calls };
}

describe("index.js register against a 2026.11.4-shaped API", () => {
  afterEach(() => {
    resetStateForTesting();
  });

  it("exposes default.register and named register", async () => {
    const mod = await import("../index.js");
    assert.equal(typeof mod.default.register, "function");
    assert.equal(typeof mod.register, "function");
    assert.equal(mod.default.id, "wecom");
  });

  it("registers channel, tools, hooks and callback route", async () => {
    const { default: plugin } = await import("../index.js");
    const { api, calls } = createApi();
    plugin.register(api);

    assert.equal(calls.channels.length, 1);
    const channel = calls.channels[0].plugin;
    assert.equal(channel.id, "wecom");
    for (const key of ["config", "security", "status", "outbound", "gateway", "pairing"]) {
      assert.ok(channel[key], `channel plugin is missing ${key}`);
    }
    assert.equal(typeof channel.gateway.startAccount, "function");
    assert.equal(typeof channel.gateway.logoutAccount, "function");
    assert.equal(typeof channel.outbound.sendText, "function");

    const toolNames = calls.tools.map((t) => t.opts?.name);
    assert.deepEqual(toolNames, ["wecom_mcp", "stage_browser_media"]);
    assert.ok(!toolNames.includes("image_studio"));

    assert.deepEqual(
      new Set(calls.hooks.keys()),
      new Set(["before_prompt_build", "subagent_delivery_target", "subagent_spawned", "subagent_ended", "before_tool_call"]),
    );

    const promptHook = calls.hooks.get("before_prompt_build");
    const result = promptHook({}, { channelId: "wecom", agentId: "main" });
    assert.equal(typeof result?.appendSystemContext, "string");
    assert.ok(result.appendSystemContext.length > 0);
    assert.equal(promptHook({}, { channelId: "telegram" }), undefined);

    assert.ok(calls.routes.length >= 1);
    for (const route of calls.routes) {
      assert.equal(route.auth, "plugin");
      assert.equal(route.match, "prefix");
      assert.ok(typeof route.path === "string" && route.path.startsWith("/"));
      assert.equal(typeof route.handler, "function");
    }
  });
});
