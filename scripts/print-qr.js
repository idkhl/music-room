#!/usr/bin/env node
/**
 * Print a camera-scannable QR in the terminal.
 *
 * qrcode-terminal's CLI default uses ANSI background colors (one reset per
 * cell). On dark terminals — Cursor, iTerm, macOS Terminal — that produces
 * a QR cameras refuse to read. The {small:true} Unicode-block renderer
 * stays high-contrast on dark AND light themes.
 */
const qr = require("qrcode-terminal");

const url = process.argv[2];
if (!url) {
  console.error("usage: node scripts/print-qr.js <url>");
  process.exit(1);
}

qr.setErrorLevel("M");
qr.generate(url, { small: true });
