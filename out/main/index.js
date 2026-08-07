"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main/index.ts
var index_exports = {};
__export(index_exports, {
  mainWindow: () => mainWindow
});
module.exports = __toCommonJS(index_exports);
var import_electron2 = require("electron");
var import_path = require("path");

// src/main/ipc-handlers.ts
var import_electron = require("electron");
var todayData = {
  date: (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
  totalInputTokens: 0,
  totalOutputTokens: 0,
  totalCost: 0,
  conversations: []
};
function setupIpcHandlers() {
  import_electron.ipcMain.handle("usage:add", (_event, usage) => {
    todayData.totalInputTokens += usage.inputTokens;
    todayData.totalOutputTokens += usage.outputTokens;
    todayData.totalCost += usage.cost?.usd ?? 0;
    todayData.conversations.push({
      model: usage.model,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      timestamp: usage.timestamp,
      cost: usage.cost?.usd ?? 0
    });
    if (todayData.conversations.length > 2e3) {
      todayData.conversations = todayData.conversations.slice(-2e3);
    }
    return { success: true };
  });
  import_electron.ipcMain.handle("data:getToday", () => {
    const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    if (todayData.date !== today) {
      todayData = {
        date: today,
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalCost: 0,
        conversations: []
      };
    }
    return todayData;
  });
  import_electron.ipcMain.handle("data:clearToday", () => {
    todayData.totalInputTokens = 0;
    todayData.totalOutputTokens = 0;
    todayData.totalCost = 0;
    todayData.conversations = [];
    return { success: true };
  });
  import_electron.ipcMain.handle("proxy:getStatus", () => {
    return { running: false, port: 7890 };
  });
  import_electron.ipcMain.handle("proxy:start", () => {
    return { success: true, port: 7890 };
  });
  import_electron.ipcMain.handle("proxy:stop", () => {
    return { success: true };
  });
}

// src/main/index.ts
var mainWindow = null;
function createWindow() {
  mainWindow = new import_electron2.BrowserWindow({
    width: 440,
    height: 720,
    minWidth: 360,
    minHeight: 500,
    title: "Token Meter",
    backgroundColor: "#0d0e16",
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 12, y: 12 },
    webPreferences: {
      preload: (0, import_path.join)(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile((0, import_path.join)(__dirname, "../renderer/index.html"));
  }
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    import_electron2.shell.openExternal(url);
    return { action: "deny" };
  });
}
import_electron2.app.whenReady().then(() => {
  setupIpcHandlers();
  createWindow();
  import_electron2.app.on("activate", () => {
    if (import_electron2.BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
import_electron2.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    import_electron2.app.quit();
  }
});
var gotLock = import_electron2.app.requestSingleInstanceLock();
if (!gotLock) {
  import_electron2.app.quit();
} else {
  import_electron2.app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  mainWindow
});
