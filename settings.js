/*
 * Project: Tower Maintenance System
 * File: js/modules/settings.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Settings, rollover, and log management
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';
import { Water } from './water.js';
import { Maint } from './maintenance.js';
import { Backup } from '../backup/local.js';
import { DriveBackup } from '../backup/drive.js';
import { PWA } from '../pwa/pwa.js';

export const Log = {
  EK: 'water_activity_log',
  MAX_UNDO: 40,
  MAX_ENTRIES: 300,
  stack: [],
  entries: [],
  labels: { water: 'مياه', maintenance: 'صيانة' },

  load() {
    try { const s = localStorage.getItem(this.EK); if (s) this.entries = JSON.parse(s); } catch(e) {}
  },

  _persist() {
    try { localStorage.setItem(this.EK, JSON.stringify(this.entries.slice(0, this.MAX_ENTRIES))); } catch(e) {}
  },

  push(oldD, newD) {
    if (oldD === undefined || oldD === null) return;
    const desc = this._describe(oldD, newD);
    this.stack.push({ ts: Date.now(), desc, snap: JSON.stringify(oldD) });
    if (this.stack.length > this.MAX_UNDO) this.stack.shift();
    this.entries.unshift({ ts: Date.now(), desc });
    if (this.entries.length > this.MAX_ENTRIES) this.entries.length = this.MAX_ENTRIES;
    this._persist();
    this._renderBtn();
  },

  note(desc) {
    this.entries.unshift({ ts: Date.now(), desc });
    if (this.entries.length > this.MAX_ENTRIES) this.entries.length = this.MAX_ENTRIES;
    this._persist();
    this._renderBtn();
  },

  undo() {
    if (!this.stack.length) { U.toast('لا يوجد إجراء حديث للتراجع عنه', 'warn'); return; }
    const last = this.stack.pop();
    let d;
    try { d = JSON.parse(last.snap); } catch(e) { U.toast('تعذّر التراجع عن هذا الإجراء', 'err'); return; }
    DB.save(d, { skipLog: true });
    window.App.calcCurrent();
    U.toast('تم التراجع عن: ' + last.desc, 'ok');
    this.entries.unshift({ ts: Date.now(), desc: '⟲ تراجع عن: ' + last.desc });
    this._persist();
    this._renderBtn();
  },

  _renderBtn() {
    const b = document.getElementById('undo-btn');
    if (b) b.style.display = this.stack.length ? 'inline-flex' : 'none';
    const c = document.getElementById('log-cnt');
    if (c) c.textContent = this.entries.length;
    if (document.getElementById('pg-log') && document.getElementById('pg-log').classList.contains('active')) this.renderPage();
  },

  renderPage() {
    const el = document.getElementById('log-list');
    if (!el) return;
    if (!this.entries.length) {
      el.innerHTML = '<div class="empty"><i class="fas fa-clock-rotate-left"></i><p>لا يوجد نشاط مسجل بعد</p></div>';
      return;
    }
    el.innerHTML = this.entries.map(e =>
      '<div style="display:flex;justify-content:space-between;gap:12px;padding:10px 14px;border-bottom:1px solid var(--line);font-size:.82rem"><span>' + e.desc + '</span><span style="color:var(--muted);white-space:nowrap;font-size:.72rem">' + new Date(e.ts).toLocaleString('ar-EG') + '</span></div>'
    ).join('');
  },

  clear() {
    if (!confirm('مسح سجل النشاط بالكامل؟')) return;
    this.entries = [];
    this._persist();
    this._renderBtn();
    this.renderPage();
  },

  _describe(o, n) {
    try {
      if (n.currentPeriod.label !== o.currentPeriod.label) return 'ترحيل الشهر إلى «' + n.currentPeriod.label + '»';
      const parts = [];
      ['water', 'maintenance'].forEach(k => {
        const lb = this.labels[k], oa = o[k].apartments, na = n[k].apartments;
        if (na.length > oa.length) { parts.push('إضافة شقة – ' + lb); return; }
        if (na.length < oa.length) { parts.push('حذف شقة – ' + lb); return; }
        na.forEach(nn => {
          const oo = oa.find(x => x.id === nn.id);
          if (!oo) return;
          if (nn.paidAmount !== oo.paidAmount) {
            const diff = Math.round((nn.paidAmount - oo.paidAmount) * 100) / 100;
            parts.push((diff > 0 ? 'دفعة ' + U.fmt(diff) : 'تعديل مدفوع ' + U.fmt(nn.paidAmount)) + ' – ' + lb + ' – شقة ' + nn.number);
          } else if (k === 'water' && (nn.previousReading !== oo.previousReading || nn.currentReading !== oo.currentReading)) {
            parts.push('تحديث قراءة عداد – شقة ' + nn.number);
          } else if (nn.previousBalance !== oo.previousBalance) {
            parts.push('تعديل رصيد سابق – ' + lb + ' – شقة ' + nn.number);
          } else if (nn.duePeriod !== oo.duePeriod) {
            parts.push('تعديل مستحق الشهر – ' + lb + ' – شقة ' + nn.number);
          } else if (nn.number !== oo.number) {
            parts.push('تعديل رقم شقة – ' + lb);
          }
        });
      });
      if (!parts.length) {
        if (n.meta.buildingName !== o.meta.buildingName) parts.push('تعديل اسم العمارة');
        else if (n.meta.currency !== o.meta.currency) parts.push('تعديل العملة');
        else if (n.meta.sheetUrl !== o.meta.sheetUrl) parts.push('تعديل ربط جوجل شيت');
        else if (n.water.trucks.length !== o.water.trucks.length) parts.push(n.water.trucks.length > o.water.trucks.length ? 'إضافة سيارة مياه' : 'حذف سيارة مياه');
        else if (n.maintenance.items.length !== o.maintenance.items.length) parts.push(n.maintenance.items.length > o.maintenance.items.length ? 'إضافة بند صيانة' : 'حذف بند صيانة');
        else if (n.paymentsLog.length !== o.paymentsLog.length) {
          const last = n.paymentsLog[n.paymentsLog.length - 1];
          if (last && last.source === 'free_payment') parts.push('دفعة حرة ' + U.fmt(last.amount) + ' — شقة ' + last.apartmentNumber);
          else parts.push('تسجيل دفعة');
        }
      }
      return parts.length ? parts.slice(0, 3).join(' + ') : 'تعديل بيانات';
    } catch(e) { return 'تعديل بيانات'; }
  }
};

export const Settings = {
  load() {
    const d = DB.get();
    if (!d) return;
    document.getElementById('s-name').value = d.meta.buildingName;
    document.getElementById('s-currency').value = d.meta.currency;
    document.getElementById('s-period').value = d.currentPeriod.label;
    document.getElementById('s-water-apts').value = d.meta.waterAptNumbers.join(' / ');
    document.getElementById('s-maint-apts').value = d.meta.maintenanceAptNumbers.join(' / ');
    const el = document.getElementById('sync-ind');
    if (el) el.innerHTML = '<i class="fas fa-link"></i> مزامنة مفعلة';
    Backup.renderList();
    if (typeof DriveBackup !== 'undefined') DriveBackup.renderStatus();
    if (typeof PWA !== 'undefined') PWA.refreshStatus();
  },

  save() {
    const d = DB.get();
    if (!d) return;
    d.meta.buildingName = document.getElementById('s-name').value.trim() || d.meta.buildingName;
    d.meta.currency = document.getElementById('s-currency').value.trim() || d.meta.currency;
    d.currentPeriod.label = document.getElementById('s-period').value.trim() || d.currentPeriod.label;
    const nw = U.pnums(document.getElementById('s-water-apts').value);
    const remW = d.meta.waterAptNumbers.filter(n => !nw.some(x => String(x) === String(n)));
    if (remW.length) {
      const has = remW.some(n => {
        const a = d.water.apartments.find(x => String(x.number) === String(n));
        return a && (a.consumption > 0 || a.paidAmount > 0 || a.previousBalance !== 0);
      });
      if (has) { U.toast('شقق مياه تحتوي بيانات — احذفها يدوياً', 'err'); return; }
      d.water.apartments = d.water.apartments.filter(a => !remW.some(n => String(n) === String(a.number)));
    }
    nw.filter(n => !d.meta.waterAptNumbers.some(x => String(x) === String(n))).forEach(n => {
      d.water.apartments.push({ id: U.id('wa'), number: n, previousReading: 0, currentReading: 0, consumption: 0, percentage: 0, duePeriod: 0, previousBalance: 0, totalDue: 0, paidAmount: 0, remaining: 0 });
    });
    d.meta.waterAptNumbers = nw;
    const nm = U.pnums(document.getElementById('s-maint-apts').value);
    const remM = d.meta.maintenanceAptNumbers.filter(n => !nm.some(x => String(x) === String(n)));
    if (remM.length) {
      const has = remM.some(n => {
        const a = d.maintenance.apartments.find(x => String(x.number) === String(n));
        return a && (a.paidAmount > 0 || a.previousBalance !== 0 || d.maintenance.items.some(it => (it.aptIds || []).includes(a.id)));
      });
      if (has) { U.toast('شقق صيانة مستخدمة — احذفها يدوياً', 'err'); return; }
      d.maintenance.apartments = d.maintenance.apartments.filter(a => !remM.some(n => String(n) === String(a.number)));
    }
    nm.filter(n => !d.meta.maintenanceAptNumbers.some(x => String(x) === String(n))).forEach(n => {
      d.maintenance.apartments.push({ id: U.id('ma'), number: n, previousBalance: 0, duePeriod: 0, totalDue: 0, paidAmount: 0, remaining: 0, redirectTo: null });
    });
    d.meta.maintenanceAptNumbers = nm;
    DB.save(d);
    window.App.calcCurrent();
    U.toast('تم حفظ الإعدادات', 'ok');
  },

  rollover() {
    const d = DB.get();
    if (!d) return;
    const wTC = d.water.apartments.reduce((s, a) => s + a.consumption, 0);
    const wCost = Water.tc();
    const wCol = d.water.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const mCost = Maint.tc();
    const mCol = d.maintenance.apartments.reduce((s, a) => s + a.paidAmount, 0);
    window.App.mo('ترحيل الشهر',
      '<div style="background:rgba(255,255,255,.03);padding:16px;border-radius:var(--rs);margin-bottom:16px;border:1px solid var(--border)"><p style="margin-bottom:8px"><i class="fas fa-info-circle" style="color:var(--water);margin-left:6px"></i> سيتم تنفيذ الآتي:</p><ul style="color:var(--fg2);font-size:.85rem;padding-right:20px;line-height:2"><li>أرشفة بيانات الشهر الحالي</li><li>نقل القراءة الحالية ← سابقة وتصفير الحالية</li><li>ترحيل المتبقي كرصيد سابق</li><li>تفريغ سيارات المياه وبنود الصيانة</li><li>أرشفة مدفوعات الشهر المنتهي</li></ul></div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-size:.82rem"><div style="background:rgba(255,255,255,.03);padding:10px;border-radius:6px;border:1px solid var(--border)"><span style="color:var(--muted)">تكلفة المياه</span><br><strong>' + U.fmt(wCost) + '</strong></div><div style="background:rgba(255,255,255,.03);padding:10px;border-radius:6px;border:1px solid var(--border)"><span style="color:var(--muted)">تكلفة الصيانة</span><br><strong>' + U.fmt(mCost) + '</strong></div></div><div class="fg" style="margin-top:16px"><label>تسمية الشهر الجديد</label><input type="text" class="fc" id="m-ro-per" value="' + U.mo() + '"></div>',
      '<button class="btn btn-d" onclick="window.Settings._rollover()"><i class="fas fa-forward"></i> ترحيل الآن</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
  },

  _rollover() {
    const d = DB.get();
    if (!d) return;
    const wTC = d.water.apartments.reduce((s, a) => s + a.consumption, 0);
    const wCost = Water.tc();
    const wCol = d.water.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const mCost = Maint.tc();
    const mCol = d.maintenance.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const currentLogs = d.paymentsLog.filter(p => p.periodLabel === d.currentPeriod.label);
    d.history.push({
      periodLabel: d.currentPeriod.label,
      closedAt: new Date().toISOString(),
      waterSnap: { apartments: JSON.parse(JSON.stringify(d.water.apartments)), trucks: JSON.parse(JSON.stringify(d.water.trucks)) },
      maintSnap: { apartments: JSON.parse(JSON.stringify(d.maintenance.apartments)), items: JSON.parse(JSON.stringify(d.maintenance.items)) },
      paymentsLog: currentLogs,
      totals: { waterConsumption: wTC, waterCost: wCost, waterCollected: wCol, maintCost: mCost, maintCollected: mCol }
    });
    d.paymentsLog = d.paymentsLog.filter(p => p.periodLabel !== d.currentPeriod.label);
    d.water.apartments = d.water.apartments.map(a => ({ ...a, previousReading: a.currentReading, currentReading: 0, previousBalance: a.remaining, paidAmount: 0, consumption: 0, percentage: 0, duePeriod: 0, totalDue: 0, remaining: a.remaining }));
    d.water.trucks = [];
    d.maintenance.apartments = d.maintenance.apartments.map(a => ({ ...a, previousBalance: a.remaining, paidAmount: 0, duePeriod: 0, totalDue: 0, remaining: a.remaining }));
    d.maintenance.items = [];
    const np = document.getElementById('m-ro-per').value.trim();
    d.currentPeriod = { label: np || U.mo(), startedAt: new Date().toISOString() };
    DB.save(d);
    window.App.closeMo();
    window.App.calcCurrent();
    U.toast('تم الترحيل إلى "' + d.currentPeriod.label + '"', 'ok');
  }
};