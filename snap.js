/*
 * Project: Tower Maintenance System
 * File: js/snap/snap.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Screenshot capture (html2canvas)
 */

import { DB } from '../core/db.js';
import { U } from '../core/utils.js';

export const Snap = {
  _bg() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? '#f2ead9' : '#050816';
  },

  _capResize(canvas, maxW) {
    if (!maxW || canvas.width <= maxW) return canvas;
    const ratio = maxW / canvas.width;
    const out = document.createElement('canvas');
    out.width = maxW;
    out.height = Math.round(canvas.height * ratio);
    out.getContext('2d').drawImage(canvas, 0, 0, out.width, out.height);
    return out;
  },

  async _shot(el, filename, maxOutputWidth) {
    if (!el) { U.toast('العنصر غير موجود', 'warn'); return; }
    if (typeof html2canvas === 'undefined') { U.toast('تعذّر تحميل مكتبة التصوير', 'err'); return; }
    U.toast('جارِ تجهيز الصورة...', 'info');
    try {
      const canvas0 = await html2canvas(el, { backgroundColor: this._bg(), scale: 2, useCORS: true, allowTaint: false, logging: false });
      const canvas = this._capResize(canvas0, maxOutputWidth || 1200);
      canvas.toBlob(blob => {
        if (!blob) { U.toast('تعذّر إنشاء الصورة', 'err'); return; }
        const u = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = u;
        a.download = filename.replace(/[\\/:*?"<>|]+/g, '_') + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
        U.toast('تم تحويلها لصورة', 'ok');
      }, 'image/png');
    } catch(e) {
      U.toast('حدث خطأ أثناء التصوير', 'err');
    }
  },

  page() {
    const active = document.querySelector('.page.active');
    const d = DB.get();
    const bname = d ? d.meta.buildingName : 'عمارة';
    const per = d ? d.currentPeriod.label : '';
    this._shot(active, bname + '_' + (active ? active.id.replace('pg-', '') : 'صفحة') + '_' + per);
  },

  async modal(filename) {
    const el = document.getElementById('mo-b');
    if (!el) { U.toast('العنصر غير موجود', 'warn'); return; }
    const prevOv = el.style.overflowY, prevMh = el.style.maxHeight;
    el.style.overflowY = 'visible';
    el.style.maxHeight = 'none';
    const maxW = window.innerWidth <= 600 ? 900 : undefined;
    try {
      await this._shot(el, filename || 'كشف', maxW);
    } finally {
      el.style.overflowY = prevOv;
      el.style.maxHeight = prevMh;
    }
  }
};

export const SnapFab = {
  _open: false,

  toggle() {
    this._open = !this._open;
    const menu = document.getElementById('snap-fab-menu');
    const btn = document.getElementById('snap-fab-btn');
    menu.classList.toggle('open', this._open);
    btn.style.transform = this._open ? 'rotate(45deg) scale(1.05)' : '';
    btn.style.background = this._open ? 'linear-gradient(135deg,var(--err),#b91c1c)' : 'conic-gradient(from 135deg,var(--water),var(--warn) 60%,var(--water))';
    document.getElementById('snap-fab-icon').className = this._open ? 'fas fa-times' : 'fas fa-camera';
  },

  close() {
    if (!this._open) return;
    this._open = false;
    const menu = document.getElementById('snap-fab-menu');
    const btn = document.getElementById('snap-fab-btn');
    menu.classList.remove('open');
    btn.style.transform = '';
    btn.style.background = '';
    document.getElementById('snap-fab-icon').className = 'fas fa-camera';
  },

  _getCards() {
    const active = document.querySelector('.page.active');
    if (!active) return [];
    return Array.from(active.querySelectorAll('.apt-card'));
  },

  _showProgress(text, done, total) {
    const wrap = document.getElementById('snap-progress-wrap');
    const fill = document.getElementById('snap-progress-bar-fill');
    const lbl = document.getElementById('snap-progress-text');
    const cnt = document.getElementById('snap-progress-count');
    wrap.classList.add('show');
    lbl.textContent = text;
    cnt.textContent = done + ' / ' + total;
    fill.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
  },

  _hideProgress() {
    const wrap = document.getElementById('snap-progress-wrap');
    wrap.classList.remove('show');
    document.getElementById('snap-progress-bar-fill').style.width = '0%';
  },

  async allCards() {
    this.close();
    if (typeof html2canvas === 'undefined') { U.toast('تعذّر تحميل مكتبة التصوير', 'err'); return; }
    const cards = this._getCards();
    if (!cards.length) { U.toast('لا توجد بطاقات شقق في هذه الصفحة', 'warn'); return; }
    const d = DB.get();
    const bname = d ? d.meta.buildingName : 'عمارة';
    const per = d ? d.currentPeriod.label : '';
    const bg = Snap._bg();
    await new Promise(r => setTimeout(r, 220));
    this._showProgress('جارِ تجهيز الصور...', 0, cards.length);
    let done = 0, errors = 0;
    const maxW = window.innerWidth <= 600 ? 900 : 1200;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const num = card.dataset.aptNum || String(i + 1);
      try {
        const canvas0 = await html2canvas(card, { backgroundColor: bg, scale: 2, useCORS: true, allowTaint: false, logging: false });
        const canvas = Snap._capResize(canvas0, maxW);
        await new Promise(res => {
          canvas.toBlob(blob => {
            if (blob) {
              const u = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = u;
              a.download = (bname + '_شقة_' + num + '_' + per).replace(/[\\/:*?"<>|]+/g, '_') + '.png';
              a.click();
              setTimeout(() => URL.revokeObjectURL(u), 3000);
            } else errors++;
            res();
          }, 'image/png');
        });
        done++;
        this._showProgress('جارِ تصدير الصور...', done, cards.length);
      } catch(e) {
        errors++;
        done++;
      }
      await new Promise(r => setTimeout(r, 200));
    }
    this._showProgress('اكتمل التصدير ✓', cards.length, cards.length);
    setTimeout(() => this._hideProgress(), 2000);
    const msg = errors ? 'تم تصدير ' + (cards.length - errors) + ' بطاقة — ' + errors + ' فشل' : 'تم تصدير ' + cards.length + ' بطاقة بنجاح';
    U.toast(msg, errors ? 'warn' : 'ok');
  },

  async currentPage() {
    this.close();
    await new Promise(r => setTimeout(r, 200));
    Snap.page();
  }
};

// Auto-close fab on outside click
document.addEventListener('click', e => {
  if (SnapFab._open && !e.target.closest('#snap-fab')) SnapFab.close();
});