// Registro de viajeros · lienzo de firma propio (sin dependencias).
//
// - Dedo, ratón y lápiz con Pointer Events; touch-action:none solo en el
//   lienzo, así que la página se sigue desplazando fuera de él.
// - Guarda los trazos en memoria como coordenadas relativas (0–1): sin
//   presión, velocidad ni tiempos. Al girar el móvil o cambiar el tamaño se
//   redibujan con la resolución de la pantalla (devicePixelRatio).
// - Rechaza firmas vacías o toques accidentales (recorrido mínimo).

const PROPORCION = 2.5; // ancho / alto
const RECORRIDO_MINIMO = 0.6; // en anchos del lienzo
const PUNTOS_MINIMOS = 8;

export class LienzoFirma {
  constructor(canvas, { alCambiar } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.trazos = [];
    this.actual = null;
    this.alCambiar = alCambiar || (() => {});
    this._ajustar = this._ajustar.bind(this);
    this._abajo = this._abajo.bind(this);
    this._mover = this._mover.bind(this);
    this._arriba = this._arriba.bind(this);
    canvas.addEventListener("pointerdown", this._abajo);
    canvas.addEventListener("pointermove", this._mover);
    canvas.addEventListener("pointerup", this._arriba);
    canvas.addEventListener("pointercancel", this._arriba);
    canvas.addEventListener("lostpointercapture", this._arriba);
    this._observador = typeof ResizeObserver === "function" ? new ResizeObserver(this._ajustar) : null;
    this._observador?.observe(canvas);
    window.addEventListener("orientationchange", this._ajustar);
    this._ajustar();
  }

  _ajustar() {
    const ancho = Math.max(1, Math.round(this.canvas.clientWidth));
    const alto = Math.max(1, Math.round(this.canvas.clientHeight)) || Math.round(ancho / PROPORCION);
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    if (this.canvas.width !== Math.round(ancho * dpr) || this.canvas.height !== Math.round(alto * dpr)) {
      this.canvas.width = Math.round(ancho * dpr);
      this.canvas.height = Math.round(alto * dpr);
    }
    this._redibujar();
  }

  _punto(e) {
    const r = this.canvas.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    ];
  }

  _abajo(e) {
    if (this.actual || e.isPrimary === false) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    this.canvas.setPointerCapture?.(e.pointerId);
    this.actual = { id: e.pointerId, puntos: [this._punto(e)] };
    this.trazos.push(this.actual.puntos);
    this._redibujar();
  }

  _mover(e) {
    if (!this.actual || e.pointerId !== this.actual.id) return;
    e.preventDefault();
    const eventos = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
    for (const ev of eventos.length ? eventos : [e]) this.actual.puntos.push(this._punto(ev));
    this._redibujar();
  }

  _arriba(e) {
    if (!this.actual || (e && e.pointerId !== this.actual.id)) return;
    this.actual = null;
    this.alCambiar();
  }

  _redibujar(ctx = this.ctx, ancho = this.canvas.width, alto = this.canvas.height, grosor) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ancho, alto);
    ctx.strokeStyle = "#1e2a1d";
    ctx.fillStyle = "#1e2a1d";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = grosor ?? Math.max(2, ancho / 260);
    for (const t of this.trazos) {
      if (t.length === 1) {
        ctx.beginPath();
        ctx.arc(t[0][0] * ancho, t[0][1] * alto, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(t[0][0] * ancho, t[0][1] * alto);
      for (let i = 1; i < t.length - 1; i++) {
        const mx = ((t[i][0] + t[i + 1][0]) / 2) * ancho;
        const my = ((t[i][1] + t[i + 1][1]) / 2) * alto;
        ctx.quadraticCurveTo(t[i][0] * ancho, t[i][1] * alto, mx, my);
      }
      const u = t[t.length - 1];
      ctx.lineTo(u[0] * ancho, u[1] * alto);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Recorrido total en anchos del lienzo. */
  recorrido() {
    let total = 0;
    for (const t of this.trazos) {
      for (let i = 1; i < t.length; i++) {
        total += Math.hypot(t[i][0] - t[i - 1][0], (t[i][1] - t[i - 1][1]) / PROPORCION);
      }
    }
    return total;
  }

  vacia() {
    return this.trazos.length === 0;
  }

  /** true si parece una firma y no un toque accidental. */
  suficiente() {
    const puntos = this.trazos.reduce((n, t) => n + t.length, 0);
    return puntos >= PUNTOS_MINIMOS && this.recorrido() >= RECORRIDO_MINIMO;
  }

  deshacer() {
    if (this.actual || this.vacia()) return;
    this.trazos.pop();
    this._redibujar();
    this.alCambiar();
  }

  borrar() {
    this.trazos = [];
    this.actual = null;
    this._redibujar();
    this.alCambiar();
  }

  /** PNG de la firma sobre fondo blanco para el PDF (no se guarda aparte). */
  png(ancho = 1100) {
    const alto = Math.round(ancho / PROPORCION);
    const c = document.createElement("canvas");
    c.width = ancho;
    c.height = alto;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, ancho, alto);
    this._redibujarSobreFondo(ctx, ancho, alto);
    const url = c.toDataURL("image/png");
    c.width = 0;
    c.height = 0;
    return url;
  }

  _redibujarSobreFondo(ctx, ancho, alto) {
    // Igual que _redibujar pero sin borrar el fondo blanco.
    const copia = document.createElement("canvas");
    copia.width = ancho;
    copia.height = alto;
    this._redibujar(copia.getContext("2d"), ancho, alto, ancho / 220);
    ctx.drawImage(copia, 0, 0);
    copia.width = 0;
    copia.height = 0;
  }
}
