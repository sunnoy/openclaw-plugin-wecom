# OpenClaw Plugin Compatibility Report

Generated: deterministic
Status: PASS

## Summary

| Metric                     | Value |
| -------------------------- | ----- |
| Fixtures                   | 1     |
| High-priority fixtures     | 1     |
| Hard breakages             | 0     |
| Warnings                   | 0     |
| Compatibility suggestions  | 7     |
| Issue findings             | 7     |
| Open issue findings        | 7     |
| Runtime-covered findings   | 0     |
| Runtime-partial findings   | 0     |
| P0 issues                  | 0     |
| P1 issues                  | 4     |
| Open P0 issues             | 0     |
| Open P1 issues             | 4     |
| Live issues                | 0     |
| Live P0 issues             | 0     |
| Compat gaps                | 3     |
| Deprecation warnings       | 0     |
| Inspector gaps             | 4     |
| Open inspector gaps        | 4     |
| Runtime coverage artifacts | 0     |
| Upstream metadata          | 0     |
| Contract probes            | 4     |
| Decision rows              | 8     |

## Triage Overview

| Class               | Count | P0 | Meaning                                                                                                                                                  |
| ------------------- | ----- | -- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| live-issue          | 0     | 0  | Potential runtime breakage in the target OpenClaw/plugin pair. P0 only when it is not a deprecated compat seam.                                          |
| compat-gap          | 3     | -  | Compatibility behavior is needed but missing from the target OpenClaw compat registry.                                                                   |
| deprecation-warning | 0     | -  | Plugin uses a supported but deprecated compatibility seam; keep it wired while migration exists.                                                         |
| inspector-gap       | 4     | -  | Plugin Inspector needs stronger capture/probe evidence before making contract judgments. Runtime-covered rows are proof-backed and not open report work. |
| upstream-metadata   | 0     | -  | Plugin package or manifest metadata should improve upstream; not a target OpenClaw live break by itself.                                                 |
| fixture-regression  | 0     | -  | Fixture no longer exposes an expected seam; investigate fixture pin or scanner drift.                                                                    |

## P0 Live Issues

_none_

## Other Live Issues

_none_

## Compat Gaps

- P1 **wecom** `compat-gap` `core-compat-adapter`
  - **missing-compat-record**: wecom: compat-dependent behavior lacks registry coverage
  - state: open · compat:missing
  - evidence:
    - api.capture.runtime-registrars

- P1 **wecom** `compat-gap` `core-compat-adapter`
  - **missing-compat-record**: wecom: compat-dependent behavior lacks registry coverage
  - state: open · compat:missing
  - evidence:
    - channel.runtime.envelope-config-metadata

- P1 **wecom** `compat-gap` `core-compat-adapter`
  - **missing-compat-record**: wecom: compat-dependent behavior lacks registry coverage
  - state: open · compat:missing
  - evidence:
    - hook.before_tool_call.terminal-block-approval

## Deprecation Warnings

_none_

## Inspector Proof Gaps

- P1 **wecom** `inspector-gap` `inspector-follow-up`
  - **before-tool-call-probe**: wecom: before_tool_call needs terminal/block/approval probes
  - state: open · compat:untracked
  - evidence:
    - before_tool_call @ index.js:76

- P2 **wecom** `inspector-gap` `inspector-follow-up`
  - **channel-contract-probe**: wecom: channel runtime needs envelope/config probes
  - state: open · compat:untracked
  - evidence:
    - registerChannel @ index.js:27

- P2 **wecom** `inspector-gap` `inspector-follow-up`
  - **package-dependency-install-required**: wecom: cold import requires dependency installation in an isolated workspace
  - state: open · compat:none
  - evidence:
    - @wecom/aibot-node-sdk @ package.json
    - file-type @ package.json
    - pinyin-pro @ package.json
    - undici @ package.json

- P2 **wecom** `inspector-gap` `inspector-follow-up`
  - **registration-capture-gap**: wecom: runtime registrations need capture evidence before final contract judgment
  - state: open · compat:untracked
  - evidence:
    - registerChannel @ index.js:27
    - registerHttpRoute @ index.js:56

## Runtime-Covered Inspector Gaps

_none_

## Upstream Metadata Issues

_none_

## Hard Breakages

_none_

## Target OpenClaw Compat Records

| Metric                   | Value                                                                          |
| ------------------------ | ------------------------------------------------------------------------------ |
| Configured path          | <OPENCLAW_PATH>                                                                |
| Status                   | ok                                                                             |
| Compat registry          | <OPENCLAW_PATH>/src/plugins/compat/registry.ts       |
| Compat records           | 0                                                                              |
| Compat status counts     | -                                                                              |
| Record ids               | -                                                                              |
| Hook registry            | <OPENCLAW_PATH>/src/plugins/hook-types.ts            |
| Hook names               | 0                                                                              |
| API builder              | <OPENCLAW_PATH>/src/plugins/api-builder.ts           |
| API registrars           | 58                                                                             |
| Captured registration    | <OPENCLAW_PATH>/src/plugins/captured-registration.ts |
| Captured registrars      | 5                                                                              |
| Package metadata         | <OPENCLAW_PATH>/package.json                         |
| Plugin SDK exports       | 368                                                                            |
| Manifest types           | <OPENCLAW_PATH>/src/plugins/manifest.ts              |
| Manifest fields          | 0                                                                              |
| Manifest contract fields | 0                                                                              |

## Warnings

_none_

## Suggestions To OpenClaw Compat Layer

| Fixture | Code                                | Level      | Message                                                                                                      | Evidence                                                                                                         | Compat record                                 |
| ------- | ----------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| wecom   | package-dependency-install-required | suggestion | package declares runtime dependencies that must be installed before cold import                              | @wecom/aibot-node-sdk @ package.json, file-type @ package.json, pinyin-pro @ package.json, undici @ package.json | -                                             |
| wecom   | registration-capture-gap            | suggestion | future inspector capture API should record lifecycle, route, gateway, command, and interactive registrations | registerChannel @ index.js:27, registerHttpRoute @ index.js:56                                                   | api.capture.runtime-registrars                |
| wecom   | before-tool-call-probe              | suggestion | add contract probes for before_tool_call terminal, block, and approval semantics                             | before_tool_call @ index.js:76                                                                                   | hook.before_tool_call.terminal-block-approval |
| wecom   | channel-contract-probe              | suggestion | add channel envelope, config-schema, and runtime metadata probes                                             | registerChannel @ index.js:27                                                                                    | channel.runtime.envelope-config-metadata      |
| wecom   | missing-compat-record               | suggestion | fixture depends on a compatibility behavior that is not represented in the target compat registry            | api.capture.runtime-registrars                                                                                   | api.capture.runtime-registrars                |
| wecom   | missing-compat-record               | suggestion | fixture depends on a compatibility behavior that is not represented in the target compat registry            | hook.before_tool_call.terminal-block-approval                                                                    | hook.before_tool_call.terminal-block-approval |
| wecom   | missing-compat-record               | suggestion | fixture depends on a compatibility behavior that is not represented in the target compat registry            | channel.runtime.envelope-config-metadata                                                                         | channel.runtime.envelope-config-metadata      |

## Issue Findings

- P1 **wecom** `inspector-gap` `inspector-follow-up`
  - **before-tool-call-probe**: wecom: before_tool_call needs terminal/block/approval probes
  - state: open · compat:untracked
  - evidence:
    - before_tool_call @ index.js:76

- P1 **wecom** `compat-gap` `core-compat-adapter`
  - **missing-compat-record**: wecom: compat-dependent behavior lacks registry coverage
  - state: open · compat:missing
  - evidence:
    - api.capture.runtime-registrars

- P1 **wecom** `compat-gap` `core-compat-adapter`
  - **missing-compat-record**: wecom: compat-dependent behavior lacks registry coverage
  - state: open · compat:missing
  - evidence:
    - channel.runtime.envelope-config-metadata

- P1 **wecom** `compat-gap` `core-compat-adapter`
  - **missing-compat-record**: wecom: compat-dependent behavior lacks registry coverage
  - state: open · compat:missing
  - evidence:
    - hook.before_tool_call.terminal-block-approval

- P2 **wecom** `inspector-gap` `inspector-follow-up`
  - **channel-contract-probe**: wecom: channel runtime needs envelope/config probes
  - state: open · compat:untracked
  - evidence:
    - registerChannel @ index.js:27

- P2 **wecom** `inspector-gap` `inspector-follow-up`
  - **package-dependency-install-required**: wecom: cold import requires dependency installation in an isolated workspace
  - state: open · compat:none
  - evidence:
    - @wecom/aibot-node-sdk @ package.json
    - file-type @ package.json
    - pinyin-pro @ package.json
    - undici @ package.json

- P2 **wecom** `inspector-gap` `inspector-follow-up`
  - **registration-capture-gap**: wecom: runtime registrations need capture evidence before final contract judgment
  - state: open · compat:untracked
  - evidence:
    - registerChannel @ index.js:27
    - registerHttpRoute @ index.js:56

## Contract Probe Backlog

- P1 **wecom** `hook-runner`
  - contract: Hook returns preserve terminal, block, and approval semantics.
  - id: `hook.before_tool_call.terminal-block-approval:wecom`
  - evidence:
    - before_tool_call @ index.js:76

- P2 **wecom** `inspector-capture-api`
  - contract: External inspector capture records service, route, gateway, command, and interactive registrations.
  - id: `api.capture.runtime-registrars:wecom`
  - evidence:
    - registerChannel @ index.js:27
    - registerHttpRoute @ index.js:56

- P2 **wecom** `channel-runtime`
  - contract: Channel setup, message envelope, sender metadata, and config schema remain stable.
  - id: `channel.runtime.envelope-config-metadata:wecom`
  - evidence:
    - registerChannel @ index.js:27

- P2 **wecom** `package-loader`
  - contract: Inspector installs package dependencies in an isolated workspace before cold import.
  - id: `package.entrypoint.isolated-dependency-install:wecom`
  - evidence:
    - @wecom/aibot-node-sdk @ package.json
    - file-type @ package.json
    - pinyin-pro @ package.json
    - undici @ package.json

## Fixture Seam Inventory

| Fixture | Priority | Seams        | Hooks                                                                                             | Registrations                                    | Manifest contracts |
| ------- | -------- | ------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------ |
| wecom   | high     | dynamic-tool | before_prompt_build, before_tool_call, subagent_delivery_target, subagent_ended, subagent_spawned | registerChannel, registerHttpRoute, registerTool | tools              |

## Decision Matrix

| Fixture | Decision            | Seam                 | Action                                                                                                | Evidence                                             |
| ------- | ------------------- | -------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| wecom   | inspector-follow-up | cold-import          | Install runtime dependencies in an isolated workspace before executing this fixture entrypoint.       | @wecom/aibot-node-sdk, file-type, pinyin-pro, undici |
| wecom   | inspector-follow-up | registration-capture | Expose or mirror a full public API capture shim before treating these runtime-only seams as covered.  | registerChannel, registerHttpRoute                   |
| wecom   | inspector-follow-up | tool-policy          | Probe before_tool_call return shapes before changing tool-call approval or block behavior.            | before_tool_call                                     |
| wecom   | inspector-follow-up | channel-runtime      | Probe channel setup and message envelope contracts before changing channel runtime payloads.          | registerChannel                                      |
| wecom   | no-action           | manifest-contract    | Keep checking this declarative contract in default offline CI.                                        | tools                                                |
| wecom   | core-compat-adapter | compat-registry      | Add or restore a machine-readable OpenClaw compat record before changing this plugin-facing behavior. | api.capture.runtime-registrars                       |
| wecom   | core-compat-adapter | compat-registry      | Add or restore a machine-readable OpenClaw compat record before changing this plugin-facing behavior. | hook.before_tool_call.terminal-block-approval        |
| wecom   | core-compat-adapter | compat-registry      | Add or restore a machine-readable OpenClaw compat record before changing this plugin-facing behavior. | channel.runtime.envelope-config-metadata             |

## Raw Logs

| Fixture | Code                   | Level | Message                                                                               | Evidence                                                                                                                                                                                                                                    | Compat record |
| ------- | ---------------------- | ----- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| wecom   | seam-inventory         | log   | observed 5 hooks, 3 registrations, and 1 manifest contracts                           | hook:before_prompt_build, hook:before_tool_call, hook:subagent_delivery_target, hook:subagent_ended, hook:subagent_spawned, registration:registerChannel, registration:registerHttpRoute, registration:registerTool, manifestContract:tools | -             |
| wecom   | api-registrars-present | log   | all observed api.register* calls exist in the target OpenClaw plugin API builder      | registerChannel, registerHttpRoute, registerTool                                                                                                                                                                                            | -             |
| wecom   | sdk-exports-present    | log   | all observed plugin SDK imports exist in target OpenClaw package exports              | openclaw/plugin-sdk/core, openclaw/plugin-sdk/media-runtime, openclaw/plugin-sdk/setup, openclaw/plugin-sdk/status-helpers                                                                                                                  | -             |
| wecom   | package-metadata       | log   | selected package metadata for plugin contract checks                                  | package.json, @sunnoy/wecom, version:3.4.0                                                                                                                                                                                                  | -             |
| wecom   | declarative-contracts  | log   | fixture declares manifest contracts that can be checked without executing plugin code | tools                                                                                                                                                                                                                                       | -             |
