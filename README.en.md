# QGIS Learn — Study & Architecture Documentation for QGIS

🌐 **Language / Lingua:** [Italiano](README.md) · **English**

Personal learning workspace to deeply understand the architecture, C++/Python modules, and internal mechanisms of **QGIS**, combining progressive bilingual documentation (IT / EN) with a structured dataset powering an interactive **React + TypeScript** learning web app.

> **Project Purpose & QGIS AI Policy Notice (QEP-408 / `AGENTS.md`)**
> This is an **independent, personal learning repository** created solely to study and understand the internal architecture of QGIS (documentation, C4 diagrams, and an interactive learning app). It is **not** official QGIS documentation. The QGIS source repository is accessed strictly in **read-only** mode; no files are modified in QGIS, and no AI-assisted code, text, or content from this repository is intended for pull requests, issues, comments, reviews, or any contributions to upstream QGIS repositories, in full compliance with [QGIS QEP-408](https://github.com/qgis/QGIS-Enhancement-Proposals/blob/master/qep-408-ai-tool-policy.md) and `AGENTS.md`.

---

## Bilingual Structure & Dual Diagram Strategy

All chapters, structured diagrams, manifest metadata, and official resources are maintained in both **Italian** (`docs/`) and **English** (`docs/en/`), and the web app includes an instant **IT / EN** toggle in the top navigation bar that switches both the UI and all documentation in place without losing your current route or study progress.

This repository adopts a **dual diagram strategy**:

- **On GitHub (`docs/NN_*.md` and `docs/en/NN_*.md`):** native **Mermaid C4** diagrams (`C4Context`, `C4Container`, `C4Component`, `sequenceDiagram`) rendered directly inside Markdown pages.
- **In the React + TypeScript app:** typed **structured JSON** diagrams in [`docs/diagrams/`](docs/diagrams/) (IT) and [`docs/en/diagrams/`](docs/en/diagrams/) (EN), indexed by [`docs/manifest.json`](docs/manifest.json) / [`docs/en/manifest.json`](docs/en/manifest.json) and typed in [`docs/types.ts`](docs/types.ts):
  - smooth pan & zoom, minimap, and C4 architectural boundaries;
  - clickable **C4 drill-down** (`L1 Context` → `L2 Container` → `L3 Component`) via `drill_down_diagram_id`;
  - interactive side inspector for nodes and edges (codebase metrics, real QGIS source paths, C++ classes, linked chapters);
  - architectural view filters (`all`, `desktop`, `headless`, `pyqgis`);
  - **interactive step-by-step stepper** for `sequence-flow` diagrams.

---

## Analyzed Snapshot

- **Reference repository:** `QGIS` (read-only)
- **Version:** QGIS **4.5.0 Master** (C++20, Qt 6 / PyQt6)
- **Reference branch / commit:** `master` @ `5efa25dd9fc`

---

## Documentation Index (English)

| # | Chapter | Status | Interactive C4 / Sequence Diagrams |
|---|---------|--------|------------------------------------|
| 01 | [QGIS Repository Overview & General Architecture](docs/en/01_panoramica_repository.md) | ✅ Completed | [C4 L1 Context](docs/en/diagrams/c4_l1_context.json), [C4 L2 Containers](docs/en/diagrams/c4_l2_containers.json) |
| 02 | [Startup Lifecycle, Singletons/Registries & `qgis_core` Fundamentals](docs/en/02_avvio_e_fondamenti_core.md) | ✅ Completed | [C4 L3 Core & Bridges](docs/en/diagrams/c4_l3_core_bridges.json), [Bootstrap Sequence](docs/en/diagrams/c4_l3_bootstrap_sequence.json) |
| 03 | [Data Providers, `QgsMapLayer`, Features & Geometries](docs/en/03_data_providers_e_modello_dati.md) | ✅ Completed | [C4 L3 Data Model & Providers](docs/en/diagrams/c4_l3_data_model_providers.json) |
| 04 | [2D Rendering Pipeline, Symbology, PAL & `QgsMapCanvas`](docs/en/04_rendering_2d_e_mapcanvas.md) | ✅ Completed | [C4 L3 Rendering 2D](docs/en/diagrams/c4_l3_rendering_2d.json), [Rendering Sequence](docs/en/diagrams/c4_l3_rendering_sequence.json) |
| 05 | [Python Bindings (SIP/PyQt6), `src/python` & Plugin Architecture](docs/en/05_bindings_pyqgis_e_plugin.md) | ✅ Completed | [C4 L3 PyQGIS & Plugins](docs/en/diagrams/c4_l3_pyqgis_plugins.json) |
| 06 | [`qgis_analysis`, Processing Framework & `qgis_process` CLI](docs/en/06_analysis_processing_e_cli.md) | ✅ Completed | [C4 L3 Processing & Analysis](docs/en/diagrams/c4_l3_processing_analysis.json) |
| 07 | [QGIS 3D (Qt3D) & QGIS Server (FastCGI/OGC)](docs/en/07_qgis_3d_e_server.md) | ✅ Completed | [C4 L3 3D & Server](docs/en/diagrams/c4_l3_3d_and_server.json) |
| 08 | [Build System (CMake/vcpkg) & Test Suite (`CTest`)](docs/en/08_build_cmake_vcpkg_e_test.md) | ✅ Completed | [C4 L3 Build & Testing](docs/en/diagrams/c4_l3_build_and_testing.json) |

### Official Reference Resources

- **[Official Resources & Reference Links](docs/en/risorse_ufficiali.md)** — curated official links for **QGIS** (C++/PyQGIS APIs, Cookbook, Developers Guide, QEP-408), **Qt 6 / PyQt6 / SIP**, **OSGeo libraries** (GDAL, PROJ, GEOS, PostGIS, SpatiaLite, PDAL, MDAL, OGC), and **toolchain** (C++20, CMake, vcpkg, Ninja, ccache, C4 Model).

---

## Repository File Structure

```text
QGIS_learn/
├── AI_STUDIO_SPEC.md              # Specification for the interactive React + TypeScript app
├── README.md                      # Main index (Italian)
├── README.en.md                   # Main index (English)
└── docs/
    ├── manifest.json              # Italian catalog (chapters, diagrams, modules, classes, glossary, flashcards)
    ├── types.ts                   # Official TypeScript interfaces for manifest & diagrams
    ├── 01_...md – 08_...md        # 8 Italian architecture chapters
    ├── risorse_ufficiali.md       # Official links directory (Italian)
    ├── diagrams/                  # 11 structured JSON diagrams (Italian)
    └── en/
        ├── manifest.json          # English catalog (matching IDs for instant IT/EN switching)
        ├── 01_...md – 08_...md    # 8 English architecture chapters
        ├── risorse_ufficiali.md   # Official links directory (English)
        └── diagrams/              # 11 structured JSON diagrams (English)
```
