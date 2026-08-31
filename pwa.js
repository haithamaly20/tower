/*
 * Project: Tower Maintenance System
 * File: js/pwa/pwa.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: PWA installation and status
 */

import { U } from '../core/utils.js';

export const PWA = {
  deferred: null,
  isIOS: /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream,

  isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || !!window.navigator.standalone;
  },

  init() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js')
        .then(reg => {
          reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', () => {
              if (nw.state === 'installed' && navigator.serviceWorker.controller)
                U.toast('يتوفر تحديث للتطبيق — أعد التحميل', 'info');
            });
          });
        })
        .catch(err => console.warn('SW registration failed:', err));
    }
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this.deferred = e;
      this.refreshStatus();
    });
    window.addEventListener('appinstalled', () => {
      this.deferred = null;
      U.toast('تم تثبيت التطبيق بنجاح 🎉', 'ok');
      this.refreshStatus();
    });
    this.refreshStatus();
  },

  async install() {
    if (this.isStandalone()) { U.toast('التطبيق مثبت بالفعل', 'ok'); return; }
    if (!this.deferred) {
      if (this.isIOS) { U.toast('اضغط زر المشاركة ثم إضافة إلى الشاشة الرئيسية', 'info'); return; }
      if (location.protocol === 'file:') { U.toast('استضف الملف على سيرفر HTTPS أولاً', 'warn'); return; }
      U.toast('التثبيت غير متاح حالياً', 'warn');
      return;
    }
    try {
      await this.deferred.prompt();
      const { outcome } = await this.deferred.userChoice;
      this.deferred = null;
      if (outcome === 'accepted') U.toast('جارِ تثبيت التطبيق...', 'ok');
      else U.toast('تم إلغاء التثبيت', 'info');
      this.refreshStatus();
    } catch(e) {
      console.warn('PWA install error:', e);
    }
  },

  refreshStatus() {
    const installRow = document.getElementById('pwa-install-row');
    const iosRow = document.getElementById('pwa-ios-row');
    const fileRow = document.getElementById('pwa-file-row');
    const statusRow = document.getElementById('pwa-status-row');
    if (!statusRow) return;
    [installRow, iosRow, fileRow].forEach(el => { if (el) el.style.display = 'none'; });
    if (this.isStandalone()) {
      statusRow.innerHTML = '<i class="fas fa-check-circle" style="color:var(--ok)"></i> التطبيق مثبت ويعمل في وضع standalone';
      return;
    }
    if (location.protocol === 'file:') {
      if (fileRow) fileRow.style.display = 'block';
      statusRow.innerHTML = '';
      return;
    }
    if (this.isIOS) {
      if (iosRow) iosRow.style.display = 'block';
      statusRow.innerHTML = '';
      return;
    }
    if (this.deferred) {
      if (installRow) installRow.style.display = 'flex';
      statusRow.innerHTML = '<i class="fas fa-circle-info" style="color:var(--water)"></i> يمكنك تثبيت التطبيق للعمل offline';
      return;
    }
    statusRow.innerHTML = '<i class="fas fa-circle-info"></i> التطبيق غير مثبّت';
  }
};