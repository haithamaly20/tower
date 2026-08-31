/*
 * Project: Tower Maintenance System
 * File: js/modules/combined.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Combined view and payments across water + maintenance
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';

export const Pool = {
  totals(number) {
    const d = DB.get();
    if (!d) return { due: 0, paid: 0, remaining: 0, count: 0 };
    const n = String(number);
    const wa = d.water.apartments.find(a => String(a.number) === n);
    const ma = d.maintenance.apartments.find(a => String(a.number) === n);
    const tD = (wa ? wa.totalDue : 0) + (ma ? ma.totalDue : 0);
    const tP = (wa ? wa.paidAmount : 0) + (ma ? ma.paidAmount : 0);
    const tR = (wa ? wa.remaining : 0) + (ma ? ma.remaining : 0);
    return { due: tD, paid: tP, remaining: tR, count: (wa ? 1 : 0) + (ma ? 1 : 0) };
  },

  badge(number) {
    const t = this.totals(number);
    if (t.count < 2) return '';
    return '<div style="font-size:.68rem;color:var(--muted);margin-top:2px">الحساب المجمع: ' + U.netStatus(t.remaining) + '</div>';
  }
};

export const Comb = {
  render() {
    const d = DB.get();
    const allNums = [...new Set([...d.meta.waterAptNumbers, ...d.meta.maintenanceAptNumbers].map(String))];
    allNums.sort((a, b) => {
      const na = Number(a), nb = Number(b);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      return a.localeCompare(b);
    });
    document.getElementById('comb-cnt').textContent = allNums.length;
    const b = document.getElementById('comb-body');
    const f = document.getElementById('comb-foot');
    b.innerHTML = allNums.map(num => {
      const wa = d.water.apartments.find(a => String(a.number) === num);
      const ma = d.maintenance.apartments.find(a => String(a.number) === num);
      const wD = wa ? wa.duePeriod : 0, wP = wa ? wa.paidAmount : 0, wR = wa ? wa.remaining : 0;
      const mD = ma ? ma.duePeriod : 0, mP = ma ? ma.paidAmount : 0, mR = ma ? ma.remaining : 0;
      const tD = wD + mD, tP = wP + mP, tR = wR + mR;
      const tPB = (wa ? wa.previousBalance : 0) + (ma ? ma.previousBalance : 0);
      let rc = '', st = '—';
      if (tD > 0.009) {
        if (tR <= 0.009) { rc = 'r-ok'; st = 'مسدد'; } else { rc = 'r-err'; st = 'غير مسدد'; }
      }
      const seg = (exists, dvar, icon, color, label, due, paid) => {
        if (!exists) return '';
        return '<div class="comb-seg" style="background:' + dvar + '"><i class="fas ' + icon + '" style="color:' + color + '"></i><div class="comb-seg-b"><span>' + label + '</span><strong style="color:#fff">' + U.fmt(due) + '</strong></div>' + (paid > 0.009 ? '<span style="font-size:.68rem;color:rgba(255,255,255,.65);white-space:nowrap">✓ ' + U.fmt(paid) + '</span>' : '') + '</div>';
      };
      const footBg = tR <= 0.009 ? 'rgba(34,197,94,.08)' : 'rgba(239,68,68,.08)';
      const footBdr = tR <= 0.009 ? 'rgba(34,197,94,.25)' : 'rgba(239,68,68,.25)';
      const footClr = tR <= 0.009 ? 'var(--ok)' : 'var(--err)';
      return '<div class="apt-card ' + rc + '" data-apt-num="' + num + '"><div class="apt-card-h"><span style="font-weight:900;font-size:1.05rem">شقة ' + num + '</span><span class="apt-badge ' + rc + '">' + st + '</span></div><div class="comb-segs">' +
        seg(!!wa, 'var(--water-d)', 'fa-droplet', 'var(--water)', 'مياه', wD, wP) +
        seg(!!ma, 'var(--warn-d)', 'fa-screwdriver-wrench', 'var(--warn)', 'صيانة', mD, mP) +
        '</div><div style="background:' + footBg + ';border:1px solid ' + footBdr + ';border-radius:10px;padding:10px 12px;margin-bottom:10px">' +
        (tPB !== 0 ? '<div style="display:flex;justify-content:space-between;margin-bottom:5px;font-size:.78rem"><span style="color:var(--muted)">رصيد سابق</span><span style="font-weight:700;color:' + (tPB > 0 ? 'var(--err)' : 'var(--ok)') + '">' + U.fmt(tPB) + '</span></div>' : '') +
        '<div style="display:flex;justify-content:space-between;margin-bottom:5px;font-size:.78rem"><span style="color:var(--muted)">إجمالي المستحق</span><span style="font-weight:800">' + U.fmt(tD) + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;margin-bottom:5px;font-size:.78rem"><span style="color:var(--muted)">المدفوع</span><span style="color:var(--ok);font-weight:700">' + U.fmt(tP) + '</span></div>' +
        '<div style="display:flex;justify-content:space-between;padding-top:5px;border-top:1px solid var(--border);font-size:.85rem"><span style="font-weight:700">المتبقي</span><span style="font-weight:900;color:' + footClr + '">' + U.fmt(Math.abs(tR)) + '</span></div></div>' +
        '<div class="apt-card-foot" style="padding-top:0;border-top:none"><div class="apt-actions">' +
        '<button class="btn btn-sm btn-p" onclick="window.Comb.cardPayModal(\'' + num + '\')"><i class="fas fa-money-bill"></i> دفع</button>' +
        '<button class="btn btn-sm" onclick="window.Unified.openByNumber(\'' + num + '\')"><i class="fas fa-id-card"></i></button></div></div></div>';
    }).join('');
    const wTD = d.water.apartments.reduce((s, a) => s + a.duePeriod, 0);
    const wTP = d.water.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const wTR = d.water.apartments.reduce((s, a) => s + a.remaining, 0);
    const mTD = d.maintenance.apartments.reduce((s, a) => s + a.duePeriod, 0);
    const mTP = d.maintenance.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const mTR = d.maintenance.apartments.reduce((s, a) => s + a.remaining, 0);
    f.innerHTML = '<div class="as-item"><span>مستحق مياه</span><span class="c-water">' + U.fmt(wTD) + '</span></div><div class="as-item"><span>مستحق صيانة</span><span style="color:var(--warn)">' + U.fmt(mTD) + '</span></div><div class="as-item"><span>إجمالي المستحق</span><span>' + U.fmt(wTD + mTD) + '</span></div><div class="as-item"><span>إجمالي المدفوع</span><span style="color:var(--ok)">' + U.fmt(wTP + mTP) + '</span></div><div class="as-item"><span>إجمالي المتبقي</span><span style="color:' + (Math.abs(wTR + mTR) <= 0.009 ? 'var(--ok)' : 'var(--err)') + '">' + U.fmt(Math.abs(wTR + mTR)) + '</span></div>';
    const gD = wTD + mTD, gP = wTP + mTP, gR = wTR + mTR;
    const pp = gD > 0 ? Math.min(1, gP / gD) : 0;
    const rp = gD > 0 ? Math.min(1, Math.abs(gR) / gD) : 0;
    document.getElementById('comb-dash').innerHTML =
      '<div class="g-card d-card water-c">' + U.gauge(1, U.fmt(wTD), 'مياه', 'var(--water)') + '<div class="d-info"><span class="d-label">مستحقات المياه</span><span class="d-val c-water">' + U.fmt(wTD) + '</span></div></div>' +
      '<div class="g-card d-card maint-c">' + U.gauge(1, U.fmt(mTD), 'صيانة', 'var(--warn)') + '<div class="d-info"><span class="d-label">مستحقات الصيانة</span><span class="d-val" style="color:var(--warn)">' + U.fmt(mTD) + '</span></div></div>' +
      '<div class="g-card d-card ok-c">' + U.gauge(pp, U.fmt(gP), 'محصل', 'var(--ok)') + '<div class="d-info"><span class="d-label">إجمالي المحصل</span><span class="d-val" style="color:var(--ok)">' + U.fmt(gP) + '</span><span class="d-sub">' + (gD > 0 ? (pp * 100).toFixed(0) + '%' : '') + '</span></div></div>' +
      '<div class="g-card d-card ' + (gR > 0 ? 'err-c' : 'ok-c') + '">' + U.gauge(rp, U.fmt(gR), 'متبقي', gR > 0 ? 'var(--err)' : 'var(--ok)') + '<div class="d-info"><span class="d-label">إجمالي المتبقي</span><span class="d-val" style="color:' + (gR > 0 ? 'var(--err)' : 'var(--ok)') + '">' + U.fmt(gR) + '</span></div></div>';
  },

  _svc(num) {
    const d = DB.get();
    const wa = d.water.apartments.find(a => String(a.number) === num);
    const ma = d.maintenance.apartments.find(a => String(a.number) === num);
    const out = [];
    if (wa && wa.remaining > 0.009) out.push({ type: 'water', id: wa.id, label: 'مياه', color: 'var(--water)', icon: 'fa-droplet', original: wa.remaining, rounded: U.round5(wa.remaining), due: wa.totalDue, paid: wa.paidAmount });
    if (ma && ma.remaining > 0.009) out.push({ type: 'maintenance', id: ma.id, label: 'صيانة', color: 'var(--warn)', icon: 'fa-screwdriver-wrench', original: ma.remaining, rounded: U.round5(ma.remaining), due: ma.totalDue, paid: ma.paidAmount });
    return out;
  },

  payModal(num) {
    const svcs = this._svc(num);
    if (!svcs.length) { U.toast('لا يوجد مستحقات', 'info'); return; }
    const rows = svcs.map((s, i) => `
      <div style="background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:10px">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
          <i class="fas ${s.icon}" style="color:${s.color};font-size:1rem"></i>
          <strong style="font-size:.9rem">${s.label}</strong>
          <span style="margin-right:auto;font-size:.75rem;color:var(--muted)">متبقي: <span style="color:var(--err);font-weight:700">${U.fmt(s.original)}</span></span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:.75rem;color:var(--muted);margin-bottom:10px">
          <div>المستحق: <strong style="color:var(--fg)">${U.fmt(s.due)}</strong></div>
          <div>المدفوع: <strong style="color:var(--ok)">${U.fmt(s.paid)}</strong></div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <label style="font-size:.78rem;white-space:nowrap">مبلغ الدفعة:</label>
          <input type="number" id="cpay_${i}" class="fc" value="${s.rounded}" min="0" step="5"
            style="flex:1;padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:rgba(255,255,255,.05);color:var(--fg);font-family:var(--font);font-size:.88rem;text-align:center"
            oninput="window.Comb._updTotal()">
          <button class="btn btn-sm" style="font-size:.72rem;padding:5px 8px" onclick="document.getElementById('cpay_${i}').value=${s.rounded};window.Comb._updTotal()">تقريب</button>
        </div>
      </div>`).join('');
    const totRound = svcs.reduce((s, x) => s + x.rounded, 0);
    const body = rows + `<div id="cpay-tot-row" style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:rgba(255,255,255,.04);border-radius:10px;border:1px solid var(--border)">
      <span style="font-weight:700">إجمالي الدفعة</span>
      <span id="cpay-tot" style="font-size:1.1rem;font-weight:900;color:var(--ok)">${U.fmt(totRound)}</span>
    </div>`;
    window.App.mo('دفعة — شقة ' + num, body, `<button class="btn btn-p" onclick="window.Comb.subPay('${num}')"><i class="fas fa-check"></i> تأكيد الدفع</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>`);
  },

  _updTotal() {
    let tot = 0;
    document.querySelectorAll('[id^="cpay_"]').forEach(inp => { const v = Number(inp.value) || 0; tot += v < 0 ? 0 : v; });
    const el = document.getElementById('cpay-tot');
    if (el) el.textContent = U.fmt(tot);
  },

  subPay(num) {
    const d = DB.get();
    const svcs = this._svc(num);
    if (!svcs.length) { window.App.closeMo(); return; }
    let tot = 0;
    svcs.forEach((s, i) => {
      const inp = document.getElementById('cpay_' + i);
      const amount = Math.max(0, Number(inp ? inp.value : s.rounded) || 0);
      if (amount <= 0) return;
      let apt;
      if (s.type === 'water') apt = d.water.apartments.find(a => a.id === s.id);
      else if (s.type === 'maintenance') apt = d.maintenance.apartments.find(a => a.id === s.id);
      if (!apt) return;
      apt.paidAmount += amount;
      apt.remaining = (Number(apt.previousBalance) || 0) + (Number(apt.paidAmount) || 0) - (Number(apt.duePeriod) || 0);
      d.paymentsLog.push({ id: U.id('pay'), type: s.type, apartmentId: s.id, apartmentNumber: num, amount, originalAmount: s.original, roundedAmount: s.rounded, source: 'combined', date: new Date().toISOString(), periodLabel: d.currentPeriod.label });
      tot += amount;
    });
    if (tot <= 0) { U.toast('أدخل مبلغاً صحيحاً', 'warn'); return; }
    DB.save(d);
    window.App.closeMo();
    this.render();
    U.toast('تم تسجيل دفعة ' + U.fmt(tot) + ' — شقة ' + num, 'ok');
  },

  cardPayModal(num) {
    const d = DB.get();
    if (!d) return;
    const wa = d.water.apartments.find(a => String(a.number) === num);
    const ma = d.maintenance.apartments.find(a => String(a.number) === num);
    const tD = (wa ? wa.totalDue : 0) + (ma ? ma.totalDue : 0);
    const tP = (wa ? wa.paidAmount : 0) + (ma ? ma.paidAmount : 0);
    const tR = tD - tP;
    const segs = [];
    if (wa) segs.push({ icon: 'fa-droplet', color: 'var(--water)', dvar: 'var(--water-d)', label: 'مياه', due: wa.totalDue, paid: wa.paidAmount, rem: wa.remaining });
    if (ma) segs.push({ icon: 'fa-screwdriver-wrench', color: 'var(--warn)', dvar: 'var(--warn-d)', label: 'صيانة', due: ma.totalDue, paid: ma.paidAmount, rem: ma.remaining });
    const segHtml = segs.map(s => '<div style="display:flex;align-items:center;gap:8px;padding:7px 10px;background:' + s.dvar + ';border-radius:8px;margin-bottom:5px;font-size:.78rem"><i class="fas ' + s.icon + '" style="color:' + s.color + ';width:16px;text-align:center"></i><span style="flex:1;color:rgba(255,255,255,.8)">' + s.label + '</span><span>مستحق <strong style="color:#fff">' + U.fmt(s.due) + '</strong></span><span style="margin-right:8px">مدفوع <strong style="color:var(--ok)">' + U.fmt(s.paid) + '</strong></span></div>').join('');
    const body = '<div style="background:rgba(255,255,255,.03);padding:12px;border-radius:var(--rs);margin-bottom:12px;border:1px solid var(--border)"><div style="text-align:center;margin-bottom:10px"><span style="font-size:.75rem;color:var(--muted)">الحساب الإجمالي — شقة ' + num + '</span></div>' + segHtml +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 4px;border-top:1px solid var(--border);margin-top:6px"><span style="font-size:.8rem;font-weight:700">إجمالي المستحق</span><span style="font-weight:900">' + U.fmt(tD) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 4px"><span style="font-size:.8rem;color:var(--muted)">إجمالي المدفوع</span><span style="color:var(--ok);font-weight:700">' + U.fmt(tP) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 4px"><span style="font-size:.8rem;font-weight:700">المتبقي</span><span style="font-weight:900;color:' + (tR > 0.009 ? 'var(--err)' : 'var(--ok)') + '">' + U.fmt(tR) + '</span></div></div>' +
      '<div class="fg"><label>مبلغ الدفعة</label><input type="number" class="fc" id="cp-amt" min="0" step="0.01" style="font-size:1rem;font-weight:700;text-align:center"></div>' +
      '<div class="fg"><label>توزيع الدفعة على</label><select class="fc" id="cp-dist">' +
      (wa ? '<option value="water">مياه فقط</option>' : '') +
      (ma ? '<option value="maintenance">صيانة فقط</option>' : '') +
      (segs.length > 1 ? '<option value="auto" selected>توزيع تلقائي نسبي</option>' : '') +
      '</select></div><div class="fg"><label>ملاحظة</label><input type="text" class="fc" id="cp-note"></div>';
    window.App.mo('دفعة — شقة ' + num, body, '<button class="btn btn-p" onclick="window.Comb.subCardPay(\'' + num + '\')"><i class="fas fa-check"></i> تسجيل</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>');
    setTimeout(() => { const el = document.getElementById('cp-amt'); if (el) { el.focus(); el.select(); } }, 100);
  },

  subCardPay(num) {
    const d = DB.get();
    if (!d) return;
    const amt = Number(document.getElementById('cp-amt').value) || 0;
    if (amt <= 0) { U.toast('أدخل مبلغاً', 'warn'); return; }
    const dist = document.getElementById('cp-dist').value;
    const note = (document.getElementById('cp-note').value || '').trim();
    const wa = d.water.apartments.find(a => String(a.number) === num);
    const ma = d.maintenance.apartments.find(a => String(a.number) === num);
    const logEntry = (type, aptObj, amount) => {
      if (!aptObj || amount <= 0) return;
      aptObj.paidAmount += amount;
      aptObj.remaining = (Number(aptObj.previousBalance) || 0) + (Number(aptObj.duePeriod) || 0) - (Number(aptObj.paidAmount) || 0);
      d.paymentsLog.push({ id: U.id('cpay'), type: type, apartmentId: aptObj.id, apartmentNumber: num, amount, notes: note, source: 'card_free_pay', date: new Date().toISOString(), periodLabel: d.currentPeriod.label });
    };
    if (dist === 'auto') {
      const totDue = (wa ? wa.totalDue : 0) + (ma ? ma.totalDue : 0);
      if (totDue > 0) {
        if (wa) logEntry('water', wa, Math.round(amt * (wa.totalDue / totDue) * 100) / 100);
        if (ma) logEntry('maintenance', ma, Math.round(amt * (ma.totalDue / totDue) * 100) / 100);
      } else {
        const count = (wa ? 1 : 0) + (ma ? 1 : 0) || 1;
        const share = Math.round(amt / count * 100) / 100;
        if (wa) logEntry('water', wa, share);
        if (ma) logEntry('maintenance', ma, share);
      }
    } else if (dist === 'water' && wa) {
      logEntry('water', wa, amt);
    } else if (dist === 'maintenance' && ma) {
      logEntry('maintenance', ma, amt);
    } else {
      U.toast('البند غير موجود', 'err');
      return;
    }
    DB.save(d);
    window.App.closeMo();
    Comb.render();
    U.toast('تم تسجيل دفعة ' + U.fmt(amt) + ' — شقة ' + num, 'ok');
  },

  freePayModal() {
    const d = DB.get();
    if (!d) return;
    const allNums = [...new Set([...d.meta.waterAptNumbers, ...d.meta.maintenanceAptNumbers].map(String))];
    allNums.sort((a, b) => {
      const na = Number(a), nb = Number(b);
      return (!isNaN(na) && !isNaN(nb)) ? na - nb : a.localeCompare(b);
    });
    const aptOpts = allNums.map(n => '<option value="' + n + '">شقة ' + n + '</option>').join('');
    const typeOpts = '<option value="water">مياه</option><option value="maintenance">صيانة</option>';
    const body = `<p style="font-size:.78rem;color:var(--muted);margin-bottom:14px;padding:10px 12px;background:var(--warn-d);border-radius:var(--rs);border:1px solid var(--warn)"><i class="fas fa-circle-info" style="color:var(--warn);margin-left:5px"></i> الدفعة الحرة مستقلة عن المديونية الحالية.</p>
    <div class="fg"><label>رقم الشقة</label><select class="fc" id="fp-apt">${aptOpts}</select></div>
    <div class="fg"><label>البند</label><select class="fc" id="fp-type">${typeOpts}</select></div>
    <div class="fg"><label>المبلغ</label><input type="number" class="fc" id="fp-amt" min="0" step="0.01"></div>
    <div class="fg"><label>ملاحظة</label><input type="text" class="fc" id="fp-note"></div>`;
    window.App.mo('دفعة حرة', body, '<button class="btn btn-p" onclick="window.Comb.subFreePay()"><i class="fas fa-check"></i> تسجيل</button><button class="btn" onclick="window.App.closeMo()">إلغاء</button>');
    setTimeout(() => document.getElementById('fp-amt')?.focus(), 100);
  },

  subFreePay() {
    const aptNum = document.getElementById('fp-apt').value;
    const type = document.getElementById('fp-type').value;
    const amt = Number(document.getElementById('fp-amt').value) || 0;
    const note = document.getElementById('fp-note').value.trim();
    if (amt <= 0) { U.toast('أدخل مبلغاً', 'warn'); return; }
    const d = DB.get();
    const col = type === 'water' ? 'water' : 'maintenance';
    const apt = d[col].apartments.find(a => String(a.number) === String(aptNum));
    if (!apt) { U.toast('الشقة غير موجودة', 'err'); return; }
    apt.paidAmount += amt;
    apt.remaining = (Number(apt.previousBalance) || 0) + (Number(apt.duePeriod) || 0) - (Number(apt.paidAmount) || 0);
    d.paymentsLog.push({ id: U.id('fpay'), type: type + '_free', apartmentId: apt.id, apartmentNumber: aptNum, amount: amt, notes: note, source: 'free_payment', date: new Date().toISOString(), periodLabel: d.currentPeriod.label });
    DB.save(d);
    window.App.closeMo();
    Comb.render();
    U.toast('دفعة حرة ' + U.fmt(amt) + ' — شقة ' + aptNum + ' (' + { water: 'مياه', maintenance: 'صيانة' }[type] + ')', 'ok');
  }
};