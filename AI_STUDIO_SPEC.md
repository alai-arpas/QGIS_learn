# Specifiche per Google AI Studio — App Didattica `QGIS Learn` (React + TypeScript)

Questo file fornisce le direttive architetturali per l'applicazione web di visualizzazione e apprendimento della documentazione di **QGIS Learn**, sviluppata in **React + TypeScript** tramite **Google AI Studio**.

---

## 1. Stack tecnologico richiesto

- **Framework:** React 18/19 + **TypeScript** (`strict: true`)
- **Tipi condivisi:** importare o allinearsi alle interfacce definite in [`docs/types.ts`](docs/types.ts)
- **Dati sorgente:**
  - Catalogo principale: [`docs/manifest.json`](docs/manifest.json)
  - Capitoli Markdown (con frontmatter YAML): `docs/NN_*.md`
  - Diagrammi strutturati interattivi (JSON): `docs/diagrams/*.json`

---

## 2. Strategia Duale per i Diagrammi (Scelta Fondamentale)

Questo repository adotta **due rappresentazioni complementari dei diagrammi**:

| Contesto | Formato usato | Obiettivo |
|----------|---------------|-----------|
| **Lettura su GitHub** (`docs/NN_*.md`) | **Mermaid C4** (`C4Context`, `C4Container`, `C4Component`, `sequenceDiagram`) | Leggibilità immediata e nativa direttamente nell'interfaccia GitHub |
| **App React + TypeScript (Google AI Studio)** | **JSON strutturato** (`docs/diagrams/*.json`) tipizzato in `docs/types.ts` | Visualizzazione **interattiva, navigabile e ispezionabile**, evitando SVG Mermaid statici poco leggibili |

### Requisiti per il Diagram Viewer nell'app React + TypeScript

Quando costruisci o aggiorni l'applicazione in Google AI Studio:

1. **Non limitarti a renderizzare i blocchi Mermaid come immagini statiche** per i diagrammi architetturali principali: leggi i file strutturati elencati in `manifest.json -> diagrams` (`docs/diagrams/*.json`).
2. **Usa un renderer interattivo React + TypeScript** (consigliato: **`@xyflow/react` (React Flow)** con layout gerarchico automatico es. `dagre` / `elkjs`, oppure un canvas SVG React interattivo con pan & zoom):
   - **Pan & Zoom fluido** con minimappa e bottone *Fit to View*.
   - **Boundary / Gruppi C4 visivi** (`boundaries` nel JSON) con colori distinti per livello (`application`, `bridge`, `ui`, `domain`, `core`, `external`).
   - **Drill-down C4**: cliccando un nodo che ha `drill_down_diagram_id` (es. `qgis_core` in C4 L2 → apre C4 L3), l'utente naviga tra i livelli C4 (L1 Contesto → L2 Container → L3 Componenti) con breadcrumb.
   - **Pannello Ispettore laterale (Node/Edge Inspector)**: cliccando un nodo o un arco mostra descrizione, tecnologia, percorsi reali nel repo QGIS (`qgis_paths`), statistiche (numero file C++/UI/SIP), classi collegate (`related_classes`) e link al capitolo Markdown corrispondente.
   - **Filtri interattivi**: filtrare nodi/archi per strato architetturale (es. mostra solo percorso *Headless* vs *Desktop* vs *PyQGIS*).
3. **Diagrammi di sequenza / flussi (`kind: "sequence-flow"`):**
   - Oltre alla vista grafica, offri uno **Stepper interattivo passo-passo** (*Avanti / Indietro / Auto-play*) che evidenzia lo step attivo (`steps[]`), mostra l'attore chiamante (`from`), il destinatario (`to`), il file/riga reale in QGIS (`source_ref`) e la spiegazione tecnica.
4. **Fallback Mermaid:** per eventuali diagrammi secondari presenti solo nel Markdown, puoi comunque offrire il rendering Mermaid con zoom/modale a schermo intero.

---

## 3. Funzionalità consigliate dell'App Didattica

1. **Mappa del Percorso (Learning Path):** lista capitoli da `manifest.json -> chapters` + `planned_chapters` con prerequisiti, livello, tempo stimato e tracking locale (`localStorage`) dello stato di studio.
2. **Lettore Capitoli Markdown:** parsing frontmatter YAML, indice laterale (TOC), link incrociati alle schede classe e toggle tra *Vista Documento* e *Vista Diagramma Interattivo*.
3. **Esploratore Classi & Moduli:** ricerca e filtro su `manifest.json -> classes` e `manifest.json -> modules`, evidenziando il modulo nel diagramma C4.
4. **Glossario & Flashcard Interattive:** modalità ripasso/quiz usando `manifest.json -> glossary` e `manifest.json -> flashcards` (filtrabili per capitolo).

---

## 4. Vincolo di Policy del Progetto

Ricorda sempre nell'UI (es. nel footer o nella pagina Info) che `QGIS_learn` è un progetto **esclusivamente didattico** basato su lettura del repository QGIS, nel pieno rispetto della policy QEP-408 (`AGENTS.md`) che vieta contributi assistiti da AI verso QGIS.
