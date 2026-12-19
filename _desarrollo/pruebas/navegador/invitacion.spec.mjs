import { test, expect } from "@playwright/test";
import {
  VECTOR_FRAGMENTO, NextcloudSimulado, abrir, datosInvitacion, firmarInvitacion, nuevaClave, prepararPagina, simularProduccion,
} from "./utilidades.mjs";

const MENSAJE = "Abre el enlace completo de tu reserva. Si no funciona, solicita uno nuevo al alojamiento.";

test.describe("Acceso sin invitación o con formato no admitido", () => {
  const casos = {
    "sin fragmento": undefined,
    "fragmento vacío": "",
    "enlace antiguo de Forms": "DemoGrupoA7x9Pq2abcd",
    "versión desconocida": VECTOR_FRAGMENTO.replace(/^v1\./, "v3."),
    "prefijo v2 con datos v1": VECTOR_FRAGMENTO.replace(/^v1\./, "v2."),
    "solo dos segmentos": VECTOR_FRAGMENTO.split(".").slice(0, 2).join("."),
    "cuatro segmentos": VECTOR_FRAGMENTO + ".AAAA",
    "segmento vacío": VECTOR_FRAGMENTO.replace(/\.[^.]+$/, "."),
    "relleno =": VECTOR_FRAGMENTO + "==",
    "carácter + (base64 normal)": VECTOR_FRAGMENTO.replace("eyJ", "+yJ"),
    "escape %": VECTOR_FRAGMENTO.replace("eyJ", "%65yJ"),
    "URL externa": "https://ejemplo.test/v1.a.b",
    "demasiado largo": "v1." + "A".repeat(2100) + "." + "A".repeat(86),
    "firma corta": VECTOR_FRAGMENTO.slice(0, -4),
    "no canónico (bits sobrantes)": VECTOR_FRAGMENTO.replace(/Q$/, "R"),
    "JSON no válido": "v1.e30x." + "A".repeat(86),
  };
  for (const [nombre, fragmento] of Object.entries(casos)) {
    test(nombre, async ({ page }) => {
      const { registro, nextcloud } = await prepararPagina(page);
      await abrir(page, fragmento);
      await expect(page.locator("#enlace-invalido")).toBeVisible();
      await expect(page.locator("#invalido-texto")).toHaveText(MENSAJE);
      await expect(page.locator("#registro")).toBeHidden();
      await expect(page.locator("iframe")).toHaveCount(0);
      expect(nextcloud.peticiones).toHaveLength(0);
      expect(registro.claves).toBe(0); // error local: ni siquiera se carga la clave
      expect(registro.externos).toHaveLength(0);
    });
  }
});

test.describe("Invitación firmada", () => {
  test("el vector del gestor es válido y muestra las fechas", async ({ page }) => {
    const { registro, nextcloud } = await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO);
    await expect(page.locator("#registro")).toBeVisible();
    await expect(page.locator("#reserva-fechas")).toHaveText("Entrada: sábado, 12 de mayo de 2035 · Salida: lunes, 14 de mayo de 2035");
    await expect(page.locator(".reserva-una")).toContainText("Una ficha por viajero");
    await expect(page.locator("#paso-titulo")).toHaveText("Paso 1 de 4: identidad");
    expect(nextcloud.peticiones).toHaveLength(0);
    expect(registro.externos).toHaveLength(0);
    // El token no aparece en la página
    expect(await page.content()).not.toContain("SoloPruebas10000000");
  });

  test("alterar un carácter de los datos o de la firma invalida el enlace", async ({ page }) => {
    const { nextcloud } = await prepararPagina(page);
    const [v, s, f] = VECTOR_FRAGMENTO.split(".");
    const sAlterado = s.slice(0, 40) + (s[40] === "A" ? "B" : "A") + s.slice(41);
    for (const alterado of [`${v}.${sAlterado}.${f}`, `${v}.${s}.${f.slice(0, 10)}${f[10] === "A" ? "B" : "A"}${f.slice(11)}`]) {
      await abrir(page, alterado);
      await page.reload();
      await expect(page.locator("#enlace-invalido")).toBeVisible();
      await expect(page.locator("#registro")).toBeHidden();
    }
    expect(nextcloud.peticiones).toHaveLength(0);
  });

  test("invitación caducada", async ({ page }) => {
    const clave = await nuevaClave();
    const { nextcloud } = await prepararPagina(page, { jwk: clave.jwk });
    await abrir(page, await firmarInvitacion(clave, datosInvitacion({ expiresAt: "2026-12-13T11:59:59+01:00" })));
    await expect(page.locator("#invalido-texto")).toHaveText("El enlace de tu reserva ha caducado. Solicita uno nuevo al alojamiento.");
    expect(nextcloud.peticiones).toHaveLength(0);
  });

  test("invitación de otro entorno (producción en el sitio de pruebas)", async ({ page }) => {
    const clave = await nuevaClave();
    const { nextcloud } = await prepararPagina(page, { jwk: clave.jwk });
    await abrir(page, await firmarInvitacion(clave, datosInvitacion({ env: "produccion" })));
    await expect(page.locator("#enlace-invalido")).toBeVisible();
    expect(nextcloud.peticiones).toHaveLength(0);
  });

  test("kid distinto de la clave de confianza", async ({ page }) => {
    const clave = await nuevaClave("ffffffffffffffffffffffff");
    const { nextcloud } = await prepararPagina(page, { jwk: clave.jwk });
    await abrir(page, await firmarInvitacion(clave, datosInvitacion()));
    await expect(page.locator("#enlace-invalido")).toBeVisible();
    expect(nextcloud.peticiones).toHaveLength(0);
  });

  test("firmada con otra clave", async ({ page }) => {
    const buena = await nuevaClave();
    const otra = await nuevaClave();
    await prepararPagina(page, { jwk: buena.jwk });
    await abrir(page, await firmarInvitacion(otra, datosInvitacion()));
    await expect(page.locator("#enlace-invalido")).toBeVisible();
  });

  test("campos con tipos o formatos no admitidos", async ({ page }) => {
    const clave = await nuevaClave();
    await prepararPagina(page, { jwk: clave.jwk });
    const malos = [
      { v: "1" }, { invitationVersion: 0 }, { invitationVersion: 1.5 }, { reservationId: "2C1F0042883E92149A678EB828E4A33C" },
      { entrada: "2035-02-30" }, { salida: "2035-05-12" }, { expiresAt: "2035-05-13" }, { expiresAt: "2035-05-13T00:00:00" },
      { uploadToken: "corto" }, { uploadToken: "token con espacios" }, { env: "demostracion" }, { extra: true },
    ];
    for (const m of malos) {
      await abrir(page, await firmarInvitacion(clave, datosInvitacion(m)));
      await page.reload();
      await expect(page.locator("#enlace-invalido"), JSON.stringify(m)).toBeVisible();
    }
  });

  test("sin clave pública publicada: falla de forma segura", async ({ page }) => {
    const { nextcloud } = await prepararPagina(page, { clave: "404" });
    await abrir(page, VECTOR_FRAGMENTO);
    await expect(page.locator("#no-disponible")).toBeVisible();
    await expect(page.locator("#registro")).toBeHidden();
    expect(nextcloud.peticiones).toHaveLength(0);
  });

  test("una clave pública con parte privada se rechaza", async ({ page }) => {
    const clave = await nuevaClave();
    await prepararPagina(page, { jwk: { ...clave.jwk, d: "AAAA" } });
    await abrir(page, await firmarInvitacion(clave, datosInvitacion()));
    await expect(page.locator("#no-disponible")).toBeVisible();
  });
});

test.describe("Cambio de enlace", () => {
  test("cambiar el fragmento a mitad del proceso descarta el estado anterior", async ({ page }) => {
    const clave = await nuevaClave();
    await prepararPagina(page, { jwk: clave.jwk });
    const a = await firmarInvitacion(clave, datosInvitacion({ entrada: "2035-06-01", salida: "2035-06-03", expiresAt: "2035-06-04T00:00:00+02:00" }));
    const b = await firmarInvitacion(clave, datosInvitacion({ entrada: "2035-07-01", salida: "2035-07-05", expiresAt: "2035-07-06T00:00:00+02:00" }));
    await abrir(page, a);
    await page.fill("#c-nombre", "Persona");
    await page.fill("#c-apellido1", "Anterior");
    await page.evaluate((f) => { window.location.hash = f; }, b);
    await expect(page.locator("#reserva-fechas")).toContainText("1 de julio de 2035");
    await expect(page.locator("#c-nombre")).toHaveValue("");
    await expect(page.locator("#c-apellido1")).toHaveValue("");
    await expect(page.locator("#paso-titulo")).toContainText("Paso 1 de 4");
  });

  test("una verificación tardía del enlace anterior no se atribuye al nuevo", async ({ page }) => {
    const clave = await nuevaClave();
    let soltar;
    const retenida = new Promise((r) => { soltar = r; });
    let primera = true;
    await prepararPagina(page, {
      jwk: clave.jwk,
      retrasoClave: async () => { if (primera) { primera = false; await retenida; } },
    });
    const a = await firmarInvitacion(clave, datosInvitacion({ entrada: "2035-06-01", salida: "2035-06-03", expiresAt: "2035-06-04T00:00:00+02:00" }));
    await abrir(page, a);
    await expect(page.locator("#comprobando")).toBeVisible();
    await page.evaluate(() => { window.location.hash = "no-valido"; });
    await expect(page.locator("#enlace-invalido")).toBeVisible();
    soltar();
    await page.waitForTimeout(500);
    await expect(page.locator("#registro")).toBeHidden();
    await expect(page.locator("#enlace-invalido")).toBeVisible();
  });

  test("abrir la página dentro de un marco de otro sitio no muestra la ficha", async ({ page }) => {
    await prepararPagina(page);
    await page.goto("http://127.0.0.1:8001/robots.txt");
    await page.setContent(`<iframe src="http://localhost:8000/checkin/#${VECTOR_FRAGMENTO}" width="400" height="600"></iframe>`);
    const marco = page.frameLocator("iframe");
    await expect(marco.locator("#incrustado")).toBeVisible();
    await expect(marco.locator("#registro")).toBeHidden();
  });
});

test.describe("Origen no configurado (vista previa) y producción", () => {
  test("una vista previa ofrece la demostración y rechaza invitaciones reales sin cargar claves", async ({ page }) => {
    const { registro, nextcloud } = await prepararPagina(page);
    await abrir(page, VECTOR_FRAGMENTO, "http://localhost:8001");
    await expect(page.locator("#enlace-invalido")).toBeVisible();
    await expect(page.locator("#ofrecer-demo")).toBeVisible();
    expect(registro.claves).toBe(0);
    expect(nextcloud.peticiones).toHaveLength(0);
    await page.click("#abrir-demo");
    await expect(page.locator("#banner-demo")).toContainText("Prueba con datos ficticios. No se enviará ninguna ficha");
  });

  test("en el dominio de producción no hay demostración y la subida real está desactivada", async ({ page }) => {
    const clave = await nuevaClave();
    const nextcloud = new NextcloudSimulado();
    const { registro } = await prepararPagina(page, { jwk: (env) => (env === "produccion" ? clave.jwk : null), nextcloud });
    await simularProduccion(page);
    await page.goto("https://eljardindelbotanico.es/checkin/#demo");
    await expect(page.locator("#enlace-invalido")).toBeVisible();
    await expect(page.locator("#ofrecer-demo")).toBeHidden();
    await expect(page.locator("#banner-demo")).toBeHidden();
    await page.goto("https://eljardindelbotanico.es/checkin/#" + VECTOR_FRAGMENTO);
    await expect.poll(() => registro.claves).toBe(1);
    await expect(page.locator("#enlace-invalido")).toBeVisible(); // invitación de pruebas en producción
    const prod = await firmarInvitacion(clave, datosInvitacion({ env: "produccion" }));
    await page.goto("https://eljardindelbotanico.es/checkin/#" + prod);
    await expect(page.locator("#no-disponible")).toBeVisible();
    await expect(page.locator("#no-disponible")).toContainText("Solicita una invitación nueva");
    expect(nextcloud.peticiones).toHaveLength(0);
    expect(registro.externos.filter((u) => !u.startsWith("https://eljardindelbotanico.es"))).toHaveLength(0);
  });
});
