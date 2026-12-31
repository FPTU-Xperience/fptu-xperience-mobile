import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";

function load({
  failUpload = false,
  changeAccount = false,
  rejectPatch = false,
} = {}) {
  let generation = 1;
  const calls = [];
  const source = readFileSync(
    new URL("../src/services/profile-artwork.ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require: (name) => {
      if (name === "./apiClient")
        return {
          currentSessionGeneration: () => generation,
          apiFetch: async (path, options) => {
            calls.push(["patch", options.body]);
            if (rejectPatch) throw new Error("STALE_PROFILE");
            return {
              userId: 101,
              version: "v2",
              profile: { ...options.body.profile },
            };
          },
        };
      if (name === "./profile-media")
        return {
          createUploadIntent: async () => {
            calls.push(["intent"]);
            if (changeAccount) generation++;
            return { publicUrl: "https://media.test/base.png" };
          },
          putUploadFile: async () => {
            calls.push(["put"]);
            if (failUpload) throw new Error("Upload failed");
          },
        };
      if (name === "./profile-preferences")
        return { normalizeAppearance: (value) => value };
      if (name === "expo-crypto")
        return { randomUUID: () => "idempotency-test" };
      if (name === "react-native-view-shot") return {};
      throw new Error(name);
    },
  });
  return { ...exports, calls };
}
const snapshot = {
  userId: 101,
  version: "v1",
  editableFields: ["profile.artwork"],
  profile: {
    artwork: {
      schemaVersion: 1,
      avatar: { publishedUrl: "https://media.test/avatar.png" },
    },
  },
};
const publish = (helper) =>
  helper.publishArtwork(
    "101",
    "cover",
    { coverTitle: "Arez." },
    { base: new Uint8Array([1, 2]) },
    snapshot,
    "none",
    null,
  );

test("publishing cover binds image and private editor state atomically while preserving avatar", async () => {
  const helper = load();
  const saved = await publish(helper);
  assert.equal(
    saved.profile.artwork.cover.publishedUrl,
    saved.profile.coverImageUrl,
  );
  assert.equal(saved.profile.artwork.cover.editor.state.coverTitle, "Arez.");
  assert.equal(
    saved.profile.artwork.avatar.publishedUrl,
    snapshot.profile.artwork.avatar.publishedUrl,
  );
  assert.equal(helper.calls.filter(([kind]) => kind === "patch").length, 1);
});
test("failed upload and account change cannot attach an image", async () => {
  for (const options of [{ failUpload: true }, { changeAccount: true }]) {
    const helper = load(options);
    await assert.rejects(publish(helper));
    assert.equal(
      helper.calls.some(([kind]) => kind === "patch"),
      false,
    );
  }
});
test("a remote profile change is surfaced without a blind overwrite retry", async () => {
  const helper = load({ rejectPatch: true });
  await assert.rejects(publish(helper), /STALE_PROFILE/);
  assert.equal(helper.calls.filter(([kind]) => kind === "patch").length, 1);
});
test("foreign cover editor disables device-local decorations", () => {
  const helper = load();
  const result = helper.editorAppearance(
    { coverTitle: "Stale" },
    {
      schemaVersion: 1,
      cover: {
        publishedUrl: "https://media.test/a.png",
        editor: { client: "web", state: {} },
      },
    },
    "cover",
    "https://media.test/a.png",
  );
  assert.equal(result.coverMode, "photo");
  assert.equal(result.coverTextVisible, false);
  assert.equal(result.coverShape, "none");
});
