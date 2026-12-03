// Fragenbank für das Quiz. c = Index der richtigen Antwort (0-basiert). Liegt NUR auf dem Server.
// topic = ID der Lexikon-Seite.
export const QUIZ = [
  // ---------------- Mainboard
  { id: 'b1', topic: 'board', q: 'Wie groß ist ein ATX-Mainboard?', o: ['17,0 × 17,0 cm', '24,4 × 24,4 cm', '30,5 × 24,4 cm', '30,5 × 33,0 cm'], c: 2, why: 'ATX misst 30,5 × 24,4 cm. 24,4 × 24,4 ist Micro-ATX, 17 × 17 Mini-ITX.' },
  { id: 'b2', topic: 'board', q: 'Welches Bauteil ist auf diesem Board NICHT direkt mit der CPU verbunden?', o: ['RAM', 'Grafikkarte in PCIEX16', 'SSD in M2A_CPU', 'SATA-Festplatte'], c: 3, why: 'SATA hängt am Chipsatz und muss über den DMI-Link zur CPU.' },
  { id: 'b3', topic: 'board', q: 'Wie viele Lagen (Layer) hat die Platine des B760 DS3H GEN5?', o: ['2', '4', '6', '12'], c: 2, why: 'Das Board hat eine 6-Lagen-Platine.' },
  { id: 'b4', topic: 'board', q: 'Welcher Formfaktor ist am kleinsten?', o: ['ATX', 'Micro-ATX', 'Mini-ITX', 'E-ATX'], c: 2, why: 'Mini-ITX: 17 × 17 cm.' },
  { id: 'b5', topic: 'board', q: 'Wie heißt die weiße Schrift auf der Platine?', o: ['Lötstopplack', 'Siebdruck (Silkscreen)', 'Leiterbahn', 'Via'], c: 1, why: 'Der Siebdruck zeigt Namen wie PCIEX16 oder DDR5_A2.' },
  // ---------------- CPU
  { id: 'c1', topic: 'cpu', q: 'Wie viele Threads hat eine CPU mit 6 P-Cores und 4 E-Cores?', o: ['10', '12', '16', '20'], c: 2, why: 'Threads = 2 × P-Cores + E-Cores = 12 + 4 = 16.' },
  { id: 'c2', topic: 'cpu', q: 'BCLK = 100 MHz, Multiplikator = 52. Wie hoch ist der CPU-Takt?', o: ['520 MHz', '5,2 GHz', '52 GHz', '1,52 GHz'], c: 1, why: '100 MHz × 52 = 5200 MHz = 5,2 GHz.' },
  { id: 'c3', topic: 'cpu', q: 'Was bedeutet das „F“ in i5-13400F?', o: ['übertaktbar', 'stromsparend', 'keine integrierte Grafik', 'mit Lüfter'], c: 2, why: 'F-Modelle haben keine iGPU – man braucht eine Grafikkarte.' },
  { id: 'c4', topic: 'cpu', q: 'Welcher Speicher ist am schnellsten?', o: ['L3-Cache', 'L1-Cache', 'Arbeitsspeicher', 'NVMe-SSD'], c: 1, why: 'L1 sitzt direkt im Kern und hat die kürzeste Zugriffszeit (ca. 1 ns).' },
  { id: 'c5', topic: 'cpu', q: 'Welcher Cache wird von allen Kernen gemeinsam genutzt?', o: ['L1', 'L2', 'L3', 'Register'], c: 2, why: 'Der L3-Cache ist gemeinsam für alle Kerne.' },
  { id: 'c6', topic: 'cpu', q: 'Wofür steht LGA bei LGA1700?', o: ['Low Ground Array', 'Land Grid Array', 'Logic Gate Assembly', 'Large Gold Area'], c: 1, why: 'Land Grid Array: Kontakte im Sockel, flache Kontaktflächen an der CPU.' },
  { id: 'c7', topic: 'cpu', q: 'Kann man einen i7-14700K auf dem B760-Board übertakten?', o: ['Ja, ohne Einschränkung', 'Nein, CPU-Übertakten nur mit Z-Chipsatz', 'Nur mit Wasserkühlung', 'Nur mit DDR4'], c: 1, why: 'Den Multiplikator freigeben erlauben nur Z-Chipsätze wie Z790.' },
  // ---------------- RAM
  { id: 'r1', topic: 'ram', q: 'Was bedeutet „flüchtiger Speicher“?', o: ['Er ist sehr schnell', 'Daten gehen ohne Strom verloren', 'Er sitzt im Prozessor', 'Er speichert nur Bilder'], c: 1, why: 'RAM verliert ohne Strom alle Daten.' },
  { id: 'r2', topic: 'ram', q: 'In welche Steckplätze gehören laut Handbuch zwei RAM-Module?', o: ['A1 + A2', 'A1 + B1', 'A2 + B2', 'B1 + B2'], c: 2, why: 'DDR5_A2 + DDR5_B2 → Dual-Channel.' },
  { id: 'r3', topic: 'ram', q: 'Welche Spannung hat DDR5 standardmäßig?', o: ['1,5 V', '1,35 V', '1,2 V', '1,1 V'], c: 3, why: 'DDR5: 1,1 V. DDR4: 1,2 V. DDR3: 1,5 V.' },
  { id: 'r4', topic: 'ram', q: 'Was sitzt bei DDR5 neu direkt auf dem Modul?', o: ['ein Lüfter', 'ein Spannungsregler (PMIC)', 'ein Akku', 'ein Taktquarz'], c: 1, why: 'Bei DDR5 regelt der PMIC auf dem Modul die Spannung.' },
  { id: 'r5', topic: 'ram', q: 'DDR5-5600 arbeitet mit welchem Takt?', o: ['5600 MHz', '2800 MHz', '1400 MHz', '11 200 MHz'], c: 1, why: 'Double Data Rate: 2 Transfers pro Takt → 5600 MT/s bei 2800 MHz.' },
  { id: 'r6', topic: 'ram', q: 'Woraus besteht eine DRAM-Zelle?', o: ['6 Transistoren', '1 Transistor + 1 Kondensator', 'einem Magneten', 'einer Spule'], c: 1, why: '1T1C – der Kondensator speichert das Bit und muss aufgefrischt werden.' },
  // ---------------- Chipsatz
  { id: 'p1', topic: 'chipset', q: 'Wofür steht PCH?', o: ['Power Control Hardware', 'Platform Controller Hub', 'PCI Channel Host', 'Primary Clock Hub'], c: 1, why: 'Platform Controller Hub – Intels Bezeichnung für den Chipsatz.' },
  { id: 'p2', topic: 'chipset', q: 'Wie ist der B760 mit der CPU verbunden?', o: ['DMI 4.0 x4', 'DMI 4.0 x8', 'PCIe 5.0 x16', 'SATA'], c: 0, why: 'B760: DMI 4.0 x4 (ca. 8 GB/s). Z790 hat x8.' },
  { id: 'p3', topic: 'chipset', q: 'Welcher Chipsatz erlaubt CPU-Übertakten?', o: ['B760', 'H770', 'Z790', 'keiner'], c: 2, why: 'Nur Z-Chipsätze erlauben CPU-Übertakten.' },
  { id: 'p4', topic: 'chipset', q: 'Wo sitzt die Echtzeituhr (RTC)?', o: ['im BIOS-Chip', 'im Chipsatz', 'in der CPU', 'im Netzteil'], c: 1, why: 'RTC und CMOS-Speicher sind Teil des Chipsatzes.' },
  // ---------------- Strom
  { id: 'v1', topic: 'power', q: 'Welche Farbe hat die 5-V-Standby-Leitung im 24-Pin-Stecker?', o: ['grün', 'grau', 'lila', 'blau'], c: 2, why: 'Lila = +5 V Standby. Grün = PS_ON, Grau = Power Good.' },
  { id: 'v2', topic: 'power', q: 'Was passiert, wenn der 8-Pin-CPU-Stecker fehlt?', o: ['Nichts, er ist optional', 'Die CPU bekommt keinen Strom, CPU-LED leuchtet', 'Nur die Grafik fällt aus', 'Der RAM läuft langsamer'], c: 1, why: 'Ohne 12 V vom 8-Pin kann das VRM die CPU nicht versorgen.' },
  { id: 'v3', topic: 'power', q: 'Eine CPU nimmt 120 W bei 1,2 V auf. Wie viel Strom fließt?', o: ['10 A', '100 A', '144 A', '1,2 A'], c: 1, why: 'I = P / U = 120 W / 1,2 V = 100 A.' },
  { id: 'v4', topic: 'power', q: 'Was bedeutet „8+2+1 Phasen“?', o: ['8 RAM-, 2 CPU-, 1 GPU-Phase', '8 Phasen Kerne, 2 iGPU, 1 Hilfsspannung', '11 Lüfteranschlüsse', '8 Pins + 2 Pins + 1 Pin'], c: 1, why: 'Aufteilung der Spannungswandler-Phasen.' },
  { id: 'v5', topic: 'power', q: 'Wie viel Leistung darf ein PCIe-Steckplatz liefern?', o: ['25 W', '75 W', '150 W', '600 W'], c: 1, why: 'Der Steckplatz liefert max. 75 W, mehr kommt über Zusatzstecker.' },
  // ---------------- Firmware
  { id: 'f1', topic: 'firmware', q: 'Welche Partitionstabelle nutzt UEFI?', o: ['MBR', 'GPT', 'FAT32', 'NTFS'], c: 1, why: 'UEFI bootet von GPT-Laufwerken; MBR gehört zum Legacy-BIOS.' },
  { id: 'f2', topic: 'firmware', q: 'Bis zu welcher Größe kann MBR Laufwerke verwalten?', o: ['32 GB', '2 TB', '16 TB', 'unbegrenzt'], c: 1, why: 'MBR ist auf 2 TB begrenzt.' },
  { id: 'f3', topic: 'firmware', q: 'In welcher UEFI-Phase wird der RAM eingerichtet?', o: ['SEC', 'PEI', 'DXE', 'BDS'], c: 1, why: 'PEI (Pre-EFI Initialization) – Speichertraining.' },
  { id: 'f4', topic: 'firmware', q: 'Was ist das Besondere an Q-Flash Plus?', o: ['BIOS-Update ohne CPU und RAM', 'Übertakten per Knopfdruck', 'Löscht die Festplatte', 'Startet Windows schneller'], c: 0, why: 'Nur Netzteil (Standby) und USB-Stick nötig.' },
  { id: 'f5', topic: 'firmware', q: 'Wie heißt der Selbsttest nach dem Einschalten?', o: ['POST', 'BOOT', 'PING', 'TRIM'], c: 0, why: 'Power-On Self-Test.' },
  // ---------------- CMOS
  { id: 'm1', topic: 'cmos', q: 'Welche Spannung hat eine neue CR2032?', o: ['1,5 V', '3 V', '5 V', '12 V'], c: 1, why: 'Lithium-Knopfzelle mit 3 V.' },
  { id: 'm2', topic: 'cmos', q: 'Was steht im CMOS-Speicher?', o: ['die Firmware', 'BIOS-Einstellungen, Datum und Uhrzeit', 'das Betriebssystem', 'die Treiber'], c: 1, why: 'Die Firmware selbst liegt im BIOS-Flash-Chip.' },
  { id: 'm3', topic: 'cmos', q: 'Warum schwingt der RTC-Quarz mit 32 768 Hz?', o: ['Zufall', 'Weil 32 768 = 2¹⁵ → durch Halbieren genau 1 Hz', 'Weil das am lautesten ist', 'Wegen der Netzfrequenz'], c: 1, why: '15 Halbierungen ergeben genau einen Sekundentakt.' },
  { id: 'm4', topic: 'cmos', q: 'Typisches Zeichen einer leeren CMOS-Batterie?', o: ['PC wird heiß', 'Uhrzeit und BIOS-Einstellungen gehen verloren', 'kein Ton', 'Bildschirm flackert'], c: 1, why: 'Ohne Batterie verliert das CMOS bei Stromtrennung seine Daten.' },
  // ---------------- Takt
  { id: 't1', topic: 'clock', q: 'Wie hoch ist der Basistakt BCLK?', o: ['33 MHz', '100 MHz', '1 GHz', '2800 MHz'], c: 1, why: 'BCLK = 100 MHz.' },
  { id: 't2', topic: 'clock', q: 'Die CPU läuft mit 3,8 GHz. Welcher Multiplikator?', o: ['3,8', '38', '380', '19'], c: 1, why: '3800 MHz ÷ 100 MHz = 38.' },
  { id: 't3', topic: 'clock', q: 'Welcher Effekt lässt einen Quarz schwingen?', o: ['Piezo-Effekt', 'Doppler-Effekt', 'Treibhauseffekt', 'Tunneleffekt'], c: 0, why: 'Piezoelektrischer Effekt.' },
  // ---------------- PCIe
  { id: 'x1', topic: 'pcie', q: 'Wie viel Bandbreite hat PCIe 4.0 x4 ungefähr?', o: ['1 GB/s', '4 GB/s', '8 GB/s', '64 GB/s'], c: 2, why: 'ca. 2 GB/s pro Lane × 4 = 8 GB/s.' },
  { id: 'x2', topic: 'pcie', q: 'Was passiert pro neuer PCIe-Generation?', o: ['Bandbreite halbiert sich', 'Bandbreite verdoppelt sich', 'Stecker ändern sich', 'Nur die Farbe ändert sich'], c: 1, why: 'Jede Generation verdoppelt die Transferrate.' },
  { id: 'x3', topic: 'pcie', q: 'Warum gehört die Grafikkarte nicht in PCIEX1_3?', o: ['Er ist zu kurz', 'Nur 1 Lane PCIe 3.0 am Chipsatz (ca. 1 GB/s)', 'Er hat keinen Strom', 'Er ist für RAM'], c: 1, why: 'PCIEX16 bietet 16 Lanes PCIe 5.0 direkt an der CPU.' },
  { id: 'x4', topic: 'pcie', q: 'Was ist VRAM?', o: ['Speicher der Grafikkarte', 'virtueller RAM', 'Speicher des BIOS', 'Cache der CPU'], c: 0, why: 'Der schnelle Grafikspeicher auf der Karte, z. B. GDDR6.' },
  { id: 'x5', topic: 'pcie', q: 'Eine Lane arbeitet …', o: ['nur senden', 'nur empfangen', 'gleichzeitig senden und empfangen', 'nur nachts'], c: 2, why: 'Je ein Leitungspaar pro Richtung – Vollduplex.' },
  // ---------------- Speicher
  { id: 's1', topic: 'storage', q: 'Was bedeutet M.2 2280?', o: ['22 mm breit, 80 mm lang', '2280 GB', '22 Pins, 80 Lanes', 'Baujahr 2280'], c: 0, why: 'Breite 22 mm, Länge 80 mm.' },
  { id: 's2', topic: 'storage', q: 'Wie viele Ladungsstufen hat eine TLC-Zelle?', o: ['2', '4', '8', '16'], c: 2, why: '3 Bit → 2³ = 8 Stufen.' },
  { id: 's3', topic: 'storage', q: 'Wie schnell ist SATA III (nutzbar ca.)?', o: ['60 MB/s', '600 MB/s', '6 GB/s', '60 GB/s'], c: 1, why: '6 Gbit/s brutto, ca. 600 MB/s nutzbar.' },
  { id: 's4', topic: 'storage', q: 'Welches Protokoll ist für Flash-SSDs über PCIe gemacht?', o: ['AHCI', 'NVMe', 'IDE', 'SCSI'], c: 1, why: 'NVMe – viele parallele Warteschlangen.' },
  { id: 's5', topic: 'storage', q: 'Wozu dient der M.2-Kühlkörper?', o: ['Optik', 'verhindert Drosselung (Thermal Throttling)', 'hält die SSD fest', 'Erdung'], c: 1, why: 'Heißer Controller drosselt sonst die Geschwindigkeit.' },
  { id: 's6', topic: 'storage', q: 'Welche M.2-Kerbe haben NVMe-SSDs mit PCIe x4?', o: ['A-Key', 'B-Key', 'E-Key', 'M-Key'], c: 3, why: 'M-Key = PCIe x4.' },
  // ---------------- Anschlüsse
  { id: 'i1', topic: 'io', q: 'Wie schnell ist USB 3.2 Gen 1?', o: ['480 Mbit/s', '5 Gbit/s', '10 Gbit/s', '20 Gbit/s'], c: 1, why: 'Gen 1 = 5 Gbit/s (früher USB 3.0).' },
  { id: 'i2', topic: 'io', q: 'An welche Audiobuchse kommen Lautsprecher?', o: ['rosa', 'blau', 'grün', 'gelb'], c: 2, why: 'Grün = Line-Out. Rosa = Mikrofon, Blau = Line-In.' },
  { id: 'i3', topic: 'io', q: 'Wofür ist Pin 4 am Lüfteranschluss?', o: ['Masse', '+12 V', 'Drehzahlsignal', 'PWM-Steuersignal'], c: 3, why: 'Pin 4 = PWM zur Drehzahlregelung.' },
  { id: 'i4', topic: 'io', q: 'Was sagt „USB-C“ aus?', o: ['die Geschwindigkeit', 'nur die Steckerform', 'die USB-Version', 'die Stromstärke'], c: 1, why: 'USB-C ist nur die Bauform des Steckers.' },
  { id: 'i5', topic: 'io', q: 'Wo werden Einschalter und Power-LED des Gehäuses angeschlossen?', o: ['F_AUDIO', 'F_PANEL', 'COM', 'SPI_TPM'], c: 1, why: 'Front-Panel-Header F_PANEL.' },
  // ---------------- Kühlung
  { id: 'k1', topic: 'cooling', q: 'Warum braucht man Wärmeleitpaste?', o: ['Sie klebt den Kühler fest', 'Sie füllt Lufteinschlüsse zwischen CPU und Kühler', 'Sie isoliert elektrisch', 'Sie kühlt selbst'], c: 1, why: 'Luft leitet Wärme schlecht.' },
  { id: 'k2', topic: 'cooling', q: 'Was ist Thermal Throttling?', o: ['Lüfter dreht schneller', 'CPU senkt bei Hitze den Takt', 'PC startet neu', 'Übertakten'], c: 1, why: 'Schutzmechanismus gegen Überhitzung.' },
  { id: 'k3', topic: 'cooling', q: 'Bei welcher Temperatur (TjMax) drosseln diese Intel-CPUs?', o: ['60 °C', '80 °C', '100 °C', '150 °C'], c: 2, why: 'TjMax = 100 °C.' },
  { id: 'k4', topic: 'cooling', q: 'An welchen Anschluss kommt der CPU-Lüfter?', o: ['SYS_FAN1', 'CPU_FAN', 'D_LED1', 'F_USB1'], c: 1, why: 'CPU_FAN wird beim Start überwacht.' },
  // ---------------- Fehlersuche
  { id: 'd1', topic: 'diag', q: 'Die DRAM-LED bleibt an. Was prüfst du zuerst?', o: ['Grafikkarte', 'Sitz der RAM-Module', 'Netzwerkkabel', 'Monitor'], c: 1, why: 'DRAM = Arbeitsspeicher.' },
  { id: 'd2', topic: 'diag', q: 'Die BOOT-LED bleibt an. Was fehlt wahrscheinlich?', o: ['RAM', 'Startlaufwerk', 'CPU-Kühler', 'Strom'], c: 1, why: 'Kein bootfähiges Laufwerk gefunden.' },
  { id: 'd3', topic: 'diag', q: 'Was ist eine Minimalkonfiguration?', o: ['PC ohne Gehäuse', 'nur die zum Start nötigen Teile', 'PC mit 4 GB RAM', 'Windows im abgesicherten Modus'], c: 1, why: 'Netzteil, Board, CPU + Kühler, 1 RAM-Modul (ggf. Grafik).' },
  { id: 'd4', topic: 'diag', q: 'PC geht nach Sekunden aus. Häufige Ursache?', o: ['falsches Hintergrundbild', 'Kühler fehlt / Überhitzung', 'zu viel RAM', 'USB-Stick steckt'], c: 1, why: 'THERMTRIP schützt die CPU.' },
  { id: 'd5', topic: 'diag', q: 'Was tust du VOR dem Arbeiten am offenen PC?', o: ['Lüfter abkleben', 'Netzstecker ziehen, ESD-Schutz nutzen', 'BIOS updaten', 'RAM übertakten'], c: 1, why: 'Sicherheit und Schutz vor elektrostatischer Entladung.' },
  // ---------------- Einbau ins Gehäuse
  { id: 'g1', topic: 'case', q: 'Wo dürfen Abstandsbolzen gesetzt werden?', o: ['in jedes Loch des Gehäuses', 'nur unter den Montagelöchern des Mainboards', 'nur in die vier Ecken', 'gar nicht, das Board liegt direkt auf'], c: 1, why: 'Ein Bolzen ohne passendes Montageloch berührt die Rückseite der Platine → Kurzschluss.' },
  { id: 'g2', topic: 'case', q: 'Welche Lüfter-Anordnung ist üblich?', o: ['Front raus, Heck rein', 'Front rein, Heck und Deckel raus', 'alle rein', 'alle raus'], c: 1, why: 'Kühle Luft vorne hinein, warme Luft hinten/oben hinaus – warme Luft steigt nach oben.' },
  { id: 'g3', topic: 'case', q: 'Eine neue Grafikkarte: Lüfter stehen, VGA-LED leuchtet. Was fehlt am wahrscheinlichsten?', o: ['CMOS-Batterie', 'PCIe-Stromkabel', 'SATA-Kabel', 'Front-Panel-Kabel'], c: 1, why: 'Der Steckplatz liefert nur 75 W, die Karte braucht ihren Zusatzstrom.' },
  { id: 'g4', topic: 'case', q: 'Was baut man sinnvollerweise VOR dem Einbau ins Gehäuse auf das Mainboard?', o: ['Grafikkarte und Netzteil', 'CPU, Kühler, RAM und M.2-SSD', 'nur die I/O-Blende', 'Front-Panel-Kabel'], c: 1, why: 'Auf dem Tisch ist mehr Platz. Grafikkarte und Kabel kommen erst ins Gehäuse.' },
  { id: 'g5', topic: 'case', q: 'Wozu dient Kabelmanagement hinter dem Mainboard-Träger?', o: ['Es spart Strom', 'besserer Luftstrom und Übersicht', 'es ersetzt die Erdung', 'die Kabel werden kürzer'], c: 1, why: 'Kabel stören den Luftstrom nicht, sammeln weniger Staub und geraten nicht in Lüfter.' },
  // ---------------- Netzteil prüfen
  { id: 'n1', topic: 'bench', q: 'Welche Pins brückt man beim Büroklammer-Trick?', o: ['PS_ON (grün) und Masse (schwarz)', '+12 V und Masse', '5VSB und PS_ON', 'PWR_OK und +5 V'], c: 0, why: 'PS_ON auf Masse ziehen schaltet das Netzteil ein – sonst macht das das Mainboard.' },
  { id: 'n2', topic: 'bench', q: 'In welchem Bereich muss +12 V liegen (±5 %)?', o: ['11,0–13,0 V', '11,40–12,60 V', '11,88–12,12 V', '10,8–13,2 V'], c: 1, why: '12 V × 0,95 = 11,40 V; 12 V × 1,05 = 12,60 V.' },
  { id: 'n3', topic: 'bench', q: 'Welche Leitung liegt an, sobald der Netzschalter auf „I“ steht – auch ohne Einschalten?', o: ['+12 V (gelb)', '+3,3 V (orange)', '+5 V Standby (lila)', '−12 V (blau)'], c: 2, why: 'Die Standby-Spannung versorgt Einschalttaster, Wake-on-LAN und USB-Laden.' },
  { id: 'n4', topic: 'bench', q: 'Ein Netzteiltester zeigt bei +3,3 V „HH“. Was bedeutet das?', o: ['Spannung fehlt', 'Spannung zu hoch', 'alles in Ordnung', 'Stecker nicht eingesteckt'], c: 1, why: 'HH = zu hoch, LL = zu niedrig oder fehlt.' },
  { id: 'n5', topic: 'bench', q: 'Ein PC braucht 270 W, das Netzteil hat 90 % Wirkungsgrad. Was nimmt es aus der Steckdose auf?', o: ['243 W', '270 W', '300 W', '360 W'], c: 2, why: '270 W ÷ 0,90 = 300 W.' },
  { id: 'n6', topic: 'bench', q: 'Welchen Messbereich stellst du am Multimeter für das Netzteil ein?', o: ['V~ (Wechselspannung)', 'V⎓ (Gleichspannung)', 'Ω (Widerstand)', 'A (Strom)'], c: 1, why: 'Am Ausgang liefert das Netzteil Gleichspannung.' },
  // ---------------- Betriebssysteme
  { id: 'o1', topic: 'os', q: 'Welche Einstellungen braucht Windows 11 im BIOS dieses Boards?', o: ['CSM an, Secure Boot aus', 'Intel PTT (TPM 2.0) und Secure Boot', 'XMP und Resizable BAR', 'VT-x und SR-IOV'], c: 1, why: 'Windows 11 verlangt TPM 2.0 und UEFI mit Secure Boot.' },
  { id: 'o2', topic: 'os', q: 'Mit welchem Befehl zeigst du unter Linux die IP-Adressen an?', o: ['ipconfig', 'ip a', 'lsblk', 'df -h'], c: 1, why: 'ip a (ip address) zeigt alle Schnittstellen mit Adressen. ipconfig ist Windows.' },
  { id: 'o3', topic: 'os', q: 'Welcher Befehl zeigt Festplatten und Partitionen als Baum?', o: ['free -h', 'lsblk', 'ip r', 'nproc'], c: 1, why: 'lsblk = list block devices.' },
  { id: 'o4', topic: 'os', q: 'Welcher VirtualBox-Netzwerkmodus macht einen Server im Firmennetz erreichbar?', o: ['NAT', 'Netzwerkbrücke', 'Host-only', 'nicht angeschlossen'], c: 1, why: 'Mit der Netzwerkbrücke bekommt die VM eine eigene Adresse im Firmennetz.' },
  { id: 'o5', topic: 'os', q: 'Welcher Windows-PC-Name ist gültig?', o: ['Kasse 1 Mario', 'MARIO-KASSE01', '12345', 'Marios_Pizza_Kasse_Theke'], c: 1, why: 'Max. 15 Zeichen, keine Leerzeichen, nicht nur Ziffern.' },
  { id: 'o6', topic: 'os', q: 'Welchen Treiber installierst du nach einer neuen Windows-Installation zuerst?', o: ['Audio', 'Netzwerk (LAN)', 'Chipsatz-RGB', 'Drucker'], c: 1, why: 'Ohne Netzwerk kein Windows Update und kein GIGABYTE Control Center.' },
  { id: 'o7', topic: 'os', q: 'Wie prüfst du, ob der SSH-Dienst läuft?', o: ['ping ssh', 'systemctl status ssh', 'apt ssh', 'hostname ssh'], c: 1, why: 'Die Ausgabe zeigt „active (running)“.' },
  { id: 'o8', topic: 'os', q: 'Was erlaubt LVM?', o: ['Dateien verschlüsseln', 'Volumes später ohne Neupartitionieren vergrößern', 'Netzwerkkarten bündeln', 'Treiber automatisch laden'], c: 1, why: 'Logical Volume Manager fasst Platten zu Gruppen; Volumes sind flexibel.' },
];

export const TOPICS = {
  board: 'Das Mainboard', cpu: 'Prozessor (CPU)', ram: 'Arbeitsspeicher', chipset: 'Chipsatz', power: 'Strom & VRM', firmware: 'BIOS & UEFI',
  cmos: 'CMOS & RTC', clock: 'Takt', pcie: 'PCIe & Grafik', storage: 'Massenspeicher', io: 'Anschlüsse', cooling: 'Kühlung', diag: 'Fehlersuche', case: 'Einbau ins Gehäuse', bench: 'Netzteil prüfen', os: 'Betriebssysteme', mix: 'Gemischt (alle Themen)',
};
