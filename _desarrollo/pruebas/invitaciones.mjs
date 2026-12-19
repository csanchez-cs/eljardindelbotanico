// Material sintético compartido entre Node y Playwright. Nunca guardar la privada.
import { readFileSync } from "node:fs";

export const VECTOR_V2 = JSON.parse(readFileSync(new URL("./recursos/invitacion-v2.json", import.meta.url)));
export const RELOJ_V2 = new Date("2027-01-07T12:00:00Z");

// ---------------------------------------------------------------- claves efímeras
export async function nuevaClave(kid = "0123456789abcdef01234567") {
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = await crypto.subtle.exportKey("jwk", par.publicKey);
  return {
    privada: par.privateKey,
    jwk: { crv: "P-256", ext: true, key_ops: ["verify"], kid, kty: "EC", x: pub.x, y: pub.y },
  };
}

export function compacto(datos) {
  return JSON.stringify(datos, (_, valor) => {
    if (!valor || typeof valor !== "object" || Array.isArray(valor)) return valor;
    return Object.fromEntries(Object.keys(valor).sort().map((k) => [k, valor[k]]));
  });
}

export async function firmarBytes(clave, bytes, prefijo = "v2") {
  const mensaje = prefijo + "." + Buffer.from(bytes).toString("base64url");
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, clave.privada, Buffer.from(mensaje));
  return mensaje + "." + Buffer.from(firma).toString("base64url");
}

export function firmarInvitacion(clave, datos) {
  return datos.v === 2 ? firmarBytes(clave, compacto(datos)) : firmarBytes(clave, JSON.stringify(datos), "v1");
}
