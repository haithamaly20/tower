/*
 * Project: Tower Maintenance System
 * File: js/modules/water.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Water management module (trucks, apartments, readings)
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';
import { Calc } from '../core/calc.js';
import { Pool } from './combined.js'; // for combined totals

export const Water = {
  tc() {
    const d = DB.get();
    return d ? d.water.trucks.reduce((s, t) => s + t.cost, 0) : 0;
  },

  addTruckModal() {
    const td = new Date().toISOString().split('T')[0];
    window.App.mo('إضافة سيارة مياه',
      '<div class="fg"><label>التاريخ</label><input type="date" class="fc" id="m-wtd" value="' + td + '"></div><div class="fr"><div class="fg"><label>السعة م³</label><input type="number" class="fc" id="m-wtc" value="12" min="0" step="0.5"></div><div class="fg"><label>التكلفة</label><input type="number" class="fc" id="m-wtco" min="0" step="0.01"></div></div><div class="fg"><label>ملاحظات</label><input type="text" class="fc" id="m-wtn"></div>',
      '<button class="btn btn-p" onclick="window.Water.subTruck()"><i class="fas fa-check"></i> إضافة</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
    setTimeout(() => document.getElementById('m-wtco')?.focus(), 100);
  },

  subTruck() {
    const co = document.getElementById('m-wtco').value;
    if (!co || Number(co) <= 0) { U.toast('أدخل تكلفة', 'warn'); return; }
    const d = DB.get();
    d.water.trucks.push({
      id: U.id('wt'),
      date: document.getElementById('m-wtd').value,
      capacity: Number(document.getElementById('m-wtc').value) || 0,
      cost: Number(co),
      notes: document.getElementById('m-wtn').value || ''
    });
    DB.save(d);
    window.App.closeMo();
    this.renderAll();
    U.toast('تمت الإضافة', 'ok');
  },

  editTruckModal(id) {
    const d = DB.get();
    const t = d.water.trucks.find(x => x.id === id);
    if (!t) return;
    window.App.mo('تعديل سيارة',
      '<div class="fg"><label>التاريخ</label><input type="date" class="fc" id="m-wtd" value="' + t.date + '"></div><div class="fr"><div class="fg"><label>السعة م³</label><input type="number" class="fc" id="m-wtc" value="' + t.capacity + '"></div><div class="fg"><label>التكلفة</label><input type="number" class="fc" id="m-wtco" value="' + t.cost + '"></div></div><div class="fg"><label>ملاحظات</label><input type="text" class="fc" id="m-wtn" value="' + t.notes + '"></div>',
      '<button class="btn btn-p" onclick="window.Water.subEditTruck(\'' + id + '\')"><i class="fas fa-save"></i> حفظ</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
  },

  subEditTruck(id) {
    const co = document.getElementById('m-wtco').value;
    if (!co || Number(co) <= 0) { U.toast('أدخل تكلفة', 'warn'); return; }
    const d = DB.get();
    const t = d.water.trucks.find(x => x.id === id);
    if (t) {
      t.date = document.getElementById('m-wtd').value;
      t.capacity = Number(document.getElementById('m-wtc').value) || 0;
      t.cost = Number(co);
      t.notes = document.getElementById('m-wtn').value || '';
      DB.save(d);
      window.App.closeMo();
      this.renderAll();
      U.toast('تم التعديل', 'ok');
    }
  },

  delTruck(id) {
    const d = DB.get();
    d.water.trucks = d.water.trucks.filter(t => t.id !== id);
    DB.save(d);
    this.renderAll();
    U.toast('تم الحذف', 'info');
  },

  addAptModal() {
    const d = DB.get();
    const nums = d.meta.waterAptNumbers;
    const nx = nums.length ? Math.max(...nums.map(n => typeof n === 'number' ? n : 0)) + 1 : 1;
    window.App.mo('إضافة شقة مياه',
      '<div class="fg"><label>رقم الشقة</label><input type="text" class="fc" id="m-wan" value="' + nx + '"></div>',
      '<button class="btn btn-p" onclick="window.Water.subAddApt()"><i class="fas fa-plus"></i> إضافة</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
    setTimeout(() => document.getElementById('m-wan')?.select(), 100);
  },

  subAddApt() {
    const n = document.getElementById('m-wan').value.trim();
    if (!n) { U.toast('أدخل رقم', 'warn'); return; }
    const d = DB.get();
    const v = isNaN(n) ? n : Number(n);
    if (d.meta.waterAptNumbers.some(x => String(x) === String(v))) {
      U.toast('رقم موجود', 'err');
      return;
    }
    d.water.apartments.push({ id: U.id('wa'), number: v, previousReading: 0, currentReading: 0, consumption: 0, percentage: 0, duePeriod: 0, previousBalance: 0, totalDue: 0, paidAmount: 0, remaining: 0 });
    d.meta.waterAptNumbers.push(v);
    DB.save(d);
    window.App.closeMo();
    this.renderAll();
    U.toast('تمت الإضافة', 'ok');
  },

  delApt(id) {
    const d = DB.get();
    const a = d.water.apartments.find(x => x.id === id);
    if (a && (a.consumption > 0 || a.paidAmount > 0 || a.previousBalance !== 0)) {
      window.App.mo('تأكيد', '<p style="color:var(--warn)"><i class="fas fa-exclamation-triangle"></i> الشقة تحتوي بيانات. حذف؟</p>',
        '<button class="btn btn-d" onclick="window.Water._delApt(\'' + id + '\')"><i class="fas fa-trash"></i> حذف</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
      );
      return;
    }
    this._delApt(id);
  },

  async _delApt(id) {
    const d = await DB.get();
    if (!d) return;
    const a = d.water.apartments.find(x => x.id === id);
    d.water.apartments = d.water.apartments.filter(x => x.id !== id);
    if (a) d.meta.waterAptNumbers = d.meta.waterAptNumbers.filter(n => String(n) !== String(a.number));
    await DB.save(d);
    window.App.closeMo();
    this.renderAll();
    U.toast('تم الحذف', 'info');
  },

  updateNum(id, val) {
    const d = DB.get();
    const a = d.water.apartments.find(x => x.id === id);
    if (!a) return;
    const v = val.trim();
    if (!v) { this.renderTable(); return; }
    if (d.water.apartments.some(x => x.id !== id && String(x.number) === v)) {
      U.toast('رقم مكرر', 'warn');
      this.renderTable();
      return;
    }
    const nv = isNaN(v) ? v : Number(v);
    d.meta.waterAptNumbers = d.meta.waterAptNumbers.map(n => String(n) === String(a.number) ? nv : n);
    a.number = nv;
    DB.save(d);
  },

  validateReading(a, newCurrent) {
    if (newCurrent < a.previousReading) {
      return { valid: false, message: '⚠️ القراءة الحالية (' + newCurrent + ') أقل من السابقة (' + a.previousReading + ')' };
    }
    return { valid: true };
  },

  updateReading(id, fld, val) {
    const d = DB.get();
    const a = d.water.apartments.find(x => x.id === id);
    if (!a) return;
    const vt = String(val).trim();
    let nv = vt === '' ? a.previousReading : (Number(vt) || 0);
    if (fld === 'current') {
      const check = this.validateReading(a, nv);
      if (!check.valid) {
        const input = document.querySelector('#w-apt-body .ti[data-r="' + a.id + '"][data-c="2"]');
        if (input) {
          input.style.borderColor = 'var(--err)';
          input.setCustomValidity(check.message);
          input.reportValidity();
        }
        U.toast(check.message, 'warn');
        setTimeout(() => { if (input) { input.value = a.currentReading; input.style.borderColor = ''; input.setCustomValidity(''); } }, 100);
        return false;
      } else {
        const input = document.querySelector('#w-apt-body .ti[data-r="' + a.id + '"][data-c="2"]');
        if (input) { input.style.borderColor = ''; input.setCustomValidity(''); }
      }
    }
    a[fld === 'current' ? 'currentReading' : 'previousReading'] = nv;
    DB.save(d);
    if (vt === '') { U.toast('لم تُدخل قراءة — تم اعتماد القراءة السابقة (' + nv + ')', 'info'); }
    this.renderTable();
    return true;
  },

  payModal(id) {
    const d = DB.get();
    const a = d.water.apartments.find(x => x.id === id);
    if (!a) return;
    const rem = (Number(a.previousBalance) || 0) + (Number(a.paidAmount) || 0) - (Number(a.duePeriod) || 0);
    window.App.mo('دفعة مياه — شقة ' + a.number,
      '<div style="background:rgba(255,255,255,.03);padding:12px;border-radius:var(--rs);margin-bottom:14px;border:1px solid var(--border)"><div style="display:flex;justify-content:space-between;margin-bottom:4px"><span style="color:var(--muted);font-size:.8rem">المستحق</span><span style="font-weight:700">' + U.fmt(a.totalDue) + '</span></div><div style="display:flex;justify-content:space-between;margin-bottom:4px"><span style="color:var(--muted);font-size:.8rem">المدفوع</span><span style="color:var(--ok);font-weight:700">' + U.fmt(a.paidAmount) + '</span></div><div style="display:flex;justify-content:space-between;border-top:1px solid var(--border);padding-top:4px"><span style="font-weight:700;font-size:.8rem">المتبقي</span><span style="font-weight:900;color:' + (rem > 0 ? 'var(--err)' : 'var(--ok)') + '">' + U.fmt(rem) + '</span></div></div><div class="fg"><label>مبلغ الدفعة</label><input type="number" class="fc" id="m-wpay" value="' + (rem > 0 ? rem : '') + '" min="0" step="0.01"></div>',
      '<button class="btn btn-p" onclick="window.Water.subPay(\'' + id + '\')"><i class="fas fa-money-bill"></i> تسجيل</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
    setTimeout(() => document.getElementById('m-wpay')?.select(), 100);
  },

  subPay(id) {
    const amt = Number(document.getElementById('m-wpay').value) || 0;
    if (amt <= 0) { U.toast('أدخل مبلغاً', 'warn'); return; }
    const d = DB.get();
    const a = d.water.apartments.find(x => x.id === id);
    if (!a) return;
    a.paidAmount += amt;
    a.remaining = (Number(a.previousBalance) || 0) + (Number(a.duePeriod) || 0) - (Number(a.paidAmount) || 0);
    d.paymentsLog.push({ id: U.id('pay'), type: 'water', apartmentId: id, apartmentNumber: a.number, amount: amt, date: new Date().toISOString(), periodLabel: d.currentPeriod.label });
    DB.save(d);
    window.App.closeMo();
    this.renderAll();
    U.toast('دفعة ' + U.fmt(amt) + ' — شقة ' + a.number, 'ok');
  },

  renderTrucks() {
    const d = DB.get();
    const b = document.getElementById('w-trk-body');
    document.getElementById('w-trk-cnt').textContent = d.water.trucks.length;
    document.getElementById('w-trk-tot').textContent = U.fmt(this.tc());
    if (!d.water.trucks.length) {
      b.innerHTML = '<div class="empty"><i class="fas fa-truck"></i><p>لا توجد سيارات</p></div>';
      return;
    }
    b.innerHTML = d.water.trucks.map(t =>
      '<div class="tx-card"><div class="tx-card-h"><span class="tx-card-date">' + U.dt(t.date) + '</span><span class="tx-card-date">' + t.capacity + ' م³</span></div><div class="tx-card-cost" style="color:var(--water)">' + U.fmt(t.cost) + '</div><div class="tx-card-notes" title="' + (t.notes || '') + '">' + (t.notes || '—') + '</div><div class="tx-card-acts"><button class="btn btn-sm btn-ic" onclick="window.Water.editTruckModal(\'' + t.id + '\')"><i class="fas fa-pen"></i></button><button class="btn btn-sm btn-ic btn-d" onclick="window.Water.delTruck(\'' + t.id + '\')"><i class="fas fa-trash"></i></button></div></div>'
    ).join('');
  },

  renderTable() {
    const d = DB.get();
    const b = document.getElementById('w-apt-body');
    const f = document.getElementById('w-apt-foot');
    document.getElementById('w-apt-cnt').textContent = d.water.apartments.length;
    if (!d.water.apartments.length) {
      b.innerHTML = '<div class="empty"><i class="fas fa-building"></i><p>لا توجد شقق</p></div>';
      f.innerHTML = '';
      return;
    }
    const fl = document.getElementById('w-filter').value;
    const mx = Math.max(1, ...d.water.apartments.map(a => a.consumption));
    b.innerHTML = d.water.apartments.map((a, i) => {
      const pt = Pool.totals(a.number);
      const pr = pt.count >= 2 ? pt.remaining : a.remaining;
      let rc = '', st = '—';
      if (a.totalDue > 0.009 || a.previousBalance !== 0) {
        if (pr <= 0.009) { rc = 'r-ok'; st = 'مسدد'; } else { rc = 'r-err'; st = 'غير مسدد'; }
      }
      if (fl === 'ok' && rc !== 'r-ok') return '';
      if (fl === 'no' && rc !== 'r-err') return '';
      return '<div class="apt-card ' + rc + '"><div class="apt-card-h"><input type="text" class="ti ns" value="' + a.number + '" data-r="' + i + '" data-c="0" onblur="window.Water.updateNum(\'' + a.id + '\',this.value)">' + (rc ? '<span class="apt-badge ' + rc + '">' + st + '</span>' : '') + '</div><div class="apt-fields"><div><label>قراءة سابقة</label><input type="number" class="ti" value="' + a.previousReading + '" min="0" data-r="' + i + '" data-c="1" onblur="window.Water.updateReading(\'' + a.id + '\',\'previous\',this.value)"></div><div><label>قراءة حالية</label><input type="number" class="ti" value="' + a.currentReading + '" min="0" data-r="' + i + '" data-c="2" onblur="window.Water.updateReading(\'' + a.id + '\',\'current\',this.value)"></div></div><div class="cons-bar" style="margin-bottom:10px"><div class="cons-fill" style="width:' + (a.consumption / mx * 100).toFixed(1) + '%"></div><span>' + a.consumption + ' م³</span></div><div class="apt-stats"><div><span class="k">النسبة</span><span class="v">' + (a.totalDue > 0 || a.consumption > 0 ? (a.percentage * 100).toFixed(1) + '%' : '—') + '</span></div><div><span class="k">مستحق الشهر</span><span class="v">' + (a.duePeriod > 0 ? U.fmt(a.duePeriod) : '—') + '</span></div><div><span class="k">رصيد سابق</span><span class="v" style="color:' + (a.previousBalance > 0 ? 'var(--err)' : a.previousBalance < 0 ? 'var(--ok)' : 'var(--fg2)') + '">' + U.fmt(a.previousBalance) + '</span></div><div><span class="k">الإجمالي</span><span class="v" style="font-weight:800">' + U.fmt(a.totalDue) + '</span></div></div><div class="apt-card-foot"><div class="apt-rem"><span>المدفوع <strong style="color:var(--ok)">' + U.fmt(a.paidAmount) + '</strong></span>' + U.netStatus(a.remaining) + Pool.badge(a.number) + '</div><div class="apt-actions"><button class="btn btn-sm btn-ic btn-d" onclick="window.Water.delApt(\'' + a.id + '\')"><i class="fas fa-trash"></i></button></div></div></div>';
    }).filter(Boolean).join('');
    const tc = d.water.apartments.reduce((s, a) => s + a.consumption, 0);
    const tdp = d.water.apartments.reduce((s, a) => s + a.duePeriod, 0);
    const tpb = d.water.apartments.reduce((s, a) => s + a.previousBalance, 0);
    const ttd = d.water.apartments.reduce((s, a) => s + a.totalDue, 0);
    const tpd2 = d.water.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const trm = d.water.apartments.reduce((s, a) => s + a.remaining, 0);
    const ttc = this.tc();
    const ok = Math.abs(tdp - ttc) < 0.01;
    f.innerHTML = '<div class="as-item"><span>الاستهلاك</span><span>' + U.num(tc) + ' م³</span></div><div class="as-item"><span>مستحق الشهر</span><span>' + U.fmt(tdp) + ' ' + (ok ? '<i class="fas fa-check-circle" style="color:var(--ok);font-size:.7rem"></i>' : '<i class="fas fa-exclamation-circle" style="color:var(--warn);font-size:.7rem"></i>') + '</span></div><div class="as-item"><span>رصيد سابق</span><span>' + U.fmt(tpb) + '</span></div><div class="as-item"><span>الإجمالي</span><span>' + U.fmt(ttd) + '</span></div><div class="as-item"><span>المدفوع</span><span style="color:var(--ok)">' + U.fmt(tpd2) + '</span></div><div class="as-item"><span>المتبقي</span><span style="color:' + (trm <= 0 ? 'var(--ok)' : 'var(--err)') + '">' + U.fmt(trm) + '</span></div>';
    this._initNav(d.water.apartments.length);
  },

  _nh: null,
  _initNav(cnt) {
    if (this._nh) document.getElementById('w-apt-body').removeEventListener('keydown', this._nh);
    this._nh = e => {
      if (e.key !== 'Enter') return;
      const inp = e.target;
      if (!inp.matches || !inp.matches('.ti')) return;
      if (!inp.closest('#w-apt-body')) return;
      e.preventDefault();
      const r = parseInt(inp.dataset.r);
      const c = parseInt(inp.dataset.c);
      const id = inp.dataset.id;
      if (c === 0) Water.updateNum(id, inp.value);
      else Water.updateReading(id, c === 1 ? 'previous' : 'current', inp.value);
      let nr = r, nc = c + 1;
      if (nc > 2) { nc = 0; nr = r + 1; }
      if (nr >= cnt) { window.App.calcCurrent(); return; }
      const nx = document.querySelector('#w-apt-body .ti[data-r="' + nr + '"][data-c="' + nc + '"]');
      if (nx) { nx.focus(); nx.select(); }
    };
    document.getElementById('w-apt-body').addEventListener('keydown', this._nh);
  },

  renderDash() {
    const d = DB.get();
    const a = d.water.apartments;
    const tc = a.reduce((s, x) => s + x.consumption, 0);
    const tCost = this.tc();
    const tpd = a.reduce((s, x) => s + x.paidAmount, 0);
    const trm = a.reduce((s, x) => s + x.remaining, 0);
    const ttd = a.reduce((s, x) => s + x.totalDue, 0);
    const mx = a.length * 30;
    const cp = mx > 0 ? tc / mx : 0;
    const pp = ttd > 0 ? Math.min(1, tpd / ttd) : 0;
    const rp = ttd > 0 ? Math.min(1, Math.abs(trm) / ttd) : 0;
    document.getElementById('water-dash').innerHTML =
      '<div class="g-card d-card water-c">' + U.gauge(cp, U.num(tc), 'م³', 'var(--water)') + '<div class="d-info"><span class="d-label">إجمالي الاستهلاك</span><span class="d-val">' + U.num(tc) + ' م³</span><span class="d-sub">' + a.length + ' شقة</span></div></div>' +
      '<div class="g-card d-card water-c">' + U.gauge(Math.min(1, tCost / (a.length * 200 || 1)), U.num(tCost, 0), d.meta.currency, 'var(--water)') + '<div class="d-info"><span class="d-label">تكلفة السيارات</span><span class="d-val">' + U.fmt(tCost) + '</span><span class="d-sub">' + d.water.trucks.length + ' سيارة</span></div></div>' +
      '<div class="g-card d-card ok-c">' + U.gauge(pp, U.num(tpd, 0), d.meta.currency, 'var(--ok)') + '<div class="d-info"><span class="d-label">المحصل</span><span class="d-val" style="color:var(--ok)">' + U.fmt(tpd) + '</span><span class="d-sub">' + (ttd > 0 ? (pp * 100).toFixed(0) + '%' : '—') + '</span></div></div>' +
      '<div class="g-card d-card ' + (trm > 0 ? 'err-c' : 'ok-c') + '">' + U.gauge(rp, U.num(trm, 0), d.meta.currency, trm > 0 ? 'var(--err)' : 'var(--ok)') + '<div class="d-info"><span class="d-label">المتبقي</span><span class="d-val" style="color:' + (trm > 0 ? 'var(--err)' : 'var(--ok)') + '">' + U.fmt(trm) + '</span><span class="d-sub">' + (trm > 0 ? 'غير مسدد' : 'مُسدد') + '</span></div></div>';
  },

  renderBars() {
    const d = DB.get();
    U.bars('home-water-bars', d.water.apartments.map(a => ({ l: a.number, v: a.consumption, t: a.consumption + ' م³' })), 'linear-gradient(90deg,var(--water),#0ea5e9)');
  },

  renderAll() {
    this.renderTrucks();
    this.renderTable();
    this.renderDash();
    this.renderBars();
  }
};