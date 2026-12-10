#!/usr/bin/env bash
# Build an offline install bundle: plugin files (same set as `npm pack`) plus
# production node_modules installed from package-lock.json.
# Output: dist/<name>-<version>-offline-with-deps.tgz with a top-level `wecom/` dir,
# so `tar -xzf <bundle> -C <openclaw>/extensions` yields extensions/wecom directly.
# The normal `npm pack` / `npm publish` output is not affected.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${OUT_DIR:-$ROOT/dist}"
cd "$ROOT"

[[ -f package-lock.json ]] || { echo "package-lock.json is required" >&2; exit 1; }

NAME="$(node -p "require('./package.json').name.replace(/^@/, '').replace('/', '-')")"
VERSION="$(node -p "require('./package.json').version")"
BUNDLE="$NAME-$VERSION-offline-with-deps.tgz"

WORK="$(mktemp -d "${TMPDIR:-/tmp}/wecom-offline.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

# 1. Plugin files: reuse npm pack so the file list matches the published package.
npm pack --silent --pack-destination "$WORK" >/dev/null
mkdir -p "$WORK/stage/wecom"
tar -xzf "$WORK"/*.tgz -C "$WORK/stage/wecom" --strip-components=1
cp package-lock.json "$WORK/stage/wecom/"

# 2. Production dependencies at the locked versions; openclaw (peer) and dev deps excluded.
(cd "$WORK/stage/wecom" && npm ci --omit=dev --omit=peer --ignore-scripts --no-audit --no-fund --loglevel=error)

# 3. Sanity checks.
NM="$WORK/stage/wecom/node_modules"
[[ ! -e "$NM/openclaw" ]] || { echo "openclaw must not be bundled" >&2; exit 1; }
for dep in $(node -p "Object.keys(require('./package.json').dependencies || {}).join(' ')"); do
  [[ -f "$NM/$dep/package.json" ]] || { echo "missing dependency: $dep" >&2; exit 1; }
done
NATIVE="$(find "$NM" \( -name '*.node' -o -name 'binding.gyp' \) -print)"
[[ -z "$NATIVE" ]] || { echo "native modules found, bundle would be platform specific:" >&2; echo "$NATIVE" >&2; exit 1; }
chmod -R u+rwX,go+rX "$WORK/stage/wecom"

# 4. Archive with neutral ownership and no macOS metadata files.
mkdir -p "$OUT_DIR"
if tar --version 2>/dev/null | grep -q 'GNU tar'; then
  OWNER_OPTS=(--owner=0 --group=0 --numeric-owner)
else
  OWNER_OPTS=(--uid 0 --gid 0)
fi
COPYFILE_DISABLE=1 tar "${OWNER_OPTS[@]}" -czf "$OUT_DIR/$BUNDLE" -C "$WORK/stage" wecom

echo "$OUT_DIR/$BUNDLE"
