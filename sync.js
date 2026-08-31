/*
 * Project: Tower Maintenance System
 * File: js/sync/sync.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Google Sheets synchronization (push/pull)
 */

import { CONFIG } from '../core/config.js';
import { DB } from '../core/db.js';
import { Schema } from '../core/schema.js';
import { U } from '../core/utils.js';
import { Log } from '../modules/settings.js';
import { DriveBackup } from '../backup/drive.js';

export const Sync = {
  KL: 'water_sync_last_modified',
  KLM: 'water_sync_local_modified',
  pushTimer: null,
  pushing: false,
  pulling: false,
  pollTimer: null,
  _lastPullAt: 0,
  PULL_COOLDOWN: 8000,
  DB_NAME: 'water_sync_queue',
  STORE_NAME: 'requests',

  url() { return CONFIG.SHEET_URL; },

  async registerBackgroundSync() {
    if ('serviceWorker' in navigator && 'SyncManager' in window) {
      try {
        const registration = await navigator.serviceWorker.ready;
        await registration.sync.register('push-queue');
        console.log('Background sync registered');
      } catch (e) { console.warn('Background sync registration failed', e); }
    }
  },

  async storeRequest(data) {
    try {
      const db = await this._openDB();
      const tx = db.transaction(this.STORE_NAME, 'readwrite');
      const store = tx.objectStore(this.STORE_NAME);
      await store.add({ id: Date.now() + '_' + Math.random().toString(36).substr(2, 6), data, timestamp: Date.now() });
      await tx.done;
    } catch(e) { console.warn('storeRequest error', e); }
  },

  async getPendingRequests() {
    try {
      const db = await this._openDB();
      const tx = db.transaction(this.STORE_NAME, 'readonly');
      const store = tx.objectStore(this.STORE_NAME);
      return await store.getAll();
    } catch(e) { return []; }
  },

  async deleteRequest(id) {
    try {
      const db = await this._openDB();
      const tx = db.transaction(this.STORE_NAME, 'readwrite');
      const store = tx.objectStore(this.STORE_NAME);
      await store.delete(id);
      await tx.done;
    } catch(e) {}
  },

  _openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, 1);
      request.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(this.STORE_NAME)) {
          db.createObjectStore(this.STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  markLocalModified() {
    try { localStorage.setItem(this.KLM, String(Date.now())); } catch(e) {}
  },

  schedulePush() {
    if (!this.url()) return;
    this.markLocalModified();
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => this.push(), 1500);
  },

  async push() {
    const url = this.url();
    if (!url) return;
    if (this.pushing || this.pulling) {
      clearTimeout(this.pushTimer);
      this.pushTimer = setTimeout(() => this.push(), 900);
      return;
    }
    const d = await DB.get();
    if (!d) return;
    this.pushing = true;
    this.status('sync');
    const payload = { action: 'push', data: d };
    try {
      const res = await fetch(url, { method: 'POST', body: JSON.stringify(payload) });
      const j = await res.json();
      if (j && j.ok) {
        localStorage.setItem(this.KL, j.lastModified);
        this.status('ok');
        if (typeof DriveBackup !== 'undefined') DriveBackup.onPushSuccess(d);
        const pending = await this.getPendingRequests();
        for (const req of pending) await this.deleteRequest(req.id);
      } else {
        this.status('err');
        await this.storeRequest(payload);
        await this.registerBackgroundSync();
        U.toast('فشل الرفع، سيتم إعادة المحاولة لاحقاً تلقائياً', 'warn');
      }
    } catch(e) {
      console.warn('Sync.push error', e);
      this.status('err');
      await this.storeRequest(payload);
      await this.registerBackgroundSync();
      U.toast('تعذّر الاتصال، تم حفظ الطلب للمزامنة الخلفية', 'warn');
    }
    this.pushing = false;
  },

  async forcePushNow() {
    if (!this.url()) { U.toast('لا يوجد رابط مزامنة', 'err'); return; }
    const pending = await this.getPendingRequests();
    if (pending.length) {
      U.toast('جارٍ إرسال ' + pending.length + ' طلب معلق...', 'info');
      for (const req of pending) {
        try {
          const res = await fetch(this.url(), { method: 'POST', body: JSON.stringify(req.data) });
          const j = await res.json();
          if (j && j.ok) await this.deleteRequest(req.id);
        } catch(e) {}
      }
    }
    await this.push();
  },

  async pull(silent) {
    const url = this.url();
    if (!url) return;
    if (this.pulling || this.pushing) return;
    const now = Date.now();
    if (now - this._lastPullAt < this.PULL_COOLDOWN) return;
    this._lastPullAt = now;
    this.pulling = true;
    try {
      const res = await fetch(url);
      const remote = await res.json();
      if (!remote) throw new Error('empty');
      if (!Schema.validate(remote)) {
        console.warn('Sync.pull: remote data invalid', remote);
        if (typeof Log !== 'undefined') Log.note('⚠️ مزامنة: بيانات الشيت غير صالحة');
        this.status('ok');
        this.pulling = false;
        return;
      }
      if (this._remoteIsNewer(remote)) {
        await this.applyRemote(remote);
        if (remote.lastModified) {
          localStorage.setItem(this.KL, remote.lastModified);
          localStorage.setItem(this.KLM, String(new Date(remote.lastModified).getTime()));
        }
        this.status('ok');
        if (!silent) U.toast('تم تحديث البيانات من جوجل شيت', 'ok');
      } else {
        this.status('ok');
      }
    } catch(e) {
      console.warn('Sync.pull error', e);
      this.status('err');
      if (!silent) U.toast('تعذّر الاتصال بجوجل شيت', 'err');
    }
    this.pulling = false;
  },

  async forcePull() {
    const url = this.url();
    if (!url) { U.toast('لا يوجد رابط مزامنة', 'err'); return; }
    if (this.pulling || this.pushing) { U.toast('يوجد مزامنة جارية', 'warn'); return; }
    const kw = prompt('⚠️ تحذير: سيتم استبدال البيانات المحلية ببيانات جوجل شيت بالكامل.\n\nاكتب بالضبط: haitham للمتابعة، أو اضغط إلغاء للتراجع.');
    if (kw !== 'haitham') { U.toast('تم إلغاء الاستيراد', 'info'); return; }
    this.pulling = true;
    this.status('sync');
    try {
      const res = await fetch(url);
      const remote = await res.json();
      if (remote && Schema.validate(remote)) {
        await this.applyRemote(remote, true);
        if (remote.lastModified) {
          localStorage.setItem(this.KL, remote.lastModified);
          localStorage.setItem(this.KLM, String(new Date(remote.lastModified).getTime()));
        }
        this.status('ok');
        U.toast('تم استيراد جميع البيانات بنجاح', 'ok');
      } else {
        U.toast('بيانات الشيت غير صالحة', 'warn');
        this.status('err');
      }
    } catch(e) {
      U.toast('تعذّر الاتصال', 'err');
      this.status('err');
    }
    this.pulling = false;
  },

  _remoteIsNewer(remote) {
    const knownRemoteTs = localStorage.getItem(this.KL);
    if (remote.lastModified && knownRemoteTs && remote.lastModified === knownRemoteTs) return false;
    const localModTs = Number(localStorage.getItem(this.KLM) || 0);
    const remoteModTs = remote.lastModified ? new Date(remote.lastModified).getTime() : 0;
    if (localModTs > 0 && remoteModTs > 0 && localModTs > remoteModTs) return false;
    const local = DB.get();
    const remotePayLen = Array.isArray(remote.paymentsLog) ? remote.paymentsLog.length : 0;
    const localPayLen = Array.isArray(local && local.paymentsLog) ? local.paymentsLog.length : 0;
    if (localPayLen > remotePayLen) return false;
    const remoteLastPay = remotePayLen > 0 ? remote.paymentsLog[remotePayLen - 1].id : '';
    const localLastPay = localPayLen > 0 ? local.paymentsLog[localPayLen - 1].id : '';
    const tsChanged = remote.lastModified && remote.lastModified !== knownRemoteTs;
    const payChanged = remotePayLen !== localPayLen || remoteLastPay !== localLastPay;
    return tsChanged || payChanged;
  },

  _recalc(a) {
    a.totalDue = (Number(a.duePeriod) || 0);
    a.remaining = (Number(a.previousBalance) || 0) + (Number(a.duePeriod) || 0) - (Number(a.paidAmount) || 0);
    return a;
  },

  _mergeApts(localApts, remoteApts, force) {
    if (!Array.isArray(remoteApts)) return localApts;
    if (!force && !remoteApts.length) return localApts;
    if (force) return remoteApts.map(a => this._recalc({ ...a }));
    const localMap = {};
    localApts.forEach(a => { localMap[a.id] = a; });
    return remoteApts.map(ra => {
      const la = localMap[ra.id];
      if (!la) return this._recalc({ ...ra });
      const safePaid = Math.max(Number(ra.paidAmount) || 0, Number(la.paidAmount) || 0);
      const safeBalance = (ra.previousBalance !== undefined && ra.previousBalance !== null) ? Number(ra.previousBalance) : Number(la.previousBalance || 0);
      const safeCurrent = Math.max(Number(ra.currentReading) || 0, Number(la.currentReading) || 0);
      const safePrev = Math.max(Number(ra.previousReading) || 0, Number(la.previousReading) || 0);
      const merged = { ...la, ...ra, paidAmount: safePaid, previousBalance: safeBalance, currentReading: safeCurrent, previousReading: safePrev };
      return this._recalc(merged);
    });
  },

  _mergeLogs(localLog, remoteLog, force) {
    if (!Array.isArray(remoteLog)) return localLog;
    if (force) return remoteLog;
    const localIds = new Set((localLog || []).map(x => x.id));
    const toAdd = remoteLog.filter(x => x.id && !localIds.has(x.id));
    if (!toAdd.length) return localLog;
    return [...(localLog || []), ...toAdd].sort((a, b) => new Date(a.date) - new Date(b.date));
  },

  async applyRemote(r, force = false) {
    const d = await DB.get();
    if (!d) return;
    if (r.meta) {
      d.meta.buildingName = r.meta.buildingName || d.meta.buildingName;
      d.meta.currency = r.meta.currency || d.meta.currency;
      if (Array.isArray(r.meta.waterAptNumbers) && (force || r.meta.waterAptNumbers.length)) d.meta.waterAptNumbers = r.meta.waterAptNumbers;
      if (Array.isArray(r.meta.maintenanceAptNumbers) && (force || r.meta.maintenanceAptNumbers.length)) d.meta.maintenanceAptNumbers = r.meta.maintenanceAptNumbers;
    }
    if (r.currentPeriod && r.currentPeriod.label) d.currentPeriod = r.currentPeriod;
    if (r.water) {
      d.water.apartments = this._mergeApts(d.water.apartments, r.water.apartments, force);
      if (Array.isArray(r.water.trucks) && (force || r.water.trucks.length || !d.water.trucks.length)) d.water.trucks = r.water.trucks;
    }
    if (r.maintenance) {
      d.maintenance.apartments = this._mergeApts(d.maintenance.apartments, r.maintenance.apartments, force);
      if (Array.isArray(r.maintenance.items) && (force || r.maintenance.items.length || !d.maintenance.items.length)) d.maintenance.items = r.maintenance.items;
    }
    d.paymentsLog = this._mergeLogs(d.paymentsLog, r.paymentsLog, force);
    if (Array.isArray(d.paymentsLog) && d.paymentsLog.length > 30) {
      const toArchive = d.paymentsLog.slice(0, d.paymentsLog.length - 30);
      if (!d.history) d.history = [];
      d.history.push({ periodLabel: d.currentPeriod.label, closedAt: new Date().toISOString(), archivedPayments: toArchive });
      d.paymentsLog = d.paymentsLog.slice(-30);
    }
    await DB.save(d, { skipPush: true, skipLog: true });
    if (typeof Log !== 'undefined') Log.note(force ? '⇅ استيراد إجباري من جوجل شيت' : '⇅ تحديث تلقائي من جوجل شيت');
    await window.App.calcCurrent();
  },

  status(s) {
    const el = document.getElementById('sync-ind');
    if (!el) return;
    const m = { sync: ['fa-rotate fa-spin', 'جارِ المزامنة...'], ok: ['fa-circle-check', 'متصل'], err: ['fa-triangle-exclamation', 'تعذّر الاتصال'] };
    const c = m[s] || m.ok;
    el.innerHTML = '<i class="fas ' + c[0] + '"></i> ' + c[1];
    el.style.color = s === 'err' ? 'var(--err)' : (s === 'sync' ? 'var(--muted)' : 'var(--ok)');
  },

  start() {
    if (!this.url()) return;
    setTimeout(() => this.pull(true), 2000);
    clearInterval(this.pollTimer);
    this.pollTimer = setInterval(() => this.pull(true), 15000);
    this.registerBackgroundSync();
  },

  stop() {
    clearInterval(this.pollTimer);
    this.pollTimer = null;
  }
};