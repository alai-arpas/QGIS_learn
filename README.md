# QGIS Learn — Studio e Documentazione del Progetto QGIS

Spazio personale di studio per comprendere in profondità l'architettura, i moduli C++/Python e i meccanismi interni di **QGIS**, costruendo documentazione progressiva e un dataset strutturato pronto per essere visualizzato/interrogato anche con un'app didattica (es. realizzata in **Google AI Studio**).

> **Nota sulla policy QGIS (QEP-408 / `AGENTS.md`)**
> Il repository QGIS (`../QGIS`) viene consultato **esclusivamente in sola lettura** a scopo didattico. Nessun file viene modificato in `../QGIS` e nessun codice o testo prodotto qui è destinato a contributi, PR, issue o review verso il progetto QGIS.

---

## Snapshot analizzato

- **Repository di riferimento:** `C:\Users\alai\__github_originali\QGIS` (sola lettura)
- **Versione:** QGIS **4.5.0 Master** (C++20, Qt 6 / PyQt6)
- **Branch / Commit di riferimento:** `master` @ `5efa25dd9fc`

---

## Indice della documentazione

| # | Documento | Stato | Argomento |
|---|-----------|-------|-----------|
| 01 | [Panoramica del repository e architettura generale](docs/01_panoramica_repository.md) | ✅ Completato | Struttura cartelle, stack tecnico, dipendenze, dimensioni dei moduli, mappa a strati di librerie ed eseguibili |
| 02 | [Ciclo di avvio, Singleton/Registry e fondamenti di `qgis_core`](docs/02_avvio_e_fondamenti_core.md) | ✅ Completato | Bootstrap da `main.cpp` all'event loop, `QgsApplication::init/initQgis/exitQgis`, `ApplicationMembers`, `QgsGui`, `QgsProject` e catena dei Bridge |
| 03 | *Data Providers, `QgsMapLayer`, Feature e Geometrie* | 🔜 Prossimo | `QgsDataProvider`, `QgsProviderRegistry`, `QgsVectorLayer`, `QgsFeatureIterator`, `QgsGeometry` e GEOS |
| 04 | *Pipeline di Rendering 2D, Symbology, PAL e `QgsMapCanvas`* | Pianificato | `QgsMapSettings`, `QgsMapRendererJob`, rendering multi-thread, renderer e label engine |
| 05 | *Bindings Python (SIP/PyQt6), `src/python` e Plugin* | Pianificato | Come C++ espone le API a PyQGIS e come Desktop carica i plugin Python/C++ |
| 06 | *`qgis_analysis`, Processing Framework e `qgis_process`* | Pianificato | Algoritmi C++ nativi, provider Processing Python ed esecuzione headless CLI |
| 07 | *QGIS 3D (Qt3D) e QGIS Server (FastCGI/OGC)* | Pianificato | Architettura scene 3D (`src/3d`) e servizi OGC (`src/server`) |
| 08 | *Build System (CMake/vcpkg) e Suite di Test (`CTest`)* | Pianificato | Come si compila, configura e testa QGIS |

---

## Struttura per l'app didattica (Google AI Studio)

Per facilitare la creazione di un programma di visualizzazione, navigazione e studio della documentazione:

- **Frontmatter YAML uniforme** in testa a ogni `docs/NN_*.md` (`id`, `order`, `title`, `subtitle`, `level`, `estimated_minutes`, `prerequisites`, `tags`, `qgis_paths`, `key_classes`).
- **Sezioni standard** in ogni capitolo: *Obiettivi di apprendimento*, diagrammi **Mermaid**, riferimenti reali a file/righe di QGIS, *Concetti da ricordare* e *Domande di verifica* (`<details>`).
- **Indice machine-readable:** [`docs/manifest.json`](docs/manifest.json) raccoglie in JSON capitoli, grafo dei moduli/dipendenze, schede delle classi principali, glossario e flashcard — direttamente importabile in un'app web/React generata con Google AI Studio.
