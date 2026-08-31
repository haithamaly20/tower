/*
 * Project: Tower Maintenance System
 * File: js/ui/theme.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Theme management (dark/light/ipad/luxury/legacy)
 */

export const Theme = {
  K: 'water_accounting_theme',
  THEMES: ['ipad', 'classic', 'luxury', 'legacy'],
  labels: { ipad: 'iPadOS الفاخر', classic: 'الكلاسيكي', luxury: 'الفخم الذهبي', legacy: 'المظهر القديم' },

  normalize(t) {
    return this.THEMES.includes(t) ? t : 'ipad';
  },

  apply(t) {
    t = this.normalize(t);
    document.documentElement.setAttribute('data-theme', t);
    const btn = document.getElementById('theme-tog');
    const icon = t === 'ipad' ? 'fa-tablet-screen-button' : (t === 'luxury' ? 'fa-crown' : (t === 'legacy' ? 'fa-history' : 'fa-circle-half-stroke'));
    if (btn) btn.innerHTML = '<i class="fas ' + icon + '"></i><span class="bt">' + this.labels[t] + '</span>';
    document.querySelectorAll('[data-theme-choice]').forEach(el => {
      const on = el.getAttribute('data-theme-choice') === t;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    try { localStorage.setItem(this.K, t); } catch(e) {}
  },

  choose(t) {
    this.apply(t);
  },

  toggle() {
    const cur = this.normalize(document.documentElement.getAttribute('data-theme'));
    const i = this.THEMES.indexOf(cur);
    this.apply(this.THEMES[(i + 1) % this.THEMES.length]);
  },

  init() {
    let t = 'ipad';
    try { t = this.normalize(localStorage.getItem(this.K) || 'ipad'); } catch(e) {}
    this.apply(t);
  }
};