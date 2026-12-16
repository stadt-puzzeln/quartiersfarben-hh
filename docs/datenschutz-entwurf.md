# Datenschutzerklärung – Entwurf

Draft for Paul to review (German, as it will appear on the site). Not legal advice. Fill in the
`[…]` placeholders once the imprint is settled, then it goes into `src/locales/de.json`
(and an English version into `en.json`).

Technical facts this text relies on (keep them true when the code changes):
- no cookies, no localStorage/sessionStorage, no analytics or tracking, fonts self-hosted;
- the nginx access log keeps only a shortened IP, time, request line, status and size
  (`docker/nginx.conf`); no referrer, no user agent;
- the browser loads the background map from `geodienste.hamburg.de` and sends address
  searches to `api.hamburg.de` (both LGV Hamburg);
- postcards are rendered and exported entirely in the browser; nothing is uploaded.

---

## Datenschutz

**Verantwortlich**
[Name]
[Anschrift]
E-Mail: info@stadtpuzzeln.de

**Kurz gesagt:** Viddelfarven setzt keine Cookies, speichert nichts in deinem Browser und
verwendet keine Analyse- oder Tracking-Dienste. Deine Postkarte entsteht komplett in deinem
Browser; die Adresse, die du suchst, und die Karte, die du herunterlädst, landen nicht bei uns.

**Server-Protokolle**
Wenn du die Seite aufrufst, verarbeitet unser Server technisch notwendig deine IP-Adresse.
Im Protokoll speichern wir nur eine gekürzte IP-Adresse (bei IPv4 ohne die letzte Stelle,
bei IPv6 nur die ersten 48 Bit), Datum und Uhrzeit, die aufgerufene Datei, den Statuscode und
die übertragene Datenmenge. Daraus lässt sich nicht auf dich schließen. Wir nutzen das
Protokoll nur, um Fehler und Missbrauch zu erkennen, und löschen es nach spätestens
[14] Tagen. Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren und
funktionierenden Angebot (Art. 6 Abs. 1 lit. f DSGVO).

Die Seite läuft auf einem Server von [Hosting-Anbieter, Ort], mit dem wir einen Vertrag zur
Auftragsverarbeitung haben.

**Karte und Adresssuche (Landesbetrieb Geoinformation und Vermessung Hamburg)**
Die Hintergrundkarte und die Adresssuche kommen direkt vom Landesbetrieb Geoinformation und
Vermessung (LGV) der Freien und Hansestadt Hamburg. Dafür ruft dein Browser Kartenbilder von
geodienste.hamburg.de ab und schickt deine Sucheingabe an api.hamburg.de. Dabei erhält der LGV
deine IP-Adresse und die Suchanfrage. Ohne diese Abrufe kann die Karte nicht angezeigt
werden (Art. 6 Abs. 1 lit. f DSGVO). Wie der LGV mit den Daten umgeht, steht in seiner
Datenschutzerklärung: https://www.hamburg.de/datenschutz

**E-Mail**
Wenn du uns schreibst (z. B. über den Feedback-Link), verwenden wir deine E-Mail-Adresse und
deine Nachricht nur, um dir zu antworten, und löschen sie, wenn sie dafür nicht mehr
gebraucht werden.

**Deine Rechte**
Du hast das Recht auf Auskunft, Berichtigung, Löschung und Einschränkung der Verarbeitung
deiner Daten sowie das Recht, der Verarbeitung zu widersprechen (Art. 15–21 DSGVO). Schreib
uns dafür an info@stadtpuzzeln.de. Du kannst dich außerdem bei einer
Datenschutz-Aufsichtsbehörde beschweren, in Hamburg beim Hamburgischen Beauftragten für
Datenschutz und Informationsfreiheit (https://datenschutz-hamburg.de).

Stand: [Datum]

---

## Open points

- `[…]` placeholders: responsible person, address, hosting provider and location, log retention.
- Log retention: Docker keeps container logs until the container is removed (each deploy
  replaces it). For a hard limit, set log rotation in Dokploy / the Docker daemon
  (e.g. `max-size`/`max-file`) or ship logs nowhere.
- Dokploy's Traefik: if the "Requests" monitoring is switched on, Traefik writes its own access
  log with full IPs. Keep it off, or mention it here.
- Check the link to the LGV privacy page before publishing.
