// dns-checks.js — SPF/DMARC existence via Google DNS-over-HTTPS
// (dns.google, no key needed). Plain-language email anti-spoofing:
// SPF says which servers may send mail for the domain, DMARC tells
// receivers what to do with mail that fails. Existence only — policy
// strength is reported as found text, not scored beyond presence.

const DOH = "https://dns.google/resolve";

export function parseDnsTxt(data, marker) {
  const answers = (data?.Answer || [])
    .map((a) => String(a.data || "").replace(/^"|"$/g, "").replace(/" "/g, ""));
  const hit = answers.find((txt) =>
    txt.toLowerCase().startsWith(marker.toLowerCase()));
  return { found: !!hit, record: hit || null };
}

async function dohTxt(name, fetchImpl, timeoutMs) {
  const resp = await fetchImpl(
    `${DOH}?name=${encodeURIComponent(name)}&type=TXT`,
    { headers: { Accept: "application/dns-json" },
      signal: AbortSignal.timeout(timeoutMs) });
  if (!resp.ok) throw new Error(`DNS-over-HTTPS HTTP ${resp.status}`);
  return resp.json();
}

export async function checkEmailDns(domain, { fetchImpl = fetch,
  timeoutMs = 15000 } = {}) {
  const host = String(domain || "").replace(/^www\./i, "");
  const [spfData, dmarcData] = await Promise.all([
    dohTxt(host, fetchImpl, timeoutMs),
    dohTxt(`_dmarc.${host}`, fetchImpl, timeoutMs),
  ]);
  return {
    source: "Google DNS-over-HTTPS (dns.google)",
    domain: host,
    spf: {
      ...parseDnsTxt(spfData, "v=spf1"),
      note: {
        en: "SPF lists which servers may send mail for this domain; without it, spoofed mail is harder to reject.",
        zh: "SPF 是「哪些伺服器可以代表這個網域寄信」的名單；沒有它，別人冒名寄信比較難被擋下。",
      },
    },
    dmarc: {
      ...parseDnsTxt(dmarcData, "v=DMARC1"),
      note: {
        en: "DMARC tells receivers what to do with mail that fails SPF/DKIM (monitor, quarantine or reject).",
        zh: "DMARC 是告訴收信方：驗證不過的信要怎麼處理（先觀察、隔離或拒收）。",
      },
    },
  };
}
