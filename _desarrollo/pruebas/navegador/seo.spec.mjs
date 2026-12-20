import { test, expect } from "@playwright/test";

const dominio = "https://eljardindelbotanico.es/";
const nombre = "El Jardín del Botánico";

test("Dominio, rastreo y mapa del sitio", async ({ request }) => {
  const respuesta = await request.get("/");
  expect(respuesta.ok()).toBe(true);
  const html = await respuesta.text();
  expect(html).not.toMatch(/<meta[^>]+noindex/i);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap: " + dominio + "sitemap.xml");
  expect(robots).not.toMatch(/^Disallow:\s*\/$/m);
  expect((await (await request.get("/CNAME")).text()).trim()).toBe(new URL(dominio).hostname);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("<loc>" + dominio + "</loc>");
  expect(sitemap).not.toContain("/checkin");
});

test("metadatos estáticos, imagen social y capacidad publicada", async ({ page, request }) => {
  await page.route("**/*", route => new URL(route.request().url()).hostname === "localhost"
    ? route.continue() : route.abort());
  await page.goto("/");
  const meta = clave => page.locator('meta[name="' + clave + '"],meta[property="' + clave + '"]').getAttribute("content");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", dominio);
  await expect(page.locator("h1")).toHaveText(nombre);
  expect(await meta("og:site_name")).toBe(nombre);
  expect(await meta("og:url")).toBe(dominio);
  const titulo = await page.title();
  const descripcion = await meta("description");
  expect(titulo).toContain(nombre);
  expect(descripcion).toBeTruthy();
  const foto = await meta("og:image");
  expect(foto.startsWith(dominio + "imagenes/")).toBe(true);
  const imagen = await request.get(new URL(foto).pathname);
  expect(imagen.ok()).toBe(true);
  expect(imagen.headers()["content-type"]).toBe(await meta("og:image:type"));
  for (const red of ["og", "twitter"]) {
    expect(await meta(red + ":title")).toBe(titulo);
    expect(await meta(red + ":description")).toBe(descripcion);
    expect(await meta(red + ":image")).toBe(foto);
    expect(await meta(red + ":image:alt")).toBeTruthy();
  }

  const grafo = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())["@graph"];
  const entidad = tipo => grafo.find(dato => dato["@type"] === tipo);
  const casa = entidad("VacationRental");
  expect(entidad("WebPage")).toMatchObject({ name: titulo, description: descripcion, url: dominio,
    mainEntity: { "@id": casa["@id"] } });
  for (const dato of [entidad("WebSite"), casa]) expect(dato).toMatchObject({ name: nombre, url: dominio });
  const alojamiento = casa.containsPlace;
  const max = alojamiento.occupancy.maxValue;
  expect(max).toBeGreaterThan(0);
  expect(alojamiento.occupancy.value).toBe(max);
  expect(descripcion).toContain(max + " viajeros");
  await expect(page.locator("#f-viajeros option")).toHaveCount(max);
  await expect(page.locator("#chips-capacidad li")).toHaveText([
    "Hasta " + max + " viajeros", alojamiento.numberOfBedrooms + " dormitorios",
    alojamiento.bed.numberOfBeds + " camas", alojamiento.numberOfBathroomsTotal + " baños",
  ]);
  await expect(page.locator("#lista-normas")).toContainText("Máximo " + max + " viajeros");
  await expect(page.locator("#rc-llamar")).toHaveAttribute("href", "tel:" + casa.telephone.replace(/\s/g, ""));
});
