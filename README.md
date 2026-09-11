# Portal Județean de Contacte

Aplicație web **doar frontend** (HTML + CSS + JavaScript, fără build, fără backend),
gândită pentru o prezentare live. Toate datele se păstrează în browser, în
`localStorage`, cu **o cheie separată pentru fiecare județ**.

## Pornire

Cea mai simplă variantă — dublu-click pe `index.html`.

Pentru un server local (recomandat, evită restricțiile `file://` din unele browsere):

```bash
python3 -m http.server 4173
```

Apoi deschide <http://localhost:4173>.

## Ce conține

**Pagina 1 — Harta interactivă**
- hartă SVG a României cu toate cele 41 de județe + Municipiul București;
- hover → evidențiere + tooltip cu numele, reședința și numărul de contacte;
- click pe județ → pagina județului;
- câmp de căutare rapidă (insensibil la diacritice: `iasi` găsește `Iași`),
  navigabil cu săgeți + Enter — util când nu vrei să nimerești un județ mic pe proiector;
- intensitatea culorii arată câte contacte are județul; pastila roșie arată numărul exact.

**Pagina 2 — Județul selectat**
- antet cu denumirea corectă („Județul Cluj", „Municipiul București"), reședința,
  regiunea istorică și numărul de contacte;
- **Tab „Listă Persoane"** (implicit): carduri sau tabel, căutare live după nume,
  email, telefon sau note; telefon mascat cu dezvăluire la click (se re-ascunde
  singur după 12 secunde); butoane Editează / Șterge;
- click pe nume → sertar lateral cu toate detaliile și butoane de copiere;
- **Tab „Adaugă Persoană"**: formular validat (nume, prenume, telefon în format
  românesc, email, poză prin link sau upload local), notificare de succes și
  revenire automată în listă.

**Gestionare date** (butonul cu baza de date, dreapta sus)
- **Exportă** — descarcă un `.json` cu toate județele;
- **Importă** — încarcă un export anterior;
- **Resetează datele demo** — readuce setul de 32 de contacte fictive din 8 județe.

## Pe telefon

Aplicația e gândită pentru degete, nu doar pentru mouse:

- **Harta**: o atingere *selectează* județul și ridică o insignă în partea de jos a
  ecranului (nume, reședință, număr de contacte) — degetul nu acoperă zona pe care
  vrei s-o citești. A doua atingere pe același județ, sau butonul **Deschide**,
  intră în județ. Pinch pentru mărire, un deget pentru deplasare când harta e
  mărită, plus butoanele `+` / `−` / reset de sub hartă.
- **Selector nativ**: sub câmpul de căutare apare, doar pe ecrane mici, o listă
  nativă cu toate județele — cea mai rapidă cale pe un ecran de 5 inch.
- **Antetul județului** (înapoi la hartă + filele Listă/Adaugă) rămâne lipit sub
  bara de sus în timpul derulării.
- **Detaliile persoanei** se deschid ca o foaie care urcă de jos; se închide
  trăgând-o în jos de mâner, cu `Esc` sau atingând fundalul.
- Toate țintele de atingere au minimum 44×44 px, iar câmpurile de formular au
  font de 16 px, ca iOS să nu mai facă zoom automat la focus.

> Meta-tagul `viewport` conține `user-scalable=no`, conform cerinței. Reține că
> asta dezactivează mărirea paginii din pinch (iOS Safari o ignoră oricum din
> iOS 10 încoace, deci acolo pinch-ul pe pagină rămâne activ). Dacă vrei să
> redai utilizatorilor mărirea paginii, șterge `maximum-scale=1.0, user-scalable=no`
> din `index.html` — restul optimizărilor mobile funcționează la fel.

## Scurtături

| Tastă | Acțiune |
|---|---|
| `/` | focus pe căutare (județe sau persoane) |
| `↑` `↓` `Enter` | navigare în lista de sugestii |
| `Esc` | închide sertarul, modalele sau sugestiile |
| `Backspace` | înapoi la hartă (din pagina unui județ) |

## Structura fișierelor

```
index.html              structura paginilor
assets/styles.css       temă light/dark, animații, layout responsive
assets/judete.js        geometria celor 42 de unități administrative
assets/date-demo.js     profilurile fictive preîncărcate
assets/app.js           logica: rutare, stocare, hartă, listă, formular
```

## Despre date

- Persoanele preîncărcate sunt **fictive**; numerele de telefon și adresele de
  email nu aparțin unor persoane reale.
- Geometria județelor provine din setul **Eurostat GISCO — NUTS 3 (2021)**,
  reproiectat conic (Albers) și simplificat pentru randare SVG.
- Pozele demo sunt generate local ca SVG — aplicația nu face niciun apel de rețea
  (singura excepție: fonturile Google, care au fallback la fonturi de sistem).
