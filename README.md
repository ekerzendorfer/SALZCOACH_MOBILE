# SALZ-COACH Mobile (v1.2)

**Mobile-First Progressive Web App (PWA) zum bidirektionalen Üben von Salzformeln und Nomenklatur im Chemieunterricht (SEK 1 & SEK 2).**

🔗 **Live-App:** <https://ekerzendorfer.github.io/SALZCOACH_MOBILE/>

---

## Überblick & Didaktisches Konzept

**SALZ-COACH Mobile** vereint das Aufstellen von Salzformeln und das Benennen von Salzen in einer einhändig bedienbaren Smartphone-App – optimiert für das eigenständige Üben außerhalb des Unterrichts sowie für kurze Aktivierungsphasen in der Klasse.

- **Datenschutzfreundlich & kostenlos:** Kein Login, kein Server, keine Werbung, keine laufenden KI-API-Kosten. Alle Lernstände bleiben lokal am Endgerät (`localStorage`).
- **Offline-fähig (PWA):** Läuft auf Android, iPhone, Tablet und PC – nach dem ersten Öffnen auch ohne Internetverbindung.
- **Touch-First-Ergonomie:** Alle Eingaben liegen in der Daumen-Zone; keine störende Smartphone-Systemtastatur und kein Autokorrektur-Frust.

---

## Funktionen im Detail

### 1. Drei strikt getrennte Schwierigkeitsstufen

Die Stufenfilterung gilt für Aufgaben **und** Auswahl-Chips (Unterstufenschüler:innen sehen keine Oberstufen-Ionen):

- **Stufe 1 – Basis (SEK 1):** Hauptgruppen-Kationen ($\text{Li}^+, \text{Na}^+, \text{K}^+, \text{Mg}^{2+}, \text{Ca}^{2+}, \text{Ba}^{2+}, \text{Al}^{3+}$) und Basis-Anionen (Halogenide, $\text{O}^{2-}, \text{S}^{2-}, \text{OH}^-, \text{NO}_3^-, \text{CO}_3^{2-}, \text{SO}_4^{2-}, \text{PO}_4^{3-}$) – ohne Stock-Zahlen.
- **Stufe 2 – Fortgeschritten (Übergang SEK 1 $\rightarrow$ SEK 2):** Zusätzlich Nebengruppen-Kationen mit Stock-Zahlen (z. B. $\text{Fe}^{2+}/\text{Fe}^{3+}, \text{Cu}^+/\text{Cu}^{2+}$), Ammonium ($\text{NH}_4^+$), Nitrit/Sulfit, Hydrogen-Ionen und Acetat.
- **Stufe 3 – Experte (SEK 2):** Vollständiges Repertoire inkl. Chromat ($\text{CrO}_4^{2-}$), Dichromat ($\text{Cr}_2\text{O}_7^{2-}$), Permanganat ($\text{MnO}_4^-$), Thiosulfat ($\text{S}_2\text{O}_3^{2-}$), Oxalat, Chlorit und Perchlorat.

### 2. Vier Übungsmodi

- **Name $\rightarrow$ Formel:**
  - *Geführt:* Ionen-Chips antippen, Indizes per **Vertikal-Swipe** direkt am Baustein anpassen, Klammern setzen und über die **Echtzeit-Ladungswaage** ausgleichen.
  - *Experte:* Ohne Ladungswaage mit eigener **Chemie-Tastatur** (Element-Buttons, Tiefstellungen, Klammern).
- **Formel $\rightarrow$ Name:** Wort-Chip-Baukasten aus Kation, automatischem **Stock-Wählrad** `(I)–(IV)` bei mehrwertigen Metallen und Anion-Endungen inkl. typischer Verwechslungspartner (`-id`, `-it`, `-at`).
- **Fehlersuche (Swipe-Karten):** Zuordnungen nach rechts (*richtig*) oder links (*falsch*) wischen – inklusive **Anti-Rate-Check** (Angabe des konkreten Fehlergrunds: *Ladung/Index*, *Klammer* oder *Name/Stock-Zahl*).
- **Misch-Modus:** Kombiniert alle drei Aufgabenarten abwechselnd.

### 3. Eingebaute Lernhilfen & Motivation

- **Präzise Fehlerdiagnose:** Nennt gezielt den konkreten Denkfehler (z. B. fehlende Klammer, nicht gekürztes Verhältnis, falsche Stock-Zahl oder Endungsverwechslung) statt bloß „Falsch“.
- **Long-Press-Spickzettel:** Gedrückthalten eines Chips zeigt Hauptgruppe oder zugehörige Säure; so gelöste Aufgaben werden automatisch zum Wiederholen vorgemerkt.
- **Spielmodi & Ränge:** *Freies Training*, *90s-Sprint* (Combo $\times 1$ bis $\times 4$) und *3-Leben-Survival* mit lokaler Bestenliste und 6 Aufstiegsrängen (*Laborlehrling* bis *Alchemist*).
- **Tab „Schwächen“:** Protokolliert die Trefferquote pro Ion und ermöglicht gezieltes Nachtrainieren persönlicher Problem-Ionen.

### 4. Einsatz im Unterricht & für daheim

- **Klassen-Duell (Tab „Duell“):** Ein kurzer Seed-Code (z. B. `S2-2093`) erzeugt auf allen Geräten **exakt dieselben 15 Aufgaben in derselben Reihenfolge** – fairer Klassen-Wettbewerb ohne Server oder Accounts.
- **Lehrkraft-Preset per Link / QR-Code (Zahnrad-Menü):** Stufe, Modus und optionale Ionen-Auswahl lassen sich als Link oder offline gerenderter QR-Code fürs Arbeitsblatt, Moodle oder MS Teams teilen.

---

## Installation am Smartphone (PWA)

1. App im Browser öffnen: <https://ekerzendorfer.github.io/SALZCOACH_MOBILE/>
2. **Android (Chrome):** Rechts oben auf **⋮** $\rightarrow$ **Zum Startbildschirm hinzufügen** $\rightarrow$ **Installieren**.
3. **iPhone (Safari):** Unten auf **Teilen** $\rightarrow$ **Zum Home-Bildschirm**.

---

## Technik & Anpassung

- **Stack:** Vite, React, TypeScript, Tailwind CSS, PWA (`manifest.json` + Service Worker).
- **Datenbasis:** Sämtliche Ionen, Schwierigkeitsstufen, Verwechslungspartner (`confusables`), Merkhilfen (`hint`) und chemischen Ausschlussregeln (`incompatiblePairs`) liegen zentral in `public/ions_db.json` und können dort jederzeit erweitert werden.
- **Deployment:** Automatisches Build & Hosting über GitHub Actions (`.github/workflows/deploy.yml`) auf GitHub Pages.

### Lokale Entwicklung (optional)

```bash
npm install --legacy-peer-deps
npm run dev
```

---

## Einsatz im Unterricht

Entwickelt für den Chemieunterricht (SEK 1 / SEK 2). Feedback, Erweiterungswünsche zur Ionen-Datenbank und Unterrichtserfahrungen sind jederzeit willkommen.
