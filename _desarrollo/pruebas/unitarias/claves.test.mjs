import test from "node:test";
import assert from "node:assert/strict";
import { seleccionarClave } from "../../../checkin/js/invitacion.js";

test("JWK histórica y selección de un único firmante autorizado", () => {
  const uno = { kid: "a".repeat(24) };
  const dos = { kid: "b".repeat(24) };
  assert.equal(seleccionarClave(uno, uno.kid), uno);
  assert.equal(seleccionarClave({ keys: [uno, dos] }, dos.kid), dos);
  for (const keys of [[uno], [dos, dos], [dos, { ...uno, d: "privada" }]]) {
    assert.equal(seleccionarClave({ keys }, dos.kid), null);
  }
});
