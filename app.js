/*
 * Project: Tower Maintenance System
 * File: js/app.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Main application controller
 */

import { DB } from './core/db.js';
import { U } from './core/utils.js';
import { Calc } from './core/calc.js';
import { Water } from './modules/water.js';
import { Maint } from './modules/maintenance.js';
import { Comb } from './modules/combined.js';
import { Reports } from './modules/reports.js';
import { Settings, Log } from './modules/settings.js';
import { Sync } from './sync/sync.js';
import { PWA } from './pwa/pwa.js';

export const App = {
  go(pg) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.sb-nav a').forEach(a => a.classList.remove('active'));
    const el = document.getElementById('pg-' + pg);
    if (el) el.classList.add('active');
    const nav = document.querySelector('.sb-nav a[data-page="' + pg + '"]');
    if (nav) nav.classList.add('active');
    if (pg === 'home') this.renderHome();
    else if (pg === 'water') Water.renderAll();
    else if (pg === 'maintenance') Maint.renderAll();
    else if (pg === 'combined') Comb.render();
    else if (pg === 'reports') Reports.render();
    else if (pg === 'settings') Settings.load();
    else if (pg === 'log') Log.renderPage();
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sb-ov').classList.remove('show');
  },

  toggleSB() {
    const sb = document.getElementById('sidebar');
    const ov = document.getElementById('sb-ov');
    sb.classList.toggle('open');
    ov.classList.toggle('show');
  },

  mo(t, b, f) {
    document.getElementById('mo-t').textContent = t;
    document.getElementById('mo-b').innerHTML = b;
    document.getElementById('mo-f').innerHTML = f || '';
    document.getElementById('mo').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  },

  closeMo() {
    document.getElementById('mo').classList.add('hidden');
    document.body.style.overflow = '';
  },

  async calcCurrent() {
    const d = await DB.get();
    if (!d) return;
    d.water.apartments = Calc.water(d.water.apartments, Water.tc());
    d.maintenance.apartments = Calc.maintenance(d.maintenance.apartments, d.maintenance.items);
    await DB.save(d);
    await this.renderAll();
    const wSum = d.water.apartments.reduce((s, a) => s + a.duePeriod, 0);
    const wOk = Math.abs(wSum - Water.tc()) < 0.01;
    U.toast('تم الحساب — مياه ' + (wOk ? 'مطابق' : 'فارق تقريب'), wOk ? 'ok' : 'info');
  },

  renderHome() {
    const d = DB.get();
    if (!d) return;
    document.getElementById('hero-title').textContent = 'مرحباً — ' + d.meta.buildingName;
    document.getElementById('hero-sub').textContent = d.currentPeriod.label;
    const wTC = d.water.apartments.reduce((s, a) => s + a.consumption, 0);
    const wCost = Water.tc();
    const wP = d.water.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const wR = d.water.apartments.reduce((s, a) => s + a.remaining, 0);
    const mCost = Maint.tc();
    const mP = d.maintenance.apartments.reduce((s, a) => s + a.paidAmount, 0);
    const mR = d.maintenance.apartments.reduce((s, a) => s + a.remaining, 0);
    const gP = wP + mP;
    const gR = wR + mR;
    const gD = d.water.apartments.reduce((s, a) => s + a.totalDue, 0) + d.maintenance.apartments.reduce((s, a) => s + a.totalDue, 0);
    const pp = gD > 0 ? Math.min(1, gP / gD) : 0;
    const rp = gD > 0 ? Math.min(1, Math.abs(gR) / gD) : 0;
    document.getElementById('home-dash').innerHTML =
      '<div class="g-card d-card water-c">' + U.gauge(Math.min(1, wCost / (d.water.apartments.length * 200 || 1)), U.fmt(wCost), d.meta.currency, 'var(--water)') + '<div class="d-info"><span class="d-label">تكلفة المياه</span><span class="d-val">' + U.fmt(wCost) + '</span><span class="d-sub">' + U.num(wTC) + ' م³ استهلاك</span></div></div>' +
      '<div class="g-card d-card maint-c">' + U.gauge(Math.min(1, mCost / (d.maintenance.apartments.length * 100 || 1)), U.fmt(mCost), d.meta.currency, 'var(--warn)') + '<div class="d-info"><span class="d-label">تكلفة الصيانة</span><span class="d-val">' + U.fmt(mCost) + '</span><span class="d-sub">' + d.maintenance.items.length + ' بند</span></div></div>' +
      '<div class="g-card d-card ok-c">' + U.gauge(pp, U.fmt(gP), 'محصل', 'var(--ok)') + '<div class="d-info"><span class="d-label">إجمالي المحصل</span><span class="d-val" style="color:var(--ok)">' + U.fmt(gP) + '</span><span class="d-sub">' + (gD > 0 ? (pp * 100).toFixed(0) + '% تحصيل' : '') + '</span></div></div>' +
      '<div class="g-card d-card ' + (gR > 0 ? 'err-c' : 'ok-c') + '">' + U.gauge(rp, U.fmt(gR), 'متبقي', gR > 0 ? 'var(--err)' : 'var(--ok)') + '<div class="d-info"><span class="d-label">إجمالي المتبقي</span><span class="d-val" style="color:' + (gR > 0 ? 'var(--err)' : 'var(--ok)') + '">' + U.fmt(gR) + '</span></div></div>';
    Water.renderBars();
  },

  async renderAll() {
    const d = await DB.get();
    if (!d) return;
    document.getElementById('tb-name').textContent = d.meta.buildingName;
    document.getElementById('tb-period').textContent = d.currentPeriod.label;
    const active = document.querySelector('.page.active');
    if (active) {
      if (active.id === 'pg-home') this.renderHome();
      else if (active.id === 'pg-water') Water.renderAll();
      else if (active.id === 'pg-maintenance') Maint.renderAll();
      else if (active.id === 'pg-combined') Comb.render();
      else if (active.id === 'pg-reports') Reports.render();
      else if (active.id === 'pg-settings') Settings.load();
    }
  },

  async setupDone() {
    const n = document.getElementById('su-name').value.trim() || 'عمارة';
    const c = document.getElementById('su-cur').value.trim() || 'جنيه';
    const p = document.getElementById('su-per').value.trim() || U.mo();
    const wn = U.pnums(document.getElementById('su-wa').value);
    if (!wn.length) { U.toast('أدخل أرقام شقق المياه', 'warn'); return; }
    await DB.save(DB.def(n, c, p, wn), { skipPush: true, skipLog: true });
    document.getElementById('setup').classList.add('hidden');
    this.renderAll();
    U.toast('تم إعداد "' + n + '" بنجاح — ' + wn.length + ' شقق مياه', 'ok');
  },

  init() {
    Log.load();
    Log._renderBtn();
    if (typeof PWA !== 'undefined') PWA.init();
    const d = DB.get();
    if (!d) {
      document.getElementById('setup').classList.remove('hidden');
      document.getElementById('su-per').value = U.mo();
    } else {
      this.calcCurrent();
      Sync.start();
    }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.closeMo();
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this.calcCurrent();
      }
    });
  }
};