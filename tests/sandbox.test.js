import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { assertPathInsideSandbox } from "../wecom/sandbox.js";

describe("assertPathInsideSandbox", () => {
  const createdDirs = [];

  afterEach(() => {
    while (createdDirs.length > 0) {
      rmSync(createdDirs.pop(), { recursive: true, force: true });
    }
  });

  function makeBase() {
    const base = mkdtempSync(join(tmpdir(), "wecom-sandbox-"));
    createdDirs.push(base);
    return base;
  }

  it("allows a file inside a root that is reached through a symlink", async () => {
    const base = makeBase();
    const realDir = join(base, "real");
    mkdirSync(realDir);
    const alias = join(base, "alias");
    symlinkSync(realDir, alias);
    const filePath = join(realDir, "file.txt");
    writeFileSync(filePath, "ok");

    await assertPathInsideSandbox(filePath, [alias]);
    await assertPathInsideSandbox(join(alias, "file.txt"), [alias]);
  });

  it("rejects a file outside every root", async () => {
    const base = makeBase();
    const root = join(base, "root");
    mkdirSync(root);
    const outside = join(base, "outside.txt");
    writeFileSync(outside, "no");

    await assert.rejects(assertPathInsideSandbox(outside, [root]), /Sandbox violation/);
  });

  it("rejects a symlink inside the root that points outside", async () => {
    const base = makeBase();
    const root = join(base, "root");
    mkdirSync(root);
    const outside = join(base, "secret.txt");
    writeFileSync(outside, "secret");
    const link = join(root, "link.txt");
    symlinkSync(outside, link);

    await assert.rejects(assertPathInsideSandbox(link, [root]), /Sandbox violation/);
  });
});
