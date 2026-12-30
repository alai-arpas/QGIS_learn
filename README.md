# QGIS Learn — Studio e Documentazione del Progetto QGIS

🌐 **Lingua / Language:** **Italiano** · [English](README.en.md)

Spazio personale di studio bilingue (IT / EN) per comprendere in profondità l'architettura, i moduli C++/Python e i meccanismi interni di **QGIS**, costruendo documentazione progressiva e un dataset strutturato pronto per un'app didattica interattiva in **React + TypeScript** (sviluppata con **Google AI Studio**).

> **Nota sullo scopo del progetto e policy QGIS (QEP-408 / `AGENTS.md`)**
> Questo è un repository **personale, indipendente ed esclusivamente didattico** creato per studiare l'architettura di QGIS. Non è documentazione ufficiale del progetto QGIS. Il repository QGIS (`../QGIS`) viene consultato **esclusivamente in sola lettura**; nessun file viene modificato in QGIS e nessun codice, testo o materiale prodotto qui è destinato a pull request, issue, review o contributi verso i repository ufficiali di QGIS.

> **Project Purpose & QGIS AI Policy Notice (English)**
> This is an **independent, personal learning repository** created solely to study and understand the internal architecture of QGIS (documentation, C4 diagrams, and an interactive learning app). It is **not** official QGIS documentation. The QGIS source repository is accessed strictly in **read-only** mode; no files are modified in QGIS, and no AI-assisted code, text, or content from this repository is intended for pull requests, issues, comments, reviews, or any contributions to upstream QGIS repositories, in full compliance with [QGIS QEP-408](https://github.com/qgis/QGIS-Enhancement-Proposals/blob/master/qep-408-ai-tool-policy.md) and `AGENTS.md`.

---

## Istruzioni per Google AI Studio (App React + TypeScript)

> **Se stai aprendo questo repository da Google AI Studio**, leggi prima [`AI_STUDIO_SPEC.md`](AI_STUDIO_SPEC.md) e [`docs/types.ts`](docs/types.ts).

Questo repository adotta una **strategia duale per i diagrammi**:

- **Su GitHub (`docs/NN_*.md`):** diagrammi **Mermaid C4** (`C4Context`, `C4Container`, `C4Component`, `sequenceDiagram`) per una lettura chiara e nativa direttamente nelle pagine Markdown di GitHub.
- **Nell'app React + TypeScript (Google AI Studio):** diagrammi **JSON strutturati e tipizzati** in [`docs/diagrams/`](docs/diagrams/) (indicizzati in [`docs/manifest.json`](docs/manifest.json) e tipizzati in [`docs/types.ts`](docs/types.ts)) per offrire una **visualizzazione interattiva superiore** (es. con `@xyflow/react` / React Flow):
  - pan & zoom fluido, minimappa e gruppi/boundary C4;
  - **drill-down C4** cliccabile (`L1 Context` → `L2 Container` → `L3 Component`) via `drill_down_diagram_id`;
  - pannello ispettore laterale su nodi/archi (metriche, percorsi reali nel repo QGIS, classi, link ai capitoli);
  - filtri per vista (`all`, `desktop`, `headless`, `pyqgis`);
  - **stepper interattivo** per i diagrammi `sequence-flow`.

---

## Snapshot analizzato

- **Repository di riferimento:** `C:\Users\alai\__github_originali\QGIS` (sola lettura)
- **Versione:** QGIS **4.5.0 Master** (C++20, Qt 6 / PyQt6)
- **Branch / Commit di riferimento:** `master` @ `5efa25dd9fc`

---

## Indice della documentazione

| # | Documento | Stato | Diagrammi C4 / Interattivi |
|---|-----------|-------|----------------------------|
| 01 | [Panoramica del repository e architettura generale](docs/01_panoramica_repository.md) | ✅ Completato | [C4 L1 Context](docs/diagrams/c4_l1_context.json), [C4 L2 Containers](docs/diagrams/c4_l2_containers.json) |
| 02 | [Ciclo di avvio, Singleton/Registry e fondamenti di `qgis_core`](docs/02_avvio_e_fondamenti_core.md) | ✅ Completato | [C4 L3 Core & Bridges](docs/diagrams/c4_l3_core_bridges.json), [Bootstrap Sequence](docs/diagrams/c4_l3_bootstrap_sequence.json) |
| 03 | [Data Providers, `QgsMapLayer`, Feature e Geometrie](docs/03_data_providers_e_modello_dati.md) | ✅ Completato | [C4 L3 Data Model & Providers](docs/diagrams/c4_l3_data_model_providers.json) |
| 04 | [Pipeline di Rendering 2D, Symbology, PAL e `QgsMapCanvas`](docs/04_rendering_2d_e_mapcanvas.md) | ✅ Completato | [C4 L3 Rendering 2D](docs/diagrams/c4_l3_rendering_2d.json), [Rendering Sequence](docs/diagrams/c4_l3_rendering_sequence.json) |
| 05 | [Bindings Python (SIP/PyQt6), `src/python` e Architettura Plugin](docs/05_bindings_pyqgis_e_plugin.md) | ✅ Completato | [C4 L3 PyQGIS & Plugins](docs/diagrams/c4_l3_pyqgis_plugins.json) |
| 06 | [`qgis_analysis`, Processing Framework e `qgis_process` CLI](docs/06_analysis_processing_e_cli.md) | ✅ Completato | [C4 L3 Processing & Analysis](docs/diagrams/c4_l3_processing_analysis.json) |
| 07 | [QGIS 3D (Qt3D) e QGIS Server (FastCGI/OGC)](docs/07_qgis_3d_e_server.md) | ✅ Completato | [C4 L3 3D & Server](docs/diagrams/c4_l3_3d_and_server.json) |
| 08 | [Build System (CMake/vcpkg) e Suite di Test (`CTest`)](docs/08_build_cmake_vcpkg_e_test.md) | ✅ Completato | [C4 L3 Build & Testing](docs/diagrams/c4_l3_build_and_testing.json) |

### Risorse ufficiali di approfondimento

- **[Risorse Ufficiali e Link di Riferimento](docs/risorse_ufficiali.md)** — raccolta dei link ufficiali a **QGIS** (API C++/PyQGIS, Cookbook, Developers Guide, QEP-408), **Qt 6 / PyQt6 / SIP**, **librerie OSGeo** (GDAL, PROJ, GEOS, PostGIS, SpatiaLite, PDAL, MDAL, OGC) e **toolchain** (C++20, CMake, vcpkg, Ninja, ccache, C4 Model).

---

## Struttura dei file nel repository

```text
QGIS_learn/
├── AI_STUDIO_SPEC.md              # Direttive per l'app React + TypeScript in Google AI Studio
├── README.md                      # Indice generale e istruzioni rapide
└── docs/
    ├── manifest.json              # Catalogo JSON (app_target, capitoli, diagrammi, moduli, classi, glossario, flashcard)
    ├── types.ts                   # Interfacce TypeScript ufficiali per manifest e diagrammi
    ├── 01_panoramica_repository.md
    ├── 02_avvio_e_fondamenti_core.md
    ├── 03_data_providers_e_modello_dati.md
    ├── 04_rendering_2d_e_mapcanvas.md
    ├── 05_bindings_pyqgis_e_plugin.md
    ├── 06_analysis_processing_e_cli.md
    ├── 07_qgis_3d_e_server.md
    ├── 08_build_cmake_vcpkg_e_test.md
    ├── risorse_ufficiali.md
    └── diagrams/
        ├── c4_l1_context.json
        ├── c4_l2_containers.json
        ├── c4_l3_core_bridges.json
        ├── c4_l3_bootstrap_sequence.json
        ├── c4_l3_data_model_providers.json
        ├── c4_l3_rendering_2d.json
        ├── c4_l3_rendering_sequence.json
        ├── c4_l3_pyqgis_plugins.json
        ├── c4_l3_processing_analysis.json
        ├── c4_l3_3d_and_server.json
        └── c4_l3_build_and_testing.json
```
