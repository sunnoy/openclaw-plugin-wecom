import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  ensureDynamicAgentListed,
  upsertAgentEntriesEntry,
  usesPersistedAgentRoster,
} from "../wecom/workspace-template.js";
import { retryWhileRuntimeOwnerPending } from "../wecom/openclaw-compat.js";
import {
  getOpenclawConfig,
  resetStateForTesting,
  setOpenclawConfig,
  setRuntime,
} from "../wecom/state.js";

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

// Mimics OpenClaw 2026.11.12: frozen runtime config, keyed agents.entries
// roster, and runtime.config.{current, mutateConfigFile, replaceConfigFile}.
function createEntriesRuntime(sourceConfig) {
  let current = deepFreeze(structuredClone(sourceConfig));
  const calls = [];
  return {
    calls,
    get current() {
      return current;
    },
    config: {
      current: () => current,
      mutateConfigFile: async (params) => {
        calls.push(params);
        const draft = structuredClone(current);
        await params.mutate(draft, {});
        current = deepFreeze(draft);
        return { persistedConfig: draft };
      },
      replaceConfigFile: async () => {},
    },
  };
}

describe("dynamic agents on OpenClaw 2026.11.12 (frozen config + agents.entries)", () => {
  let workDir;
  let originalConfigPath;
  let originalTmpdir;
  let sourceConfig;

  beforeEach(() => {
    workDir = mkdtempSync(join(tmpdir(), "wecom-entries-"));
    originalConfigPath = process.env.OPENCLAW_CONFIG_PATH;
    originalTmpdir = process.env.TMPDIR;
    sourceConfig = {
      channels: { wecom: { dynamicAgents: { enabled: true } } },
      agents: {
        defaults: { workspace: join(workDir, "workspace") },
        entries: { main: {} },
      },
    };
    process.env.OPENCLAW_CONFIG_PATH = join(workDir, "openclaw.json");
    writeFileSync(process.env.OPENCLAW_CONFIG_PATH, JSON.stringify(sourceConfig));
    process.env.TMPDIR = join(workDir, "tmp");
  });

  afterEach(() => {
    resetStateForTesting();
    if (originalConfigPath === undefined) delete process.env.OPENCLAW_CONFIG_PATH;
    else process.env.OPENCLAW_CONFIG_PATH = originalConfigPath;
    if (originalTmpdir === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = originalTmpdir;
    rmSync(workDir, { recursive: true, force: true });
  });

  it("persists the dynamic agent to agents.entries instead of mutating the frozen config", async () => {
    const runtime = createEntriesRuntime(sourceConfig);
    const frozenCfg = runtime.current;
    setOpenclawConfig(frozenCfg);
    setRuntime({ config: runtime.config });

    assert.equal(usesPersistedAgentRoster(frozenCfg), true);
    await ensureDynamicAgentListed("wecom-dm-alice", null, "main");

    assert.equal(runtime.calls.length, 1);
    assert.deepEqual(runtime.calls[0].afterWrite, { mode: "auto" });
    const persisted = runtime.current;
    assert.deepEqual(persisted.agents.entries, {
      main: { workspace: join(workDir, "workspace") },
      "wecom-dm-alice": {},
    });
    assert.equal(persisted.agents.ownership, "explicit");
    assert.deepEqual(persisted.agents.defaults.systemAgent, { agentId: "main" });
    assert.equal(persisted.agents.list, undefined);
    assert.deepEqual(persisted.channels, sourceConfig.channels);
    // The plugin's config view follows the published runtime config.
    assert.ok(Object.hasOwn(getOpenclawConfig().agents.entries, "wecom-dm-alice"));
  });

  it("backs up openclaw.json to a timestamped temp dir before the first write", async () => {
    const runtime = createEntriesRuntime(sourceConfig);
    setOpenclawConfig(runtime.current);
    setRuntime({ config: runtime.config });

    await ensureDynamicAgentListed("wecom-dm-alice", null, "main");
    await ensureDynamicAgentListed("wecom-dm-bob", null, "main");

    const backups = readdirSync(process.env.TMPDIR).filter((name) =>
      name.startsWith("wecom-openclaw-config-backup-"),
    );
    assert.equal(backups.length, 1);
    const backupFile = join(process.env.TMPDIR, backups[0], "openclaw.json");
    assert.deepEqual(JSON.parse(readFileSync(backupFile, "utf8")), sourceConfig);
    assert.equal(runtime.calls.length, 2);
  });

  it("does not write the same agent twice", async () => {
    const runtime = createEntriesRuntime(sourceConfig);
    const staleCfg = runtime.current;
    setOpenclawConfig(staleCfg);
    setRuntime({ config: runtime.config });

    await ensureDynamicAgentListed("wecom-dm-alice", null, "main");
    // A later message may still carry the stale startup snapshot.
    setOpenclawConfig(staleCfg);
    await ensureDynamicAgentListed("wecom-dm-alice", null, "main");

    assert.equal(runtime.calls.length, 1);
  });

  it("does not write when the agent is already in agents.entries", async () => {
    sourceConfig.agents.entries["wecom-dm-alice"] = { model: "custom/model" };
    const runtime = createEntriesRuntime(sourceConfig);
    setOpenclawConfig(runtime.current);
    setRuntime({ config: runtime.config });

    await ensureDynamicAgentListed("wecom-dm-alice", null, "main");

    assert.equal(runtime.calls.length, 0);
    assert.equal(existsSync(process.env.TMPDIR), false);
  });

  it("skips the write when openclaw.json cannot be backed up", async () => {
    rmSync(process.env.OPENCLAW_CONFIG_PATH);
    const runtime = createEntriesRuntime(sourceConfig);
    setOpenclawConfig(runtime.current);
    setRuntime({ config: runtime.config });

    await ensureDynamicAgentListed("wecom-dm-alice", null, "main");

    assert.equal(runtime.calls.length, 0);
  });
});

describe("upsertAgentEntriesEntry", () => {
  it("adds only the dynamic entry and inherits model/subagents/tools from the base agent", () => {
    const cfg = {
      agents: {
        ownership: "explicit",
        defaults: { systemAgent: { agentId: "ops" } },
        entries: { ops: { model: "a/b", tools: { profile: "coding" }, workspace: "/w/ops" }, other: { name: "x" } },
      },
    };
    assert.equal(upsertAgentEntriesEntry(cfg, "wecom-dm-alice", "ops"), true);
    assert.deepEqual(cfg.agents.entries["wecom-dm-alice"], { model: "a/b", tools: { profile: "coding" } });
    assert.deepEqual(cfg.agents.entries.ops, { model: "a/b", tools: { profile: "coding" }, workspace: "/w/ops" });
    assert.deepEqual(cfg.agents.entries.other, { name: "x" });
    assert.deepEqual(cfg.agents.defaults.systemAgent, { agentId: "ops" });
  });

  it("never overwrites an existing entry and reports no change when complete", () => {
    const cfg = { agents: { ownership: "explicit", entries: { main: {}, "wecom-dm-alice": { model: "keep/me" } } } };
    assert.equal(upsertAgentEntriesEntry(cfg, "wecom-dm-alice", "main"), false);
    assert.deepEqual(cfg.agents.entries["wecom-dm-alice"], { model: "keep/me" });
  });

  it("keeps the implicit main agent when the roster is empty", () => {
    const cfg = { agents: {} };
    assert.equal(upsertAgentEntriesEntry(cfg, "wecom-dm-alice", "main"), true);
    assert.deepEqual(Object.keys(cfg.agents.entries), ["main", "wecom-dm-alice"]);
    assert.equal(cfg.agents.ownership, "explicit");
    assert.deepEqual(cfg.agents.defaults.systemAgent, { agentId: "main" });
  });

  // OpenClaw 2026.11.12 resolves a non-default agent's workspace to
  // <defaults.workspace>/<id>; under explicit ownership main would silently
  // move from the shared workspace to <defaults.workspace>/main.
  it("pins the previous default agent's workspace when switching to explicit ownership", () => {
    const cfg = { agents: { defaults: { workspace: "~/.openclaw/workspace" }, entries: { main: { model: "a/b" } } } };
    upsertAgentEntriesEntry(cfg, "wecom-dm-alice", "main");
    assert.deepEqual(cfg.agents.entries.main, { model: "a/b", workspace: "~/.openclaw/workspace" });
    assert.deepEqual(cfg.agents.entries["wecom-dm-alice"], { model: "a/b" });
  });

  it("pins OpenClaw's default workspace when agents.defaults.workspace is unset", () => {
    const saved = { state: process.env.OPENCLAW_STATE_DIR, ws: process.env.OPENCLAW_WORKSPACE_DIR };
    try {
      delete process.env.OPENCLAW_WORKSPACE_DIR;
      process.env.OPENCLAW_STATE_DIR = "/srv/openclaw-state";
      const cfg = { agents: { entries: { main: {} } } };
      upsertAgentEntriesEntry(cfg, "wecom-dm-alice", "main");
      assert.equal(cfg.agents.entries.main.workspace, join("/srv/openclaw-state", "workspace"));
    } finally {
      if (saved.state === undefined) delete process.env.OPENCLAW_STATE_DIR;
      else process.env.OPENCLAW_STATE_DIR = saved.state;
      if (saved.ws !== undefined) process.env.OPENCLAW_WORKSPACE_DIR = saved.ws;
    }
  });

  it("does not touch an explicit workspace or an already-explicit roster", () => {
    const pinned = { agents: { entries: { main: { workspace: "/custom/main" } } } };
    upsertAgentEntriesEntry(pinned, "wecom-dm-alice", "main");
    assert.equal(pinned.agents.entries.main.workspace, "/custom/main");

    const explicit = { agents: { ownership: "explicit", entries: { main: {}, ops: {} } } };
    upsertAgentEntriesEntry(explicit, "wecom-dm-alice", "main");
    assert.deepEqual(explicit.agents.entries.main, {});
  });
});

describe("dynamic agents on legacy OpenClaw (writable config + agents.list)", () => {
  afterEach(() => {
    resetStateForTesting();
  });

  it("keeps the in-memory agents.list behavior and does not write openclaw.json", async () => {
    const cfg = { channels: { wecom: {} }, agents: { list: [{ id: "main" }] } };
    const calls = [];
    setOpenclawConfig(cfg);
    setRuntime({
      config: {
        current: () => cfg,
        mutateConfigFile: async (params) => calls.push(params),
        writeConfigFile: async (next) => calls.push(next),
      },
    });

    assert.equal(usesPersistedAgentRoster(cfg), false);
    await ensureDynamicAgentListed("wecom-dm-alice", null, "main");

    assert.equal(calls.length, 0);
    assert.deepEqual(cfg.agents.list, [
      { id: "main" },
      { id: "wecom-dm-alice", heartbeat: {} },
    ]);
    assert.equal(cfg.agents.entries, undefined);
  });
});

describe("retryWhileRuntimeOwnerPending", () => {
  const notPublished = () =>
    new Error("prepared reply dispatch runtime owner was not published for wecom-dm-alice");
  const noSleep = async () => {};

  it("retries until the agent is published", async () => {
    let attempts = 0;
    const result = await retryWhileRuntimeOwnerPending(
      async () => {
        attempts++;
        if (attempts < 3) throw notPublished();
        return "ok";
      },
      { sleep: noSleep },
    );
    assert.equal(result, "ok");
    assert.equal(attempts, 3);
  });

  it("does not retry once output was produced", async () => {
    let attempts = 0;
    await assert.rejects(
      retryWhileRuntimeOwnerPending(
        async () => {
          attempts++;
          throw notPublished();
        },
        { canRetry: () => false, sleep: noSleep },
      ),
      /not published/,
    );
    assert.equal(attempts, 1);
  });

  it("does not retry unrelated errors", async () => {
    let attempts = 0;
    await assert.rejects(
      retryWhileRuntimeOwnerPending(
        async () => {
          attempts++;
          throw new Error("model failed");
        },
        { sleep: noSleep },
      ),
      /model failed/,
    );
    assert.equal(attempts, 1);
  });
});
