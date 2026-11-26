/**
 * Хранилище: данные лежат локально, синхронизации нет.
 */

import { createStore, STORAGE_KEYS } from "../../../extension/src/store.js";

export async function run() {
  const local = new Map();
  const sync = new Map();
  const browserApi = {
    storage: {
      local: {
        async get(key) {
          return local.has(key) ? { [key]: local.get(key) } : {};
        },
        async set(items) {
          for (const [name, value] of Object.entries(items)) {
            local.set(name, value);
          }
        },
        async remove(key) {
          local.delete(key);
        },
      },
      sync: {
        async set(items) {
          for (const [name, value] of Object.entries(items)) {
            sync.set(name, value);
          }
        },
      },
    },
  };

  const store = createStore(browserApi);
  await store.saveSettings({ sendPage: true, theme: "dark", regionRadius: 250 });
  await store.saveModels([
    { id: "m1", name: "Claude", provider: "anthropic", apiKey: "sk-secret" },
  ]);
  await store.saveActiveModelId("m1");
  await store.saveConversations([{ id: "c1", title: "Диалог", messages: [] }]);
  await store.saveRegion({ x: 10, y: 20, radius: 300 });

  return {
    settings: await store.loadSettings(),
    models: await store.loadModels(),
    activeModelId: await store.loadActiveModelId(),
    conversations: await store.loadConversations(),
    region: await store.loadRegion(),
    localKeys: [...local.keys()],
    syncKeys: [...sync.keys()],
    keyInSync: sync.has(STORAGE_KEYS.models),
    apiKeyStoredLocally: JSON.stringify(local.get(STORAGE_KEYS.models)).includes(
      "sk-secret",
    ),
  };
}
