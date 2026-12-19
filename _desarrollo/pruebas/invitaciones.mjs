// Material sintético compartido por Node y Playwright. Ninguna clave privada en disco.
import { readFileSync } from "node:fs";

export const vector = JSON.parse(readFileSync(new URL("./recursos/invitacion-v2.json", import.meta.url)));
export const relojV2 = new Date("2027-01-07T12:00:00Z");
export const datosV2 = (extra = {}) => datosInvitacion({ ...vector.datos, kid: "0123456789abcdef01234567", ...extra });

export const b64url = (bytes) => Buffer.from(bytes).toString("base64url");

export async function nuevaClave(kid = "0123456789abcdef01234567") {
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = await crypto.subtle.exportKey("jwk", par.publicKey);
  return {
    privada: par.privateKey,
    jwk: { crv: "P-256", ext: true, key_ops: ["verify"], kid, kty: "EC", x: pub.x, y: pub.y },
  };
}

let contadorReserva = 1;
export function datosInvitacion(extra = {}) {
  const id = (contadorReserva++).toString(16).padStart(32, "a");
  return {
    entrada: "2035-05-12", env: "pruebas", expiresAt: "2035-05-13T00:00:00+02:00", invitationVersion: 1,
    kid: "0123456789abcdef01234567", reservationId: id, salida: "2035-05-14",
    uploadToken: `Prueba${id.slice(-12)}Token`, v: 1, ...extra,
  };
}

export function canonico(datos) {
  return JSON.stringify(datos, (_, v) => v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
}

export async function firmarBytes(clave, bytes, prefijo = "v2") {
  const mensaje = prefijo + "." + b64url(bytes);
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, clave.privada, Buffer.from(mensaje));
  return mensaje + "." + b64url(firma);
}

export function firmarInvitacion(clave, datos) {
  return datos.v === 2 ? firmarBytes(clave, canonico(datos)) : firmarBytes(clave, JSON.stringify(datos), "v1");
}
