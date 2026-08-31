/*
 * Project: Tower Maintenance System
 * File: js/core/schema.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Data validation and schema definition
 */

export const Schema = {
  validate(data) {
    if (!data || typeof data !== 'object') return false;
    if (!data.meta || !data.water) return false;
    if (!Array.isArray(data.water.apartments)) return false;
    if (!data.maintenance || !Array.isArray(data.maintenance.apartments)) return false;
    if (!Array.isArray(data.meta.waterAptNumbers) || data.meta.waterAptNumbers.length === 0) return false;
    return true;
  }
};