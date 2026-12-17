// Fastest Bulk IBAN Checksum Validator (ISO 13616 mod-97), pure Node.
//
// One pass over the raw input bytes. A 256-entry table classifies every
// byte: -2 space, -3 newline, -1 anything else, 0..9 digit value,
// 10..35 letter value (both cases). Spaces are skipped, so case folding
// and space stripping cost nothing extra. Non-ASCII bytes classify as
// -1, which is exactly right: a non-ASCII letter is never a leading
// ASCII letter and never matches the pattern.
//
// The mod-97 step is a precomputed transition table trans[body*36+v]:
// folding one character value v into a remainder body (< 97) is a single
// lookup, no modulo instruction in the hot loop. The rearranged number
// is body (chars 4..end) followed by the head (chars 0..3, always 6
// decimal digits: two letters + two check digits), so the total is
// body*10^6 + head and 10^6 mod 97 = 27; fin[body*97+head] precomputes
// whether that is 1 mod 97. The head remainder is folded through the
// same transition table at end of line.
//
// As soon as a line is known invalid (bad leading letters, a letter in
// the check digits, a stray character, length over 34) the rest of the
// line is skipped with a bare newline scan.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const names = readdirSync(inDir);
let name = names[0];
for (let i = 0; i < names.length; i++) {
  if (names[i].endsWith('.in')) { name = names[i]; break; }
}
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

const tab = new Int8Array(256).fill(-1);
tab[32] = -2;
tab[10] = -3;
for (let c = 48; c <= 57; c++) tab[c] = c - 48;
for (let c = 65; c <= 90; c++) tab[c] = c - 55;
for (let c = 97; c <= 122; c++) tab[c] = c - 87;
const trans = new Uint8Array(97 * 36);
for (let b = 0; b < 97; b++) {
  for (let v = 0; v < 36; v++) {
    trans[b * 36 + v] = (b * (v > 9 ? 100 : 10) + v) % 97;
  }
}
const fin = new Uint8Array(97 * 97);
for (let b = 0; b < 97; b++) {
  for (let h = 0; h < 97; h++) fin[b * 97 + h] = (b * 27 + h) % 97 === 1 ? 1 : 0;
}

// Output is 9 or 11 bytes per line; lines are at most n, but in
// practice far fewer. Start with n bytes and grow if ever needed.
let out = Buffer.allocUnsafe(n > 1048576 ? n : 1048576);
let o = 0;

let i = 0;
while (i < n) {
  // Per-line state.
  let pos = 0;        // stripped characters seen
  let cc0 = 88, cc1 = 88; // 'X','X' until two leading letters prove else
  let v0 = 0, v1 = 0, d2 = 0, d3 = 0;
  let body = 0;       // mod-97 remainder of chars 4..
  let bad = 0;

  for (; i < n; i++) {
    const t = tab[buf[i]];
    if (t >= 0) {
      if (pos > 3) {
        body = trans[body * 36 + t];
      } else if (pos < 2) {
        if (t < 10) { bad = 1; break; }
        // CC is only committed once both leading letters are known;
        // until then it stays 'XX', which covers every XX case.
        if (pos === 0) { v0 = t; } else { v1 = t; cc0 = v0 + 55; cc1 = t + 55; }
      } else {
        if (t > 9) { bad = 2; break; }
        if (pos === 2) d2 = t; else d3 = t;
      }
      pos++;
      if (pos === 35) { bad = 2; break; }
    } else if (t === -2) {
      continue;
    } else if (t === -3) {
      i++; break;
    } else {
      bad = pos < 2 ? 1 : 2; break;
    }
  }
  if (bad) {
    // Skip to just past the newline.
    while (i < n && buf[i] !== 10) i++;
    if (i < n) i++;
  }

  let valid = 0;
  if (!bad && pos >= 15) {
    let head = trans[v0];
    head = trans[head * 36 + v1];
    head = trans[head * 36 + d2];
    head = trans[head * 36 + d3];
    valid = fin[body * 97 + head];
  }

  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger);
    out = bigger;
  }
  out[o] = cc0;
  out[o + 1] = cc1;
  out[o + 2] = 32;
  if (valid) {
    out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76;
    out[o + 6] = 73; out[o + 7] = 68; out[o + 8] = 10;
    o += 9;
  } else {
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
    out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73;
    out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
  }
}

writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.subarray(0, o));
