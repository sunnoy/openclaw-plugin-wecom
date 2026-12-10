import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { wecomChannelPlugin } from "../wecom/channel-plugin.js";
import { resetStateForTesting, setRuntime } from "../wecom/state.js";

const logout = (params) => wecomChannelPlugin.gateway.logoutAccount(params);

function credentialedCfg() {
  return {
    channels: {
      wecom: { botId: "b", secret: "s", dmPolicy: "open" },
      telegram: { token: "keep-me" },
    },
  };
}

describe("gateway.logoutAccount config persistence", () => {
  afterEach(() => {
    resetStateForTesting();
  });

  it("uses mutateConfigFile on OpenClaw 2026.8.1+ runtimes", async () => {
    const calls = [];
    setRuntime({
      config: {
        current() {
          return credentialedCfg();
        },
        mutateConfigFile: async (params) => {
          calls.push(params);
        },
        replaceConfigFile: async () => {
          throw new Error("replaceConfigFile should not be used");
        },
      },
    });

    const result = await logout({ cfg: credentialedCfg(), accountId: "default" });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].afterWrite.mode, "auto");
    const draft = credentialedCfg();
    calls[0].mutate(draft);
    assert.equal(draft.channels.wecom.botId, undefined);
    assert.equal(draft.channels.wecom.secret, undefined);
    assert.equal(draft.channels.wecom.dmPolicy, "open");
    assert.deepEqual(draft.channels.telegram, { token: "keep-me" });
    assert.equal(result.cleared, true);
    assert.equal(result.loggedOut, true);
    assert.equal(result.envToken, false);
  });

  it("falls back to writeConfigFile on legacy runtimes", async () => {
    const writes = [];
    setRuntime({
      config: {
        writeConfigFile: async (nextCfg) => {
          writes.push(nextCfg);
        },
      },
    });

    const result = await logout({ cfg: credentialedCfg(), accountId: "default" });

    assert.equal(writes.length, 1);
    assert.equal(writes[0].channels.wecom.botId, undefined);
    assert.equal(writes[0].channels.wecom.secret, undefined);
    assert.equal(writes[0].channels.wecom.dmPolicy, "open");
    assert.equal(result.cleared, true);
    assert.equal(result.loggedOut, true);
  });

  it("does not throw when no config writer is available", async () => {
    setRuntime({ config: {} });

    const result = await logout({ cfg: credentialedCfg(), accountId: "default" });

    assert.deepEqual(result, { cleared: true, envToken: false, loggedOut: true });
  });

  it("does not write when the account has no credentials", async () => {
    let calls = 0;
    setRuntime({
      config: {
        mutateConfigFile: async () => {
          calls += 1;
        },
        writeConfigFile: async () => {
          calls += 1;
        },
      },
    });

    const result = await logout({ cfg: { channels: { wecom: { dmPolicy: "open" } } }, accountId: "default" });

    assert.equal(calls, 0);
    assert.equal(result.cleared, false);
  });
});
