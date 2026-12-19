import { test, expect } from "@playwright/test";
import {
  NEXTCLOUD, abrir, continuar, datosInvitacion, firmar, firmarInvitacion, nuevaClave, parejaValida, prepararPagina,
  rellenarDomicilio, rellenarIdentidad,
} from "./utilidades.mjs";

test("familia ficticia: adulta responsable, niño de 13 sin documento y joven de 16", async ({ page }) => {
  const clave = await nuevaClave();
  const datos = datosInvitacion();
  const { nextcloud, registro } = await prepararPagina(page, { jwk: clave.jwk });
  await abrir(page, await firmarInvitacion(clave, datos));

  // 1. Adulta responsable con DNI (separadores y minúscula se normalizan)
  await rellenarIdentidad(page, {
    nombre: "María José", apellido1: "Ficticia", apellido2: "de la Prueba", nacimiento: "1985-04-02", nacionalidad: "España",
    sexo: "M", documento: "NIF", numero: "12.345.678-z", soporte: "baa 000589",
  });
  await continuar(page, 2);
  await rellenarDomicilio(page, { pais: "España", direccion: "Calle Ficticia 1, 2º B", municipio: "Almonte", cp: "21730", contacto: "+34 600 00 00 00", responsable: "si", parentesco: "PM" });
  await continuar(page, 3);
  await expect(page.locator("#revision")).toContainText("12345678Z");
  await expect(page.locator("#revision")).toContainText("BAA000589");
  await continuar(page, 4);
  await firmar(page);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();
  await expect(page.locator("#recibido-titulo")).toHaveText("Hemos recibido la ficha de una persona");

  // 2. Niño de 13 años sin documento
  await page.click("#otra-persona");
  for (const id of ["c-nombre", "c-apellido1", "c-apellido2", "c-nacDia", "c-nacAnio", "c-nacionalidad"]) {
    await expect(page.locator(`#${id}`), id).toHaveValue("");
  }
  await expect(page.locator("input[name=sexo]:checked")).toHaveCount(0);
  await rellenarIdentidad(page, { nombre: "Pablo", apellido1: "Ficticio", apellido2: "Prueba", nacimiento: "2021-06-01", sexo: "H", sinDocumento: true });
  await continuar(page, 2);
  await expect(page.locator("#c-pais")).toHaveValue("");
  await rellenarDomicilio(page, { pais: "España", direccion: "Calle Ficticia 1, 2º B", municipio: "Almonte", cp: "21730", contacto: "600000000", acompNombre: "María José", acompApellido: "Ficticia", parentesco: "HJ" });
  await continuar(page, 3);
  await continuar(page, 4);
  await expect(page.locator("#bloque-firma")).toBeHidden();
  await page.click("#enviar");
  await expect(page.locator("#e-confirmaAdulto")).toBeVisible();
  await page.check("#c-confirmaAdulto");
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();

  // 3. Joven de 16 años con pasaporte: documento y firma propia
  await page.click("#otra-persona");
  await rellenarIdentidad(page, { nombre: "Lucía", apellido1: "Ficticia", nacimiento: "2019-01-10", sexo: "M", nacionalidad: "Francia", documento: "PAS", numero: "18ab 12345" });
  await continuar(page, 2);
  await rellenarDomicilio(page, { pais: "Francia", direccion: "1 rue de l’Essai", municipio: "Saint-Étienne", cp: "42000", contacto: "lucia@example.test", tipoContacto: "email", acompNombre: "María José", acompApellido: "Ficticia", parentesco: "OT", aclaracion: "madrastra" });
  await continuar(page, 3);
  await continuar(page, 4);
  await expect(page.locator("#lienzo-firma")).toBeVisible();
  await firmar(page);
  await page.click("#enviar");
  await expect(page.locator("#recibido")).toBeVisible();

  // Archivos recibidos: tres parejas válidas, PDF antes que JSON
  const parejas = await parejaValida(nextcloud, datos.uploadToken);
  expect(parejas).toHaveLength(3);
  const puts = nextcloud.puts();
  expect(puts).toHaveLength(6);
  for (let i = 0; i < 6; i += 2) {
    expect(puts[i].nombre.endsWith(".pdf")).toBe(true);
    expect(puts[i + 1].nombre).toBe(puts[i].nombre.replace(".pdf", ".json"));
  }
  for (const p of puts) {
    expect(p.url.startsWith(`${NEXTCLOUD}/public.php/dav/files/${datos.uploadToken}/`)).toBe(true);
    expect(p.cabeceras["if-none-match"]).toBe("*");
    expect(p.cabeceras["x-requested-with"]).toBe("XMLHttpRequest");
    expect(p.cabeceras["content-type"]).toBe(p.nombre.endsWith(".pdf") ? "application/pdf" : "application/json");
    expect(p.cabeceras.cookie).toBeUndefined();
    expect(p.cabeceras.referer).toBeUndefined();
    expect(p.cabeceras.authorization).toBeUndefined();
  }
  const por = Object.fromEntries(parejas.map((x) => [x.objeto.viajero.nombre, x]));
  const madre = por["María José"].objeto;
  expect(madre.viajero).toMatchObject({ tipoDocumento: "NIF", numeroDocumento: "12345678Z", soporteDocumento: "BAA000589", apellido2: "de la Prueba", sexo: "M", parentesco: "PM", acompanante: "", contacto: "+34600000000", codigoPostal: "21730", pais: "ESP", nacionalidad: "ESP" });
  expect(madre.signatureStatus).toBe("signed");
  expect(madre.reservationId).toBe(datos.reservationId);
  expect(madre.invitationVersion).toBe(1);
  expect(madre.entrada).toBe("2035-05-12");
  expect(madre.issues).toEqual([]);
  const nino = por["Pablo"].objeto;
  expect(nino.viajero).toMatchObject({ tipoDocumento: "", numeroDocumento: "", soporteDocumento: "", parentesco: "HJ", acompanante: "María José Ficticia", sexo: "H" });
  expect(nino.signatureStatus).toBe("adult_reported");
  const joven = por["Lucía"].objeto;
  expect(joven.viajero).toMatchObject({ tipoDocumento: "PAS", numeroDocumento: "18AB12345", soporteDocumento: "", parentesco: "OT", acompanante: "María José Ficticia (madrastra)", municipio: "Saint-Étienne", direccion: "1 rue de l’Essai", nacionalidad: "FRA", pais: "FRA" });
  expect(joven.signatureStatus).toBe("signed");
  // Firmas: una imagen en cada PDF firmado y ninguna en el del niño
  expect(por["María José"].imagenes).toBe(1);
  expect(por["Lucía"].imagenes).toBe(1);
  expect(por["Pablo"].imagenes).toBe(0);
  // Identificadores distintos y aleatorios
  expect(new Set(parejas.map((x) => x.id)).size).toBe(3);
  // Nada de los datos llega al alojamiento estático ni a terceros
  expect(registro.externos).toHaveLength(0);
  expect(registro.locales.filter((r) => r.metodo !== "GET")).toHaveLength(0);
  expect(registro.locales.some((r) => /Ficticia|12345678Z/.test(decodeURIComponent(r.url)))).toBe(false);
  expect(registro.consola).toEqual([]);
  expect(registro.errores).toEqual([]);
});
