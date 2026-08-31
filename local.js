/*
 * Project: Tower Maintenance System
 * File: js/backup/local.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Daily local backups (snapshots)
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';

export const Backup = {
  KP: 'water_autobk_',
  MAX_DAILY: 10,

  _dayKey(ts) {
    const d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },

  _load() {
    const out = [];
    try {
      const raw = localStorage.getItem(this.KP + 'daily');
      if (raw) return JSON.parse(raw);
    } catch(e) {}
    // Migrate old format if any
    for (let i = 0; i < 5; i++) {
      try {
        const s = localStorage.getItem(this.KP + i);
        if (s) {
          const o = JSON.parse(s);
          out.push({ ts: o.ts, dayKey: this._dayKey(o.ts), data: o.data });
          localStorage.removeItem(this.KP + i);
        }
      } catch(e) {}
    }
    return out.sort((a, b) => b.ts - a.ts);
  },

  _save(arr) {
    try { localStorage.setItem(this.KP + 'daily', JSON.stringify(arr)); } catch(e) {}
  },

  maybeSnapshot(db) {
    try {
      const today = this._dayKey();
      let arr = this._load();
      const idx = arr.findIndex(x => x.dayKey === today);
      const entry = { ts: Date.now(), dayKey: today, data: JSON.parse(JSON.stringify(db)) };
      if (idx >= 0) arr[idx] = entry;
      else arr.unshift(entry);
      arr.sort((a, b) => b.ts - a.ts);
      arr = arr.slice(0, this.MAX_DAILY);
      this._save(arr);
    } catch(e) {}
  },

  list() {
    return this._load().sort((a, b) => b.ts - a.ts);
  },

  restore(dayKey) {
    try {
      const arr = this._load();
      const entry = arr.find(x => x.dayKey === dayKey);
      if (!entry) { U.toast('النسخة غير موجودة', 'err'); return; }
      const dt = new Date(entry.ts).toLocaleString('ar-EG');
      const kw = prompt('⚠️ تحذير: سيتم استبدال بياناتك الحالية بالكامل بالنسخة المحفوظة بتاريخ:\n' + dt + '\n\nاكتب بالضبط: haitham للمتابعة، أو اضغط إلغاء للتراجع.');
      if (kw !== 'haitham') { U.toast('تم إلغاء الاسترجاع', 'info'); return; }
      DB.save(entry.data, { skipPush: true, skipLog: true });
      DB._c = null;
      window.App.calcCurrent();
      U.toast('تم الاسترجاع بنجاح من نسخة ' + entry.dayKey, 'ok');
    } catch(e) {
      U.toast('تعذّر الاسترجاع', 'err');
    }
  },

  renderList() {
    const el = document.getElementById('bk-list');
    if (!el) return;
    const items = this.list();
    if (!items.length) {
      el.innerHTML = '<p style="font-size:.78rem;color:var(--muted)">لا توجد نسخ احتياطية يومية بعد.</p>';
      return;
    }
    el.innerHTML = items.map(it => {
      const isToday = it.dayKey === this._dayKey();
      const label = isToday ? '<span style="background:var(--ok-d);color:var(--ok);font-size:.65rem;padding:2px 6px;border-radius:10px;font-weight:700">اليوم</span>' : '';
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 12px;background:rgba(255,255,255,.03);border-radius:var(--rs);font-size:.8rem;border:1px solid var(--border);margin-bottom:4px"><div style="display:flex;flex-direction:column;gap:2px"><span style="font-weight:700">' + it.dayKey + ' ' + label + '</span><span style="font-size:.7rem;color:var(--muted)">آخر تحديث: ' + new Date(it.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + '</span></div><button class="btn btn-sm" onclick="window.Backup.restore(\'' + it.dayKey + '\')"><i class="fas fa-rotate-left"></i> استرجاع</button></div>';
    }).join('');
  }
};