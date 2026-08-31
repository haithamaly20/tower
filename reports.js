/*
 * Project: Tower Maintenance System
 * File: js/modules/reports.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Reports generation (view, print, PDF)
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';
import { Water } from './water.js';
import { Maint } from './maintenance.js';

export const Reports = {
  render() {
    const d = DB.get();
    if (!d) return;
    const wTC = d.water.apartments.reduce((s, a) => s + a.consumption, 0);
    const wCost = Water.tc();
    const wP = d.water.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const wR = d.water.apartments.reduce((s, a) => s + a.remaining, 0);
    const mCost = Maint.tc();
    const mP = d.maintenance.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const mR = d.maintenance.apartments.reduce((s, a) => s + a.remaining, 0);
    const gR = wR + mR;
    const card = (bg, border, label, val, color) =>
      '<div style="background:' + bg + ';padding:14px;border-radius:var(--rs);text-align:center;border:1px solid ' + border + '"><div style="color:var(--muted);font-size:.75rem;margin-bottom:4px">' + label + '</div><div style="font-size:1.1rem;font-weight:900;color:' + color + '">' + val + '</div></div>';
    const cards = card('var(--water-d)', 'rgba(6,214,160,.2)', 'تكلفة المياه', U.fmt(wCost), 'var(--water)') +
      card('var(--water-d)', 'rgba(6,214,160,.2)', 'استهلاك المياه', U.num(wTC) + ' م³', 'var(--water)') +
      card('var(--warn-d)', 'rgba(245,158,11,.2)', 'تكلفة الصيانة', U.fmt(mCost), 'var(--warn)') +
      card('var(--ok-d)', 'rgba(34,197,94,.2)', 'إجمالي المحصل', U.fmt(wP + mP), 'var(--ok)') +
      card(Math.abs(gR) > 0.009 ? 'var(--err-d)' : 'var(--ok-d)', Math.abs(gR) > 0.009 ? 'rgba(239,68,68,.2)' : 'rgba(34,197,94,.2)', 'إجمالي المتبقي', U.fmt(Math.abs(gR)), Math.abs(gR) > 0.009 ? 'var(--err)' : 'var(--ok)');
    const waterTbl = '<h3 style="font-size:.9rem;margin-bottom:10px;color:var(--water)"><i class="fas fa-droplet" style="margin-left:6px"></i>تفاصيل المياه</h3><table style="margin-bottom:20px;min-width:auto"><thead><tr><th>الشقة</th><th>سابقة</th><th>حالية</th><th>استهلاك</th><th>النسبة</th><th>المستحق</th><th>المدفوع</th><th>المتبقي</th></tr></thead><tbody>' +
      d.water.apartments.map(a => '<tr><td><strong>' + a.number + '</strong></td><td>' + a.previousReading + '</td><td>' + a.currentReading + '</td><td>' + a.consumption + ' م³</td><td>' + (a.percentage * 100).toFixed(1) + '%</td><td>' + U.fmt(a.duePeriod) + '</td><td style="color:var(--ok)">' + U.fmt(a.paidAmount) + '</td><td style="color:' + (a.remaining <= 0 ? 'var(--ok)' : 'var(--err)') + '">' + U.fmt(a.remaining) + '</td></tr>').join('') +
      '</tbody></table>';
    const maintTbl = '<h3 style="font-size:.9rem;margin-bottom:10px;color:var(--warn)"><i class="fas fa-screwdriver-wrench" style="margin-left:6px"></i>تفاصيل الصيانة</h3><table style="min-width:auto"><thead><tr><th>الشقة</th><th>عدد البنود</th><th>المستحق</th><th>المدفوع</th><th>المتبقي</th></tr></thead><tbody>' +
      d.maintenance.apartments.map(a => {
        const itc = d.maintenance.items.filter(it => (it.aptIds || []).includes(a.id)).length;
        return '<tr><td><strong>' + a.number + '</strong></td><td>' + itc + '</td><td>' + U.fmt(a.duePeriod) + '</td><td style="color:var(--ok)">' + U.fmt(a.paidAmount) + '</td><td style="color:' + (a.remaining <= 0 ? 'var(--ok)' : 'var(--err)') + '">' + U.fmt(a.remaining) + '</td></tr>';
      }).join('') +
      '</tbody></table>';
    const actions = '<div style="margin-top:20px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-p" onclick="window.Reports.exportPDF()"><i class="fas fa-file-pdf"></i> تصدير PDF</button><button class="btn" onclick="window.Reports.printR()"><i class="fas fa-print"></i> طباعة التقرير</button></div>';
    document.getElementById('report-content').innerHTML = '<div style="text-align:center;margin-bottom:24px"><h2 style="font-size:1.2rem;margin-bottom:4px">تقرير ' + d.currentPeriod.label + '</h2><p style="color:var(--muted)">' + d.meta.buildingName + '</p></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:24px">' + cards + '</div>' + waterTbl + maintTbl + actions;
  },

  _printWin(suggestedName) {
    const c = document.getElementById('report-content');
    if (!c) return null;
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) { U.toast('يرجى السماح بالنوافذ المنبثقة', 'warn'); return null; }
    w.document.write('<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8"><title>' + suggestedName + '</title><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap" rel="stylesheet"><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Cairo,sans-serif;padding:25px;color:#111;font-size:12px;line-height:1.6}table{border-collapse:collapse;width:100%;margin-bottom:16px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:center}th{background:#f0f0f0;font-weight:700;font-size:.75rem}td{font-size:.8rem}h2,h3{margin-bottom:6px}p{color:#666}div[style*="background"]{border-radius:6px}@media print{body{padding:12px}}</style></head><body>' + c.innerHTML + '</body></html>');
    w.document.close();
    return w;
  },

  printR() {
    const w = this._printWin('تقرير');
    if (!w) return;
    setTimeout(() => w.print(), 350);
  },

  exportPDF() {
    const d = DB.get();
    if (!d) { U.toast('لا توجد بيانات', 'warn'); return; }
    const w = this._printWin('تقرير_' + d.meta.buildingName + '_' + d.currentPeriod.label);
    if (!w) return;
    U.toast('اختر "Save as PDF" من الطباعة', 'info');
    setTimeout(() => w.print(), 400);
  }
};