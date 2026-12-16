// ssl-check.js — TLS certificate expiry via a direct TLS handshake.
// CLI/local only (the web checker cannot read peer certificates).
// Honest scope: expiry date and issuer of the certificate the server
// presents for that hostname; nothing about chain quality beyond
// whether Node's verifier accepted it.

import { connect } from "node:tls";
import { connect as netConnect } from "node:net";

// In proxied environments a direct TLS handshake hits the proxy, so
// tunnel through CONNECT when https_proxy is set (credentials in the
// proxy URL are used for the tunnel only, never logged).
function proxySocket(hostname, port, timeoutMs) {
  const proxy = process.env.https_proxy || process.env.HTTPS_PROXY;
  if (!proxy) return Promise.resolve(null);
  let u;
  try { u = new URL(proxy); } catch { return Promise.resolve(null); }
  return new Promise((resolve) => {
    const sock = netConnect(Number(u.port) || 8080, u.hostname, () => {
      const auth = u.username
        ? `\r\nProxy-Authorization: Basic ${Buffer.from(
            `${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}`).toString("base64")}`
        : "";
      sock.write(`CONNECT ${hostname}:${port} HTTP/1.1\r\nHost: ${hostname}:${port}${auth}\r\n\r\n`);
    });
    sock.setTimeout(timeoutMs, () => { sock.destroy(); resolve(null); });
    sock.once("data", (chunk) => {
      if (/^HTTP\/1\.[01] 200/.test(chunk.toString())) resolve(sock);
      else { sock.destroy(); resolve(null); }
    });
    sock.once("error", () => resolve(null));
  });
}

export async function checkSslExpiry(hostname, { port = 443, timeoutMs = 10000 } = {}) {
  const tunnel = await proxySocket(hostname, port, timeoutMs);
  return new Promise((resolve) => {
    const socket = connect({ ...(tunnel ? { socket: tunnel } : { host: hostname, port }),
      servername: hostname, timeout: timeoutMs }, () => {
      const cert = socket.getPeerCertificate();
      const validTo = cert?.valid_to ? new Date(cert.valid_to) : null;
      const daysLeft = validTo
        ? Math.floor((validTo.getTime() - Date.now()) / 86400000) : null;
      resolve({
        hostname, validTo: validTo?.toISOString() || null, daysLeft,
        issuer: cert?.issuer?.O || cert?.issuer?.CN || null,
        authorized: socket.authorized,
        note: {
          en: daysLeft === null ? "Certificate expiry could not be read."
            : daysLeft < 0 ? "Certificate has EXPIRED."
            : daysLeft <= 30 ? `Certificate expires in ${daysLeft} day(s) — renew soon.`
            : `Certificate valid for ${daysLeft} more day(s).`,
          zh: daysLeft === null ? "讀不到憑證到期日。"
            : daysLeft < 0 ? "憑證已經過期！"
            : daysLeft <= 30 ? `憑證剩 ${daysLeft} 天到期，請盡快續期。`
            : `憑證還有效 ${daysLeft} 天。`,
        },
      });
      socket.end();
    });
    socket.on("timeout", () => { socket.destroy();
      resolve({ hostname, validTo: null, daysLeft: null, issuer: null,
        authorized: false,
        note: { en: "TLS connection timed out.", zh: "TLS 連線逾時。" } }); });
    socket.on("error", (err) => resolve({ hostname, validTo: null,
      daysLeft: null, issuer: null, authorized: false,
      note: { en: `TLS error: ${err.message}`, zh: `TLS 錯誤：${err.message}` } }));
  });
}
