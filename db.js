/*
 * Project: Tower Maintenance System
 * File: js/core/db.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Database operations (get, save, import/export)
 */

import { CONFIG } from './config.js';
import { Schema } from './schema.js';
import { Compress } from './compress.js';
import { U } from './utils.js';
import { Log } from '../modules/settings.js'; // will be imported later, but we use a placeholder

export const DB = {
  K: 'water_accounting_db_v2',
  _c: null,

  def(n, cur, per, wn) {
    const wa = wn.map((x, i) => ({ id: 'w_' + i, number: x, previousReading: 0, currentReading: 0, consumption: 0, percentage: 0, duePeriod: 0, previousBalance: 0, totalDue: 0, paidAmount: 0, remaining: 0 }));
    const mn = [...new Set(wn.map(String))];
    const ma = mn.map((x, i) => ({ id: 'm_' + i, number: x, previousBalance: 0, duePeriod: 0, totalDue: 0, paidAmount: 0, remaining: 0, redirectTo: null }));
    return {
      meta: { version: '3.0', buildingName: n, currency: cur, waterAptNumbers: wn, maintenanceAptNumbers: mn, createdAt: new Date().toISOString(), lastBackupAt: null, sheetUrl: CONFIG.SHEET_URL },
      currentPeriod: { label: per, startedAt: new Date().toISOString() },
      water: { apartments: wa, trucks: [] },
      maintenance: { apartments: ma, items: [] },
      paymentsLog: [],
      history: []
    };
  },

  valid(d) { return Schema.validate(d); },

  migrate(d) {
    d.meta.sheetUrl = CONFIG.SHEET_URL;
    delete d.elevator;
    delete d.meta.elevatorAptNumbers;
    if (Array.isArray(d.history)) d.history.forEach(h => { delete h.elevSnap; });
    if (Array.isArray(d.paymentsLog)) d.paymentsLog = d.paymentsLog.filter(p => p.type !== 'elevator' && p.type !== 'elevator_adjustment' && p.type !== 'elevator_free');
    d.meta.version = '3.0';
    if (!d.meta.maintenanceAptNumbers) d.meta.maintenanceAptNumbers = [...new Set(d.meta.waterAptNumbers.map(String))];
    if (!d.maintenance || !Array.isArray(d.maintenance.apartments)) d.maintenance = { apartments: [], items: [] };
    if (!Array.isArray(d.maintenance.items)) d.maintenance.items = [];
    d.meta.maintenanceAptNumbers.forEach((n, i) => {
      if (!d.maintenance.apartments.some(a => String(a.number) === String(n))) {
        d.maintenance.apartments.push({ id: 'm_' + Date.now() + '_' + i, number: n, previousBalance: 0, duePeriod: 0, totalDue: 0, paidAmount: 0, remaining: 0, redirectTo: null });
      }
    });
    if (Array.isArray(d.water.apartments)) {
      d.water.apartments.forEach(a => {
        if (!d.meta.waterAptNumbers.some(n => String(n) === String(a.number))) d.meta.waterAptNumbers.push(a.number);
      });
    }
    if (Array.isArray(d.maintenance.apartments)) {
      d.maintenance.apartments.forEach(a => {
        if (!d.meta.maintenanceAptNumbers.some(n => String(n) === String(a.number))) d.meta.maintenanceAptNumbers.push(a.number);
      });
    }
    return d;
  },

  async get() {
    if (this._c) return this._c;
    try {
      const stored = localStorage.getItem(this.K);
      if (stored) {
        const parsed = await Compress.retrieve(stored);
        if (parsed && this.valid(parsed)) {
          this._c = this.migrate(parsed);
          return this._c;
        }
        console.warn('DB.get: stored data invalid, backing up');
        try { localStorage.setItem(this.K + '_corrupt_backup_' + Date.now(), stored); } catch(e2) {}
        document.getElementById('warn-banner').classList.remove('hidden');
        return null;
      }
    } catch(e) { document.getElementById('warn-banner').classList.remove('hidden'); }
    return null;
  },

  async save(db, opts) {
    opts = opts || {};
    if (!opts.skipLog && typeof Log !== 'undefined') Log.push(this._c, db);
    this._c = db;

    if (Array.isArray(db.paymentsLog) && db.paymentsLog.length > 30) {
      const toArchive = db.paymentsLog.slice(0, db.paymentsLog.length - 30);
      if (!db.history) db.history = [];
      db.history.push({ periodLabel: db.currentPeriod.label, closedAt: new Date().toISOString(), archivedPayments: toArchive });
      db.paymentsLog = db.paymentsLog.slice(-30);
    }

    try {
      const compressed = await Compress.prepare(db);
      localStorage.setItem(this.K, compressed);
      const el = document.getElementById('save-ind');
      el.classList.add('show');
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.remove('show'), 2000);
      document.getElementById('warn-banner').classList.add('hidden');
      if (typeof Backup !== 'undefined') Backup.maybeSnapshot(db);
    } catch(e) {
      document.getElementById('warn-banner').classList.remove('hidden');
      console.error('DB.save error', e);
    }

    if (!opts.skipPush && typeof Sync !== 'undefined') {
      Sync.markLocalModified();
      Sync.schedulePush();
    }
  },

  exportJSON() {
    const d = this.get();
    if (!d) return;
    d.meta.lastBackupAt = new Date().toISOString();
    this.save(d);
    const b = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
    const u = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = u;
    a.download = 'backup_' + d.meta.buildingName + '.json';
    a.click();
    URL.revokeObjectURL(u);
    U.toast('تم التصدير', 'ok');
  },

  triggerImport() {
    document.getElementById('imp-f').click();
  },

  handleImport(ev) {
    const f = ev.target.files[0];
    if (!f) return;
    const kw = prompt('⚠️ تحذير: سيتم استبدال جميع بياناتك الحالية ببيانات الملف المستورد.\n\nاكتب بالضبط: haitham للمتابعة، أو اضغط إلغاء للتراجع.');
    if (kw !== 'haitham') {
      ev.target.value = '';
      U.toast('تم إلغاء الاستيراد', 'info');
      return;
    }
    const r = new FileReader();
    r.onload = async e => {
      try {
        const d = JSON.parse(e.target.result);
        if (!Schema.validate(d)) throw new Error('Invalid schema');
        await this.save(d, { skipPush: true, skipLog: true });
        this._c = null;
        await window.App.calcCurrent();
        U.toast('تم الاستيراد بنجاح', 'ok');
      } catch(err) {
        U.toast('ملف غير صالح', 'err');
      }
    };
    r.readAsText(f);
    ev.target.value = '';
  }
};