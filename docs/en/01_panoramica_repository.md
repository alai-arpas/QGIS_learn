---
id: "01-panoramica-repository"
order: 1
title: "QGIS Repository Overview & General Architecture"
subtitle: "Directory layout, tech stack, dependencies, module scale, and layered architecture"
level: "base"
estimated_minutes: 15
prerequisites: []
tags:
  - "architecture"
  - "cmake"
  - "modules"
  - "dependencies"
  - "overview"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "CMakeLists.txt"
  - "src/CMakeLists.txt"
  - "python/CMakeLists.txt"
  - "src/core/qgsapplication.h"
  - "src/core/qgsmaplayer.h"
  - "src/core/project/qgsproject.h"
  - "src/providers/CMakeLists.txt"
  - "src/server/CMakeLists.txt"
key_classes:
  - "QgsApplication"
  - "QgsProject"
  - "QgsMapLayer"
  - "QgsDataProvider"
  - "QgsMapCanvas"
diagram_ids:
  - "c4-l1-context"
  - "c4-l2-containers"
---

# 01 — QGIS Repository Overview & General Architecture

Initial read-only analysis of the QGIS repository at version **4.5.0 Master** (`master` @ `5efa25dd9fc`).

## Learning Objectives

By the end of this chapter you will be able to:
- Navigate the directory structure of the QGIS codebase.
- Distinguish the technology stack and required vs. optional geospatial dependencies.
- Understand the layered separation between headless libraries (`qgis_core`, `qgis_analysis`), UI libraries (`qgis_gui`, `qgis_3d`, `qgis_quick`), and application hosts (`qgis`, `qgis_server`, `qgis_process`, PyQGIS).
- Recognize the foundational concepts: `QgsApplication`, `QgsProject`, the 9 `QgsMapLayer` types, and the split between core and dynamic providers.

---

## 1. Technical Project Identity

Inspecting the root `CMakeLists.txt` reveals the structural characteristics of the current branch:

- **Version:** `4.5.0` (`QGIS_VERSION_INT = 40500`, release `Master`)
- **Primary language:** **C++20** (`CMAKE_CXX_STANDARD 20`, required)
- **UI & core framework:** **Qt 6** (minimum `6.4.0`: Core, Gui, Widgets, Network, Xml, Svg, Concurrent, Test, Sql; optional: PrintSupport, Positioning, SerialPort, 3D*, WebEngineCore, Qml/Quick, WaylandClient)
- **Scripting & bindings:** **Python 3** + **PyQt6** + **SIP** (`sip >= 5.0.0, < 7`)
- **Build system:** **CMake** (`>= 3.22.0`), **vcpkg** support (SDK or local), `ccache`, Precompiled Headers (PCH), `CTest`
- **License:** GNU GPL v2 or later (with the Qt exception in `Exception_to_GPL_for_Qt.txt`)

### Key Dependencies (Geospatial & Core)

| Category | Libraries | Role in QGIS |
|----------|-----------|--------------|
| **Required geospatial** | **GDAL/OGR**, **PROJ** (`>= 8.1`), **GEOS**, **SQLite3**, **libspatialindex** (`< 2.1`) | Raster and vector I/O, coordinate reference systems and reprojections, topological geometry operations, local storage, R-tree spatial indexes |
| **Parsers / Formats** | **Flex** (`>= 2.6`), **Bison** (`>= 2.4`), **Expat**, **LibZip**, **Protobuf**, **zlib**, **nlohmann_json**, **exiv2** | Expression/SQL/calculator parsers, `.qgz` archives, vector tiles (MVT/MBTiles), JSON, EXIF metadata |
| **Optional geospatial** | **SpatiaLite**, **PostgreSQL/PostGIS**, **PDAL**, **MDAL**, **SFCGAL** (`>= 2.0`), **GeographicLib**, **Draco**, **ZSTD**, **LazPerf** | Spatial databases, Point Cloud (LAS/LAZ/EPT/COPC), Mesh (NetCDF/GRIB), 3D and geodesic geometries |
| **UI / Security / Server** | **QScintilla2**, **Qwt** (`>= 6.2`), **Qt6Keychain**, **QCA** (`qca-ossl`), **FastCGI (Fcgi)**, **OpenCL** | Code editor, charts, secure credentials and auth encryption, QGIS Server, GPU acceleration |

> **Note from `CMakeLists.txt`:** QGIS generates **6 Flex/Bison parsers** at build time:
> 1. `QgsExpression` (`src/core/qgsexpressionparser.yy`) — QGIS expression engine
> 2. `QgsSqlStatement` (`src/core/qgssqlstatementparser.yy`) — SQL query analysis
> 3. `QgsMeshCalc` (`src/core/mesh/qgsmeshcalcparser.yy`) — mesh calculator
> 4. `QgsEsriArcade` (`src/core/providers/arcgis/qgsesriarcadescriptparser.yy`) — Arcade scripts
> 5. `QgsVbScript` (`src/core/providers/arcgis/qgsvbscriptparser.yy`) — ArcGIS VBScript
> 6. `QgsRasterCalc` (`src/analysis/raster/qgsrastercalcparser.yy`) — raster calculator

---

## 2. Repository Root Structure

| Directory / File | Purpose |
|------------------|---------|
| `src/` | All C++ source code: libraries (`core`, `gui`, `analysis`, `3d`, `server`, `quickgui`), executables (`app`, `process`, `crssync`, `crashhandler`), providers, C++ plugins, auth, `.ui` files |
| `python/` | SIP bindings (`PyQt6/`), Python console, plugin installer, core Python plugins (`processing`, `db_manager`, `MetaSearch`, GDAL/GRASS/QGIS providers), testing helpers |
| `tests/` | Automated C++ and Python test suites (`src/`), benchmarks (`bench/`), style/layout checks (`code_layout/`), test datasets (`testdata/`) |
| `external/` | Vendored/embedded third-party libraries (e.g. `nlohmann`, `mdal`, `lazperf`, `untwine`, `pdal_wrench`, `libdxfrw`, `PDF4QT`, `blend2d`, `qwt-6.3.0`, `inja`, `nanoarrow`, `tinygltf`, `earcut`, `poly2tri`, `rtree`, `nmea`) |
| `resources/` | Runtime resources: CRS/ellipsoid data (`data/`), color palettes (`cpt-city-qgis-min/`, `palettes/`), expression function help (`function_help/`), themes, OpenCL programs, 3D and server assets |
| `cmake/` & `cmake_templates/` | `Find*.cmake` modules, SIP/Python macros (`SIPMacros.cmake`, `PythonMacros.cmake`), `qgsconfig.h.in` and `CTestCustom.cmake.in` templates |
| `doc/` | Doxygen documentation (`*.dox`), design docs (`design/`), credits and licenses |
| `i18n/` & `.tx/` | Qt translations (`.ts`) and Transifex configuration |
| `images/` | Icons, splash screen, cartographic SVGs, and graphic assets |
| `scripts/` | Maintenance scripts, pre-commit hooks, SIP generation/verification, PyQt5→PyQt6 migration |
| `ms-windows/`, `linux/`, `debian/`, `rpm/`, `nix/`, `vcpkg/`, `platform/` | Packaging, toolchains, and OS-specific configurations |
| `.ci/`, `.github/`, `.docker/` | CI/CD pipelines, GitHub Actions workflows, and Docker images |

---

## 3. Codebase Scale (Actual Census)

### C++ and UI Code in `src/`

| Module (`src/<mod>`) | `.cpp`/`.c`/`.h`/`.hpp` Files | `.ui` Files | Role |
|----------------------|------------------------------:|------------:|------|
| `core` | 2,162 | 0 | `qgis_core` library: data model, geometries, CRS, projects, rendering, expressions, core providers |
| `gui` | 1,643 | 0 | `qgis_gui` library: `QgsMapCanvas`, reusable widgets, attribute editors, map tools, dialogs |
| `analysis` | 862 | 0 | `qgis_analysis` library: native Processing algorithms, raster calc, interpolation, network, georeferencing |
| `app` | 677 | 0 | `qgis` Desktop application (`main.cpp`, `QgisApp`, main window, menus, actions, docks) |
| `ui` | 0 | 563 | Qt Designer interface definitions (`.ui`) used by `gui` and `app` |
| `providers` | 442 | 3 | Dynamic data access plugins (PostGIS, SpatiaLite, WMS/WFS/WCS, MSSQL, Oracle, PDAL, MDAL, GRASS, etc.) |
| `3d` | 311 | 0 | `qgis_3d` library: 3D scenes on Qt3D (terrains, chunks, shaders, symbols, lights, materials) |
| `server` | 179 | 0 | `qgis_server` library + OGC services (WMS, WFS, WFS3/OGC API, WCS, WMTS, landing page) |
| `customwidgets` | 62 | 0 | Qt Designer plugin exposing QGIS widgets inside Qt Designer |
| `plugins` | 61 | 13 | Native C++ plugins (`geometry_checker`, `grass`, `offline_editing`, `topology`) |
| `auth` | 44 | 10 | Authentication plugins (`basic`, `oauth2`, `awss3`, `esritoken`, `pkipkcs12`, `pkipaths`, `identcert`, `apiheader`, etc.) |
| `quickgui` | 16 | 0 | QtQuick/QML components for map views (`QgsQuickMapCanvasMap`, etc.) |
| `native` | 10 | 0 | Native platform integrations (`QgsNative` — OS-specific) |
| `crashhandler` | 7 | 1 | Separate crash handler process to capture stack traces |
| `python` | 4 | 0 | `qgispython` library: C++ bridge that initializes and drives the embedded Python interpreter |
| `process` | 3 | 0 | `qgis_process` CLI executable to run Processing algorithms from the terminal |
| `html_to_pdf` | 3 | 0 | QtWebEngine-based helper for HTML→PDF export |
| `crssync` | 1 | 0 | Build/post-install utility to synchronize the CRS database (`srs.db`) with PROJ |
| `test` | 1 | 0 | Test infrastructure helper (`qgstest`) |

### Python Code & Bindings in `python/`

| Directory (`python/<mod>`) | `.py` Files | `.sip`/`.sip.in` Files | Role |
|----------------------------|------------:|-----------------------:|------|
| `PyQt6` | 1,486 | 1,565 | SIP definitions and Python wrappers for `qgis.core`, `qgis.gui`, `qgis.analysis`, `qgis.3d`, `qgis.server` |
| `plugins` | 274 | 0 | Core plugins written in Python: `processing`, `db_manager`, `MetaSearch`, `gdalprovider`, `grassprovider`, `qgisprovider` |
| `pyplugin_installer` | 11 | 0 | Plugin installation and upgrade manager for the QGIS plugin repository |
| `console` | 8 | 0 | Interactive Python console and built-in script editor in QGIS Desktop |
| `testing`, `processing`, `common`, `custom_widgets`, `PyQt` | 7 | 0 | Testing helpers, compatibility shims, Python entry points |

---

## 4. C4 Architecture (Context & Containers)

QGIS enforces a clean separation between its **headless engine** (`qgis_core`, `qgis_analysis`), **reusable GUI components** (`qgis_gui`, `qgis_3d`, `qgis_quick`), and **host applications** (`qgis` desktop, `qgis_server`, `qgis_process`, standalone PyQGIS scripts).

> **Interactive version (React + TypeScript App):** these diagrams are also available in typed JSON format in [`docs/en/diagrams/c4_l1_context.json`](diagrams/c4_l1_context.json) and [`docs/en/diagrams/c4_l2_containers.json`](diagrams/c4_l2_containers.json) for zoom/pan navigation, filtering, and C4 drill-down.

### C4 Level 1 — System Context

```mermaid
C4Context
    title QGIS — System Context (C4 Level 1)

    Person(gis_user, "GIS Analyst / Cartographer", "Uses QGIS Desktop for 2D/3D maps, editing, and analysis")
    Person(py_dev, "PyQGIS / CLI Developer", "Builds Python plugins, standalone scripts, and qgis_process pipelines")
    System_Ext(web_client, "Web / Remote GIS Clients", "Consume OGC services (WMS, WFS, OGC API)")

    System(qgis_sys, "QGIS 4.5 Platform", "Desktop, OGC Server, qgis_process CLI, and C++20/Qt6/PyQt6 libraries")

    SystemDb_Ext(local_files, "Geospatial Files & Projects", "GeoPackage, GeoTIFF, Shapefile, LAS/LAZ, NetCDF, .qgs/.qgz")
    SystemDb_Ext(spatial_dbs, "Spatial Databases", "PostGIS, SpatiaLite, MSSQL, Oracle, SAP HANA")
    System_Ext(ogc_srv, "Geospatial Web Services", "WMS, WFS, WCS, ArcGIS REST, Vector Tiles, STAC")

    Rel(gis_user, qgis_sys, "Interacts via Desktop UI")
    Rel(py_dev, qgis_sys, "Extends / automates", "Python / CLI")
    Rel(web_client, qgis_sys, "Requests maps and features", "FastCGI / OGC")
    Rel(qgis_sys, local_files, "Reads and writes", "GDAL / OGR / PDAL / MDAL")
    Rel(qgis_sys, spatial_dbs, "Queries and edits", "SQL")
    Rel(qgis_sys, ogc_srv, "Consumes remote layers", "HTTPS")
```

### C4 Level 2 — Containers (Libraries, Executables, and Bindings)

```mermaid
C4Container
    title QGIS — Containers and Layered Dependencies (C4 Level 2)

    System_Boundary(qgis_b, "QGIS 4.5.0 Master") {
        Container(app, "QGIS Desktop", "C++20 / Qt6 (src/app)", "QgisApp main window, menus, docks, plugin manager")
        Container(srv, "QGIS Server", "C++20 / FastCGI (src/server)", "Headless OGC services: WMS, WMTS, WFS, WFS3, WCS")
        Container(proc, "qgis_process", "C++20 CLI (src/process)", "Terminal execution of Processing algorithms")

        Container(qpy, "Embedded Python Bridge", "C++ / CPython (src/python)", "Starts and drives Python inside Desktop/Server/CLI")
        Container(sip, "PyQGIS Bindings", "SIP / PyQt6 (python/PyQt6)", "Exposes core, gui, analysis, 3d, and server to Python")
        Container(pyplug, "Core Python Plugins", "Python (python/plugins)", "processing, db_manager, MetaSearch, GDAL/GRASS providers")

        Container(gui, "qgis_gui", "C++20 / Qt6 (src/gui + src/ui)", "QgsMapCanvas, map tools, reusable widgets, and QgsGui")
        Container(d3, "qgis_3d", "C++20 / Qt3D (src/3d)", "Terrains, chunks, shaders, lights, and 3D symbols")
        Container(ana, "qgis_analysis", "C++20 (src/analysis)", "Native Processing algorithms, interpolation, network, raster calc")
        Container(prov, "Dynamic Providers", "C++ Plugins (src/providers)", "PostGIS, SpatiaLite, WMS/WFS/WCS, PDAL, MDAL, GRASS")
        Container(auth, "Auth Plugins", "C++ Plugins (src/auth)", "OAuth2, Basic, PKI, AWS S3, Esri Token")
        Container(core, "qgis_core", "C++20 / Qt6 Core (src/core)", "QgsApplication, QgsProject, 9 QgsMapLayer types, rendering, built-in providers")
    }

    System_Ext(ext, "Geospatial & Qt6 Libraries", "Qt 6.4+, GDAL/OGR, PROJ 8.1+, GEOS, SQLite3, spatialindex")

    Rel(app, gui, "Uses widgets and canvas")
    Rel(app, d3, "Integrates 3D views")
    Rel(app, ana, "Uses analysis")
    Rel(app, qpy, "Starts Python")
    Rel(srv, core, "Headless rendering")
    Rel(srv, ana, "Server analysis")
    Rel(proc, core, "Headless core")
    Rel(proc, ana, "CLI algorithms")
    Rel(qpy, pyplug, "Loads plugins")
    Rel(pyplug, sip, "Calls PyQGIS API")
    Rel(sip, core, "Wraps C++", "SIP")
    Rel(sip, gui, "Wraps UI", "SIP")
    Rel(gui, core, "Displays data")
    Rel(d3, core, "Reads geometries")
    Rel(ana, core, "Processes data")
    Rel(core, prov, "Loads at runtime", "QgsProviderRegistry")
    Rel(core, auth, "Loads methods", "QgsAuthManager")
    Rel(core, ext, "Delegates I/O, CRS, geometry")
```

---

## 5. Main Subsystems Identified on First Pass

### 5.1 `src/core` — The Heart of QGIS (~52 Subfolders)

- **Spatial data & model:** `geometry/`, `vector/`, `raster/`, `mesh/`, `pointcloud/`, `vectortile/`, `tiledscene/`, `providers/`, `proj/`
- **Project & organization:** `project/` (`QgsProject`), `layertree/`, `metadata/`, `settings/`, `validity/`, `externalstorage/`, `browser/`
- **Cartography & rendering:** `maprenderer/`, `symbology/`, `painting/`, `effects/`, `labeling/`, `pal/` (label placement algorithm), `textrenderer/`, `callouts/`, `diagram/`, `scalebar/`, `classification/`, `annotations/`, `layout/`, `elevation/`, `plot/`, `pdf/`, `dxf/`, `3d/`
- **Querying, automation & networking:** `expression/`, `processing/`, `locator/`, `actions/`, `editform/`, `fieldformatter/`, `numericformats/`, `network/`, `auth/`, `geocoding/`, `gps/`, `sensor/`, `stac/`, `web/`, `graph/`, `simplify/`, `multimedia/`

### 5.2 Three Cardinal Classes of `qgis_core`

1. **`QgsApplication`** (`src/core/qgsapplication.h`): subclass of `QApplication`. Centralizes portable paths, user profiles, and acts as the container for **over 40 singleton Registries**.
2. **`QgsProject`** (`src/core/project/qgsproject.h`): encapsulates the persistent state of a QGIS project (`.qgs` / `.qgz`), layers (`QgsMapLayerStore`), layer tree (`QgsLayerTree`), CRS, transforms, relations, layouts, bookmarks, map themes, snapping, sensors, and elevation profiles.
3. **`QgsMapLayer`** (`src/core/qgsmaplayer.h`): polymorphic base class of all map-loadable layers. In QGIS 4.5 it supports **9 layer types** (`Qgis::LayerType`):
   - `Vector` (`QgsVectorLayer`)
   - `Raster` (`QgsRasterLayer`)
   - `Mesh` (`QgsMeshLayer`)
   - `VectorTile` (`QgsVectorTileLayer`)
   - `PointCloud` (`QgsPointCloudLayer`)
   - `TiledScene` (`QgsTiledSceneLayer`)
   - `Annotation` (`QgsAnnotationLayer`)
   - `Group` (`QgsGroupLayer`)
   - `Plugin` (`QgsPluginLayer`)

### 5.3 Dual Data Provider Architecture

- **Built-in providers in `src/core/providers/`:** compiled directly into `qgis_core` (`ogr`, `gdal`, `memory`, `meshmemory`, `arcgis`, `ept`, `copc`, `vpc`, `sensorthings`), alongside the base interfaces (`QgsDataProvider`, `QgsProviderRegistry`, `QgsProviderMetadata`).
- **External (dynamic/plugin) providers in `src/providers/`:** compiled as shared libraries loaded at runtime by `QgsProviderRegistry` (`postgres`, `spatialite`, `wms`, `wfs`, `wcs`, `arcgisrest`, `delimitedtext`, `gpx`, `mssql`, `oracle`, `hana`, `mdal`, `pdal`, `grass`, `virtual`, `virtualraster`).

### 5.4 `src/gui` vs `src/app`

- **`src/gui` (`qgis_gui`)**: public reusable library (exposed to PyQGIS as `qgis.gui` and to Qt Designer via `customwidgets`).
- **`src/app` (`qgis`)**: the actual Desktop executable (`main.cpp`, `QgisApp`, menus, toolbars, docks); not exposed as a public library.

---

## Key Takeaways

- QGIS is **not** a GUI monolith: `qgis_core` and `qgis_analysis` also run in headless environments (Server, `qgis_process`, standalone scripts).
- **QGIS 4.5** runs on **C++20 + Qt 6 + PyQt6/SIP**, no longer Qt 5.
- There are **9 `QgsMapLayer` types**, not just Vector and Raster (including Mesh, PointCloud, VectorTile, TiledScene, Annotation, Group, and Plugin).
- Data providers are split into **built-in** (`src/core/providers/`) and **dynamic plugins** (`src/providers/`).

---

## Review Questions

<details>
<summary>1. Why are <code>src/gui</code> and <code>src/app</code> separated?</summary>
<code>src/gui</code> (<code>qgis_gui</code>) is a reusable library of cartographic widgets (such as <code>QgsMapCanvas</code>) also exposed to C++/Python plugins via <code>qgis.gui</code>. <code>src/app</code>, on the other hand, contains the main window and Desktop-executable-specific logic (<code>QgisApp</code>, <code>main.cpp</code>), assembling components rather than serving as a reusable library.
</details>

<details>
<summary>2. What are the required geospatial libraries underlying <code>qgis_core</code>?</summary>
<strong>GDAL/OGR</strong> (raster and vector I/O), <strong>PROJ</strong> (&gt;= 8.1, coordinate reference systems and reprojections), <strong>GEOS</strong> (geometry operations and topology), <strong>SQLite3</strong>, and <strong>libspatialindex</strong> (R-tree spatial indexes).
</details>

<details>
<summary>3. What is the difference between a provider in <code>src/core/providers/</code> and one in <code>src/providers/</code>?</summary>
Providers in <code>src/core/providers/</code> (e.g. <code>ogr</code>, <code>gdal</code>, <code>memory</code>, <code>ept</code>, <code>copc</code>) are compiled directly into <code>qgis_core</code>. Those in <code>src/providers/</code> (e.g. <code>postgres</code>, <code>wms</code>, <code>wfs</code>, <code>spatialite</code>) are dynamic plugin modules loaded at runtime by <code>QgsProviderRegistry</code>.
</details>

<details>
<summary>4. How do <code>qgis_server</code> and <code>qgis_process</code> share cartography and algorithms with QGIS Desktop?</summary>
Both link directly against the headless <code>qgis_core</code> and <code>qgis_analysis</code> libraries (and optionally the <code>src/python</code> Python bridge) without depending on the Desktop application <code>src/app</code>.
</details>
