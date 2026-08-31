/*
 * Project: Tower Maintenance System
 * File: js/backup/drive.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Google Drive backup integration
 */

import { CONFIG } from '../core/config.js';
import { DB } from '../core/db.js';
import { Log } from '../modules/settings.js';

export const DriveBackup = (function() {
  const _FID = '1VDd61KwyaoGUU8h' + 'nhrxSjjkVGcp3eggz';
  const _HK = 'water_accounting_drive_backup_history_v1';
  const _MAX = 20;

  function _ts() {
    const n = new Date(), p = x => String(x).padStart(2, '0');
    return n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()) + '_' + p(n.getHours()) + '-' + p(n.getMinutes()) + '-' + p(n.getSeconds());
  }

  function _readHistory() {
    try {
      const raw = localStorage.getItem(_HK);
      const a = raw ? JSON.parse(raw) : [];
      return Array.isArray(a) ? a.slice(0, _MAX) : [];
    } catch(e) { return []; }
  }

  function _writeHistory(a) {
    try { localStorage.setItem(_HK, JSON.stringify(a.slice(0, _MAX))); } catch(e) {}
  }

  function _addHistory(item) {
    const a = _readHistory().filter(x => x && x.fileName !== item.fileName);
    a.unshift(item);
    _writeHistory(a);
  }

  return Object.freeze({
    async onPushSuccess(db) {
      if (!db) return;
      try {
        const scriptUrl = CONFIG.SHEET_URL;
        if (!scriptUrl) return;
        const bname = (db.meta && db.meta.buildingName) ? db.meta.buildingName : 'backup';
        const fname = 'backup_' + bname + '_' + _ts() + '.json';
        const createdAt = new Date().toISOString();
        const res = await fetch(scriptUrl, { method: 'POST', body: JSON.stringify({ action: 'driveBackup', folderId: _FID, fileName: fname, data: db, createdAt: createdAt }) });
        const j = await res.json();
        if (j && j.ok) {
          if (typeof Log !== 'undefined') Log.note('☁️ نسخة Drive: ' + fname);
          db.meta.lastDriveBackupAt = createdAt;
          db.meta.lastDriveBackupFile = fname;
          _addHistory({ fileName: fname, createdAt: createdAt, buildingName: bname, folderId: _FID });
          if (typeof DB !== 'undefined') await DB.save(db, { skipPush: true, skipLog: true });
          this.renderStatus();
        } else {
          console.warn('DriveBackup: server error', j);
        }
      } catch(e) {
        console.warn('DriveBackup.onPushSuccess error:', e);
      }
    },

    renderStatus() {
      const el = document.getElementById('drive-bk-status');
      if (!el) return;
      const d = (typeof DB !== 'undefined') ? DB.get() : null;
      if (!d || !d.meta || !d.meta.lastDriveBackupAt) {
        el.innerHTML = '<span style="color:var(--muted);font-size:.75rem"><i class="fas fa-circle-info"></i> لا توجد نسخة محفوظة بعد</span>';
      } else {
        const dt = new Date(d.meta.lastDriveBackupAt).toLocaleString('ar-EG');
        const fn = d.meta.lastDriveBackupFile || '—';
        el.innerHTML = '<div style="display:flex;flex-direction:column;gap:4px;font-size:.75rem"><span style="color:var(--ok)"><i class="fas fa-circle-check"></i> آخر نسخة: ' + dt + '</span><span style="color:var(--muted);word-break:break-all"><i class="fas fa-file-code" style="margin-left:4px"></i>' + fn + '</span><a href="https://drive.google.com/drive/folders/' + _FID + '?hl=ar" target="_blank" rel="noopener" style="color:var(--water);text-decoration:none;font-weight:600"><i class="fas fa-folder-open" style="margin-left:4px"></i>فتح المجلد</a></div>';
      }
      this.renderHistory();
    },

    renderHistory() {
      const el = document.getElementById('drive-bk-history');
      if (!el) return;
      const a = _readHistory();
      if (!a.length) {
        el.innerHTML = '<div style="padding:10px 0;color:var(--muted);font-size:.75rem"><i class="fas fa-circle-info"></i> لا توجد عمليات مسجلة بعد.</div>';
        return;
      }
      el.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px"><span style="font-size:.75rem;color:var(--muted)">آخر ' + a.length + ' نسخة</span><button class="btn btn-sm" type="button" onclick="window.DriveBackup.renderHistory()" style="font-size:.7rem;padding:5px 9px"><i class="fas fa-rotate"></i> تحديث</button></div>' +
        a.map(x => {
          const dt = x.createdAt ? new Date(x.createdAt).toLocaleString('ar-EG') : '—';
          return '<div style="display:flex;align-items:flex-start;gap:9px;padding:9px 0;border-top:1px solid var(--border);font-size:.72rem"><span style="color:var(--ok);min-width:18px"><i class="fas fa-circle-check"></i></span><div style="min-width:0;flex:1"><div style="word-break:break-all;color:var(--text)">' + (x.fileName || '—') + '</div><div style="color:var(--muted);margin-top:3px">' + dt + '</div></div></div>';
        }).join('');
    },

    clearHistory() {
      try { localStorage.removeItem(_HK); } catch(e) {}
      this.renderHistory();
    }
  });
})();