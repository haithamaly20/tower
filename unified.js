/*
 * Project: Tower Maintenance System
 * File: js/modules/unified.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Unified view for a specific apartment (card)
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';
import { Water } from './water.js';
import { Maint } from './maintenance.js';

export const Unified = {
  openByNumber(num) {
    const n = (num || '').trim();
    if (!n) return;
    const d = DB.get();
    if (!d) return;
    const wa = d.water.apartments.find(a => String(a.number) === n);
    const ma = d.maintenance.apartments.find(a => String(a.number) === n);
    if (!wa && !ma) { U.toast('لا توجد شقة بهذا الرقم', 'warn'); return; }
    this.render(n, wa, null, ma, d);
  },

  render(n, wa, ea, ma, d) {
    const rows = [];
    if (wa) rows.push({ label: 'مياه', color: 'var(--water)', dvar: 'var(--water-d)', icon: 'fa-droplet', due: wa.totalDue, paid: wa.paidAmount, rem: wa.remaining, extra: U.num(wa.consumption) + ' م³ استهلاك', type: 'water', id: wa.id });
    if (ma) rows.push({ label: 'صيانة', color: 'var(--warn)', dvar: 'var(--warn-d)', icon: 'fa-screwdriver-wrench', due: ma.totalDue, paid: ma.paidAmount, rem: ma.remaining, extra: '', type: 'maintenance', id: ma.id });
    const tDue = rows.reduce((s, r) => s + r.due, 0);
    const tPaid = rows.reduce((s, r) => s + r.paid, 0);
    const tRem = rows.reduce((s, r) => s + r.rem, 0);
    const log = (d.paymentsLog || []).filter(p => String(p.apartmentNumber) === n).slice(-8).reverse();
    const tLbl = { water: 'مياه', maintenance: 'صيانة', water_adjustment: 'تعديل رصيد مياه', maintenance_adjustment: 'تعديل رصيد صيانة' };
    const body =
      '<div style="background:rgba(255,255,255,.03);padding:14px;border-radius:var(--rs);margin-bottom:14px;border:1px solid var(--border);text-align:center"><div style="font-size:.75rem;color:var(--muted);margin-bottom:4px">إجمالي مستحق شقة ' + n + '</div><div style="font-size:1.6rem;font-weight:900">' + U.fmt(tDue) + '</div><div style="display:flex;justify-content:center;gap:18px;margin-top:8px;font-size:.8rem"><span>مدفوع <strong style="color:var(--ok)">' + U.fmt(tPaid) + '</strong></span><span>' + U.netStatus(tRem) + '</span></div></div>' +
      rows.map(r =>
        '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:' + r.dvar + ';border-radius:var(--rs);margin-bottom:8px"><i class="fas ' + r.icon + '" style="color:' + r.color + ';width:20px;text-align:center"></i><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:.85rem">' + r.label + '</div>' + (r.extra ? '<div style="font-size:.72rem;color:var(--muted)">' + r.extra + '</div>' : '') + '</div><div style="text-align:left"><div style="font-weight:800">' + U.fmt(r.due) + '</div><div style="font-size:.72rem">' + U.netStatus(r.rem) + '</div></div><button class="btn btn-sm" onclick="window.Unified.pay(\'' + r.type + '\',\'' + r.id + '\')"><i class="fas fa-money-bill"></i></button></div>'
      ).join('') +
      '<div style="margin-top:14px"><div style="font-size:.78rem;font-weight:700;color:var(--muted);margin-bottom:6px">آخر الحركات</div>' +
      (log.length ? log.map(p => '<div style="display:flex;justify-content:space-between;font-size:.75rem;padding:5px 0;border-bottom:1px solid var(--border)"><span>' + U.dt(p.date) + ' — ' + (tLbl[p.type] || p.type) + '</span><span style="font-weight:700">' + U.fmt(p.amount) + '</span></div>').join('') : '<p style="color:var(--muted);font-size:.78rem">لا توجد حركات</p>') + '</div>';
    window.App.mo('بطاقة الشقة ' + n, body, '<button class="btn" onclick="window.Unified.print(\'' + n + '\')"><i class="fas fa-print"></i> طباعة الكشف</button><button class="btn" onclick="window.Snap.modal(\'كشف_شقة_' + n + '\')"><i class="fas fa-camera"></i> صورة</button><button class="btn" onclick="window.App.closeMo()">إغلاق</button>');
  },

  pay(type, id) {
    window.App.closeMo();
    if (type === 'water') Water.payModal(id);
    else Maint.payModal(id);
  },

  print(n) {
    const d = DB.get();
    if (!d) return;
    const wa = d.water.apartments.find(a => String(a.number) === n);
    const ma = d.maintenance.apartments.find(a => String(a.number) === n);
    const rows = [];
    if (wa) rows.push({ l: 'مياه', due: wa.totalDue, paid: wa.paidAmount, rem: wa.remaining });
    if (ma) rows.push({ l: 'صيانة', due: ma.totalDue, paid: ma.paidAmount, rem: ma.remaining });
    const tDue = rows.reduce((s, r) => s + r.due, 0);
    const tPaid = rows.reduce((s, r) => s + r.paid, 0);
    const tRem = rows.reduce((s, r) => s + r.rem, 0);
    const w = window.open('', '_blank');
    if (!w) { U.toast('يرجى السماح بالنوافذ المنبثقة', 'warn'); return; }
    w.document.write('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>كشف شقة ' + n + '</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:30px;color:#111}h1{font-size:20px;border-bottom:2px solid #333;padding-bottom:8px;margin-bottom:4px}p.meta{color:#555;font-size:13px;margin-bottom:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:9px;text-align:center;font-size:13px}th{background:#f2f2f2}tfoot td{font-weight:bold;background:#f8f8f8}</style></head><body>' +
      '<h1>كشف حساب — ' + (d.meta.buildingName || '') + ' — شقة ' + n + '</h1>' +
      '<p class="meta">الفترة: ' + (d.currentPeriod.label || '') + ' &nbsp;|&nbsp; تاريخ الطباعة: ' + new Date().toLocaleDateString('ar-EG') + '</p>' +
      '<table><thead><tr><th>البند</th><th>المستحق</th><th>المدفوع</th><th>المتبقي</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + r.l + '</td><td>' + U.fmt(r.due) + '</td><td>' + U.fmt(r.paid) + '</td><td>' + U.fmt(r.rem) + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td>الإجمالي</td><td>' + U.fmt(tDue) + '</td><td>' + U.fmt(tPaid) + '</td><td>' + U.fmt(tRem) + '</td></tr></tfoot></table>' +
      '</body></html>');
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  }
};