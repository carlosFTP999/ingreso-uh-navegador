// ==UserScript==
// @name         Ingreso UH — Navegador de Solicitudes
// @namespace    https://ingreso.uh.cu/
// @version      1.1
// @description  Navega entre solicitudes con Anterior/Siguiente/Ir a y muestra el total de registros
// @author       gentle-orchestrator
// @match        https://ingreso.uh.cu/personas/*/
// @icon         https://ingreso.uh.cu/static/images/favicon.ico
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    // ============================================================
    // 1. Obtener ID actual
    // ============================================================
    const match = window.location.pathname.match(/\/personas\/(\d+)\//);
    if (!match) return;
    const currentId = parseInt(match[1], 10);
    if (isNaN(currentId)) return;

    const MAX_PROBE = 10000;
    const CACHE_KEY = 'ingreso_max_id';
    const CACHE_TIME_KEY = 'ingreso_max_id_at';
    const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

    // ============================================================
    // 2. Sonda para encontrar el último ID (exponencial + binaria)
    // ============================================================

    /**
     * Hace un fetch HEAD para verificar si un ID existe.
     * Si HEAD no funciona, cae a GET con abort temprano.
     */
    async function checkExists(id) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
            const resp = await fetch(`/personas/${id}/`, {
                method: 'HEAD',
                signal: controller.signal,
            });
            return resp.ok;
        } catch {
            // Fallback: GET (HEAD puede no estar soportado)
            try {
                const resp = await fetch(`/personas/${id}/`, {
                    method: 'GET',
                    signal: controller.signal,
                });
                return resp.ok;
            } catch {
                return false;
            }
        } finally {
            clearTimeout(timeout);
        }
    }

    /**
     * Busca el ID máximo desde un punto de partida.
     * 1) Encuentra el primer ID válido (por si arrancamos de un hueco)
     * 2) Sonda exponencial para cota superior
     * 3) Búsqueda binaria para el valor exacto
     */
    async function findMaxId(startFrom) {
        // ── 1: Primer ID válido ──
        let probe = startFrom;
        let firstValid = null;
        while (probe <= MAX_PROBE) {
            const ok = await checkExists(probe);
            if (ok) {
                firstValid = probe;
                break;
            }
            probe++;
        }
        if (!firstValid) return null;

        // ── 2: Sonda exponencial ──
        let lastGood = firstValid;
        probe = firstValid * 2;
        while (probe <= MAX_PROBE) {
            const ok = await checkExists(probe);
            if (ok) {
                lastGood = probe;
                probe *= 2;
            } else {
                break;
            }
        }

        // ── 3: Búsqueda binaria ──
        let lower = lastGood;
        let upper = Math.min(probe, MAX_PROBE);
        while (lower < upper) {
            const mid = Math.floor((lower + upper) / 2);
            const ok = await checkExists(mid);
            if (ok) {
                lower = mid + 1;
            } else {
                upper = mid;
            }
        }
        return lower - 1;
    }

    // ============================================================
    // 3. Cache management
    // ============================================================

    function getCachedMax() {
        const cached = localStorage.getItem(CACHE_KEY);
        const cachedAt = localStorage.getItem(CACHE_TIME_KEY);
        if (cached && cachedAt) {
            const age = Date.now() - parseInt(cachedAt, 10);
            if (age < CACHE_TTL_MS) {
                return parseInt(cached, 10);
            }
        }
        return null;
    }

    function setCachedMax(id) {
        localStorage.setItem(CACHE_KEY, id.toString());
        localStorage.setItem(CACHE_TIME_KEY, Date.now().toString());
    }

    // ============================================================
    // 4. Construir la barra de navegación
    // ============================================================

    const nav = document.createElement('div');
    nav.id = 'ingreso-nav';
    nav.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        z-index: 9999;
        background: linear-gradient(135deg, #1F4E79 0%, #2a6aa3 100%);
        padding: 8px 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        font-family: 'Segoe UI', Arial, sans-serif;
    `;

    // ─── Botón Anterior ───
    const btnPrev = document.createElement('a');
    btnPrev.textContent = '◀ Anterior';
    btnPrev.href = `/personas/${currentId - 1}/`;
    const disabledPrev = currentId <= 1;
    btnPrev.style.cssText = `
        padding: 6px 16px;
        background: ${disabledPrev ? '#666' : '#fff'};
        color: ${disabledPrev ? '#999' : '#1F4E79'};
        border-radius: 6px;
        text-decoration: none;
        font-weight: bold;
        font-size: 14px;
        cursor: ${disabledPrev ? 'not-allowed' : 'pointer'};
        pointer-events: ${disabledPrev ? 'none' : 'auto'};
        transition: background 0.2s;
    `;
    if (!disabledPrev) {
        btnPrev.onmouseover = () => { btnPrev.style.background = '#e0e0e0'; };
        btnPrev.onmouseout = () => { btnPrev.style.background = '#fff'; };
    }

    // ─── Indicador de ID actual + total ───
    const label = document.createElement('span');
    label.style.cssText = `
        color: #fff;
        font-weight: bold;
        font-size: 16px;
        min-width: 180px;
        text-align: center;
    `;

    // Mostramos inmediatamente con "?" si no tenemos caché
    const cachedMax = getCachedMax();
    let maxId = cachedMax;
    if (maxId && currentId <= maxId) {
        label.textContent = `Solicitud #${currentId} de ${maxId}`;
    } else {
        label.textContent = `Solicitud #${currentId} de ?`;
    }

    // ─── Botón Siguiente ───
    const btnNext = document.createElement('a');
    btnNext.textContent = 'Siguiente ▶';
    btnNext.href = `/personas/${currentId + 1}/`;
    btnNext.style.cssText = `
        padding: 6px 16px;
        background: #fff;
        color: #1F4E79;
        border-radius: 6px;
        text-decoration: none;
        font-weight: bold;
        font-size: 14px;
        cursor: pointer;
        transition: background 0.2s;
    `;
    btnNext.onmouseover = () => { btnNext.style.background = '#e0e0e0'; };
    btnNext.onmouseout = () => { btnNext.style.background = '#fff'; };

    // ─── Input "Ir a" ───
    const goTo = document.createElement('input');
    goTo.type = 'number';
    goTo.min = 1;
    goTo.placeholder = 'Ir a #';
    goTo.style.cssText = `
        width: 90px;
        padding: 6px 10px;
        border: none;
        border-radius: 6px;
        font-size: 14px;
        text-align: center;
        outline: none;
    `;

    const btnGo = document.createElement('button');
    btnGo.textContent = 'Ir';
    btnGo.style.cssText = `
        padding: 6px 14px;
        background: #FFD700;
        color: #1F4E79;
        border: none;
        border-radius: 6px;
        font-weight: bold;
        font-size: 14px;
        cursor: pointer;
        transition: background 0.2s;
    `;
    btnGo.onmouseover = () => { btnGo.style.background = '#FFC107'; };
    btnGo.onmouseout = () => { btnGo.style.background = '#FFD700'; };

    btnGo.addEventListener('click', () => {
        const id = parseInt(goTo.value, 10);
        if (id && id > 0) {
            window.location.href = `/personas/${id}/`;
        }
    });
    goTo.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') btnGo.click();
    });

    // ─── Armar barra ───
    nav.appendChild(btnPrev);
    nav.appendChild(label);
    nav.appendChild(btnNext);
    nav.appendChild(goTo);
    nav.appendChild(btnGo);

    document.body.prepend(nav);

    // ─── Ajustar padding-top del body ───
    document.body.style.paddingTop = '56px';

    // ============================================================
    // 5. Buscar / refrescar el máximo en segundo plano
    // ============================================================

    (async function refreshMax() {
        const startFrom = Math.max(currentId, 2);

        // Si el caché existe y el current está dentro del rango,
        // solo re-verificamos si estamos muy cerca del tope
        const cache = getCachedMax();
        if (cache && currentId <= cache && currentId < cache - 10) {
            return; // caché fresco y no estamos cerca del borde
        }

        const found = await findMaxId(startFrom);
        if (found !== null) {
            maxId = found;
            setCachedMax(found);
            label.textContent = `Solicitud #${currentId} de ${found}`;
            // Si estamos en el último, deshabilitar Siguiente
            if (currentId >= found) {
                btnNext.style.background = '#666';
                btnNext.style.color = '#999';
                btnNext.style.cursor = 'not-allowed';
                btnNext.style.pointerEvents = 'none';
                btnNext.href = '#';
            }
        }
    })();
})();
