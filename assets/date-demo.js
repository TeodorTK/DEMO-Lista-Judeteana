/* ═══════════════════════════════════════════════════════════
   Date demonstrative — profiluri fictive, generate local.
   Folosite doar la prima rulare sau la „Resetează datele demo".
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* Generator de avatare abstracte (SVG → data URI), fără rețea.
     Aceeași „sămânță" produce mereu aceeași imagine. */
  var PALETE = [
    ['#2948c4', '#6d85ea', '#f0b93c'],
    ['#0e7c66', '#3fc1a0', '#dff3ec'],
    ['#b82639', '#f07a89', '#ffe3d4'],
    ['#5b3bb8', '#9d86f5', '#ffd9a8'],
    ['#1f5fa0', '#54a8e0', '#f6e2a8'],
    ['#8a5a12', '#e0a83c', '#fff2cf'],
    ['#1d3f6e', '#5f89c9', '#cfe0f7'],
    ['#7a1f52', '#d4629a', '#ffd6e7']
  ];

  function amestec(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function avatarGenerat(samanta) {
    var h = amestec(samanta);
    var p = PALETE[h % PALETE.length];
    var unghi = (h >> 3) % 360;
    var cx = 22 + ((h >> 5) % 56), cy = 18 + ((h >> 9) % 40);
    var r = 26 + ((h >> 13) % 22);
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
        '<defs><linearGradient id="g" gradientTransform="rotate(' + unghi + ' .5 .5)">' +
          '<stop offset="0" stop-color="' + p[0] + '"/><stop offset="1" stop-color="' + p[1] + '"/>' +
        '</linearGradient></defs>' +
        '<rect width="100" height="100" fill="url(#g)"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + p[2] + '" opacity=".38"/>' +
        '<circle cx="' + (100 - cx) + '" cy="' + (100 - cy * 0.6) + '" r="' + (r * 0.7).toFixed(0) + '" fill="#ffffff" opacity=".18"/>' +
        '<path d="M0 ' + (70 + (h % 15)) + ' Q50 ' + (40 + (h % 30)) + ' 100 ' + (75 + (h % 12)) + ' V100 H0 Z" fill="' + p[0] + '" opacity=".35"/>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* nume, prenume, telefon, email, note, areFoto */
  var SEMINTE = {
    CJ: [
      ['Popescu',      'Andrei',      '0745 218 903', 'andrei.popescu@primariacluj.ro',   'Coordonator relații cu publicul, Primăria Cluj-Napoca.', 1],
      ['Moldovan',     'Raluca',      '0722 604 117', 'raluca.moldovan@cjcluj.ro',        'Consilier juridic, Consiliul Județean Cluj.',            1],
      ['Farkas',       'Tudor',       '0730 881 452', 'tudor.farkas@utcluj.ro',           'Parteneriate universitare și programe de practică.',     0],
      ['Ionescu',      'Elena-Maria', '0768 340 229', 'elena.ionescu@clujit.ro',          'Reprezentant cluster IT, disponibilă L–V, 09:00–17:00.', 1],
      ['Rusu',         'Vlad',        '0741 552 706', 'vlad.rusu@apacluj.ro',             '',                                                       0]
    ],
    B: [
      ['Georgescu',    'Mihai',       '0721 447 330', 'mihai.georgescu@pmb.ro',           'Direcția Investiții, Primăria Municipiului București.',   1],
      ['Dumitrescu',   'Ioana',       '0733 905 614', 'ioana.dumitrescu@mdlpa.ro',        'Punct de contact pentru fonduri europene.',              1],
      ['Barbu',        'Alexandru',   '0755 120 887', 'alexandru.barbu@ancpi.ro',         '',                                                       0],
      ['Nicolae',      'Ștefania',    '0748 673 201', 'stefania.nicolae@bucurestifm.ro',  'Comunicare și presă, răspunde rapid pe email.',          1],
      ['Preda',        'Cătălin',     '0726 318 559', 'catalin.preda@stbsa.ro',           'Dispecerat transport public.',                            0],
      ['Sandu',        'Irina',       '0729 884 073', 'irina.sandu@asfromania.ro',        '',                                                       1]
    ],
    IS: [
      ['Ciobanu',      'Ștefan',      '0743 209 668', 'stefan.ciobanu@primaria-iasi.ro',  'Serviciul Urbanism, Primăria Iași.',                      1],
      ['Apostol',      'Daniela',     '0757 441 092', 'daniela.apostol@uaic.ro',          'Secretariat Facultatea de Informatică, UAIC.',            0],
      ['Lupu',         'Răzvan',      '0764 815 330', 'razvan.lupu@icmet-iasi.ro',        '',                                                       1],
      ['Chirica',      'Ana-Maria',   '0731 077 248', 'ana.chirica@cjiasi.ro',            'Relații internaționale, Consiliul Județean Iași.',        1]
    ],
    TM: [
      ['Marin',        'Bogdan',      '0725 663 140', 'bogdan.marin@primariatm.ro',       'Birou proiecte europene, Timișoara.',                     1],
      ['Szabó',        'Carmen',      '0747 902 385', 'carmen.szabo@upt.ro',              'Politehnica Timișoara, colaborări industriale.',          0],
      ['Toma',         'Paul',        '0768 214 977', 'paul.toma@aerotim.ro',             '',                                                       1],
      ['Ilie',         'Gabriela',    '0722 530 861', 'gabriela.ilie@banatimob.ro',       'Consultant imobiliar, program flexibil.',                 1],
      ['Petrescu',     'Dragoș',      '0739 486 022', 'dragos.petrescu@cjtimis.ro',       '',                                                       0]
    ],
    BV: [
      ['Munteanu',     'Cristian',    '0727 350 419', 'cristian.munteanu@brasovcity.ro',  'Direcția Turism, Primăria Brașov.',                       1],
      ['Radu',         'Alexandra',   '0752 887 603', 'alexandra.radu@unitbv.ro',         'Universitatea Transilvania — birou Erasmus.',             1],
      ['Stoica',       'Vlad',        '0736 291 774', 'vlad.stoica@poianabrasov.ro',      '',                                                       0]
    ],
    CT: [
      ['Neagu',        'Mădălina',    '0742 118 560', 'madalina.neagu@portconstanta.ro',  'Administrația Porturilor Maritime Constanța.',            1],
      ['Dragomir',     'Sorin',       '0759 604 238', 'sorin.dragomir@primaria-ct.ro',    '',                                                       1],
      ['Vasile',       'Larisa',      '0768 933 407', 'larisa.vasile@litoralinfo.ro',     'Informații turistice, sezon estival.',                    0],
      ['Anghel',       'Marius',      '0723 775 091', 'marius.anghel@cjc.ro',             'Consiliul Județean Constanța, achiziții publice.',        1]
    ],
    MM: [
      ['Pop',          'Nicoleta',    '0749 206 813', 'nicoleta.pop@baiamare.ro',         'Centrul de informare pentru cetățeni.',                   1],
      ['Bâlc',         'Adrian',      '0734 592 148', 'adrian.balc@maramuresturism.ro',   'Ghid acreditat, zona Maramureșul Istoric.',               0]
    ],
    DJ: [
      ['Diaconu',      'Oana',        '0726 448 715', 'oana.diaconu@primariacraiova.ro',  'Compartiment Cultură, Primăria Craiova.',                 1],
      ['Ene',          'Florin',      '0753 810 269', 'florin.ene@cjdolj.ro',             '',                                                       1],
      ['Mihăilescu',   'Teodora',     '0731 965 402', 'teodora.mihailescu@ucv.ro',        'Universitatea din Craiova, admitere.',                    0]
    ]
  };

  /* Datele de adăugare sunt distribuite în ultimele ~14 luni,
     deterministic, ca lista să arate credibil fără a se schimba la refresh. */
  function dataPentru(samanta, indice) {
    var h = amestec(samanta + '#' + indice);
    var acum = Date.now();
    var zile = 3 + (h % 420);
    var ore = h % 24, minute = (h >> 5) % 60;
    var d = new Date(acum - zile * 86400000);
    d.setHours(ore, minute, 0, 0);
    return d.toISOString();
  }

  window.DATE_DEMO = function () {
    var rezultat = {};
    Object.keys(SEMINTE).forEach(function (cod) {
      rezultat[cod] = SEMINTE[cod].map(function (r, i) {
        var samanta = cod + '-' + r[0] + r[1];
        return {
          id: 'demo-' + cod.toLowerCase() + '-' + (i + 1),
          nume: r[0],
          prenume: r[1],
          telefon: r[2],
          email: r[3],
          note: r[4],
          poza: r[5] ? avatarGenerat(samanta) : '',
          judet: cod,
          creatLa: dataPentru(samanta, i)
        };
      });
    });
    return rezultat;
  };
})();
