/**
 * Хранилище расширения.
 *
 * Всё лежит в `storage.local`: ключи API и содержимое диалогов не должны
 * уезжать на другие устройства. Синхронизация (`storage.sync`) не
 * используется вовсе — это решение владельца по приватности.
 */

import { normalizeSettings } from "./settings.js";

/** Ключи в `storage.local`. */
export const STORAGE_KEYS = {
  settings: "settings",
  models: "models",
  activeModelId: "activeModelId",
  conversations: "conversations",
  activeConversationId: "activeConversationId",
  region: "region",
};

/**
 * Создать хранилище поверх `browser.storage.local`.
 * Другие области намеренно не трогаются: синхронизации у расширения нет.
 */
export function createStore(browserApi) {
  const area = browserApi?.storage?.local;
  if (!area) {
    throw new Error("browser.storage.local недоступен");
  }

  async function load(key, fallback) {
    const bag = await area.get(key);
    const value = bag ? bag[key] : undefined;
    return value === undefined ? fallback : value;
  }

  async function save(key, value) {
    await area.set({ [key]: value });
  }

  async function remove(key) {
    await area.remove(key);
  }

  return {
    load,
    save,
    remove,
    async loadSettings() {
      return normalizeSettings(await load(STORAGE_KEYS.settings, {}));
    },
    saveSettings(settings) {
      return save(STORAGE_KEYS.settings, normalizeSettings(settings));
    },
    async loadModels() {
      const models = await load(STORAGE_KEYS.models, []);
      return Array.isArray(models) ? models : [];
    },
    saveModels(models) {
      return save(STORAGE_KEYS.models, Array.isArray(models) ? models : []);
    },
    async loadActiveModelId() {
      return (await load(STORAGE_KEYS.activeModelId, "")) || "";
    },
    saveActiveModelId(id) {
      return save(STORAGE_KEYS.activeModelId, String(id ?? ""));
    },
    async loadConversations() {
      const list = await load(STORAGE_KEYS.conversations, []);
      return Array.isArray(list) ? list : [];
    },
    saveConversations(list) {
      return save(STORAGE_KEYS.conversations, Array.isArray(list) ? list : []);
    },
    async loadActiveConversationId() {
      return (await load(STORAGE_KEYS.activeConversationId, "")) || "";
    },
    saveActiveConversationId(id) {
      return save(STORAGE_KEYS.activeConversationId, String(id ?? ""));
    },
    async loadRegion() {
      return (await load(STORAGE_KEYS.region, null)) ?? null;
    },
    saveRegion(region) {
      return save(STORAGE_KEYS.region, region ?? null);
    },
  };
}
