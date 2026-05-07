# SprintOS — DevOps Sprint Analytics

Webová aplikace pro týdenní/sprintové reportování výkonnosti DevOps týmu.  
Běží **čistě v prohlížeči** (žádný server, žádné API), data se ukládají do `localStorage`.

## Funkce

- 📊 Přehled sprintu — výkon, koláčový graf, tabulka týmu
- 👥 Detail každého člověka — docházka, DevOps tasky, požadavky, aktivity mimo plán
- ✅ DevOps tasky — stav, odhad vs. Clockify, zbývající práce
- 📋 Požadavky — záznamy s 6místným ID (požadavkový systém)
- ⚠️ Nezalogované tasky — aktivní tasky bez Clockify záznamu
- 📅 Docházka — matice přítomnosti za sprint
- ⚡ Kapacita — přítomné dny × 6h × FTE vs. Remaining Work
- 📈 Historie — trendy výkonnosti přes sprinty, export/import dat

## Spuštění

```bash
# Klonuj repozitář
git clone https://github.com/tvuj-ucet/sprint-analytics.git
cd sprint-analytics

# Spusť lokální server (nutný kvůli ES modules)
npx serve .
# nebo
python3 -m http.server 8080
# nebo použij Live Server extension ve VS Code
```

Otevři `http://localhost:3000` (nebo 8080).

> ⚠️ Aplikace používá ES Modules — **nelze otevřít přes `file://`**, nutný HTTP server.

## GitHub Pages

1. V repozitáři → Settings → Pages
2. Source: `Deploy from a branch` → `main` → `/ (root)`
3. Aplikace bude dostupná na `https://tvuj-ucet.github.io/sprint-analytics/`

## Vstupní soubory (každý sprint)

### 1. DevOps CSV
Export Work Items z Azure DevOps. Nutné sloupce:
`ID, Work Item Type, Title, State, Assigned To, Effort, Remaining Work, Completed Work`

### 2. Clockify CSV
*Detailed Time Report* z Clockify za celé období sprintu.  
Nutné sloupce: `User, Project, Description, Start Date, Duration (decimal)`

**Konvence popisů:**
- `#1234 popis` nebo `popis #1234` → DevOps task (≤5 číslic)
- `#229916 popis` nebo `Požadavek: popis (#229916)` → Požadavek (≥6 číslic)
- Vše ostatní → Ostatní aktivity (bez # = mimo plán)
- Tasky obsahující „schůzky" jsou automaticky ignorovány

### 3. Evidence nepřítomnosti HTML
HTML export z Intraportálu VUT (nebo podobného systému).  
Lze nahrát **1 nebo 2 soubory** (na předělu měsíců).

**Pravidlo přítomnosti:**
- Prázdná buňka nebo `HO` → přítomen (počítá se do kapacity)
- `D` (dovolená), `L` (lékař), `OČR`, `SBO`, `DLP` → absence (snižuje kapacitu)

## Konfigurace FTE

Upravte soubor `src/parser.js`, sekce `FTE_CONFIG`:

```js
export const FTE_CONFIG = {
  'Michal Adámek':    1.0,
  'Radka Havelková':  0.5,   // 0.5 FTE = 3h/den = 100%
  'Konstantin Kokh':  0.8,   // 0.8 FTE = 4.8h/den = 100%
  // ...
};
```

Přidat/odebrat zaměstnance úpravou `ATT_TO_CLOCK` a `FTE_CONFIG`.

## Výpočet výkonu

```
Kapacita = přítomné dny × 6h × FTE
Výkon %  = vykázané hodiny (Clockify) / kapacita × 100
```

Výkon může překročit 100 % — normální stav pro aktivní sprinty.

## Export / Import dat

Data jsou uložena v `localStorage` prohlížeče.  
Pro zálohování nebo přenos:
- **Ctrl+E** → stáhne JSON backup
- **Ctrl+I** nebo tlačítko v Historii → importuje JSON backup

## Struktura projektu

```
sprint-analytics/
├── index.html          # Hlavní aplikace (single-page)
├── src/
│   ├── parser.js       # Parser CSV/HTML, výpočet SprintData
│   └── store.js        # localStorage CRUD pro sprinty
└── README.md
```

## Prohlížeče

Chrome 90+, Firefox 90+, Safari 15+, Edge 90+  
(vyžaduje ES Modules + DOMParser)
