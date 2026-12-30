---
id: "06-analysis-processing-e-cli"
order: 6
title: "qgis_analysis, Processing Framework & qgis_process CLI"
subtitle: "QgsProcessingRegistry, 315 native C++ algorithms, .model3 workflows, Python/GDAL/GRASS/PDAL providers, and headless qgis_process execution"
level: "intermedio"
estimated_minutes: 25
prerequisites:
  - "03-data-providers-e-modello-dati"
tags:
  - "analysis"
  - "processing"
  - "qgis_process"
  - "cli"
  - "headless"
  - "native-algorithms"
  - "models"
  - "pdal"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "src/core/processing/qgsprocessingregistry.h"
  - "src/core/processing/qgsprocessingalgorithm.h"
  - "src/analysis/CMakeLists.txt"
  - "src/analysis/processing/qgsnativealgorithms.h"
  - "src/process/main.cpp"
  - "src/process/qgsprocess.cpp"
  - "python/plugins/processing/"
key_classes:
  - "QgsProcessingRegistry"
  - "QgsProcessingProvider"
  - "QgsProcessingAlgorithm"
  - "QgsProcessingFeatureBasedAlgorithm"
  - "QgsProcessingModelAlgorithm"
  - "QgsProcessingContext"
  - "QgsProcessingFeedback"
  - "QgsNativeAlgorithms"
  - "QgsPdalAlgorithms"
  - "QgsProcessingExec"
diagram_ids:
  - "c4-l3-processing-analysis"
---

# 06 — `qgis_analysis`, Processing Framework & `qgis_process` CLI

The **Processing** framework is the backbone of geospatial analysis in QGIS: it lets users run hundreds of C++ and Python algorithms uniformly from the Desktop GUI, graphical models (`.model3`), PyQGIS scripts, or a headless terminal via **`qgis_process`**.

## Learning Objectives

By the end of this chapter you will be able to:
- Explain how Processing is split across 4 layers (`qgis_core`, `qgis_analysis`, `qgis_gui` + `python/plugins/processing`, `src/process`).
- Explain the `QgsProcessingRegistry` → `QgsProcessingProvider` → `QgsProcessingAlgorithm` model (with `create()`, `initAlgorithm()`, `processAlgorithm()`).
- Distinguish **native C++ algorithms** (315 files in `src/analysis/processing/` + PDAL + 3D) from Python providers (`gdal`, `grass`, `qgis`, user scripts) and models (`QgsProcessingModelAlgorithm`).
- Understand how `qgis_process` (`QgsProcessingExec`) runs algorithms headlessly from the command line with text or `--json` output.

---

## 1. C4 Level 3 Architecture — Processing Framework, `qgis_analysis` & `qgis_process`

> **Interactive version (React + TypeScript App):** explore the Processing ecosystem in [`docs/en/diagrams/c4_l3_processing_analysis.json`](diagrams/c4_l3_processing_analysis.json) with filters for native C++ stack, headless CLI, and models/Python.

```mermaid
C4Component
    title Processing Framework, qgis_analysis & qgis_process CLI (C4 Level 3)

    Container_Boundary(hosts_p, "Execution Hosts") {
        Component(pcli, "qgis_process (QgsProcessingExec)", "src/process/", "Headless CLI: list, help, run, plugins, --json output")
        Component(pgui, "Processing Toolbox & Model Designer", "qgis_gui + python/plugins/processing", "Auto-generates parameter dialogs, batch UI, and .model3 graphs")
    }

    Container_Boundary(core_p, "qgis_core — Headless Processing Engine") {
        Component(preg, "QgsProcessingRegistry", "QgsApplication::processingRegistry()", "Registers providers, algorithms, parameter types, and outputs")
        Component(palg, "QgsProcessingAlgorithm / Model", "Base Contract", "create(), initAlgorithm(), processAlgorithm(ctx, feedback)")
        Component(pctx, "QgsProcessingContext & Feedback", "State & Cancellation", "Manages temporary layers, CRS, threading, and progress")
    }

    Container_Boundary(ana_p, "qgis_analysis & Providers") {
        Component(nat, "QgsNativeAlgorithms (315 C++ alg.)", "src/analysis/processing/", "Buffer, Clip, FixGeometries, Coverage, SQL, Raster, Mesh...")
        Component(pdal, "QgsPdalAlgorithms & Qgs3DAlgorithms", "src/analysis + src/3d", "Point Cloud processing (PDAL/wrench) and 3D algorithms")
        Component(eng, "Specialized Analysis Engines", "src/analysis/", "RasterCalc (Flex/Bison), Interpolation, Network/Dijkstra, Georeferencing")
        Component(pyp, "Python Providers (GDAL / GRASS / QGIS)", "python/plugins/", "External wrappers, user scripts, and .model3 workflows")
    }

    Rel(pcli, preg, "Registers C++ providers and loads plugins")
    Rel(pgui, preg, "Queries algorithms and builds UI")
    Rel(preg, nat, "native:* provider")
    Rel(preg, pdal, "pdal:* and 3d:* providers")
    Rel(preg, pyp, "gdal:*, grass:*, qgis:*, model:* providers")
    Rel(nat, palg, "Implements")
    Rel(nat, eng, "Uses C++ engines")
    Rel(palg, pctx, "Uses context, FeatureSource, and FeatureSink")
```

---

## 2. The 4 Layers of the Processing Framework

Historically Processing began as a Python plugin (SEXTANTE); today most of its architecture lives in C++ for performance, multi-threading, and headless execution:

1. **`qgis_core` (`src/core/processing/`):** holds the abstract interfaces and the central `QgsProcessingRegistry` (owned by `QgsApplication::processingRegistry()`). Parameter types (`QgsProcessingParameterDefinition`), thread-safe sources (`QgsProcessingFeatureSource`), output sinks (`QgsFeatureSink`), and the model engine (`QgsProcessingModelAlgorithm`) also live here.
2. **`qgis_analysis` (`src/analysis/`):** headless C++ library containing:
   - **`QgsNativeAlgorithms`** (`src/analysis/processing/qgsnativealgorithms.h`): **315 native C++ algorithms** (`qgsalgorithm*.cpp`) prefixed with `native:` (geometry, topological validation/repair, coverage cleaning, raster, mesh, SQL, geocoding, vector tiles, etc.).
   - **`QgsPdalAlgorithms`**: native point cloud algorithms (LAS/LAZ/COPC/EPT) powered by PDAL / `pdal_wrench`.
   - **Dedicated C++ analytical subsystems** (`src/analysis/CMakeLists.txt`):
     - `raster/`: raster calculator with Flex/Bison parser (`qgsrastercalcparser.yy`)
     - `interpolation/`: IDW, TIN, Clough-Tocher, dual-edge triangulation
     - `network/`: road graphs and shortest paths (`QgsGraphAnalyzer`, Dijkstra)
     - `georeferencing/`: GCP transforms, least squares, vector warper
     - `mesh/` and `vector/`: advanced mesh and geometry analytics
3. **`qgis_gui` + `python/plugins/processing/`:** the Python `processing` plugin (alongside `gdalprovider`, `grassprovider`, `qgisprovider`) builds the **Processing Toolbox**, **Model Designer**, **Batch Processing**, execution history, and **automatically generates parameter dialogs** by inspecting each algorithm's `parameterDefinitions()`!
4. **`src/process/` (`qgis_process`):** dedicated headless CLI executable for server, CI, and batch automation.

---

## 3. Anatomy of `QgsProcessingAlgorithm`

From `src/core/processing/qgsprocessingalgorithm.h`:

- **Non-copyable, cloned via `create()`:** algorithms registered in `QgsProcessingRegistry` act as *prototypes*. Before every run QGIS calls `alg->create(configuration)` to obtain a clean, freshly initialized instance (critical for running the same algorithm multiple times in parallel or inside a model!).
- **Unique `provider:name` ID:** e.g. `native:buffer`, `gdal:warp`, `pdal:clip`, `qgis:exportaddgeometrycolumns`.
- **Execution lifecycle:**
  1. `initAlgorithm(configuration)`: declares inputs (`addParameter(...)`) and outputs (`addOutput(...)`).
  2. `prepareAlgorithm(parameters, context, feedback)`: optional setup on the **main thread** (e.g. accessing `QgsProject`).
  3. `processAlgorithm(parameters, context, feedback)`: executes the core computation on a **background thread** (`QgsTask`), checking `feedback->isCanceled()` and updating `feedback->setProgress(...)`.
  4. `postProcessAlgorithm(context, feedback)`: optional finalization on the main thread.
- **Specialized subclasses:**
  - **`QgsProcessingFeatureBasedAlgorithm`**: template pattern for algorithms transforming one feature at a time (automatically enables **in-place editing** on the selected layer!).
  - **`QgsProcessingModelAlgorithm`**: represents an entire directed graph of linked algorithms (`.model3`), which is itself a `QgsProcessingAlgorithm` composable inside other models!

---

## 4. How `qgis_process` Works (`src/process/qgsprocess.cpp`)

`qgis_process` showcases QGIS's headless architecture (`src/process/qgsprocess.cpp:278-625`):

1. Initializes `QgsApplication` in headless mode (honoring `--profile` / `--profiles-path` just like Desktop).
2. Immediately registers the C++ providers into `QgsApplication::processingRegistry()`:
   - `QgsNativeAlgorithms` (line 278)
   - `Qgs3DAlgorithms` (line 280, when built with `HAVE_3D`)
   - `QgsPdalAlgorithms` (line 282)
   - `QgsProcessingModelProvider` (line 619, profile `.model3` models)
3. When needed (`list`, `help`, `run`, `plugins`), `QgsProcessingExec::loadPlugins()` optionally loads enabled Python plugins (e.g. `gdalprovider`, `grassprovider`, user plugins declaring `hasProcessingProvider=yes` in `metadata.txt`).
4. Uses **`ConsoleFeedback`** (a `QgsProcessingFeedback` subclass) that formats progress, info, warnings, and errors both for human terminals and as **structured JSON (`--json`)** via `nlohmann::json`, ideal for CI/CD pipelines and external integrations.

---

## Key Takeaways

- Processing is decoupled into 4 layers: infrastructure in `qgis_core`, 315 C++ algorithms and analytical engines in `qgis_analysis`, UI/wrappers in `qgis_gui` + `python/plugins/processing`, and headless CLI in `qgis_process`.
- Algorithms in `QgsProcessingRegistry` are non-copyable prototypes: every execution calls `create()` to isolate state.
- `QgsProcessingModelAlgorithm` inherits from `QgsProcessingAlgorithm`: a `.model3` workflow can run from GUI, PyQGIS, `qgis_process`, or nested inside another model.
- `qgis_process` directly registers `QgsNativeAlgorithms`, `Qgs3DAlgorithms`, `QgsPdalAlgorithms`, and `QgsProcessingModelProvider`, supporting machine-readable `--json` output.

---

## Review Questions

<details>
<summary>1. Why does <code>QgsProcessingAlgorithm</code> have a deleted copy constructor and use <code>create()</code> instead?</summary>
Because the instance registered in <code>QgsProcessingRegistry</code> acts as an immutable prototype. Calling <code>create(configuration)</code> produces a fresh, isolated instance initialized for a single run (safe for concurrent threads and nested models).
</details>

<details>
<summary>2. Where do <code>native:*</code> algorithms live and how many exist in QGIS 4.5?</summary>
They live in C++ inside the headless <code>qgis_analysis</code> library (<code>src/analysis/processing/qgsalgorithm*.cpp</code>, 315 files in QGIS 4.5) and are exposed by the <code>QgsNativeAlgorithms</code> provider.
</details>

<details>
<summary>3. Why can an algorithm subclassing <code>QgsProcessingFeatureBasedAlgorithm</code> edit a layer "in-place"?</summary>
Because it operates feature-by-feature on geometries/attributes through a standardized contract, letting the Processing framework apply results directly into the input layer's <code>QgsVectorLayerEditBuffer</code> instead of creating a brand-new layer.
</details>

<details>
<summary>4. How does <code>qgis_process</code> run on a Linux server with no graphical display?</summary>
It links only headless libraries (<code>qgis_core</code>, <code>qgis_analysis</code>, optional <code>qgis_3d</code>, and <code>qgispython</code>), registers C++ providers, and loads compatible Processing plugins using <code>ConsoleFeedback</code> (text or <code>--json</code>) instead of Qt GUI widgets.
</details>
