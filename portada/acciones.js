import { CONFIG } from "./config.js";
import { elegir } from "../idioma.js";

// Compartir siempre la portada pública, sin parámetros ni fragmentos de la visita.
const urlPublica = document.querySelector('link[rel="canonical"]').href;
const compartir = document.createElement("button");
compartir.type = "button";
compartir.className = "boton cristal";
compartir.textContent = elegir("Compartir", "Share");
const avisoCompartir = document.createElement("p");
avisoCompartir.setAttribute("role", "status");
const accionesPortada = document.querySelector(".hero-acciones");
document.getElementById("boton-ver-casa").after(compartir);
accionesPortada.after(avisoCompartir);

compartir.addEventListener("click", async () => {
  avisoCompartir.textContent = "";
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, url: urlPublica });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(urlPublica);
    avisoCompartir.textContent = elegir("Enlace copiado. Ya puedes pegarlo en un mensaje.", "Link copied. You can now paste it into a message.");
  } catch {
    avisoCompartir.textContent = elegir("Copia este enlace para compartir la casa. ", "Copy this link to share the house. ") + urlPublica;
  }
});

// Reutilizar el destino del mapa. El visitante elige su punto de partida.
const mapaPortada = document.querySelector("#mapa iframe");
if (mapaPortada) {
  const destino = new URL(mapaPortada.src).searchParams.get("q");
  const ruta = document.createElement("a");
  ruta.className = "boton bloque";
  ruta.textContent = elegir("Cómo llegar", "Get directions");
  ruta.href = destino ? "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destino) : CONFIG.enlaceMapa;
  ruta.target = "_blank";
  ruta.rel = "noopener noreferrer";
  document.getElementById("lista-distancias").after(ruta);
}
