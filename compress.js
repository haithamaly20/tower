/*
 * Project: Tower Maintenance System
 * File: js/core/compress.js
 * Version: v3.0.0
 * Last Modified: 2026-08-30 14:30
 * Responsibility: Data compression/decompression using CompressionStream
 */

export const Compress = {
  async compress(obj) {
    if (!('CompressionStream' in window)) return JSON.stringify(obj);
    try {
      const json = JSON.stringify(obj);
      const blob = new Blob([json], { type: 'application/json' });
      const stream = blob.stream().pipeThrough(new CompressionStream('deflate'));
      const reader = stream.getReader();
      const chunks = [];
      let done = false;
      while (!done) {
        const { value, done: d } = await reader.read();
        done = d;
        if (value) chunks.push(value);
      }
      const compressed = new Uint8Array(chunks.reduce((acc, chunk) => acc.concat(Array.from(chunk)), []));
      let binary = '';
      compressed.forEach(byte => binary += String.fromCharCode(byte));
      return btoa(binary);
    } catch (e) {
      console.warn('Compress error, falling back to plain JSON', e);
      return JSON.stringify(obj);
    }
  },

  async decompress(encoded) {
    if (!encoded || typeof encoded !== 'string') return null;
    if (!encoded.startsWith('base64:')) {
      try { return JSON.parse(encoded); } catch(e) { return null; }
    }
    if (!('DecompressionStream' in window)) {
      console.warn('DecompressionStream not supported');
      return null;
    }
    try {
      const base64 = encoded.substring(7);
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/octet-stream' });
      const stream = blob.stream().pipeThrough(new DecompressionStream('deflate'));
      const text = await new Response(stream).text();
      return JSON.parse(text);
    } catch (e) {
      console.warn('Decompress error', e);
      return null;
    }
  },

  async prepare(obj) {
    const compressed = await this.compress(obj);
    if (compressed.startsWith('{')) return compressed;
    return 'base64:' + compressed;
  },

  async retrieve(stored) {
    if (!stored) return null;
    if (stored.startsWith('base64:')) return await this.decompress(stored);
    try { return JSON.parse(stored); } catch(e) { return null; }
  }
};