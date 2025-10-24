/* app.js */
(() => {
  'use strict';

  // ====== (Opcional pero recomendable) salir de iframe del branding ======
  // Evita que el portal incruste tu página en un iframe y bloquee scripts.
  try {
    if (window.top !== window.self) {
      window.top.location = window.location.href;
    }
  } catch (_) { /* ignore */ }

  // ====== Selectores y elementos ======
  const $ = sel => document.querySelector(sel);
  const form = $('#leadForm');
  const statusEl = $('#status');
  const btn = $('#btnSubmit');

  // ====== Utilidades de UI ======
  const setStatus = (msg, kind = '') => {
    statusEl.textContent = msg || '';
    statusEl.className = 'status' + (kind ? ` ${kind}` : '');
  };

  const setError = (id, msg) => {
    const small = document.querySelector(`.err[data-for="${id}"]`);
    if (small) small.textContent = msg || '';
  };

  const clearErrors = () => {
    ['fullName','email','phone','birthday','terms'].forEach(k => setError(k, ''));
    setStatus('');
  };

  // ====== Normalizar teléfono ======
  const normalizePhone10 = (raw) => {
    const digits = (raw || '').replace(/\D+/g, '');
    return digits.length === 10 ? digits : digits.slice(-10);
  };

  // ====== Contexto UniFi (si llega) ======
  const getUniFiContext = () => {
    const qs = new URLSearchParams(location.search);
    const path = location.pathname.split('/').filter(Boolean);
    const siteFromPath = (path[0] === 'guest' && path[1] === 's' && path[2]) ? path[2] : null;
    return {
      site: qs.get('site') || siteFromPath || 'default',
      id: qs.get('id') || '',
      ap: qs.get('ap') || '',
      url: qs.get('url') ? decodeURIComponent(qs.get('url')) : '',
      minutes: Number(qs.get('minutes') || 240) || 240,
    };
  };
  const UNIFI = getUniFiContext();

  // ====== Validación ======
  const validate = () => {
    let ok = true;
    const fullName = $('#fullName').value.trim();
    const email = $('#email').value.trim();
    const phoneRaw = $('#phone').value.trim();
    const birthday = $('#birthday').value;
    const terms = $('#terms').checked;

    clearErrors();

    if (fullName.length < 3) { setError('fullName', 'Ingresa tu nombre completo.'); ok = false; }
    if (!/^\S+@\S+\.\S{2,}$/.test(email)) { setError('email', 'Correo no válido.'); ok = false; }

    const phone = normalizePhone10(phoneRaw);
    if (!/^[0-9]{10}$/.test(phone)) { setError('phone', 'Debe tener 10 dígitos.'); ok = false; }
    if (!birthday) { setError('birthday', 'Selecciona tu fecha de cumpleaños.'); ok = false; }
    if (!terms) { setError('terms', 'Debes aceptar los términos.'); ok = false; }

    return ok;
  };

  // ====== Espera defensiva a Firestore ======
  const getDB = async () => {
    if (window.db) return window.db;
    const t0 = Date.now();
    while (!window.db && Date.now() - t0 < 3000) {
      await new Promise(r => setTimeout(r, 100));
    }
    if (!window.db) {
      console.error('[app.js] Firestore no disponible después de 3s.');
      return null;
    }
    return window.db;
  };

  // ====== Guardar Lead en Firestore ======
  const saveLead = async () => {
    const db = await getDB();
    if (!db) throw new Error('Firestore no inicializado');

    const payload = {
      fullName: $('#fullName').value.trim(),
      email: $('#email').value.trim().toLowerCase(),
      phone: normalizePhone10($('#phone').value.trim()),
      birthday: $('#birthday').value,        // YYYY-MM-DD
      termsAccepted: $('#terms').checked,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      source: 'webform',
      unifi: {
        site: UNIFI.site,
        id: UNIFI.id,
        ap: UNIFI.ap,
        url: UNIFI.url,
        minutes: UNIFI.minutes,
      },
      ua: navigator.userAgent,
      lang: navigator.language || '',
    };

    console.log('[Payload]', payload);
    const ref = await db.collection('leads').add(payload);
    return ref.id;
  };

  // ====== Envío ======
  let submitting = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!validate()) return;

    submitting = true;
    btn.disabled = true;
    setStatus('Guardando...');

    try {
      const leadId = await saveLead();
      console.log('[Lead guardado] ID:', leadId);

      if (window.__leadDraft?.clear) window.__leadDraft.clear();

      // ¿Venimos del flujo "External Portal" (con parámetros de UniFi)?
      const hasUniFiParams = !!(UNIFI && (UNIFI.id || UNIFI.ap));

      if (hasUniFiParams) {
        // Flujo clásico: redirigir a success.html para autorizar y cerrar
        const tail = location.search || '';
        location.href = 'success.html' + tail;
        return;
      }

      // Flujo Branding → Custom URL:
      // Ya hay internet; solo agradece y cierra/redirige de forma amable.
      setStatus('¡Listo! Registro guardado. Gracias 🙌', 'ok');

      // Intentar cerrar pestaña (algunos navegadores lo bloquean)
      setTimeout(() => { try { window.close(); } catch (_) {} }, 700);

      // Fallback a una página de gracias (ajústala si la tienes)
      setTimeout(() => {
        location.replace('https://datos.wendysmx.net/gracias.html');
      }, 1500);

    } catch (err) {
      console.error('[Error al guardar lead]', err);
      setStatus('No se pudo guardar. Revisa conexión o reglas de Firestore.', 'bad');
      btn.disabled = false;
      submitting = false;
    }
  });
})();
