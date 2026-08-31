/*
 * Project: Tower Maintenance System
 * File: js/modules/maintenance.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Maintenance management module
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';
import { Pool } from './combined.js';

export const Maint = {
  tc() {
    const d = DB.get();
    return d ? d.maintenance.items.reduce((s, it) => s + it.cost, 0) : 0;
  },

  addAptModal() {
    const d = DB.get();
    const nums = d.meta.maintenanceAptNumbers || [];
    const nx = nums.length ? Math.max(...nums.map(n => typeof n === 'number' ? n : 0)) + 1 : 1;
    window.App.mo('إضافة شقة صيانة',
      '<div class="fg"><label>رقم الشقة</label><input type="text" class="fc" id="m-man" value="' + nx + '"></div>',
      '<button class="btn btn-m" onclick="window.Maint.subAddApt()"><i class="fas fa-plus"></i> إضافة</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
    setTimeout(() => document.getElementById('m-man')?.select(), 100);
  },

  subAddApt() {
    const n = document.getElementById('m-man').value.trim();
    if (!n) { U.toast('أدخل رقم', 'warn'); return; }
    const d = DB.get();
    const v = isNaN(n) ? n : Number(n);
    if (!d.meta.maintenanceAptNumbers) d.meta.maintenanceAptNumbers = [];
    if (d.meta.maintenanceAptNumbers.some(x => String(x) === String(v))) {
      U.toast('رقم موجود', 'err');
      return;
    }
    d.maintenance.apartments.push({ id: U.id('ma'), number: v, previousBalance: 0, duePeriod: 0, totalDue: 0, paidAmount: 0, remaining: 0, redirectTo: null });
    d.meta.maintenanceAptNumbers.push(v);
    DB.save(d);
    window.App.closeMo();
    this.renderAll();
    U.toast('تمت الإضافة', 'ok');
  },

  delApt(id) {
    const d = DB.get();
    const a = d.maintenance.apartments.find(x => x.id === id);
    const used = d.maintenance.items.some(it => (it.aptIds || []).includes(id));
    if (a && (used || a.paidAmount > 0 || a.previousBalance !== 0 || a.duePeriod !== 0)) {
      window.App.mo('تأكيد', '<p style="color:var(--warn)"><i class="fas fa-exclamation-triangle"></i> الشقة مرتبطة ببيانات. حذف؟</p>',
        '<button class="btn btn-d" onclick="window.Maint._delApt(\'' + id + '\')"><i class="fas fa-trash"></i> حذف</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
      );
      return;
    }
    this._delApt(id);
  },

  _delApt(id) {
    const d = DB.get();
    const a = d.maintenance.apartments.find(x => x.id === id);
    d.maintenance.apartments = d.maintenance.apartments.filter(x => x.id !== id);
    d.maintenance.apartments.forEach(x => { if (x.redirectTo === id) x.redirectTo = null; });
    d.maintenance.items.forEach(it => { if (it.aptIds) it.aptIds = it.aptIds.filter(x => x !== id); });
    if (a && d.meta.maintenanceAptNumbers) d.meta.maintenanceAptNumbers = d.meta.maintenanceAptNumbers.filter(n => String(n) !== String(a.number));
    DB.save(d);
    window.App.closeMo();
    this.renderAll();
    U.toast('تم الحذف', 'info');
  },

  setRedirect(id, targetId) {
    const d = DB.get();
    const a = d.maintenance.apartments.find(x => x.id === id);
    if (!a) return;
    a.redirectTo = targetId || null;
    DB.save(d);
    window.App.calcCurrent();
  },

  updateNum(id, val) {
    const d = DB.get();
    const a = d.maintenance.apartments.find(x => x.id === id);
    if (!a) return;
    const v = val.trim();
    if (!v) { this.renderTable(); return; }
    if (d.maintenance.apartments.some(x => x.id !== id && String(x.number) === v)) {
      U.toast('رقم مكرر', 'warn');
      this.renderTable();
      return;
    }
    const nv = isNaN(v) ? v : Number(v);
    if (d.meta.maintenanceAptNumbers) d.meta.maintenanceAptNumbers = d.meta.maintenanceAptNumbers.map(n => String(n) === String(a.number) ? nv : n);
    a.number = nv;
    DB.save(d);
  },

  updateDue(id, val) {
    const d = DB.get();
    const a = d.maintenance.apartments.find(x => x.id === id);
    if (!a) return;
    const nv = Number(val) || 0;
    a.duePeriod = nv;
    a.totalDue = nv;
    a.remaining = (Number(a.previousBalance) || 0) + (Number(nv) || 0) - (Number(a.paidAmount) || 0);
    DB.save(d);
    this.renderTable();
    this.renderDash();
    this.renderBars();
  },

  _toggleAll(v) {
    document.querySelectorAll('.m-mi-apt').forEach(c => c.checked = v);
  },

  _aptChecks(checkedIds) {
    const d = DB.get();
    if (!d.maintenance.apartments.length) return '<p style="color:var(--muted);font-size:.82rem">لا توجد شقق صيانة.</p>';
    return '<div style="display:flex;flex-wrap:wrap;gap:6px;max-height:160px;overflow:auto;padding:8px;background:rgba(255,255,255,.03);border-radius:8px;border:1px solid var(--border)">' +
      d.maintenance.apartments.map(a => '<label style="display:flex;align-items:center;gap:4px;font-size:.78rem;background:rgba(255,255,255,.04);padding:4px 8px;border-radius:6px;cursor:pointer"><input type="checkbox" class="m-mi-apt" value="' + a.id + '" ' + (checkedIds.includes(a.id) ? 'checked' : '') + '> ' + a.number + '</label>').join('') +
      '</div><div style="margin-top:6px;display:flex;gap:8px"><button type="button" class="btn btn-sm" onclick="window.Maint._toggleAll(true)">تحديد الكل</button><button type="button" class="btn btn-sm" onclick="window.Maint._toggleAll(false)">إلغاء التحديد</button></div>';
  },

  addItemModal() {
    const d = DB.get();
    const td = new Date().toISOString().split('T')[0];
    if (!d.maintenance.apartments.length) { U.toast('أضِف شقق الصيانة أولاً', 'warn'); return; }
    window.App.mo('إضافة بند صيانة',
      '<div class="fg"><label>التاريخ</label><input type="date" class="fc" id="m-mid" value="' + td + '"></div><div class="fr"><div class="fg"><label>الوصف</label><input type="text" class="fc" id="m-midesc"></div><div class="fg"><label>التكلفة</label><input type="number" class="fc" id="m-mico" min="0" step="0.01"></div></div><div class="fg"><label>ملاحظات</label><input type="text" class="fc" id="m-min"></div><div class="fg"><label>الشقق المشمولة</label>' + this._aptChecks([]) + '</div>',
      '<button class="btn btn-m" onclick="window.Maint.subItem()"><i class="fas fa-check"></i> إضافة</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
    setTimeout(() => document.getElementById('m-mico')?.focus(), 100);
  },

  subItem() {
    const co = document.getElementById('m-mico').value;
    if (!co || Number(co) <= 0) { U.toast('أدخل تكلفة', 'warn'); return; }
    const ids = Array.from(document.querySelectorAll('.m-mi-apt:checked')).map(c => c.value);
    if (!ids.length) { U.toast('اختر شقة واحدة على الأقل', 'warn'); return; }
    const d = DB.get();
    d.maintenance.items.push({
      id: U.id('mi'),
      date: document.getElementById('m-mid').value,
      description: document.getElementById('m-midesc').value || '',
      cost: Number(co),
      notes: document.getElementById('m-min').value || '',
      aptIds: ids
    });
    DB.save(d);
    window.App.closeMo();
    this.renderAll();
    U.toast('تمت الإضافة', 'ok');
  },

  editItemModal(id) {
    const d = DB.get();
    const it = d.maintenance.items.find(x => x.id === id);
    if (!it) return;
    window.App.mo('تعديل بند صيانة',
      '<div class="fg"><label>التاريخ</label><input type="date" class="fc" id="m-mid" value="' + it.date + '"></div><div class="fr"><div class="fg"><label>الوصف</label><input type="text" class="fc" id="m-midesc" value="' + it.description + '"></div><div class="fg"><label>التكلفة</label><input type="number" class="fc" id="m-mico" value="' + it.cost + '"></div></div><div class="fg"><label>ملاحظات</label><input type="text" class="fc" id="m-min" value="' + it.notes + '"></div><div class="fg"><label>الشقق المشمولة</label>' + this._aptChecks(it.aptIds || []) + '</div>',
      '<button class="btn btn-m" onclick="window.Maint.subEditItem(\'' + id + '\')"><i class="fas fa-save"></i> حفظ</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
  },

  subEditItem(id) {
    const co = document.getElementById('m-mico').value;
    if (!co || Number(co) <= 0) { U.toast('أدخل تكلفة', 'warn'); return; }
    const ids = Array.from(document.querySelectorAll('.m-mi-apt:checked')).map(c => c.value);
    if (!ids.length) { U.toast('اختر شقة واحدة على الأقل', 'warn'); return; }
    const d = DB.get();
    const it = d.maintenance.items.find(x => x.id === id);
    if (it) {
      it.date = document.getElementById('m-mid').value;
      it.description = document.getElementById('m-midesc').value;
      it.cost = Number(co);
      it.notes = document.getElementById('m-min').value || '';
      it.aptIds = ids;
      DB.save(d);
      window.App.closeMo();
      this.renderAll();
      U.toast('تم التعديل', 'ok');
    }
  },

  delItem(id) {
    const d = DB.get();
    d.maintenance.items = d.maintenance.items.filter(it => it.id !== id);
    DB.save(d);
    this.renderAll();
    U.toast('تم الحذف', 'info');
  },

  payModal(id) {
    const d = DB.get();
    const a = d.maintenance.apartments.find(x => x.id === id);
    if (!a) return;
    const rem = (Number(a.previousBalance) || 0) + (Number(a.paidAmount) || 0) - (Number(a.duePeriod) || 0);
    window.App.mo('دفعة صيانة — شقة ' + a.number,
      '<div style="background:rgba(255,255,255,.03);padding:12px;border-radius:var(--rs);margin-bottom:14px;border:1px solid var(--border)"><div style="display:flex;justify-content:space-between;margin-bottom:4px"><span style="color:var(--muted);font-size:.8rem">المستحق</span><span style="font-weight:700">' + U.fmt(a.totalDue) + '</span></div><div style="display:flex;justify-content:space-between;margin-bottom:4px"><span style="color:var(--muted);font-size:.8rem">المدفوع</span><span style="color:var(--ok);font-weight:700">' + U.fmt(a.paidAmount) + '</span></div><div style="display:flex;justify-content:space-between;border-top:1px solid var(--border);padding-top:4px"><span style="font-weight:700;font-size:.8rem">المتبقي</span><span style="font-weight:900;color:' + (rem > 0 ? 'var(--err)' : 'var(--ok)') + '">' + U.fmt(rem) + '</span></div></div><div class="fg"><label>مبلغ الدفعة</label><input type="number" class="fc" id="m-mpay" value="' + (rem > 0 ? rem : '') + '" min="0" step="0.01"></div>',
      '<button class="btn btn-m" onclick="window.Maint.subPay(\'' + id + '\')"><i class="fas fa-money-bill"></i> تسجيل</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>'
    );
    setTimeout(() => document.getElementById('m-mpay')?.select(), 100);
  },

  subPay(id) {
    const amt = Number(document.getElementById('m-mpay').value) || 0;
    if (amt <= 0) { U.toast('أدخل مبلغاً', 'warn'); return; }
    const d = DB.get();
    const a = d.maintenance.apartments.find(x => x.id === id);
    if (!a) return;
    a.paidAmount += amt;
    a.remaining = (Number(a.previousBalance) || 0) + (Number(a.duePeriod) || 0) - (Number(a.paidAmount) || 0);
    d.paymentsLog.push({ id: U.id('pay'), type: 'maintenance', apartmentId: id, apartmentNumber: a.number, amount: amt, date: new Date().toISOString(), periodLabel: d.currentPeriod.label });
    DB.save(d);
    window.App.closeMo();
    this.renderAll();
    U.toast('دفعة ' + U.fmt(amt) + ' — شقة ' + a.number, 'ok');
  },

  renderItems() {
    const d = DB.get();
    const b = document.getElementById('m-item-body');
    document.getElementById('m-item-cnt').textContent = d.maintenance.items.length;
    document.getElementById('m-item-tot').textContent = U.fmt(this.tc());
    if (!d.maintenance.items.length) {
      b.innerHTML = '<div class="empty"><i class="fas fa-screwdriver-wrench"></i><p>لا توجد بنود صيانة</p></div>';
      return;
    }
    b.innerHTML = d.maintenance.items.map(it => {
      const names = (it.aptIds || []).map(id => { const a = d.maintenance.apartments.find(x => x.id === id); return a ? a.number : null; }).filter(Boolean);
      const namesTxt = names.length === d.maintenance.apartments.length ? 'كل الشقق (' + names.length + ')' : names.join(' / ');
      return '<div class="tx-card"><div class="tx-card-h"><span class="tx-card-date">' + U.dt(it.date) + '</span></div><div class="tx-card-desc" title="' + (it.description || '') + '">' + (it.description || '—') + '</div><div class="tx-card-cost" style="color:var(--warn)">' + U.fmt(it.cost) + '</div><div class="tx-card-notes" title="' + namesTxt + '"><i class="fas fa-building" style="margin-left:4px"></i>' + namesTxt + '</div><div class="tx-card-notes" title="' + (it.notes || '') + '">' + (it.notes || '—') + '</div><div class="tx-card-acts"><button class="btn btn-sm btn-ic" onclick="window.Maint.editItemModal(\'' + it.id + '\')"><i class="fas fa-pen"></i></button><button class="btn btn-sm btn-ic btn-d" onclick="window.Maint.delItem(\'' + it.id + '\')"><i class="fas fa-trash"></i></button></div></div>';
    }).join('');
  },

  renderTable() {
    const d = DB.get();
    const b = document.getElementById('m-apt-body');
    const f = document.getElementById('m-apt-foot');
    document.getElementById('m-apt-cnt').textContent = d.maintenance.apartments.length;
    if (!d.maintenance.apartments.length) {
      b.innerHTML = '<div class="empty"><i class="fas fa-building"></i><p>لا توجد شقق</p></div>';
      f.innerHTML = '';
      return;
    }
    const fl = document.getElementById('m-filter').value;
    b.innerHTML = d.maintenance.apartments.map(a => {
      const pt = Pool.totals(a.number);
      const pr = pt.count >= 2 ? pt.remaining : a.remaining;
      let rc = '', st = '—';
      if (a.totalDue > 0.009 || a.previousBalance !== 0) {
        if (pr <= 0.009) { rc = 'r-ok'; st = 'مسدد'; } else { rc = 'r-err'; st = 'غير مسدد'; }
      }
      if (fl === 'ok' && rc !== 'r-ok') return '';
      if (fl === 'no' && rc !== 'r-err') return '';
      const itc = d.maintenance.items.filter(it => (it.aptIds || []).includes(a.id)).length;
      const opts = '<option value="">بدون توجيه</option>' + d.maintenance.apartments.filter(x => x.id !== a.id).map(x => '<option value="' + x.id + '" ' + (a.redirectTo === x.id ? 'selected' : '') + '>' + x.number + '</option>').join('');
      return '<div class="apt-card ' + rc + '"><div class="apt-card-h"><input type="text" class="ti ns" value="' + a.number + '" onblur="window.Maint.updateNum(\'' + a.id + '\',this.value)">' + (rc ? '<span class="apt-badge ' + rc + '">' + st + '</span>' : '') + '</div><div class="apt-fields"><div><label>مستحق الشهر</label><input type="number" class="ti" value="' + (a.duePeriod || 0) + '" step="1" onblur="window.Maint.updateDue(\'' + a.id + '\',this.value)"></div><div><label>توجيه المستحق</label><select class="filter-sel" style="width:100%" onchange="window.Maint.setRedirect(\'' + a.id + '\',this.value)">' + opts + '</select></div></div><div class="apt-stats"><div><span class="k">عدد البنود</span><span class="v">' + itc + ' بند</span></div><div><span class="k">رصيد سابق</span><span class="v" style="color:' + (a.previousBalance > 0 ? 'var(--err)' : a.previousBalance < 0 ? 'var(--ok)' : 'var(--fg2)') + '">' + U.fmt(a.previousBalance) + '</span></div><div><span class="k">الإجمالي</span><span class="v" style="font-weight:800">' + U.fmt(a.totalDue) + '</span></div><div><span class="k">المدفوع</span><span class="v" style="color:var(--ok)">' + U.fmt(a.paidAmount) + '</span></div></div><div class="apt-card-foot"><div class="apt-rem">' + U.netStatus(a.remaining) + Pool.badge(a.number) + '</div><div class="apt-actions"><button class="btn btn-sm btn-ic btn-d" onclick="window.Maint.delApt(\'' + a.id + '\')"><i class="fas fa-trash"></i></button></div></div></div>';
    }).filter(Boolean).join('');
    const tdp = d.maintenance.apartments.reduce((s, a) => s + a.duePeriod, 0);
    const tpb = d.maintenance.apartments.reduce((s, a) => s + a.previousBalance, 0);
    const ttd = d.maintenance.apartments.reduce((s, a) => s + a.totalDue, 0);
    const tpd2 = d.maintenance.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const trm = d.maintenance.apartments.reduce((s, a) => s + a.remaining, 0);
    f.innerHTML = '<div class="as-item"><span>مستحق الشهر</span><span>' + U.fmt(tdp) + '</span></div><div class="as-item"><span>رصيد سابق</span><span>' + U.fmt(tpb) + '</span></div><div class="as-item"><span>الإجمالي</span><span>' + U.fmt(ttd) + '</span></div><div class="as-item"><span>المدفوع</span><span style="color:var(--ok)">' + U.fmt(tpd2) + '</span></div><div class="as-item"><span>المتبقي</span><span style="color:' + (trm <= 0 ? 'var(--ok)' : 'var(--err)') + '">' + U.fmt(trm) + '</span></div>';
  },

  renderDash() {
    const d = DB.get();
    const a = d.maintenance.apartments;
    const tCost = this.tc();
    const tpd = a.reduce((s, x) => s + x.paidAmount, 0);
    const trm = a.reduce((s, x) => s + x.remaining, 0);
    const ttd = a.reduce((s, x) => s + x.totalDue, 0);
    const pp = ttd > 0 ? Math.min(1, tpd / ttd) : 0;
    const rp = ttd > 0 ? Math.min(1, Math.abs(trm) / ttd) : 0;
    document.getElementById('maint-dash').innerHTML =
      '<div class="g-card d-card maint-c">' + U.gauge(Math.min(1, tCost / (a.length * 100 || 1)), U.num(tCost, 0), d.meta.currency, 'var(--warn)') + '<div class="d-info"><span class="d-label">تكلفة الصيانة</span><span class="d-val">' + U.fmt(tCost) + '</span><span class="d-sub">' + d.maintenance.items.length + ' بند</span></div></div>' +
      '<div class="g-card d-card ok-c">' + U.gauge(pp, U.num(tpd, 0), d.meta.currency, 'var(--ok)') + '<div class="d-info"><span class="d-label">المحصل</span><span class="d-val" style="color:var(--ok)">' + U.fmt(tpd) + '</span><span class="d-sub">' + (ttd > 0 ? (pp * 100).toFixed(0) + '%' : '—') + '</span></div></div>' +
      '<div class="g-card d-card ' + (trm > 0 ? 'err-c' : 'ok-c') + '">' + U.gauge(rp, U.num(trm, 0), d.meta.currency, trm > 0 ? 'var(--err)' : 'var(--ok)') + '<div class="d-info"><span class="d-label">المتبقي</span><span class="d-val" style="color:' + (trm > 0 ? 'var(--err)' : 'var(--ok)') + '">' + U.fmt(trm) + '</span><span class="d-sub">' + a.length + ' شقة</span></div></div>';
  },

  renderBars() {
    const d = DB.get();
    U.bars('maint-bars', d.maintenance.apartments.map(a => ({ l: a.number, v: a.duePeriod, t: U.fmt(a.duePeriod) })), 'linear-gradient(90deg,var(--warn),#fb923c)');
  },

  renderAll() {
    this.renderItems();
    this.renderTable();
    this.renderDash();
    this.renderBars();
  }
};