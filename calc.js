/*
 * Project: Tower Maintenance System
 * File: js/core/calc.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Calculation logic for water and maintenance
 */

export const Calc = {
  water(apts, tc) {
    if (!apts.length) return apts;
    let list = apts.map(a => ({ ...a, consumption: Math.max(0, a.currentReading - a.previousReading) }));
    const tot = list.reduce((s, a) => s + a.consumption, 0);
    list = tot === 0 ? list.map(a => ({ ...a, percentage: 1 / list.length })) : list.map(a => ({ ...a, percentage: a.consumption / tot }));
    list = list.map(a => ({ ...a, duePeriod: a.percentage * tc }));
    return list.map(a => ({ ...a, totalDue: a.duePeriod, remaining: (Number(a.previousBalance) || 0) + (Number(a.duePeriod) || 0) - (Number(a.paidAmount) || 0) }));
  },

  maintenance(apts, items) {
    if (!apts.length) return apts;
    const due = {};
    apts.forEach(a => due[a.id] = 0);
    items.forEach(it => {
      const ids = (it.aptIds || []).filter(id => due.hasOwnProperty(id));
      if (!ids.length) return;
      const share = it.cost / ids.length;
      ids.forEach(id => { due[id] += share; });
    });
    apts.forEach(a => {
      if (a.redirectTo && due.hasOwnProperty(a.redirectTo) && a.redirectTo !== a.id) {
        due[a.redirectTo] += due[a.id];
        due[a.id] = 0;
      }
    });
    let list = apts.map(a => ({ ...a, duePeriod: due[a.id] }));
    return list.map(a => ({ ...a, totalDue: a.duePeriod, remaining: (Number(a.previousBalance) || 0) + (Number(a.duePeriod) || 0) - (Number(a.paidAmount) || 0) }));
  }
};