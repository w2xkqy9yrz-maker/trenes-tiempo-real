// Generado por scripts/configure_worker.py durante el build.
// RENFE_API_BASE=off desactiva la conexión directa en producción.
window.TRAINS_CONFIG = { apiBase: ['localhost','127.0.0.1'].includes(location.hostname) ? location.origin : "https://trenes-tiempo-real-api.rodriguezcortes.workers.dev" };
