// Minimal Redis client over TCP/TLS (RESP2), used when the project has a REDIS_URL
// (Vercel's "Redis" database) instead of Upstash's REST variables. No dependencies.
// One connection is kept per server instance and re-opened if it drops.
"use strict";

const net = require("net");
const tls = require("tls");

let conn = null;

function encode(args) {
  let out = "*" + args.length + "\r\n";
  for (const a of args) {
    const s = String(a);
    out += "$" + Buffer.byteLength(s) + "\r\n" + s + "\r\n";
  }
  return out;
}

// Parses one reply from buf at offset. Returns [value, nextOffset] or null if more data is needed.
function parse(buf, off) {
  if (off >= buf.length) return null;
  const end = buf.indexOf("\r\n", off);
  if (end === -1) return null;
  const type = String.fromCharCode(buf[off]);
  const line = buf.toString("utf8", off + 1, end);
  const next = end + 2;
  if (type === "+") return [line, next];
  if (type === "-") return [{ redisError: line }, next];
  if (type === ":") return [parseInt(line, 10), next];
  if (type === "$") {
    const len = parseInt(line, 10);
    if (len === -1) return [null, next];
    if (buf.length < next + len + 2) return null;
    return [buf.toString("utf8", next, next + len), next + len + 2];
  }
  if (type === "*") {
    const n = parseInt(line, 10);
    if (n === -1) return [null, next];
    const arr = [];
    let p = next;
    for (let i = 0; i < n; i++) {
      const r = parse(buf, p);
      if (!r) return null;
      arr.push(r[0]); p = r[1];
    }
    return [arr, p];
  }
  throw new Error("Unexpected reply from the database.");
}

function open(urlString) {
  const u = new URL(urlString);
  const secure = u.protocol === "rediss:";
  const port = parseInt(u.port || "6379", 10);
  const socket = secure ? tls.connect({ host: u.hostname, port, servername: u.hostname }) : net.connect({ host: u.hostname, port });
  socket.setNoDelay(true);
  const c = { socket, queue: [], buf: Buffer.alloc(0), dead: false };
  const fail = (err) => {
    if (c.dead) return;
    c.dead = true;
    if (conn === c) conn = null;
    while (c.queue.length) c.queue.shift().reject(err);
    socket.destroy();
  };
  socket.on("data", (chunk) => {
    c.buf = c.buf.length ? Buffer.concat([c.buf, chunk]) : chunk;
    let off = 0;
    try {
      while (c.queue.length) {
        const r = parse(c.buf, off);
        if (!r) break;
        off = r[1];
        const waiter = c.queue.shift();
        if (r[0] && r[0].redisError) waiter.reject(new Error(r[0].redisError)); else waiter.resolve(r[0]);
      }
    } catch (e) { return fail(e); }
    c.buf = off ? c.buf.subarray(off) : c.buf;
  });
  socket.on("error", fail);
  socket.on("close", () => fail(new Error("Database connection closed.")));
  c.send = (args) => new Promise((resolve, reject) => {
    if (c.dead) return reject(new Error("Database connection closed."));
    c.queue.push({ resolve, reject });
    socket.write(encode(args));
  });
  // Sign in and choose the database before any other command (they are queued in order).
  const user = decodeURIComponent(u.username || "");
  const pass = decodeURIComponent(u.password || "");
  c.ready = Promise.all([
    pass ? c.send(user && user !== "default" ? ["AUTH", user, pass] : ["AUTH", pass]) : null,
    u.pathname && u.pathname.length > 1 ? c.send(["SELECT", u.pathname.slice(1)]) : null,
  ]);
  c.ready.catch(fail);
  return c;
}

function withTimeout(p, ms) {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error("The database took too long to answer.")), ms); })])
    .finally(() => clearTimeout(t));
}

async function command(urlString, args) {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!conn || conn.dead || conn.url !== urlString) { if (conn && !conn.dead) { conn.dead = true; conn.socket.destroy(); } conn = open(urlString); conn.url = urlString; }
    const c = conn;
    try {
      await withTimeout(c.ready, 8000);
      return await withTimeout(c.send(args), 8000);
    } catch (e) {
      const connectionProblem = c.dead || /closed|ECONN|EPIPE|took too long|ETIMEDOUT|socket/i.test(e.message);
      if (!connectionProblem) throw e; // a normal database error: the connection is still fine
      if (!c.dead) { c.dead = true; c.socket.destroy(); }
      if (conn === c) conn = null;
      // A connection kept from an earlier request may have gone stale: retry once on a fresh one.
      if (attempt === 1) throw e;
    }
  }
}

module.exports = { command };
