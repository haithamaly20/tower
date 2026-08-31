/*
 * Project: Tower Maintenance System
 * File: js/export/exporter.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Export reports to PDF (via print)
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';
import { Water } from '../modules/water.js';
import { Maint } from '../modules/maintenance.js';

export const Exporter = {
  _win(name, html) {
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) { U.toast('يرجى السماح بالنوافذ المنبثقة', 'warn'); return null; }
    w.document.write('<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>' + name + '</title><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap" rel="stylesheet"><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Cairo,sans-serif;padding:25px;color:#111;font-size:12px;line-height:1.6}table{border-collapse:collapse;width:100%;margin-bottom:16px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:center}th{background:#f0f0f0;font-weight:700;font-size:.75rem}td{font-size:.8rem}tfoot td{font-weight:800;background:#f8f8f8}h2,h3{margin-bottom:6px}p{color:#666}.cards{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px}.card{flex:1;min-width:120px;border:1px solid #ddd;border-radius:8px;padding:10px;text-align:center}.card span{display:block}.card .l{color:#777;font-size:.72rem;margin-bottom:4px}.card .v{font-size:1rem;font-weight:900}@media print{body{padding:12px}}</style></head><body>' + html + '</body></html>');
    w.document.close();
    return w;
  },

  _go(name, html) {
    const w = this._win(name, html);
    if (!w) return;
    U.toast('اختر "Save as PDF" من الطباعة', 'info');
    setTimeout(() => w.print(), 350);
  },

  _head(d, title) {
    return '<div style="text-align:center;margin-bottom:18px"><h2 style="font-size:1.2rem">' + title + '</h2><p>' + d.meta.buildingName + ' — ' + d.currentPeriod.label + ' &nbsp;|&nbsp; تاريخ الطباعة: ' + new Date().toLocaleDateString('ar-EG') + '</p></div>';
  },

  _card(l, v) {
    return '<div class="card"><span class="l">' + l + '</span><span class="v">' + v + '</span></div>';
  },

  water() {
    const d = DB.get();
    if (!d) { U.toast('لا توجد بيانات', 'warn'); return; }
    const a = d.water.apartments;
    const tc = a.reduce((s, x) => s + x.consumption, 0);
    const tp = a.reduce((s, x) => s + x.paidAmount, 0);
    const tr = a.reduce((s, x) => s + x.remaining, 0);
    const cards = '<div class="cards">' + this._card('تكلفة السيارات', U.fmt(Water.tc())) + this._card('إجمالي الاستهلاك', U.num(tc) + ' م³') + this._card('المحصل', U.fmt(tp)) + this._card('المتبقي', U.fmt(tr)) + '</div>';
    const trucks = '<h3>سيارات المياه (' + d.water.trucks.length + ')</h3><table><thead><tr><th>التاريخ</th><th>السعة م³</th><th>التكلفة</th><th>ملاحظات</th></tr></thead><tbody>' +
      (d.water.trucks.length ? d.water.trucks.map(t => '<tr><td>' + U.dt(t.date) + '</td><td>' + t.capacity + '</td><td>' + U.fmt(t.cost) + '</td><td>' + (t.notes || '—') + '</td></tr>').join('') : '<tr><td colspan="4">لا توجد سيارات</td></tr>') +
      '</tbody><tfoot><tr><td colspan="2">الإجمالي</td><td>' + U.fmt(Water.tc()) + '</td><td></td></tr></tfoot></table>';
    const apts = '<h3>حساب الشقق (' + a.length + ')</h3><table><thead><tr><th>الشقة</th><th>سابقة</th><th>حالية</th><th>الاستهلاك</th><th>النسبة</th><th>مستحق الشهر</th><th>رصيد سابق</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr></thead><tbody>' +
      a.map(x => '<tr><td><strong>' + x.number + '</strong></td><td>' + x.previousReading + '</td><td>' + x.currentReading + '</td><td>' + x.consumption + ' م³</td><td>' + (x.totalDue > 0 || x.consumption > 0 ? (x.percentage * 100).toFixed(1) + '%' : '—') + '</td><td>' + U.fmt(x.duePeriod) + '</td><td>' + U.fmt(x.previousBalance) + '</td><td>' + U.fmt(x.totalDue) + '</td><td>' + U.fmt(x.paidAmount) + '</td><td>' + U.fmt(x.remaining) + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td>الإجمالي</td><td>—</td><td>—</td><td>' + U.num(tc) + ' م³</td><td>100%</td><td>' + U.fmt(a.reduce((s, x) => s + x.duePeriod, 0)) + '</td><td>' + U.fmt(a.reduce((s, x) => s + x.previousBalance, 0)) + '</td><td>' + U.fmt(a.reduce((s, x) => s + x.totalDue, 0)) + '</td><td>' + U.fmt(tp) + '</td><td>' + U.fmt(tr) + '</td></tr></tfoot></table>';
    this._go('مياه_' + d.meta.buildingName + '_' + d.currentPeriod.label, this._head(d, 'كشف حساب المياه') + cards + trucks + apts);
  },

  maintenance() {
    const d = DB.get();
    if (!d) { U.toast('لا توجد بيانات', 'warn'); return; }
    const a = d.maintenance.apartments;
    const tp = a.reduce((s, x) => s + x.paidAmount, 0);
    const tr = a.reduce((s, x) => s + x.remaining, 0);
    const cards = '<div class="cards">' + this._card('تكلفة الصيانة', U.fmt(Maint.tc())) + this._card('عدد البنود', d.maintenance.items.length) + this._card('المحصل', U.fmt(tp)) + this._card('المتبقي', U.fmt(tr)) + '</div>';
    const items = '<h3>بنود الصيانة (' + d.maintenance.items.length + ')</h3><table><thead><tr><th>التاريخ</th><th>الوصف</th><th>التكلفة</th><th>الشقق المشمولة</th><th>ملاحظات</th></tr></thead><tbody>' +
      (d.maintenance.items.length ? d.maintenance.items.map(it => {
        const names = (it.aptIds || []).map(id => { const ap = a.find(x => x.id === id); return ap ? ap.number : null; }).filter(Boolean);
        const namesTxt = names.length === a.length ? 'كل الشقق (' + names.length + ')' : names.join(' / ');
        return '<tr><td>' + U.dt(it.date) + '</td><td>' + (it.description || '—') + '</td><td>' + U.fmt(it.cost) + '</td><td>' + namesTxt + '</td><td>' + (it.notes || '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="5">لا توجد بنود</td></tr>') +
      '</tbody><tfoot><tr><td colspan="2">الإجمالي</td><td>' + U.fmt(Maint.tc()) + '</td><td></td><td></td></tr></tfoot></table>';
    const apts = '<h3>حساب الشقق (' + a.length + ')</h3><table><thead><tr><th>الشقة</th><th>عدد البنود</th><th>مستحق الشهر</th><th>رصيد سابق</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th></tr></thead><tbody>' +
      a.map(x => {
        const itc = d.maintenance.items.filter(it => (it.aptIds || []).includes(x.id)).length;
        return '<tr><td><strong>' + x.number + '</strong></td><td>' + itc + '</td><td>' + U.fmt(x.duePeriod) + '</td><td>' + U.fmt(x.previousBalance) + '</td><td>' + U.fmt(x.totalDue) + '</td><td>' + U.fmt(x.paidAmount) + '</td><td>' + U.fmt(x.remaining) + '</td></tr>';
      }).join('') +
      '</tbody><tfoot><tr><td>الإجمالي</td><td></td><td>' + U.fmt(a.reduce((s, x) => s + x.duePeriod, 0)) + '</td><td>' + U.fmt(a.reduce((s, x) => s + x.previousBalance, 0)) + '</td><td>' + U.fmt(a.reduce((s, x) => s + x.totalDue, 0)) + '</td><td>' + U.fmt(tp) + '</td><td>' + U.fmt(tr) + '</td></tr></tfoot></table>';
    this._go('صيانة_' + d.meta.buildingName + '_' + d.currentPeriod.label, this._head(d, 'كشف حساب الصيانة') + cards + items + apts);
  },

  combined() {
    const d = DB.get();
    if (!d) { U.toast('لا توجد بيانات', 'warn'); return; }
    const allNums = [...new Set([...d.meta.waterAptNumbers, ...d.meta.maintenanceAptNumbers].map(String))];
    allNums.sort((a, b) => {
      const na = Number(a), nb = Number(b);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
    const wTD = d.water.apartments.reduce((s, a) => s + a.duePeriod, 0);
    const wTP = d.water.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const wTR = d.water.apartments.reduce((s, a) => s + a.remaining, 0);
    const mTD = d.maintenance.apartments.reduce((s, a) => s + a.duePeriod, 0);
    const mTP = d.maintenance.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const mTR = d.maintenance.apartments.reduce((s, a) => s + a.remaining, 0);
    const cards = '<div class="cards">' + this._card('مستحق مياه', U.fmt(wTD)) + this._card('مستحق صيانة', U.fmt(mTD)) + this._card('إجمالي المحصل', U.fmt(wTP + mTP)) + this._card('إجمالي المتبقي', U.fmt(wTR + mTR)) + '</div>';
    const tbl = '<h3>الكشف الشامل (' + allNums.length + ' شقة)</h3><table><thead><tr><th>الشقة</th><th>مستحق مياه</th><th>مدفوع مياه</th><th>متبقي مياه</th><th>مستحق صيانة</th><th>مدفوع صيانة</th><th>متبقي صيانة</th><th>إجمالي مستحق</th><th>إجمالي مدفوع</th><th>إجمالي متبقي</th></tr></thead><tbody>' +
      allNums.map(num => {
        const wa = d.water.apartments.find(a => String(a.number) === num);
        const ma = d.maintenance.apartments.find(a => String(a.number) === num);
        const wD = wa ? wa.duePeriod : 0, wP = wa ? wa.paidAmount : 0, wR = wa ? wa.remaining : 0;
        const mD = ma ? ma.duePeriod : 0, mP = ma ? ma.paidAmount : 0, mR = ma ? ma.remaining : 0;
        return '<tr><td><strong>' + num + '</strong></td><td>' + (wa ? U.fmt(wD) : '—') + '</td><td>' + (wa ? U.fmt(wP) : '—') + '</td><td>' + (wa ? U.fmt(wR) : '—') + '</td><td>' + (ma ? U.fmt(mD) : '—') + '</td><td>' + (ma ? U.fmt(mP) : '—') + '</td><td>' + (ma ? U.fmt(mR) : '—') + '</td><td>' + U.fmt(wD + mD) + '</td><td>' + U.fmt(wP + mP) + '</td><td>' + U.fmt(wR + mR) + '</td></tr>';
      }).join('') +
      '</tbody><tfoot><tr><td>الإجمالي</td><td>' + U.fmt(wTD) + '</td><td>' + U.fmt(wTP) + '</td><td>' + U.fmt(wTR) + '</td><td>' + U.fmt(mTD) + '</td><td>' + U.fmt(mTP) + '</td><td>' + U.fmt(mTR) + '</td><td>' + U.fmt(wTD + mTD) + '</td><td>' + U.fmt(wTP + mTP) + '</td><td>' + U.fmt(wTR + mTR) + '</td></tr></tfoot></table>';
    this._go('التقرير_الكلي_' + d.meta.buildingName + '_' + d.currentPeriod.label, this._head(d, 'التقرير الكلي') + cards + tbl);
  }
};