"""Interoperabilidad de ensayo. Solo el vector ficticio y una clave efímera."""
import base64
import json
import re
import sys
import unicodedata
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, utils


REGIMEN = "no_profesional"
LIMITES = {"responsable": (1, 160), "contacto": (3, 254), "alojamiento": (1, 120),
           "registro_turistico": (1, 48), "regimen": (len(REGIMEN), len(REGIMEN))}
PROHIBIDOS = re.compile(r"[\x00-\x1f\x7f-\x9f\u2028\u2029\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ud800-\udfff<>]")


def sin_duplicados(pares):
    campos = dict(pares)
    if len(campos) != len(pares):
        raise ValueError("Claves duplicadas")
    return campos


def normalizar(campos):
    if not isinstance(campos, dict) or campos.keys() != LIMITES.keys():
        raise ValueError("Campos no admitidos")
    resultado = {}
    for clave, (minimo, maximo) in LIMITES.items():
        valor = campos[clave]
        if not isinstance(valor, str) or PROHIBIDOS.search(valor):
            raise ValueError("Texto no admitido")
        valor = re.sub(r"^[\s\ufeff]+|[\s\ufeff]+$", "", unicodedata.normalize("NFC", valor))
        if not minimo <= len(valor) <= maximo:
            raise ValueError("Longitud incorrecta")
        resultado[clave] = valor
    if resultado["regimen"] != REGIMEN or not re.fullmatch(
        r"[^@\s\ufeff]+@[^@.\s\ufeff]+(?:\.[^@.\s\ufeff]+)+", resultado["contacto"]
    ):
        raise ValueError("Régimen o contacto incorrecto")
    return resultado


def b64(datos):
    return base64.urlsafe_b64encode(datos).rstrip(b"=").decode("ascii")


def emitir(privacidad):
    # La reserva de prueba es fija. No se aceptan credenciales ni claves externas.
    ruta = Path(__file__).parent / "recursos" / "invitacion-v2.json"
    datos = json.loads(ruta.read_text(encoding="utf-8"))["datos"]
    datos["privacidad"] = normalizar(privacidad)
    datos["kid"] = "0123456789abcdef01234567"
    texto = json.dumps(datos, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    mensaje = "v2." + b64(texto.encode("utf-8"))
    if len(mensaje) + 1 + 86 > 2048:
        raise ValueError("Invitación demasiado larga")
    clave = ec.generate_private_key(ec.SECP256R1())
    punto = clave.public_key().public_numbers()
    jwk = {"kty": "EC", "crv": "P-256", "kid": datos["kid"], "key_ops": ["verify"],
           "x": b64(punto.x.to_bytes(32, "big")), "y": b64(punto.y.to_bytes(32, "big"))}
    der = clave.sign(mensaje.encode("ascii"), ec.ECDSA(hashes.SHA256()))
    r, s = utils.decode_dss_signature(der)
    firma = b64(r.to_bytes(32, "big") + s.to_bytes(32, "big"))
    return {"jwk": jwk, "fragmento": mensaje + "." + firma}


if __name__ == "__main__":
    # Canal privado con la prueba de Node. No imprimir el enlace en consola.
    if sys.stdout.isatty() or sys.stdin.isatty():
        sys.exit(2)
    try:
        json.dump(emitir(json.load(sys.stdin, object_pairs_hook=sin_duplicados)), sys.stdout)
    except (ValueError, TypeError):
        sys.exit(1)
