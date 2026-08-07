"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/preload/index.ts
var index_exports = {};
module.exports = __toCommonJS(index_exports);
var import_electron = require("electron");
var api = {
  /** 获取今日数据 */
  getTodayData: () => import_electron.ipcRenderer.invoke("data:getToday"),
  /** 清除今日数据 */
  clearTodayData: () => import_electron.ipcRenderer.invoke("data:clearToday"),
  /** 代理控制 */
  proxy: {
    getStatus: () => import_electron.ipcRenderer.invoke("proxy:getStatus"),
    start: () => import_electron.ipcRenderer.invoke("proxy:start"),
    stop: () => import_electron.ipcRenderer.invoke("proxy:stop")
  },
  /** 监听 usage 更新事件（主进程 → 渲染进程推送） */
  onUsageUpdate: (callback) => {
    const handler = (_event, data) => callback(data);
    import_electron.ipcRenderer.on("usage:updated", handler);
    return () => import_electron.ipcRenderer.removeListener("usage:updated", handler);
  },
  /** 监听代理状态变更 */
  onProxyStatusChange: (callback) => {
    const handler = (_event, status) => callback(status);
    import_electron.ipcRenderer.on("proxy:statusChanged", handler);
    return () => import_electron.ipcRenderer.removeListener("proxy:statusChanged", handler);
  }
};
import_electron.contextBridge.exposeInMainWorld("tokenMeter", api);
