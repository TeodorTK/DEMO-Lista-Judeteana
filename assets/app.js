/* ═══════════════════════════════════════════════════════════
   Portal Județean de Contacte — logica aplicației
   Rulează integral în browser. Persistență: localStorage,
   cu o cheie separată pentru fiecare județ.
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ─── 1. Constante & ajutoare ───────────────────────────── */

  var PREFIX      = 'pjc.v1.judet.';
  var CHEIE_INIT  = 'pjc.v1.initializat';
  var CHEIE_TEMA  = 'pjc.v1.tema';
  var VERSIUNE    = 1;

  /* Etichete care s-ar suprapune pe hartă (București ⊂ Ilfov). */
  var DECALAJ_ETICHETA = { IF: [26, -28], B: [-2, 4] };

  var JUDETE = window.JUDETE || [];
  var DUPA_COD = {};
  JUDETE.forEach(function (j) { DUPA_COD[j.cod] = j; });

  var $  = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  function esc(txt) {
    return String(txt == null ? '' : txt)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* Căutare insensibilă la diacritice: „Iaşi", „Iași" și „iasi" se potrivesc. */
  function normalizeaza(txt) {
    return String(txt || '')
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[țţ]/g, 't').replace(/[șş]/g, 's')
      .replace(/[ăâ]/g, 'a').replace(/î/g, 'i');
  }

  function initiale(p) {
    return ((p.prenume || ' ')[0] + (p.nume || ' ')[0]).toUpperCase().trim() || '?';
  }

  /* Culoare de avatar stabilă, derivată din nume. */
  var CULORI_AVATAR = [
    'linear-gradient(140deg,#3b5bd6,#1f37a0)', 'linear-gradient(140deg,#0e9e7f,#0a6a56)',
    'linear-gradient(140deg,#d4622f,#9c3d17)', 'linear-gradient(140deg,#7a53e0,#4a2ea8)',
    'linear-gradient(140deg,#c9364f,#8e1b30)', 'linear-gradient(140deg,#1d7fb8,#11527a)',
    'linear-gradient(140deg,#c98a12,#8a5a08)', 'linear-gradient(140deg,#5a6b8c,#343f58)'
  ];
  function culoareAvatar(text) {
    var h = 0, s = String(text || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return CULORI_AVATAR[h % CULORI_AVATAR.length];
  }

  function avatarHtml(p, clasa) {
    var nume = esc((p.prenume || '') + ' ' + (p.nume || ''));
    if (p.poza) {
      return '<div class="' + clasa + '"><img src="' + esc(p.poza) + '" alt="' + nume + '" ' +
             'onerror="this.parentNode.textContent=this.alt.split(\' \').map(function(c){return c[0]||\'\'}).join(\'\').toUpperCase()"></div>';
    }
    return '<div class="' + clasa + '" style="background:' + culoareAvatar(nume) + '" aria-hidden="true">' +
           esc(initiale(p)) + '</div>';
  }

  /* Grupare 07XX XXX XXX / 0XXX XXX XXX pentru lizibilitate. */
  function formateazaTelefon(tel) {
    var c = String(tel || '').replace(/[^\d+]/g, '');
    var nat = c.replace(/^(\+?40)/, '0');
    if (/^0\d{9}$/.test(nat)) return nat.slice(0, 4) + ' ' + nat.slice(4, 7) + ' ' + nat.slice(7);
    return String(tel || '');
  }
  function telefonMascat(tel) {
    var f = formateazaTelefon(tel);
    return /^\d{4} \d{3} \d{3}$/.test(f) ? f.slice(0, 4) + ' ••• •••' : '•••• ••• •••';
  }
  function telefonApelabil(tel) { return String(tel || '').replace(/[^\d+]/g, ''); }

  var LUNI = ['ianuarie','februarie','martie','aprilie','mai','iunie',
              'iulie','august','septembrie','octombrie','noiembrie','decembrie'];
  function formateazaData(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '—';
    var oi = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    return d.getDate() + ' ' + LUNI[d.getMonth()] + ' ' + d.getFullYear() + ', ' + oi;
  }

  function pluralContacte(n) { return n === 1 ? 'contact' : 'contacte'; }

  /* Bucureștiul este municipiu, nu județ — îi păstrăm denumirea corectă. */
  function numeComplet(j) {
    if (!j) return '—';
    return (j.cod === 'B' ? 'Municipiul ' : 'Județul ') + j.nume;
  }

  /* Pe ecrane tactile nu există hover: tooltipul de pe hartă e înlocuit
     de insigna de jos, iar prima atingere selectează, nu navighează. */
  function esteTactil() {
    return !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  }

  function idNou() {
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function amana(fn, ms) {
    var t;
    return function () {
      var ctx = this, arg = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, arg); }, ms);
    };
  }

  /* ─── 2. Stocare (o cheie per județ) ─────────────────────── */

  var Stocare = {
    disponibila: (function () {
      try { localStorage.setItem('pjc.test', '1'); localStorage.removeItem('pjc.test'); return true; }
      catch (e) { return false; }
    })(),
    memorie: {},

    citeste: function (cod) {
      if (!this.disponibila) return (this.memorie[cod] || []).slice();
      try {
        var brut = localStorage.getItem(PREFIX + cod);
        if (!brut) return [];
        var obj = JSON.parse(brut);
        var lista = Array.isArray(obj) ? obj : (obj && obj.persoane) || [];
        return lista.filter(function (p) { return p && p.id; });
      } catch (e) { return []; }
    },

    scrie: function (cod, lista) {
      if (!this.disponibila) { this.memorie[cod] = lista.slice(); return true; }
      try {
        if (!lista.length) localStorage.removeItem(PREFIX + cod);
        else localStorage.setItem(PREFIX + cod, JSON.stringify({
          versiune: VERSIUNE, judet: cod, actualizatLa: new Date().toISOString(), persoane: lista
        }));
        return true;
      } catch (e) {
        notifica('eroare', 'Nu am putut salva', 'Spațiul de stocare al browserului este plin.');
        return false;
      }
    },

    numar: function (cod) { return this.citeste(cod).length; },

    toate: function () {
      var tot = {};
      JUDETE.forEach(function (j) {
        var l = Stocare.citeste(j.cod);
        if (l.length) tot[j.cod] = l;
      });
      return tot;
    },

    goleste: function () {
      var self = this;
      JUDETE.forEach(function (j) {
        if (self.disponibila) { try { localStorage.removeItem(PREFIX + j.cod); } catch (e) {} }
        delete self.memorie[j.cod];
      });
    },

    incarcaDemo: function () {
      this.goleste();
      var demo = window.DATE_DEMO ? window.DATE_DEMO() : {};
      var n = 0;
      Object.keys(demo).forEach(function (cod) {
        if (!DUPA_COD[cod]) return;
        Stocare.scrie(cod, demo[cod]);
        n += demo[cod].length;
      });
      try { if (this.disponibila) localStorage.setItem(CHEIE_INIT, String(VERSIUNE)); } catch (e) {}
      return n;
    }
  };

  /* ─── 3. Stare aplicație ─────────────────────────────────── */

  var stare = {
    judet: null,        // codul județului activ
    tab: 'lista',
    filtru: '',
    vizualizare: 'carduri',
    editareId: null,    // id-ul persoanei în curs de editare
    judetAles: null,    // județul atins o dată pe ecran tactil (așteaptă confirmarea)
    pozaCurenta: '',
    sugestieActiva: -1,
    sugestii: []
  };

  /* ─── 4. Notificări ──────────────────────────────────────── */

  var PICTOGRAME_NOTIF = {
    succes: '<svg viewBox="0 0 24 24"><path d="m4.5 12.5 5 5 10-11"/></svg>',
    info:   '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4.5M12 8h.01"/></svg>',
    eroare: '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>'
  };

  function notifica(tip, titlu, detaliu) {
    var gazda = $('#notificari');
    var el = document.createElement('div');
    el.className = 'notificare';
    el.setAttribute('data-tip', tip);
    el.innerHTML =
      '<span class="notif-pictograma">' + (PICTOGRAME_NOTIF[tip] || PICTOGRAME_NOTIF.info) + '</span>' +
      '<span class="notif-text">' + esc(titlu) + (detaliu ? '<small>' + esc(detaliu) + '</small>' : '') + '</span>';
    gazda.appendChild(el);
    var scoate = function () {
      if (!el.parentNode) return;
      el.classList.add('iese');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 280);
    };
    var t = setTimeout(scoate, 3600);
    el.addEventListener('click', function () { clearTimeout(t); scoate(); });
    while (gazda.children.length > 3) gazda.removeChild(gazda.firstChild);
  }

  /* ─── 5. Harta ───────────────────────────────────────────── */

  function densitate(n) { return n === 0 ? 'gol' : (n <= 3 ? 'putin' : 'mult'); }

  function construiesteHarta() {
    var svg = $('#harta');
    var bucati = [];

    /* Enclavele mici se desenează ultimele, ca să rămână vizibile și clicabile. */
    var ordonate = JUDETE.slice().sort(function (a, b) {
      return (a.cod === 'B' ? 1 : 0) - (b.cod === 'B' ? 1 : 0);
    });

    ordonate.forEach(function (j) {
      var n = Stocare.numar(j.cod);
      var dec = DECALAJ_ETICHETA[j.cod] || [0, 0];
      var lx = j.cx + dec[0], ly = j.cy + dec[1];
      var eticheta = numeComplet(j) + ', ' + n + ' ' + pluralContacte(n);

      bucati.push(
        '<g class="judet" data-cod="' + j.cod + '" data-densitate="' + densitate(n) + '" ' +
           'tabindex="0" role="button" aria-label="' + esc(eticheta) + '">' +
          '<title>' + esc(eticheta) + '</title>' +
          '<path class="forma" fill-rule="evenodd" d="' + j.d + '"></path>' +
          '<text class="cod-judet" x="' + lx + '" y="' + ly + '">' + esc(j.cod) + '</text>' +
          (n > 0
            ? '<circle class="pastila-contor" cx="' + (lx + 15) + '" cy="' + (ly - 12) + '" r="8"></circle>' +
              '<text class="text-contor" x="' + (lx + 15) + '" y="' + (ly - 11.5) + '">' + n + '</text>'
            : '') +
        '</g>'
      );
    });

    /* Tot conținutul stă într-un grup, ca mărirea și deplasarea să fie
       o singură transformare, nu 42. */
    svg.innerHTML = '<g id="strat-harta">' + bucati.join('') + '</g>';
    aplicaTransformare(true);

    $$('.judet', svg).forEach(function (g) {
      var cod = g.getAttribute('data-cod');
      g.addEventListener('click', function (e) {
        e.preventDefault();
        alegeJudet(cod);
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mergiLaJudet(cod); }
      });
      g.addEventListener('mouseenter', function () { if (!esteTactil()) aratTooltip(g, cod); });
      g.addEventListener('mousemove',  function () { if (!esteTactil()) aratTooltip(g, cod); });
      g.addEventListener('mouseleave', ascundeTooltip);
      g.addEventListener('focus', function () { if (!esteTactil()) aratTooltip(g, cod); });
      g.addEventListener('blur', ascundeTooltip);
    });
  }

  /* Pe mouse: click = intrare directă în județ.
     Pe atingere: prima atingere doar selectează și ridică insigna de jos,
     ca degetul să nu acopere exact zona pe care vrei s-o citești. */
  function alegeJudet(cod) {
    if (!esteTactil() || stare.judetAles === cod) { mergiLaJudet(cod); return; }
    stare.judetAles = cod;
    evidentiazaPeHarta(cod);
    aratInsigna(cod);
  }

  /* ─── 5b. Mărire și deplasare pe hartă ───────────────────── */

  var LAT_HARTA = 1000, INALT_HARTA = 620;
  var vedere = { k: 1, x: 0, y: 0, min: 1, max: 5 };

  function limiteaza(v, jos, sus) { return Math.max(jos, Math.min(sus, v)); }

  function aplicaTransformare(instant) {
    var strat = $('#strat-harta');
    if (!strat) return;
    /* Deplasarea e limitată cât să nu apară margini goale. */
    vedere.k = limiteaza(vedere.k, vedere.min, vedere.max);
    vedere.x = limiteaza(vedere.x, LAT_HARTA * (1 - vedere.k), 0);
    vedere.y = limiteaza(vedere.y, INALT_HARTA * (1 - vedere.k), 0);

    if (instant) strat.classList.add('trage');
    strat.setAttribute('transform',
      'translate(' + vedere.x.toFixed(2) + ' ' + vedere.y.toFixed(2) + ') scale(' + vedere.k.toFixed(4) + ')');
    if (instant) requestAnimationFrame(function () { strat.classList.remove('trage'); });

    $('#harta-invelis').classList.toggle('blocat', vedere.k > 1.01);
    $('#zoom-minus').disabled = vedere.k <= vedere.min + 0.01;
    $('#zoom-plus').disabled = vedere.k >= vedere.max - 0.01;
  }

  /* Mărește păstrând fix punctul (px, py), exprimat în unitățile hărții. */
  function mareste(factor, px, py) {
    var k0 = vedere.k;
    var k1 = limiteaza(k0 * factor, vedere.min, vedere.max);
    if (k1 === k0) return;
    if (px == null) { px = LAT_HARTA / 2; py = INALT_HARTA / 2; }
    vedere.x = px - (px - vedere.x) * (k1 / k0);
    vedere.y = py - (py - vedere.y) * (k1 / k0);
    vedere.k = k1;
    aplicaTransformare();
  }

  function reseteazaVederea() {
    vedere.k = 1; vedere.x = 0; vedere.y = 0;
    aplicaTransformare();
  }

  /* Ecran → unitățile viewBox-ului hărții (înainte de transformare). */
  function laUnitatiHarta(clientX, clientY) {
    var svg = $('#harta');
    var r = svg.getBoundingClientRect();
    /* preserveAspectRatio="xMidYMid meet" → conținutul e centrat și scalat uniform */
    var s = Math.min(r.width / LAT_HARTA, r.height / INALT_HARTA);
    var ox = (r.width - LAT_HARTA * s) / 2;
    var oy = (r.height - INALT_HARTA * s) / 2;
    return {
      x: (clientX - r.left - ox) / s,
      y: (clientY - r.top - oy) / s
    };
  }

  function conecteazaGesturiHarta() {
    var invelis = $('#harta-invelis');
    if (!invelis) return;
    var atingeri = null, pornire = null, aMiscat = false;

    function distanta(t) {
      return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    }
    function mijloc(t) {
      return { x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 };
    }

    invelis.addEventListener('touchstart', function (e) {
      aMiscat = false;
      if (e.touches.length === 2) {
        /* touch-action trebuie schimbat înainte ca browserul să preia gestul */
        invelis.classList.add('blocat');
        var t = [e.touches[0], e.touches[1]];
        var m = mijloc(t);
        atingeri = { d0: distanta(t), k0: vedere.k, p: laUnitatiHarta(m.x, m.y), m: m,
                     x0: vedere.x, y0: vedere.y };
        $('#strat-harta').classList.add('trage');
      } else if (e.touches.length === 1 && vedere.k > 1.01) {
        pornire = { x: e.touches[0].clientX, y: e.touches[0].clientY, vx: vedere.x, vy: vedere.y };
        $('#strat-harta').classList.add('trage');
      }
    }, { passive: true });

    invelis.addEventListener('touchmove', function (e) {
      if (atingeri && e.touches.length === 2) {
        e.preventDefault();
        aMiscat = true;
        var t = [e.touches[0], e.touches[1]];
        var k1 = limiteaza(atingeri.k0 * (distanta(t) / atingeri.d0), vedere.min, vedere.max);
        var m = mijloc(t);
        var s = obtineScara();
        vedere.k = k1;
        /* punctul prins între degete rămâne sub ele, chiar dacă degetele se mută */
        vedere.x = atingeri.p.x - (atingeri.p.x - atingeri.x0) * (k1 / atingeri.k0) + (m.x - atingeri.m.x) / s;
        vedere.y = atingeri.p.y - (atingeri.p.y - atingeri.y0) * (k1 / atingeri.k0) + (m.y - atingeri.m.y) / s;
        aplicaTransformare();
      } else if (pornire && e.touches.length === 1) {
        var dx = e.touches[0].clientX - pornire.x, dy = e.touches[0].clientY - pornire.y;
        /* prag de „tap-slop": degetul se mișcă mereu câțiva pixeli la o atingere */
        if (Math.abs(dx) + Math.abs(dy) > 11) aMiscat = true;
        if (!aMiscat) return;
        e.preventDefault();
        var sc = obtineScara();
        vedere.x = pornire.vx + dx / sc;
        vedere.y = pornire.vy + dy / sc;
        aplicaTransformare();
      }
    }, { passive: false });

    function incheie() {
      atingeri = null; pornire = null;
      var strat = $('#strat-harta');
      if (strat) strat.classList.remove('trage');
      aplicaTransformare();
    }
    invelis.addEventListener('touchend', incheie);
    invelis.addEventListener('touchcancel', incheie);

    /* O atingere care a fost de fapt o deplasare nu trebuie să selecteze un județ. */
    invelis.addEventListener('click', function (e) {
      if (aMiscat) { e.stopPropagation(); e.preventDefault(); aMiscat = false; }
    }, true);

    $('#zoom-plus').addEventListener('click', function () { mareste(1.6); });
    $('#zoom-minus').addEventListener('click', function () { mareste(1 / 1.6); });
    $('#zoom-reset').addEventListener('click', function () {
      reseteazaVederea();
      notifica('info', 'Hartă resetată', '');
    });
  }

  /* Câți pixeli de ecran are o unitate de hartă, la mărirea curentă. */
  function obtineScara() {
    var r = $('#harta').getBoundingClientRect();
    return Math.min(r.width / LAT_HARTA, r.height / INALT_HARTA) * vedere.k;
  }

  /* ─── 5c. Insigna de selecție (mobil) ────────────────────── */

  function aratInsigna(cod) {
    var j = DUPA_COD[cod];
    if (!j) return;
    var n = Stocare.numar(cod);
    var ins = $('#insigna-selectie');
    $('#insigna-stema').textContent = j.cod;
    $('#insigna-nume').textContent = numeComplet(j);
    /* fără prefixul „Reședință:" — pe 375 px fiecare caracter contează */
    $('#insigna-detaliu').textContent =
      (j.cod === 'B' ? 'Capitala României' : j.resedinta) +
      ' · ' + n + ' ' + pluralContacte(n);
    ins.classList.remove('iese');
    ins.hidden = false;
    document.body.classList.add('cu-insigna');
  }

  function ascundeInsigna() {
    var ins = $('#insigna-selectie');
    if (ins.hidden) return;
    stare.judetAles = null;
    evidentiazaPeHarta(null);
    ins.classList.add('iese');
    document.body.classList.remove('cu-insigna');
    setTimeout(function () {
      if (ins.classList.contains('iese')) { ins.hidden = true; ins.classList.remove('iese'); }
    }, 200);
  }

  function aratTooltip(g, cod) {
    var j = DUPA_COD[cod];
    if (!j) return;
    var tt = $('#tooltip');
    var rama = $('.rama-harta');
    var cutie = g.getBoundingClientRect();
    var ref = rama.getBoundingClientRect();
    var n = Stocare.numar(cod);

    $('.tt-nume', tt).textContent = numeComplet(j);
    $('.tt-detaliu', tt).textContent = (j.cod === 'B' ? 'Capitala României' : j.resedinta) +
      ' · ' + n + ' ' + pluralContacte(n);

    var x = cutie.left - ref.left + cutie.width / 2;
    var y = cutie.top - ref.top;
    tt.style.left = Math.max(70, Math.min(ref.width - 70, x)) + 'px';
    tt.style.top = y + 'px';
    tt.classList.add('vizibil');
    tt.setAttribute('aria-hidden', 'false');
  }

  function ascundeTooltip() {
    var tt = $('#tooltip');
    tt.classList.remove('vizibil');
    tt.setAttribute('aria-hidden', 'true');
  }

  function actualizeazaStatistici() {
    var total = 0, active = 0;
    JUDETE.forEach(function (j) {
      var n = Stocare.numar(j.cod);
      total += n;
      if (n) active++;
    });
    $('#stat-judete').textContent = JUDETE.length;
    numaraPanaLa($('#stat-contacte'), total);
    numaraPanaLa($('#stat-acoperire'), active);
  }

  /* Mică animație de numărare pentru cifrele din antet. */
  function numaraPanaLa(el, tinta) {
    var start = parseInt(el.textContent, 10) || 0;
    if (start === tinta) { el.textContent = tinta; return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = tinta; return; }
    var t0 = performance.now(), durata = 650;
    (function pas(t) {
      var p = Math.min(1, (t - t0) / durata);
      var usor = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(start + (tinta - start) * usor);
      if (p < 1) requestAnimationFrame(pas);
    })(t0);
  }

  /* ─── 6. Căutare județe (combobox) ───────────────────────── */

  function potrivesteJudete(text) {
    var q = normalizeaza(text).trim();
    if (!q) return JUDETE.slice(0, 8);
    var exacte = [], incep = [], contin = [];
    JUDETE.forEach(function (j) {
      var n = normalizeaza(j.nume), r = normalizeaza(j.resedinta), c = normalizeaza(j.cod);
      if (c === q || n === q) exacte.push(j);
      else if (n.indexOf(q) === 0 || c.indexOf(q) === 0) incep.push(j);
      else if (n.indexOf(q) > -1 || r.indexOf(q) > -1) contin.push(j);
    });
    return exacte.concat(incep, contin).slice(0, 9);
  }

  function randeazaSugestii(lista) {
    var ul = $('#lista-sugestii');
    stare.sugestii = lista;
    stare.sugestieActiva = lista.length ? 0 : -1;

    if (!lista.length) {
      ul.innerHTML = '<li class="sug-gol" role="presentation">Niciun județ găsit</li>';
    } else {
      ul.innerHTML = lista.map(function (j, i) {
        var n = Stocare.numar(j.cod);
        return '<li role="option" id="sug-' + j.cod + '" data-cod="' + j.cod + '" aria-selected="' + (i === 0) + '">' +
                 '<span class="sug-cod">' + esc(j.cod) + '</span>' +
                 '<span class="sug-nume">' + esc(j.nume) + '</span>' +
                 '<span class="sug-meta">' + esc(j.resedinta) + ' · ' + n + ' ' + pluralContacte(n) + '</span>' +
               '</li>';
      }).join('');
    }
    ul.hidden = false;
    $('.cautare-judet .camp-cautare').setAttribute('aria-expanded', 'true');
    evidentiazaPeHarta(lista.length ? lista[0].cod : null);
  }

  function inchideSugestii() {
    $('#lista-sugestii').hidden = true;
    $('.cautare-judet .camp-cautare').setAttribute('aria-expanded', 'false');
    stare.sugestieActiva = -1;
  }

  function mutaSugestia(pas) {
    if (!stare.sugestii.length) return;
    stare.sugestieActiva = (stare.sugestieActiva + pas + stare.sugestii.length) % stare.sugestii.length;
    $$('#lista-sugestii li[role="option"]').forEach(function (li, i) {
      var activ = i === stare.sugestieActiva;
      li.setAttribute('aria-selected', activ);
      if (activ) {
        li.scrollIntoView({ block: 'nearest' });
        evidentiazaPeHarta(li.getAttribute('data-cod'));
      }
    });
  }

  function umpleSelectorNativ() {
    var sel = $('#select-judet');
    if (!sel) return;
    sel.innerHTML = '<option value="">Alege un județ…</option>' +
      JUDETE.map(function (j) {
        var n = Stocare.numar(j.cod);
        return '<option value="' + j.cod + '">' + esc(j.nume) +
               (n ? ' (' + n + ')' : '') + '</option>';
      }).join('');
  }

  function evidentiazaPeHarta(cod) {
    $$('.judet').forEach(function (g) {
      g.classList.toggle('evidentiat', g.getAttribute('data-cod') === cod);
    });
  }

  /* ─── 7. Rutare ──────────────────────────────────────────── */

  function mergiLaJudet(cod) {
    if (!DUPA_COD[cod]) return;
    stare.judetAles = null;
    ascundeInsigna();
    location.hash = '#/judet/' + cod;
  }

  function citesteRuta() {
    var h = location.hash.replace(/^#\/?/, '');
    var m = h.match(/^judet\/([A-Za-z]{1,2})$/);
    if (m) {
      var cod = m[1].toUpperCase();
      if (DUPA_COD[cod]) return { pagina: 'judet', cod: cod };
    }
    return { pagina: 'harta' };
  }

  function aplicaRuta() {
    var ruta = citesteRuta();
    inchideSertar(true);
    if (ruta.pagina === 'judet') {
      stare.judet = ruta.cod;
      arataPagina('judet');
      randeazaJudet();
    } else {
      stare.judet = null;
      stare.judetAles = null;
      arataPagina('harta');
      reseteazaVederea();
      construiesteHarta();
      umpleSelectorNativ();
      actualizeazaStatistici();
      ascundeInsigna();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function arataPagina(nume) {
    $('#pagina-harta').setAttribute('data-activa', nume === 'harta');
    $('#pagina-judet').setAttribute('data-activa', nume === 'judet');
    var j = stare.judet ? DUPA_COD[stare.judet] : null;
    document.title = j ? numeComplet(j) + ' · Portal Județean de Contacte'
                       : 'Portal Județean de Contacte';
  }

  /* ─── 8. Pagina de județ ─────────────────────────────────── */

  function persoaneleJudetului() {
    return Stocare.citeste(stare.judet).sort(function (a, b) {
      var x = (a.nume + a.prenume).toLowerCase(), y = (b.nume + b.prenume).toLowerCase();
      return x.localeCompare(y, 'ro');
    });
  }

  function persoaneFiltrate() {
    var q = normalizeaza(stare.filtru).trim();
    var lista = persoaneleJudetului();
    if (!q) return lista;
    return lista.filter(function (p) {
      var fanion = normalizeaza(
        p.nume + ' ' + p.prenume + ' ' + p.prenume + ' ' + p.nume + ' ' +
        p.email + ' ' + p.telefon + ' ' + (p.note || '')
      );
      return fanion.indexOf(q) > -1;
    });
  }

  function randeazaJudet() {
    var j = DUPA_COD[stare.judet];
    if (!j) return;
    var total = Stocare.numar(j.cod);

    $('#nume-judet').textContent = numeComplet(j);
    $('#stema-judet').textContent = j.cod;
    $('#resedinta-judet').textContent = j.cod === 'B' ? 'Capitala României' : 'Reședință: ' + j.resedinta;
    $('#regiune-judet').textContent = j.regiune;
    $('#numar-contacte').textContent = total;
    $('#eticheta-contacte').textContent = pluralContacte(total) + ' înregistrate';

    schimbaTab(stare.tab, true);
    randeazaLista();
  }

  function randeazaLista() {
    var gazda = $('#grila-persoane');
    var goala = $('#stare-goala');
    var lista = persoaneFiltrate();
    var totalJudet = Stocare.numar(stare.judet);

    $('#sterge-filtru').hidden = !stare.filtru;

    if (!lista.length) {
      gazda.innerHTML = '';
      gazda.hidden = true;
      goala.hidden = false;
      if (stare.filtru) {
        $('#gol-titlu').textContent = 'Niciun rezultat';
        $('#gol-text').textContent = 'Nicio persoană nu corespunde căutării „' + stare.filtru + '".';
        $('#btn-gol-adauga').innerHTML = 'Golește căutarea';
        $('#btn-gol-adauga').dataset.actiune = 'goleste';
      } else {
        $('#gol-titlu').textContent = 'Niciun contact înregistrat';
        $('#gol-text').textContent = numeComplet(DUPA_COD[stare.judet]) +
          ' nu are încă persoane în registru. Adaugă prima persoană pentru a începe.';
        $('#btn-gol-adauga').innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13"/></svg> Adaugă prima persoană';
        $('#btn-gol-adauga').dataset.actiune = 'adauga';
      }
      return;
    }

    goala.hidden = true;
    gazda.hidden = false;
    gazda.className = 'grila-persoane' + (stare.vizualizare === 'tabel' ? ' tabel' : '');
    gazda.innerHTML = stare.vizualizare === 'tabel' ? htmlTabel(lista) : htmlCarduri(lista);

    if (stare.filtru && lista.length !== totalJudet) {
      // nimic de afișat suplimentar — contorul din antet rămâne totalul județului
    }
  }

  function htmlTelefon(p, clasaExtra) {
    return '<div class="linie-telefon ' + (clasaExtra || '') + '" data-id="' + esc(p.id) + '">' +
             '<svg class="ic-tel" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16.5v2.8a1.9 1.9 0 0 1-2.1 1.9 18.8 18.8 0 0 1-8.2-2.9 18.5 18.5 0 0 1-5.7-5.7A18.8 18.8 0 0 1 2.1 4.4 1.9 1.9 0 0 1 4 2.3h2.8a1.9 1.9 0 0 1 1.9 1.6c.1 1 .35 1.9.7 2.8a1.9 1.9 0 0 1-.43 2L7.8 9.7a15 15 0 0 0 5.7 5.7l1-1.2a1.9 1.9 0 0 1 2-.43c.9.35 1.84.6 2.8.7a1.9 1.9 0 0 1 1.6 1.9Z"/></svg>' +
             '<span class="numar ascuns" data-real="' + esc(formateazaTelefon(p.telefon)) + '" role="button" tabindex="0" ' +
                   'aria-label="Afișează numărul de telefon">' + esc(telefonMascat(p.telefon)) + '</span>' +
             '<button class="ochi" type="button" aria-label="Afișează / ascunde numărul" title="Afișează numărul">' +
               '<svg class="ic-deschis" viewBox="0 0 24 24"><path d="M2 12s3.8-6.8 10-6.8S22 12 22 12s-3.8 6.8-10 6.8S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>' +
               '<svg class="ic-inchis" viewBox="0 0 24 24"><path d="M9.9 5.4A9.7 9.7 0 0 1 12 5.2c6.2 0 10 6.8 10 6.8a17.6 17.6 0 0 1-3.2 4M6.2 7.9A17.7 17.7 0 0 0 2 12s3.8 6.8 10 6.8a9.9 9.9 0 0 0 4-.8M3 3l18 18"/></svg>' +
             '</button>' +
           '</div>';
  }

  function htmlCarduri(lista) {
    return lista.map(function (p, i) {
      return '<article class="card-persoana" data-id="' + esc(p.id) + '" style="--intarziere:' + Math.min(i * 35, 420) + 'ms">' +
               '<div class="card-sus" data-actiune="detalii" role="button" tabindex="0" ' +
                    'aria-label="Vezi detalii pentru ' + esc(p.prenume + ' ' + p.nume) + '">' +
                 avatarHtml(p, 'avatar') +
                 '<div class="card-identitate">' +
                   '<div class="card-nume">' + esc(p.prenume + ' ' + p.nume) + '</div>' +
                   '<div class="card-email">' + esc(p.email) + '</div>' +
                 '</div>' +
               '</div>' +
               htmlTelefon(p) +
               '<div class="card-jos">' +
                 '<button class="btn btn-editeaza" type="button" data-actiune="editeaza">' +
                   '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7.5 18.5 3 20l1.5-4.5Z"/></svg>Editează</button>' +
                 '<button class="btn btn-sterge" type="button" data-actiune="sterge">' +
                   '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6h17M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6m2.5 0v13.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V6"/></svg>Șterge</button>' +
               '</div>' +
             '</article>';
    }).join('');
  }

  function htmlTabel(lista) {
    return '<table class="tabel-persoane">' +
             '<thead><tr>' +
               '<th>Persoană</th><th>Email</th><th>Telefon</th><th>Adăugat</th><th></th>' +
             '</tr></thead><tbody>' +
             lista.map(function (p) {
               return '<tr data-id="' + esc(p.id) + '">' +
                 '<td><div class="celula-nume" data-actiune="detalii" role="button" tabindex="0">' +
                   avatarHtml(p, 'avatar') +
                   '<span class="card-nume">' + esc(p.prenume + ' ' + p.nume) + '</span></div></td>' +
                 '<td><a href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a></td>' +
                 '<td>' + htmlTelefon(p) + '</td>' +
                 '<td><span class="card-email">' + esc(formateazaData(p.creatLa).split(',')[0]) + '</span></td>' +
                 '<td><div class="tabel-actiuni">' +
                   '<button class="act-edit" type="button" data-actiune="editeaza" aria-label="Editează">' +
                     '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7.5 18.5 3 20l1.5-4.5Z"/></svg></button>' +
                   '<button class="act-sterge" type="button" data-actiune="sterge" aria-label="Șterge">' +
                     '<svg viewBox="0 0 24 24"><path d="M3.5 6h17M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6m2.5 0v13.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V6"/></svg></button>' +
                 '</div></td>' +
               '</tr>';
             }).join('') +
           '</tbody></table>';
  }

  /* Dezvăluirea numărului, cu re-mascare automată după 12 secunde. */
  var cronometreTelefon = {};
  function comutaTelefon(linie) {
    var span = $('.numar', linie);
    var id = linie.getAttribute('data-id');
    var deschis = linie.classList.toggle('deschis');

    clearTimeout(cronometreTelefon[id]);
    if (deschis) {
      span.textContent = span.getAttribute('data-real');
      span.classList.remove('ascuns');
      span.classList.add('dezvaluit');
      span.setAttribute('aria-label', 'Ascunde numărul de telefon');
      cronometreTelefon[id] = setTimeout(function () {
        if (document.body.contains(linie) && linie.classList.contains('deschis')) comutaTelefon(linie);
      }, 12000);
    } else {
      var p = gasestePersoana(id);
      span.textContent = p ? telefonMascat(p.telefon) : '•••• ••• •••';
      span.classList.add('ascuns');
      span.classList.remove('dezvaluit');
      span.setAttribute('aria-label', 'Afișează numărul de telefon');
    }
  }

  function gasestePersoana(id) {
    var lista = Stocare.citeste(stare.judet);
    for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
    return null;
  }

  /* ─── 9. File (tab-uri) ──────────────────────────────────── */

  function schimbaTab(nume, fortat) {
    if (stare.tab === nume && !fortat) { pozitioneazaIndicator(); return; }
    stare.tab = nume;
    var eLista = nume === 'lista';

    $('#fila-lista').setAttribute('aria-selected', eLista);
    $('#fila-adauga').setAttribute('aria-selected', !eLista);
    $('#tab-lista').hidden = !eLista;
    $('#tab-adauga').hidden = eLista;

    if (!eLista) {
      /* Valorile tastate se păstrează, dar erorile vechi nu mai au sens la reintrare. */
      CAMPURI.forEach(function (c) { seteazaEroare(c, ''); });
      actualizeazaPreviz();
      $('#tab-adauga').style.animation = 'none';
      void $('#tab-adauga').offsetWidth;
      $('#tab-adauga').style.animation = '';
    }
    pozitioneazaIndicator();
  }

  function pozitioneazaIndicator() {
    var activ = $('.fila[aria-selected="true"]');
    var ind = $('#fila-indicator');
    if (!activ || !ind || !$('#pagina-judet').getAttribute('data-activa')) return;
    ind.style.width = activ.offsetWidth + 'px';
    ind.style.transform = 'translateX(' + (activ.offsetLeft - 5) + 'px)';
  }

  /* ─── 10. Sertarul de detalii ────────────────────────────── */

  var ultimulFocus = null;

  function deschideSertar(id) {
    var p = gasestePersoana(id);
    if (!p) return;
    var j = DUPA_COD[p.judet] || DUPA_COD[stare.judet];

    ultimulFocus = document.activeElement;
    $('#sertar-avatar').outerHTML = avatarHtml(p, 'sertar-avatar').replace('class="sertar-avatar"', 'class="sertar-avatar" id="sertar-avatar"');
    if (!p.poza) $('#sertar-avatar').style.background = culoareAvatar(p.prenume + ' ' + p.nume);

    $('#sertar-nume').textContent = p.prenume + ' ' + p.nume;
    $('#sertar-judet').textContent = numeComplet(j) +
      (j ? ' · ' + (j.cod === 'B' ? 'Capitala României' : j.resedinta) : '');
    $('#d-nume').textContent = p.nume;
    $('#d-prenume').textContent = p.prenume;
    $('#d-telefon').textContent = formateazaTelefon(p.telefon);
    $('#d-email').textContent = p.email;
    $('#d-email').href = 'mailto:' + p.email;
    $('#d-judet').textContent = j ? j.nume + ' (' + j.cod + ')' : '—';
    $('#d-data').textContent = formateazaData(p.creatLa);
    $('#d-note').textContent = p.note ? p.note : '—';

    $('#sertar').dataset.id = id;
    $('#voal').hidden = false;
    $('#sertar').hidden = false;
    setTimeout(function () { $('#sertar-inchide').focus(); }, 60);
    document.body.style.overflow = 'hidden';
  }

  function inchideSertar(instant) {
    var sertar = $('#sertar'), voal = $('#voal');
    if (sertar.hidden) return;
    document.body.style.overflow = '';
    if (instant) { sertar.hidden = true; voal.hidden = true; return; }
    sertar.style.transform = '';
    voal.style.opacity = '';
    sertar.classList.add('iese');
    voal.classList.add('iese');
    setTimeout(function () {
      sertar.hidden = true; voal.hidden = true;
      sertar.classList.remove('iese'); voal.classList.remove('iese');
      if (ultimulFocus && document.body.contains(ultimulFocus)) ultimulFocus.focus();
    }, 250);
  }

  /* Pe mobil sertarul e o foaie care urcă de jos; se închide trăgând-o în jos. */
  function conecteazaTragereSertar() {
    var sertar = $('#sertar');
    var zone = [$('#sertar-maner'), $('#sertar-erou') || $('.sertar-erou')];
    var y0 = 0, t0 = 0, dy = 0, activ = false;

    function porneste(e) {
      if (!esteFoaie()) return;
      activ = true; dy = 0;
      y0 = e.touches[0].clientY;
      t0 = Date.now();
      sertar.classList.add('trage');
    }
    function misca(e) {
      if (!activ) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      if (dy > 0) e.preventDefault();
      sertar.style.transform = 'translateY(' + dy + 'px)';
      $('#voal').style.opacity = String(Math.max(0, 1 - dy / 420));
    }
    function opreste() {
      if (!activ) return;
      activ = false;
      sertar.classList.remove('trage');
      var viteza = dy / Math.max(1, Date.now() - t0);   // px/ms
      sertar.style.transform = '';
      $('#voal').style.opacity = '';
      if (dy > 120 || viteza > 0.55) inchideSertar();
    }
    function esteFoaie() { return window.matchMedia('(max-width: 760px)').matches; }

    zone.forEach(function (z) {
      if (!z) return;
      z.addEventListener('touchstart', porneste, { passive: true });
      z.addEventListener('touchmove', misca, { passive: false });
      z.addEventListener('touchend', opreste);
      z.addEventListener('touchcancel', opreste);
    });
  }

  /* ─── 11. Formular ───────────────────────────────────────── */

  var CAMPURI = ['nume', 'prenume', 'telefon', 'email', 'pozaUrl', 'note'];

  function inputCamp(nume) { return $('#in-' + nume.toLowerCase().replace('pozaurl', 'poza-url')); }

  function seteazaEroare(camp, mesaj) {
    var input = inputCamp(camp);
    if (!input) return;
    var grup = input.closest('.camp');
    var eroare = $('.eroare[data-pentru="' + camp + '"]');
    grup.classList.toggle('invalid', !!mesaj);
    if (eroare) eroare.textContent = mesaj || '';
    input.setAttribute('aria-invalid', mesaj ? 'true' : 'false');
  }

  function validAdresa(email) {
    return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(String(email).trim());
  }
  function validTelefon(tel) {
    var c = String(tel).replace(/[\s.\-()]/g, '').replace(/^(\+?40)/, '0');
    return /^0(7\d{8}|[23]\d{8})$/.test(c);
  }

  function valideazaFormular(silentios) {
    var valori = citesteFormular();
    var erori = {};

    if (!valori.nume) erori.nume = 'Numele este obligatoriu.';
    else if (valori.nume.length < 2) erori.nume = 'Introdu cel puțin 2 caractere.';

    if (!valori.prenume) erori.prenume = 'Prenumele este obligatoriu.';
    else if (valori.prenume.length < 2) erori.prenume = 'Introdu cel puțin 2 caractere.';

    if (!valori.telefon) erori.telefon = 'Numărul de telefon este obligatoriu.';
    else if (!validTelefon(valori.telefon)) erori.telefon = 'Format invalid. Ex.: 0721 234 567.';

    if (!valori.email) erori.email = 'Adresa de email este obligatorie.';
    else if (!validAdresa(valori.email)) erori.email = 'Adresă de email invalidă.';

    if (valori.pozaUrl && !/^(https?:\/\/|data:image\/)/i.test(valori.pozaUrl))
      erori.pozaUrl = 'Folosește o adresă care începe cu http:// sau https://.';

    /* Telefon duplicat în același județ. */
    if (!erori.telefon) {
      var normalizat = telefonApelabil(valori.telefon).replace(/^(\+?40)/, '0');
      var duplicat = Stocare.citeste(stare.judet).filter(function (p) {
        return p.id !== stare.editareId &&
               telefonApelabil(p.telefon).replace(/^(\+?40)/, '0') === normalizat;
      })[0];
      if (duplicat) erori.telefon = 'Există deja un contact cu acest număr: ' + duplicat.prenume + ' ' + duplicat.nume + '.';
    }

    if (!silentios) CAMPURI.forEach(function (c) { seteazaEroare(c, erori[c]); });
    return { valid: !Object.keys(erori).length, valori: valori, erori: erori };
  }

  function citesteFormular() {
    return {
      nume: $('#in-nume').value.trim(),
      prenume: $('#in-prenume').value.trim(),
      telefon: $('#in-telefon').value.trim(),
      email: $('#in-email').value.trim(),
      pozaUrl: $('#in-poza-url').value.trim(),
      note: $('#in-note').value.trim()
    };
  }

  function reseteazaFormular() {
    $('#formular').reset();
    stare.editareId = null;
    stare.pozaCurenta = '';
    CAMPURI.forEach(function (c) { seteazaEroare(c, ''); });
    actualizeazaPreviz();
    $('#formular-titlu').textContent = 'Adaugă o persoană nouă';
    $('#formular-subtitlu').innerHTML =
      'Completează datele de contact. Câmpurile marcate cu <span class="obligatoriu">*</span> sunt obligatorii.';
    $('#text-salveaza').textContent = 'Salvează Persoana';
  }

  function incarcaInFormular(id) {
    var p = gasestePersoana(id);
    if (!p) return;
    stare.editareId = id;
    $('#in-nume').value = p.nume;
    $('#in-prenume').value = p.prenume;
    $('#in-telefon').value = formateazaTelefon(p.telefon);
    $('#in-email').value = p.email;
    $('#in-note').value = p.note || '';
    $('#in-poza-url').value = (p.poza && p.poza.indexOf('data:') !== 0) ? p.poza : '';
    stare.pozaCurenta = p.poza || '';
    CAMPURI.forEach(function (c) { seteazaEroare(c, ''); });
    actualizeazaPreviz();
    $('#formular-titlu').textContent = 'Editează persoana';
    $('#formular-subtitlu').textContent = 'Modifici datele pentru ' + p.prenume + ' ' + p.nume + '.';
    $('#text-salveaza').textContent = 'Salvează modificările';
    schimbaTab('adauga');
    setTimeout(function () { $('#in-nume').focus(); }, 120);
  }

  function pozaEfectiva() {
    var url = $('#in-poza-url').value.trim();
    if (url) return url;
    return stare.pozaCurenta || '';
  }

  function actualizeazaPreviz() {
    var previz = $('#previzualizare-poza');
    var sursa = pozaEfectiva();
    var nume = ($('#in-prenume').value.trim() + ' ' + $('#in-nume').value.trim()).trim();
    var ini = initiale({ prenume: $('#in-prenume').value.trim(), nume: $('#in-nume').value.trim() });

    $('#sterge-poza').hidden = !sursa;

    if (sursa) {
      previz.classList.add('are-imagine');
      previz.style.background = '';
      previz.innerHTML = '<img src="' + esc(sursa) + '" alt="Previzualizare poză de profil">';
      $('img', previz).addEventListener('error', function () {
        previz.classList.remove('are-imagine');
        previz.style.background = '';
        previz.innerHTML = '<span class="semn-gol"><svg viewBox="0 0 24 24"><path d="M21 15.5 16.5 11 6 21.5"/><path d="M3 17V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><circle cx="8.8" cy="8.8" r="1.8"/></svg></span>';
        seteazaEroare('pozaUrl', 'Imaginea nu a putut fi încărcată de la această adresă.');
      });
      return;
    }

    previz.classList.remove('are-imagine');
    if (ini && ini !== '?') {
      previz.style.background = culoareAvatar(nume);
      previz.style.color = '#fff';
      previz.textContent = ini;
    } else {
      previz.style.background = '';
      previz.style.color = '';
      previz.innerHTML = '<span class="semn-gol"><svg viewBox="0 0 24 24"><path d="M16 20v-1.8a3.6 3.6 0 0 0-3.6-3.6H6.6A3.6 3.6 0 0 0 3 18.2V20"/><circle cx="9.6" cy="7.4" r="3.6"/><path d="M19 7.5v5M21.5 10h-5"/></svg></span>';
    }
  }

  function salveazaPersoana(e) {
    e.preventDefault();
    var rez = valideazaFormular();
    if (!rez.valid) {
      var primul = CAMPURI.filter(function (c) { return rez.erori[c]; })[0];
      if (primul) inputCamp(primul).focus();
      notifica('eroare', 'Formularul conține erori', 'Verifică câmpurile evidențiate.');
      return;
    }

    var lista = Stocare.citeste(stare.judet);
    var v = rez.valori;
    var eEditare = !!stare.editareId;

    if (eEditare) {
      lista = lista.map(function (p) {
        if (p.id !== stare.editareId) return p;
        return {
          id: p.id, nume: v.nume, prenume: v.prenume,
          telefon: formateazaTelefon(v.telefon), email: v.email, note: v.note,
          poza: pozaEfectiva(), judet: stare.judet,
          creatLa: p.creatLa, modificatLa: new Date().toISOString()
        };
      });
    } else {
      lista.push({
        id: idNou(), nume: v.nume, prenume: v.prenume,
        telefon: formateazaTelefon(v.telefon), email: v.email, note: v.note,
        poza: pozaEfectiva(), judet: stare.judet, creatLa: new Date().toISOString()
      });
    }

    if (!Stocare.scrie(stare.judet, lista)) return;

    var etichetaNume = v.prenume + ' ' + v.nume;
    reseteazaFormular();
    randeazaJudet();
    schimbaTab('lista');
    notifica('succes',
      eEditare ? 'Modificări salvate' : 'Persoană adăugată',
      etichetaNume + ' · ' + numeComplet(DUPA_COD[stare.judet]));
  }

  /* ─── 12. Ștergere ───────────────────────────────────────── */

  var deSters = null;

  function cereConfirmareStergere(id) {
    var p = gasestePersoana(id);
    if (!p) return;
    deSters = id;
    $('#confirm-titlu').textContent = 'Ștergi contactul ' + p.prenume + ' ' + p.nume + '?';
    $('#confirm-text').textContent = 'Persoana va fi eliminată definitiv din registrul pentru ' +
      numeComplet(DUPA_COD[stare.judet]) + '. Acțiunea nu poate fi anulată.';
    deschideModal('#modal-confirmare');
    setTimeout(function () { $('#confirm-nu').focus(); }, 60);
  }

  function stergeConfirmat() {
    var id = deSters;
    deSters = null;
    inchideModal('#modal-confirmare');
    var p = gasestePersoana(id);
    if (!p) return;

    var card = $('[data-id="' + id + '"]');
    var finalizeaza = function () {
      var lista = Stocare.citeste(stare.judet).filter(function (x) { return x.id !== id; });
      Stocare.scrie(stare.judet, lista);
      inchideSertar(true);
      randeazaJudet();
      notifica('succes', 'Contact șters', p.prenume + ' ' + p.nume + ' a fost eliminat din registru.');
    };

    if (card && card.classList.contains('card-persoana')) {
      card.classList.add('iese');
      setTimeout(finalizeaza, 260);
    } else {
      finalizeaza();
    }
  }

  /* ─── 13. Modale ─────────────────────────────────────────── */

  function deschideModal(sel) {
    $(sel).hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function inchideModal(sel) {
    var m = $(sel);
    if (m.hidden) return;
    m.classList.add('iese');
    setTimeout(function () { m.hidden = true; m.classList.remove('iese'); }, 180);
    if ($('#sertar').hidden) document.body.style.overflow = '';
  }

  /* ─── 14. Export / Import / Reset ────────────────────────── */

  function randeazaRezumatDate() {
    var tot = Stocare.toate();
    var coduri = Object.keys(tot).sort();
    var gazda = $('#date-rezumat');
    if (!coduri.length) {
      gazda.innerHTML = '<span class="sug-gol" style="padding:0">Niciun județ nu are contacte salvate.</span>';
      return;
    }
    gazda.innerHTML = coduri.map(function (c) {
      return '<span class="chip-judet">' + esc(DUPA_COD[c] ? DUPA_COD[c].nume : c) + ' <b>' + tot[c].length + '</b></span>';
    }).join('');
  }

  function exportaDate() {
    var pachet = {
      aplicatie: 'Portal Județean de Contacte',
      versiune: VERSIUNE,
      exportatLa: new Date().toISOString(),
      judete: Stocare.toate()
    };
    var blob = new Blob([JSON.stringify(pachet, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var azi = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = 'contacte-judete-' + azi + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);

    var n = Object.keys(pachet.judete).reduce(function (s, c) { return s + pachet.judete[c].length; }, 0);
    notifica('succes', 'Export finalizat', n + ' ' + pluralContacte(n) + ' salvate în fișier JSON.');
  }

  function importaDate(fisier) {
    var cititor = new FileReader();
    cititor.onload = function () {
      try {
        var obj = JSON.parse(cititor.result);
        var judete = obj && (obj.judete || obj);
        if (!judete || typeof judete !== 'object') throw new Error('structură');

        var coduri = Object.keys(judete).filter(function (c) { return DUPA_COD[c] && Array.isArray(judete[c]); });
        if (!coduri.length) throw new Error('gol');

        Stocare.goleste();
        var n = 0;
        coduri.forEach(function (c) {
          var lista = judete[c].filter(function (p) { return p && p.nume && p.prenume; }).map(function (p) {
            return {
              id: p.id || idNou(),
              nume: String(p.nume), prenume: String(p.prenume),
              telefon: String(p.telefon || ''), email: String(p.email || ''),
              note: String(p.note || ''), poza: String(p.poza || ''),
              judet: c, creatLa: p.creatLa || new Date().toISOString()
            };
          });
          Stocare.scrie(c, lista);
          n += lista.length;
        });

        inchideModal('#modal-date');
        location.hash = '#/';
        aplicaRuta();
        notifica('succes', 'Import reușit', n + ' ' + pluralContacte(n) + ' în ' + coduri.length + ' județe.');
      } catch (err) {
        notifica('eroare', 'Fișier invalid', 'Alege un fișier JSON exportat din această aplicație.');
      }
    };
    cititor.onerror = function () { notifica('eroare', 'Nu am putut citi fișierul', ''); };
    cititor.readAsText(fisier);
  }

  function reseteazaDate() {
    var n = Stocare.incarcaDemo();
    inchideModal('#modal-date');
    location.hash = '#/';
    aplicaRuta();
    notifica('info', 'Date demo restaurate', n + ' ' + pluralContacte(n) + ' reîncărcate.');
  }

  /* ─── 15. Temă ───────────────────────────────────────────── */

  function aplicaTema(tema) {
    document.documentElement.setAttribute('data-tema', tema);
    try { localStorage.setItem(CHEIE_TEMA, tema); } catch (e) {}
  }

  function initTema() {
    var salvata = null;
    try { salvata = localStorage.getItem(CHEIE_TEMA); } catch (e) {}
    if (!salvata) salvata = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-tema', salvata);
  }

  /* ─── 16. Evenimente ─────────────────────────────────────── */

  function delegheaza(radacina, selector, eveniment, fn) {
    radacina.addEventListener(eveniment, function (e) {
      var tinta = e.target.closest ? e.target.closest(selector) : null;
      if (tinta && radacina.contains(tinta)) fn(e, tinta);
    });
  }

  function conecteaza() {

    /* — Navigare — */
    window.addEventListener('hashchange', aplicaRuta);
    $('#btn-inapoi').addEventListener('click', function () { location.hash = '#/'; });

    /* — Căutare județ — */
    var camp = $('#cauta-judet');
    camp.addEventListener('input', function () { randeazaSugestii(potrivesteJudete(camp.value)); });
    camp.addEventListener('focus', function () { randeazaSugestii(potrivesteJudete(camp.value)); });
    camp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); mutaSugestia(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mutaSugestia(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var ales = stare.sugestii[stare.sugestieActiva];
        if (ales) { camp.value = ''; inchideSugestii(); evidentiazaPeHarta(null); mergiLaJudet(ales.cod); }
      } else if (e.key === 'Escape') { camp.value = ''; inchideSugestii(); evidentiazaPeHarta(null); camp.blur(); }
    });
    delegheaza($('#lista-sugestii'), 'li[data-cod]', 'click', function (e, li) {
      camp.value = ''; inchideSugestii(); evidentiazaPeHarta(null);
      mergiLaJudet(li.getAttribute('data-cod'));
    });
    delegheaza($('#lista-sugestii'), 'li[data-cod]', 'mouseenter', function (e, li) {
      evidentiazaPeHarta(li.getAttribute('data-cod'));
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.cautare-judet')) {
        inchideSugestii();
        if (!stare.judetAles) evidentiazaPeHarta(null);
      }
      if (stare.judetAles && !e.target.closest('.judet') && !e.target.closest('.insigna-selectie')) {
        ascundeInsigna();
      }
    });

    /* — Hartă: gesturi, insignă, selector nativ — */
    conecteazaGesturiHarta();
    $('#insigna-deschide').addEventListener('click', function () {
      if (stare.judetAles) mergiLaJudet(stare.judetAles);
    });
    $('#insigna-inchide').addEventListener('click', ascundeInsigna);
    $('#select-judet').addEventListener('change', function () {
      var cod = this.value;
      this.value = '';
      if (cod) mergiLaJudet(cod);
    });

    /* — File — */
    $('#fila-lista').addEventListener('click', function () { schimbaTab('lista'); });
    $('#fila-adauga').addEventListener('click', function () {
      if (stare.editareId) reseteazaFormular();
      schimbaTab('adauga');
      setTimeout(function () { $('#in-nume').focus(); }, 140);
    });
    $('#btn-adauga-rapid').addEventListener('click', function () {
      reseteazaFormular(); schimbaTab('adauga');
      setTimeout(function () { $('#in-nume').focus(); }, 140);
    });
    $('#btn-gol-adauga').addEventListener('click', function () {
      if (this.dataset.actiune === 'goleste') {
        $('#filtru-persoane').value = ''; stare.filtru = ''; randeazaLista();
      } else {
        reseteazaFormular(); schimbaTab('adauga');
        setTimeout(function () { $('#in-nume').focus(); }, 140);
      }
    });
    window.addEventListener('resize', amana(pozitioneazaIndicator, 120));

    /* — Filtru listă — */
    var filtru = $('#filtru-persoane');
    filtru.addEventListener('input', amana(function () {
      stare.filtru = filtru.value.trim();
      randeazaLista();
    }, 130));
    $('#sterge-filtru').addEventListener('click', function () {
      filtru.value = ''; stare.filtru = ''; randeazaLista(); filtru.focus();
    });

    /* — Mod de afișare — */
    $('#vz-carduri').addEventListener('click', function () {
      stare.vizualizare = 'carduri';
      this.classList.add('activ'); $('#vz-tabel').classList.remove('activ');
      randeazaLista();
    });
    $('#vz-tabel').addEventListener('click', function () {
      stare.vizualizare = 'tabel';
      this.classList.add('activ'); $('#vz-carduri').classList.remove('activ');
      randeazaLista();
    });

    /* — Acțiuni pe listă (delegate) — */
    var grila = $('#grila-persoane');
    grila.addEventListener('click', function (e) {
      var linie = e.target.closest('.linie-telefon');
      if (linie && (e.target.closest('.ochi') || e.target.closest('.numar'))) {
        comutaTelefon(linie); return;
      }
      var gazda = e.target.closest('[data-id]');
      if (!gazda) return;
      var id = gazda.getAttribute('data-id');
      var act = e.target.closest('[data-actiune]');
      if (!act) return;
      var actiune = act.getAttribute('data-actiune');
      if (actiune === 'detalii') deschideSertar(id);
      else if (actiune === 'editeaza') incarcaInFormular(id);
      else if (actiune === 'sterge') cereConfirmareStergere(id);
    });
    grila.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var t = e.target;
      if (t.classList && t.classList.contains('numar')) {
        e.preventDefault(); comutaTelefon(t.closest('.linie-telefon')); return;
      }
      if (t.getAttribute && t.getAttribute('data-actiune') === 'detalii') {
        e.preventDefault();
        deschideSertar(t.closest('[data-id]').getAttribute('data-id'));
      }
    });

    /* — Sertar: tragere în jos pentru închidere (foaie pe mobil) — */
    conecteazaTragereSertar();
    $('#sertar-inchide').addEventListener('click', function () { inchideSertar(); });
    $('#voal').addEventListener('click', function () { inchideSertar(); });
    $('#d-editeaza').addEventListener('click', function () {
      var id = $('#sertar').dataset.id;
      inchideSertar(); incarcaInFormular(id);
    });
    $('#d-sterge').addEventListener('click', function () {
      cereConfirmareStergere($('#sertar').dataset.id);
    });
    $('#d-copiaza-tel').addEventListener('click', function () {
      copiaza($('#d-telefon').textContent, 'Număr copiat');
    });
    $('#d-copiaza-mail').addEventListener('click', function () {
      copiaza($('#d-email').textContent, 'Adresă copiată');
    });

    /* — Formular — */
    $('#formular').addEventListener('submit', salveazaPersoana);
    $('#btn-anuleaza-form').addEventListener('click', function () {
      reseteazaFormular(); schimbaTab('lista');
    });
    ['in-nume', 'in-prenume'].forEach(function (id) {
      $('#' + id).addEventListener('input', actualizeazaPreviz);
    });
    $('#in-poza-url').addEventListener('input', function () {
      if (this.value.trim()) stare.pozaCurenta = '';
      seteazaEroare('pozaUrl', '');
      actualizeazaPreviz();
    });
    $('#sterge-poza').addEventListener('click', function () {
      stare.pozaCurenta = ''; $('#in-poza-url').value = '';
      seteazaEroare('pozaUrl', ''); actualizeazaPreviz();
    });
    $('#fisier-poza').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (!f) return;
      if (!/^image\//.test(f.type)) { notifica('eroare', 'Fișier nepotrivit', 'Alege o imagine (JPG, PNG, WEBP).'); return; }
      if (f.size > 2 * 1024 * 1024) { notifica('eroare', 'Imagine prea mare', 'Limita este de 2 MB.'); return; }
      var cititor = new FileReader();
      cititor.onload = function () {
        micsoreazaImagine(cititor.result, 320, function (dataUri) {
          stare.pozaCurenta = dataUri;
          $('#in-poza-url').value = '';
          seteazaEroare('pozaUrl', '');
          actualizeazaPreviz();
          notifica('succes', 'Imagine încărcată', f.name);
        });
      };
      cititor.readAsDataURL(f);
    });
    /* Validare la ieșirea din câmp, o singură dată per câmp atins. */
    ['nume', 'prenume', 'telefon', 'email'].forEach(function (c) {
      inputCamp(c).addEventListener('blur', function () {
        if (!this.value.trim() && !stare.editareId) return;
        var rez = valideazaFormular(true);
        seteazaEroare(c, rez.erori[c]);
      });
      inputCamp(c).addEventListener('input', function () {
        if (this.closest('.camp').classList.contains('invalid')) seteazaEroare(c, '');
      });
    });
    $('#in-telefon').addEventListener('blur', function () {
      if (validTelefon(this.value)) this.value = formateazaTelefon(this.value);
    });

    /* — Modale — */
    $('#confirm-nu').addEventListener('click', function () { deSters = null; inchideModal('#modal-confirmare'); });
    $('#confirm-da').addEventListener('click', stergeConfirmat);
    $('#modal-confirmare').addEventListener('click', function (e) {
      if (e.target === this) { deSters = null; inchideModal('#modal-confirmare'); }
    });

    $('#btn-date').addEventListener('click', function () { randeazaRezumatDate(); deschideModal('#modal-date'); });
    $('#date-inchide').addEventListener('click', function () { inchideModal('#modal-date'); });
    $('#modal-date').addEventListener('click', function (e) { if (e.target === this) inchideModal('#modal-date'); });
    $('#btn-export').addEventListener('click', exportaDate);
    $('#btn-reset').addEventListener('click', reseteazaDate);
    $('#fisier-import').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (f) importaDate(f);
    });

    /* — Temă — */
    $('#btn-tema').addEventListener('click', function () {
      var acum = document.documentElement.getAttribute('data-tema');
      aplicaTema(acum === 'dark' ? 'light' : 'dark');
    });

    /* — Scurtături globale — */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('#modal-confirmare').hidden) { deSters = null; inchideModal('#modal-confirmare'); return; }
        if (!$('#modal-date').hidden) { inchideModal('#modal-date'); return; }
        if (!$('#sertar').hidden) { inchideSertar(); return; }
        if (!$('#lista-sugestii').hidden) { inchideSugestii(); evidentiazaPeHarta(null); return; }
        if (!$('#insigna-selectie').hidden) { ascundeInsigna(); return; }
      }
      var inCamp = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (e.key === '/' && !inCamp) {
        e.preventDefault();
        var tinta = stare.judet ? $('#filtru-persoane') : $('#cauta-judet');
        if (stare.judet && stare.tab !== 'lista') schimbaTab('lista');
        tinta.focus(); tinta.select();
      }
      if (e.key === 'Backspace' && !inCamp && stare.judet && $('#sertar').hidden) {
        e.preventDefault(); location.hash = '#/';
      }
    });
  }

  function copiaza(text, mesaj) {
    var gata = function () { notifica('succes', mesaj, text); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(gata, function () { copiazaVechi(text, gata); });
    } else copiazaVechi(text, gata);
  }
  function copiazaVechi(text, gata) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); gata(); }
    catch (e) { notifica('eroare', 'Copiere indisponibilă', 'Selectează manual textul.'); }
    document.body.removeChild(ta);
  }

  /* Redimensionare pe <canvas> ca pozele încărcate să nu umple localStorage. */
  function micsoreazaImagine(dataUri, latura, gata) {
    var img = new Image();
    img.onload = function () {
      var s = Math.min(1, latura / Math.max(img.width, img.height));
      var w = Math.round(img.width * s), h = Math.round(img.height * s);
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      try {
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        gata(c.toDataURL('image/jpeg', 0.82));
      } catch (e) { gata(dataUri); }
    };
    img.onerror = function () { gata(dataUri); };
    img.src = dataUri;
  }

  /* ─── 17. Pornire ────────────────────────────────────────── */

  /* Pe ecrane înguste, textul lung de sugestie s-ar tăia în câmp. */
  function adapteazaPlaceholder() {
    var camp = $('#cauta-judet');
    if (!camp) return;
    camp.placeholder = window.innerWidth < 620
      ? 'Caută un județ…'
      : 'Caută rapid un județ — ex. Cluj, Iași, Timiș';
  }

  function porneste() {
    initTema();

    var initializat = false;
    try { initializat = localStorage.getItem(CHEIE_INIT) === String(VERSIUNE); } catch (e) {}
    if (!initializat) Stocare.incarcaDemo();

    if (!Stocare.disponibila) {
      notifica('info', 'Stocare locală indisponibilă',
        'Datele se păstrează doar până la reîncărcarea paginii.');
    }

    conecteaza();
    actualizeazaPreviz();
    adapteazaPlaceholder();
    window.addEventListener('resize', amana(adapteazaPlaceholder, 150));
    aplicaRuta();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', porneste);
  else porneste();

})();
