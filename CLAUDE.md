# Ghigliotto · Sistema de gestión

Sitio: https://babadieh.github.io/Taller-dashboard/ (GitHub Pages, rama `main`, archivo `index.html`).
Datos: Supabase `ctefiibvhqojhgttfnkp` (São Paulo). Tablas: `partidas`, `presupuestos` (campo `datos` jsonb con el presupuesto completo), `saldos` (banco/cxc), `config` (`historico`, `shop`, `folioSeq`). RLS: solo usuarios autenticados; registro público desactivado.

## Reglas
- **Nunca subir datos reales al repo** (es público): nada de Excel, respaldos .json ni `migrar_a_la_nube.html`. La clave `sb_publishable_…` sí puede ir en el código.
- `index.html` se genera: editar `src/` y correr `python3 src/build.py`. No editar `index.html` a mano.
- Antes de publicar: `node --check` del JS y `cd tests && npm i && node smoke.js` (nube simulada, escritorio + iPhone).
- Idioma de la interfaz: español de Chile. Montos CLP con `f$()`.

## Estructura de src/
- `app.css` — estilos (tema oscuro/claro con variables).
- `body.html` — estructura; `/*LOGO*/` se reemplaza por `logo.txt`.
- `app.js` — toda la lógica: módulos Resumen, Ventas, Estado de resultados, Presupuestos (editor + PDF/orden de trabajo), Partidas (planilla editable), capa de nube (`MAP`, `loadCloud`, `queueSync`), login.
- Convención de signos: ingresos positivos; costos, gastos y "Otros" negativos (salvo "Otros Ingresos"). Histórico hasta mar-2026 viene de `config.historico`; desde abr-2026 se calcula desde `partidas`.
