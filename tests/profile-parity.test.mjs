import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";

function load(name, mocks = {}) {
  const source = readFileSync(
    new URL(`../src/services/${name}.ts`, import.meta.url),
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
    URL,
    console,
    require: (id) => {
      if (id in mocks) return mocks[id];
      if (id === "expo-crypto") return { randomUUID: () => "request-key" };
      throw new Error(`Missing dependency ${id}`);
    },
    globalThis: mocks.globalThis ?? {},
  });
  return exports;
}

test("certificate pagination preserves the complete page and rejects invalid pages", async () => {
  const requests = [];
  const service = load("profile-certificates", {
    "@/services/apiClient": {
      apiFetch: async (path) => {
        requests.push(path);
        return { items: [{ id: "second-activity" }], hasMore: true };
      },
    },
  });
  assert.equal(
    (await service.fetchCertificates(2)).items[0].id,
    "second-activity",
  );
  assert.equal(requests[0], "/api/activities/certificates/me?page=2");
  await assert.rejects(service.fetchCertificates(0));
  await assert.rejects(service.fetchCertificates(1.5));
  assert.equal(requests.length, 1);
});

test("certificate display writes keep the current version and unchanged decorations", async () => {
  let sent;
  const current = {
    version: "current-version",
    badgeId: "old-badge",
    frameId: "old-frame",
    badgeX: 70,
    badgeY: 30,
    badgeSize: 16,
    badgePng: "png",
    framePng: "frame",
  };
  const service = load("profile-certificates", {
    "@/services/apiClient": {
      apiFetch: async (path, options) => {
        sent = { path, ...options };
        return { ...current, ...options.body, version: "new-version" };
      },
    },
  });
  await service.saveCertificateDisplay(current, { badgeX: 90 });
  assert.deepEqual(JSON.parse(JSON.stringify(sent.body)), {
    expectedVersion: "current-version",
    badgeId: "old-badge",
    frameId: "old-frame",
    badgeX: 90,
    badgeY: 30,
    badgeSize: 16,
  });
  assert.equal(sent.headers["Idempotency-Key"], "request-key");
  assert.equal(current.badgeX, 70);
});

test("invalid badge geometry never reaches the server; a conflict is not silently overwritten", async () => {
  let calls = 0;
  const conflict = new Error("STALE_CERTIFICATE_DISPLAY");
  const service = load("profile-certificates", {
    "@/services/apiClient": {
      apiFetch: async () => {
        calls++;
        throw conflict;
      },
    },
  });
  const current = {
    version: "stale",
    badgeId: null,
    frameId: null,
    badgeX: 50,
    badgeY: 50,
    badgeSize: 20,
  };
  assert.throws(() =>
    service.saveCertificateDisplay(current, { badgeSize: 41 }),
  );
  assert.equal(calls, 0);
  await assert.rejects(
    service.saveCertificateDisplay(current, { badgeId: "badge" }),
    (error) => error === conflict,
  );
  assert.equal(calls, 1);
});

test("reminder preferences require a supported value and server confirmation", async () => {
  let response = 30;
  const service = load("profile-certificates", {
    "@/services/apiClient": {
      apiFetch: async () => ({ leadMinutes: response }),
    },
  });
  assert.equal(await service.fetchReminderPreference(), 30);
  await assert.rejects(service.saveReminderPreference(15));
  response = 45;
  await assert.rejects(service.fetchReminderPreference());
});

test("appearance validates colors and geometry before persistence", () => {
  const service = load("profile-preferences", {
    "react-native": { Platform: { OS: "web" } },
  });
  assert.equal(service.normalizeAppearance({}).coverTextSize, 25);
  assert.throws(() => service.normalizeAppearance({ coverColor: "red" }));
  assert.throws(() => service.normalizeAppearance({ shapeX: NaN }));
  assert.throws(() => service.normalizeAppearance({ coverTextSize: 200 }));
  assert.throws(() =>
    service.normalizeAppearance({
      coverShapeAsset: "https://unowned.example.test/shape.svg",
    }),
  );
});

test("device preferences are isolated by account and a storage error propagates", async () => {
  const saved = new Map();
  const storage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  };
  const service = load("profile-preferences", {
    "react-native": { Platform: { OS: "web" } },
    globalThis: { localStorage: storage },
  });
  await service.writeProfilePreference("alice", "featured", ["cert-1"]);
  await service.writeProfilePreference("bob", "featured", ["cert-2"]);
  assert.equal(
    (await service.readProfilePreference("alice", "featured", []))[0],
    "cert-1",
  );
  assert.equal(
    (await service.readProfilePreference("bob", "featured", []))[0],
    "cert-2",
  );
  await service.writeProfilePreference("name%", "featured", ["percent"]);
  await service.writeProfilePreference("name_25", "featured", ["underscore"]);
  assert.equal(
    (await service.readProfilePreference("name%", "featured", []))[0],
    "percent",
  );
  assert.equal(
    (await service.readProfilePreference("name_25", "featured", []))[0],
    "underscore",
  );
  storage.setItem = () => {
    throw new Error("quota");
  };
  await assert.rejects(
    service.writeProfilePreference("alice", "featured", []),
    /quota/,
  );
});
