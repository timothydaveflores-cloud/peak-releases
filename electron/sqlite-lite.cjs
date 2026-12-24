// Dependency-free SQLite3 reader for Peak Browser (reads Chromium "Login Data" db)
const fs = require('fs');

function readVarint(buf, offset) {
  let val = 0n;
  let pos = offset;
  for (let i = 0; i < 9; i++) {
    if (pos >= buf.length) throw new Error('varint out of bounds');
    const b = buf[pos++];
    if (i === 8) {
      val = (val << 8n) | BigInt(b);
      break;
    }
    val = (val << 7n) | BigInt(b & 0x7f);
    if (!(b & 0x80)) break;
  }
  return { value: Number(val), next: pos };
}

function parseHeader(buf) {
  if (buf.length < 100) throw new Error('not a sqlite db');
  const magic = buf.subarray(0, 16).toString('latin1');
  if (!magic.startsWith('SQLite format 3')) throw new Error('not a sqlite db');
  let pageSize = buf.readUInt16BE(16);
  if (pageSize === 1) pageSize = 65536;
  const reserved = buf[20];
  const usable = pageSize - reserved;
  return { pageSize, reserved, usable };
}

function readPayload(buf, hdr, P, start) {
  const U = hdr.usable;
  const X = U - 35;
  if (P <= X) return Buffer.from(buf.subarray(start, start + P));
  const M = Math.floor(((U - 12) * 32) / 255) - 23;
  const K = M + ((P - M) % (U - 4));
  const local = K <= X ? K : M;
  const out = Buffer.alloc(P);
  buf.copy(out, 0, start, start + local);
  let written = local;
  let next = buf.readUInt32BE(start + local);
  let guard = 0;
  while (written < P && next !== 0 && guard++ < 10000) {
    const off = (next - 1) * hdr.pageSize;
    if (off < 0 || off + 4 > buf.length) break;
    const chunk = Math.min(U - 4, P - written);
    buf.copy(out, written, off + 4, off + 4 + chunk);
    written += chunk;
    next = buf.readUInt32BE(off);
  }
  return out;
}

function decodeRecord(payload) {
  let p = 0;
  const hdrSizeVar = readVarint(payload, p);
  p = hdrSizeVar.next;
  const hdrSize = hdrSizeVar.value;
  const serialTypes = [];
  while (p < hdrSize) {
    const sv = readVarint(payload, p);
    p = sv.next;
    serialTypes.push(sv.value);
  }
  const values = [];
  let off = hdrSize;
  const intSizes = [0, 1, 2, 3, 4, 6, 8];
  for (const st of serialTypes) {
    if (st === 0) {
      values.push(null);
    } else if (st >= 1 && st <= 6) {
      const size = intSizes[st];
      let val = 0n;
      for (let i = 0; i < size; i++) val = (val << 8n) | BigInt(payload[off + i]);
      const bits = BigInt(size * 8);
      if (val >= 1n << (bits - 1n)) val -= 1n << bits;
      values.push(Number(val));
      off += size;
    } else if (st === 7) {
      values.push(payload.readDoubleBE(off));
      off += 8;
    } else if (st === 8) {
      values.push(0);
    } else if (st === 9) {
      values.push(1);
    } else if (st >= 12 && st % 2 === 0) {
      const len = (st - 12) / 2;
      values.push(Buffer.from(payload.subarray(off, off + len)));
      off += len;
    } else if (st >= 13 && st % 2 === 1) {
      const len = (st - 13) / 2;
      values.push(payload.subarray(off, off + len).toString('utf8'));
      off += len;
    } else {
      values.push(null);
    }
  }
  return values;
}

function readTableRows(buf, hdr, rootPage) {
  const rows = [];
  const visit = (pageNum, depth) => {
    if (depth > 64 || pageNum < 1) return;
    const pageBase = (pageNum - 1) * hdr.pageSize;
    const headerOff = pageBase + (pageNum === 1 ? 100 : 0);
    if (headerOff + 8 > buf.length) return;
    const type = buf[headerOff];
    const cellCount = buf.readUInt16BE(headerOff + 3);
    if (type === 0x0d) {
      const ptrArr = headerOff + 8;
      for (let i = 0; i < cellCount; i++) {
        const cellPtrOff = ptrArr + i * 2;
        if (cellPtrOff + 2 > buf.length) break;
        const cellOff = pageBase + buf.readUInt16BE(cellPtrOff);
        if (cellOff >= buf.length) continue;
        const payloadVar = readVarint(buf, cellOff);
        const rowidVar = readVarint(buf, payloadVar.next);
        const payload = readPayload(buf, hdr, payloadVar.value, rowidVar.next);
        rows.push({ rowid: rowidVar.value, values: decodeRecord(payload) });
      }
    } else if (type === 0x05) {
      const rightMost = buf.readUInt32BE(headerOff + 8);
      const ptrArr = headerOff + 12;
      for (let i = 0; i < cellCount; i++) {
        const cellPtrOff = ptrArr + i * 2;
        if (cellPtrOff + 2 > buf.length) break;
        const cellOff = pageBase + buf.readUInt16BE(cellPtrOff);
        if (cellOff + 4 > buf.length) continue;
        const child = buf.readUInt32BE(cellOff);
        visit(child, depth + 1);
      }
      visit(rightMost, depth + 1);
    }
  };
  visit(rootPage, 0);
  return rows;
}

function parseColumnNames(createSql) {
  if (typeof createSql !== 'string') return null;
  const open = createSql.indexOf('(');
  if (open === -1) return null;
  let depth = 0;
  let end = -1;
  for (let i = open; i < createSql.length; i++) {
    const ch = createSql[i];
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) { end = i; break; }
    }
  }
  if (end === -1) return null;
  const inner = createSql.slice(open + 1, end);
  const parts = [];
  let cur = '';
  let d = 0;
  let q = null;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (q) {
      cur += ch;
      if (ch === q) q = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; cur += ch; continue; }
    if (ch === '(') d++;
    if (ch === ')') d--;
    if (ch === ',' && d === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  const cols = [];
  for (const part of parts) {
    const t = part.trim();
    if (!t) continue;
    if (/^(PRIMARY|UNIQUE|CHECK|FOREIGN|CONSTRAINT)\b/i.test(t)) continue;
    let name = t.split(/\s+/)[0];
    name = name.replace(/^["'`]|["'`]$/g, '');
    cols.push(name);
  }
  return cols.length ? cols : null;
}

function readTableFromDbBuffer(buf, tableName) {
  const hdr = parseHeader(buf);
  const schemaRows = readTableRows(buf, hdr, 1);
  let rootPage = 0;
  let createSql = '';
  for (const r of schemaRows) {
    const v = r.values;
    if (v[0] === 'table' && v[1] === tableName) {
      rootPage = Number(v[3]) || 0;
      createSql = typeof v[4] === 'string' ? v[4] : '';
      break;
    }
  }
  if (!rootPage) return [];
  const cols = parseColumnNames(createSql);
  const rows = readTableRows(buf, hdr, rootPage);
  return rows.map((r) => {
    const obj = {};
    const vals = r.values;
    if (cols) {
      for (let i = 0; i < cols.length; i++) {
        let v = vals[i] === undefined ? null : vals[i];
        if (v === null && /^id$/i.test(cols[i])) v = r.rowid;
        obj[cols[i]] = v;
      }
    } else {
      vals.forEach((v, i) => { obj['c' + i] = v; });
    }
    return obj;
  });
}

function readLogins(filePath) {
  const buf = fs.readFileSync(filePath);
  const rows = readTableFromDbBuffer(buf, 'logins');
  return rows.map((row) => ({
    origin_url: typeof row.origin_url === 'string' ? row.origin_url : '',
    action_url: typeof row.action_url === 'string' ? row.action_url : '',
    username_element: typeof row.username_element === 'string' ? row.username_element : '',
    username_value: typeof row.username_value === 'string' ? row.username_value : '',
    password_element: typeof row.password_element === 'string' ? row.password_element : '',
    password_value: Buffer.isBuffer(row.password_value) ? row.password_value : Buffer.alloc(0),
    signon_realm: typeof row.signon_realm === 'string' ? row.signon_realm : '',
    blacklisted_by_user: Number(row.blacklisted_by_user) || 0,
  }));
}

module.exports = { readTableFromDbBuffer, readLogins };
