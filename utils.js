/*
 * Project: Tower Maintenance System
 * File: js/core/utils.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: General utility functions
 */

import { DB } from './db.js';

export const U = {
  fmt(n) {
    const d = DB.get();
    return Number(n).toFixed(2) + ' ' + (d ? d.meta.currency : 'جنيه');
  },

  num(n, d) {
    return Number(n).toLocaleString('ar-EG', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  },

  id(p) {
    return (p || 'id') + '_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
  },

  dt(s) {
    return s ? new Date(s).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
  },

  mo() {
    return new Date().toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
  },

  toast(m, t) {
    const c = document.getElementById('toasts'), e = document.createElement('div');
    e.className = 'toast toast-' + (t || 'ok');
    const ic = { ok: 'fa-check-circle', err: 'fa-exclamation-circle', warn: 'fa-exclamation-triangle', info: 'fa-info-circle' };
    e.innerHTML = '<i class="fas ' + (ic[t || 'ok'] || ic.info) + '"></i><span>' + m + '</span>';
    c.appendChild(e);
    requestAnimationFrame(() => e.classList.add('show'));
    setTimeout(() => {
      e.classList.remove('show');
      setTimeout(() => e.remove(), 300);
    }, 3200);
  },

  gauge(p, v, s, c) {
    const r = 36, circ = 2 * Math.PI * r, pp = Math.max(0, Math.min(1, p)), o = circ * (1 - pp);
    return '<svg class="gauge-svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="' + r + '" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="7"/><circle cx="50" cy="50" r="' + r + '" fill="none" stroke="' + c + '" stroke-width="7" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + o.toFixed(1) + '" stroke-linecap="round" transform="rotate(-90 50 50)"/><text x="50" y="48" text-anchor="middle" fill="var(--fg)" font-size="14" font-weight="900" font-family="Cairo">' + v + '</text><text x="50" y="62" text-anchor="middle" fill="var(--muted)" font-size="7.5" font-family="Cairo">' + s + '</text></svg>';
  },

  pnums(s) {
    return s.split(/[\/,\s]+/).map(x => x.trim()).filter(Boolean).map(x => isNaN(x) ? x : Number(x));
  },

  netStatus(rem) {
    const v = Number(rem) || 0;
    if (v > 0.009) return '<strong style="color:var(--err)">عليه ' + U.fmt(v) + '</strong>';
    if (v < -0.009) return '<strong style="color:var(--ok)">له ' + U.fmt(Math.abs(v)) + '</strong>';
    return '<strong style="color:var(--ok)">مسدد بالكامل</strong>';
  },

  round5(n) {
    return Math.round((Number(n) || 0) / 5) * 5;
  },

  fmt5(n) {
    return U.fmt(U.round5(n));
  },

  bars(cid, data, col) {
    const mx = Math.max(...data.map(d => d.v), 1);
    document.getElementById(cid).innerHTML = data.map(d =>
      '<div class="bar-row"><span class="bar-lbl">' + d.l + '</span><div class="bar-track"><div class="bar-fill" style="width:' + (d.v / mx * 100).toFixed(1) + '%;background:' + col + '"></div></div><span class="bar-val">' + (d.t || d.v) + '</span></div>'
    ).join('');
  }
};