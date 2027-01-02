// Certificado HTTPS de localhost para Yupana, sin npm ni programas extra: Excel, Word y PowerPoint exigen HTTPS
// también en localhost. Crea una autoridad propia (CA) que solo puede firmar para localhost, 127.0.0.1 y ::1
// (restricción de nombres), firma con ella el certificado del servidor y descarta su clave privada: nadie puede
// usarla después para firmar otro sitio. El instalador agrega ca.crt a los certificados de confianza del usuario
// de Windows (Windows pide confirmarlo una vez).
//
// Deja los archivos donde ya los buscan las tres apps: ~/.office-addin-dev-certs/{ca.crt,localhost.crt,localhost.key}.
// Si ya hay un certificado válido ahí (por ejemplo, de office-addin-dev-certs), no lo toca.
//
// Uso: node certificado.mjs [carpeta]   → imprime { creado, ca, huella, vence } en JSON.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const CARPETA = path.join(os.homedir(), ".office-addin-dev-certs");
export const DIAS = 397;           // el máximo que aceptan los navegadores para un certificado de servidor
export const RENOVAR_ANTES_DIAS = 30;
export const MARCA = "yupana.json"; // dice que Yupana creó la CA (el desinstalador solo quita la suya)

// ---------- DER mínimo ----------
function largo(n) {
  if (n < 0x80) return Buffer.from([n]);
  const b = [];
  while (n > 0) { b.unshift(n & 0xff); n >>= 8; }
  return Buffer.from([0x80 | b.length, ...b]);
}
const tlv = (tag, ...partes) => { const v = Buffer.concat(partes); return Buffer.concat([Buffer.from([tag]), largo(v.length), v]); };
const seq = (...p) => tlv(0x30, ...p);
const set = (...p) => tlv(0x31, ...p);
const ctx = (n, ...p) => tlv(0xa0 + n, ...p);          // [n] EXPLICIT
const ctxPrim = (n, v) => tlv(0x80 + n, v);            // [n] IMPLICIT primitivo
const ctxCons = (n, ...p) => tlv(0xa0 + n, ...p);      // [n] IMPLICIT construido
const bool = (v) => tlv(0x01, Buffer.from([v ? 0xff : 0x00]));
const octetos = (v) => tlv(0x04, v);
const bits = (v, sobrantes = 0) => tlv(0x03, Buffer.from([sobrantes]), v);
const utf8 = (s) => tlv(0x0c, Buffer.from(s, "utf8"));
function entero(v) {
  let b = Buffer.isBuffer(v) ? v : Buffer.from([v]);
  while (b.length > 1 && b[0] === 0 && !(b[1] & 0x80)) b = b.subarray(1);
  if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
  return tlv(0x02, b);
}
function oid(texto) {
  const n = texto.split(".").map(Number);
  const out = [40 * n[0] + n[1]];
  for (const x of n.slice(2)) {
    const b = [x & 0x7f];
    for (let y = x >> 7; y > 0; y >>= 7) b.unshift(0x80 | (y & 0x7f));
    out.push(...b);
  }
  return tlv(0x06, Buffer.from(out));
}
function hora(d) {
  const p = (x) => String(x).padStart(2, "0");
  const s = `${p(d.getUTCFullYear() % 100)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
  return tlv(0x17, Buffer.from(s, "ascii"));            // UTCTime (vale hasta 2049)
}
const nombre = (cn) => seq(set(seq(oid("2.5.4.3"), utf8(cn))));
const ext = (id, critica, valor) => seq(oid(id), ...(critica ? [bool(true)] : []), octetos(valor));
const ECDSA_SHA256 = seq(oid("1.2.840.10045.4.3.2"));
const ip = (texto) => Buffer.from(texto === "::1" ? [...Array(15).fill(0), 1] : texto.split(".").map(Number));
const sanLocal = () => seq(ctxPrim(2, Buffer.from("localhost")), ctxPrim(7, ip("127.0.0.1")), ctxPrim(7, ip("::1")));

function firmar(tbs, clave) {
  const firma = crypto.sign("sha256", tbs, clave);      // ECDSA en DER, como lo pide X.509
  return seq(tbs, ECDSA_SHA256, bits(firma));
}
const spki = (publica) => publica.export({ type: "spki", format: "der" });
const idClave = (publica) => crypto.createHash("sha1").update(spki(publica)).digest();
const pem = (der, tipo) => `-----BEGIN ${tipo}-----\n${der.toString("base64").match(/.{1,64}/g).join("\n")}\n-----END ${tipo}-----\n`;
function serie() { const b = crypto.randomBytes(16); b[0] &= 0x7f; if (b[0] === 0) b[0] = 1; return b; }

// Crea la CA y el certificado de localhost. Devuelve PEMs; la clave de la CA no sale de aquí.
export function crearCertificados({ ahora = new Date(), dias = DIAS } = {}) {
  const desde = new Date(ahora.getTime() - 5 * 60_000);  // unos minutos antes, por relojes desfasados
  const hasta = new Date(ahora.getTime() + dias * 86_400_000);
  const ca = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const srv = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const caNombre = nombre("Yupana localhost (solo esta PC)");
  const caId = idClave(ca.publicKey);

  const permitidos = seq(
    seq(ctxPrim(2, Buffer.from("localhost"))),
    seq(ctxPrim(7, Buffer.concat([ip("127.0.0.1"), Buffer.from([255, 255, 255, 255])]))),
    seq(ctxPrim(7, Buffer.concat([ip("::1"), Buffer.alloc(16, 0xff)]))),
  );
  const tbsCa = seq(
    ctx(0, entero(2)), entero(serie()), ECDSA_SHA256, caNombre, seq(hora(desde), hora(hasta)), caNombre, spki(ca.publicKey),
    ctx(3, seq(
      ext("2.5.29.19", true, seq(bool(true), entero(0))),                  // CA, sin intermedias
      ext("2.5.29.15", true, bits(Buffer.from([0x06]), 1)),                // keyCertSign, cRLSign
      ext("2.5.29.14", false, octetos(caId)),
      ext("2.5.29.30", true, seq(ctxCons(0, permitidos.subarray(2)))),     // solo localhost, 127.0.0.1 y ::1
    )),
  );
  const tbsSrv = seq(
    ctx(0, entero(2)), entero(serie()), ECDSA_SHA256, caNombre, seq(hora(desde), hora(hasta)), nombre("localhost"), spki(srv.publicKey),
    ctx(3, seq(
      ext("2.5.29.19", true, seq()),                                       // no es CA
      ext("2.5.29.15", true, bits(Buffer.from([0x80]), 7)),                // digitalSignature
      ext("2.5.29.37", false, seq(oid("1.3.6.1.5.5.7.3.1"))),              // serverAuth
      ext("2.5.29.17", false, sanLocal()),
      ext("2.5.29.14", false, octetos(idClave(srv.publicKey))),
      ext("2.5.29.35", false, seq(ctxPrim(0, caId))),
    )),
  );
  return {
    ca: pem(firmar(tbsCa, ca.privateKey), "CERTIFICATE"),
    cert: pem(firmar(tbsSrv, ca.privateKey), "CERTIFICATE"),
    key: srv.privateKey.export({ type: "pkcs8", format: "pem" }),
  };
}

// ¿Hace falta crear certificados? Sí si falta alguno, no se entienden, no cubren localhost, la clave no
// corresponde, no los firmó ca.crt o vencen en menos de RENOVAR_ANTES_DIAS.
export function revisar(dir = CARPETA, ahora = new Date()) {
  try {
    const leer = (f) => fs.readFileSync(path.join(dir, f));
    const ca = new crypto.X509Certificate(leer("ca.crt"));
    const cert = new crypto.X509Certificate(leer("localhost.crt"));
    const clave = crypto.createPrivateKey(leer("localhost.key"));
    if (!cert.checkPrivateKey(clave)) return { valido: false, motivo: "la clave no corresponde al certificado" };
    if (!cert.checkIssued(ca) || !cert.verify(ca.publicKey)) return { valido: false, motivo: "ca.crt no firmó el certificado" };
    if (!/DNS:localhost/.test(cert.subjectAltName || "")) return { valido: false, motivo: "no cubre localhost" };
    const vence = new Date(cert.validTo);
    if (vence.getTime() - ahora.getTime() < RENOVAR_ANTES_DIAS * 86_400_000) return { valido: false, motivo: "vence pronto", vence };
    return { valido: true, vence, huella: huella(ca) };
  } catch (e) {
    return { valido: false, motivo: e.code === "ENOENT" ? "falta" : "no se pudo leer" };
  }
}

// La huella SHA-1 que Windows muestra y usa para encontrar el certificado en su almacén.
export const huella = (x509) => x509.fingerprint.replace(/:/g, "").toUpperCase();

// Deja certificados válidos en la carpeta. { creado: true } si hizo unos nuevos (hay que confiar en ca.crt).
export function asegurar(dir = CARPETA, ahora = new Date()) {
  const r = revisar(dir, ahora);
  if (r.valido) return { creado: false, ca: path.join(dir, "ca.crt"), huella: r.huella, vence: r.vence.toISOString() };
  const c = crearCertificados({ ahora });
  fs.mkdirSync(dir, { recursive: true });
  const escribir = (f, v, modo) => { const tmp = path.join(dir, `${f}.${process.pid}.tmp`); fs.writeFileSync(tmp, v, { mode: modo }); fs.renameSync(tmp, path.join(dir, f)); };
  escribir("localhost.key", c.key, 0o600);
  escribir("localhost.crt", c.cert, 0o644);
  escribir("ca.crt", c.ca, 0o644);
  const ca = new crypto.X509Certificate(c.ca);
  const anterior = leerMarca(dir);
  escribir(MARCA, JSON.stringify({ creadoPor: "yupana", huella: huella(ca), anteriores: anterior ? [anterior.huella, ...(anterior.anteriores || [])].slice(0, 5) : [] }, null, 2) + "\n", 0o644);
  return { creado: true, motivo: r.motivo, ca: path.join(dir, "ca.crt"), huella: huella(ca), vence: new Date(ca.validTo).toISOString() };
}

export function leerMarca(dir = CARPETA) {
  try { const m = JSON.parse(fs.readFileSync(path.join(dir, MARCA), "utf8")); return m && m.creadoPor === "yupana" ? m : null; } catch { return null; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(asegurar(process.argv[2] || CARPETA)));
}
