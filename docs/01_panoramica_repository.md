---
id: "01-panoramica-repository"
order: 1
title: "Panoramica del Repository QGIS e Architettura Generale"
subtitle: "Struttura delle cartelle, stack tecnico, dipendenze, dimensioni dei moduli e architettura a strati"
level: "base"
estimated_minutes: 15
prerequisites: []
tags:
  - "architettura"
  - "cmake"
  - "moduli"
  - "dipendenze"
  - "panoramica"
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

# 01 — Panoramica del Repository QGIS e Architettura Generale

Analisi iniziale (sola lettura) del repository QGIS alla versione **4.5.0 Master** (`master` @ `5efa25dd9fc`).

## Obiettivi di apprendimento

Al termine di questo capitolo saprai:
- Orientarti nella struttura delle directory della codebase QGIS.
- Distinguere lo stack tecnologico e le dipendenze geospaziali obbligatorie da quelle opzionali.
- Capire la separazione a strati tra librerie headless (`qgis_core`, `qgis_analysis`), librerie UI (`qgis_gui`, `qgis_3d`, `qgis_quick`) e host applicativi (`qgis`, `qgis_server`, `qgis_process`, PyQGIS).
- Riconoscere i primi concetti cardine: `QgsApplication`, `QgsProject`, i 9 tipi di `QgsMapLayer` e la distinzione tra provider core e provider dinamici.

---

## 1. Identità tecnica del progetto

Dall'analisi del file `CMakeLists.txt` principale emergono le caratteristiche strutturali del ramo attuale:

- **Versione:** `4.5.0` (`QGIS_VERSION_INT = 40500`, release `Master`)
- **Linguaggio principale:** **C++20** (`CMAKE_CXX_STANDARD 20`, obbligatorio)
- **Framework UI e base:** **Qt 6** (minimo `6.4.0`: Core, Gui, Widgets, Network, Xml, Svg, Concurrent, Test, Sql; opzionali: PrintSupport, Positioning, SerialPort, 3D*, WebEngineCore, Qml/Quick, WaylandClient)
- **Scripting e bindings:** **Python 3** + **PyQt6** + **SIP** (`sip >= 5.0.0, < 7`)
- **Build system:** **CMake** (`>= 3.22.0`), supporto a **vcpkg** (SDK o locale), `ccache`, Precompiled Headers (PCH), `CTest`
- **Licenza:** GNU GPL v2 o successiva (con eccezione per Qt in `Exception_to_GPL_for_Qt.txt`)

### Dipendenze chiave (Geospatial & Core)

| Categoria | Librerie | Ruolo in QGIS |
|-----------|----------|---------------|
| **Geospatial obbligatorie** | **GDAL/OGR**, **PROJ** (`>= 8.1`), **GEOS**, **SQLite3**, **libspatialindex** (`< 2.1`) | I/O raster e vettoriali, sistemi di riferimento e riproiezioni, operazioni geometriche topologiche, storage locale, indici spaziali R-tree |
| **Parser / Formati** | **Flex** (`>= 2.6`), **Bison** (`>= 2.4`), **Expat**, **LibZip**, **Protobuf**, **zlib**, **nlohmann_json**, **exiv2** | Parser di espressioni/SQL/calcolatori, file `.qgz`, vector tiles (MVT/MBTiles), JSON, metadati EXIF |
| **Geospatial opzionali** | **SpatiaLite**, **PostgreSQL/PostGIS**, **PDAL**, **MDAL**, **SFCGAL** (`>= 2.0`), **GeographicLib**, **Draco**, **ZSTD**, **LazPerf** | Database spaziali, Point Cloud (LAS/LAZ/EPT/COPC), Mesh (NetCDF/GRIB), geometrie 3D/geodetiche |
| **UI / Sicurezza / Server** | **QScintilla2**, **Qwt** (`>= 6.2`), **Qt6Keychain**, **QCA** (`qca-ossl`), **FastCGI (Fcgi)**, **OpenCL** | Editor codice, grafici, credenziali sicure e cifratura auth, QGIS Server, accelerazione GPU |

> **Nota dai file `CMakeLists.txt`:** QGIS genera **6 parser Flex/Bison** in fase di build:
> 1. `QgsExpression` (`src/core/qgsexpressionparser.yy`) — motore di espressioni QGIS
> 2. `QgsSqlStatement` (`src/core/qgssqlstatementparser.yy`) — analisi query SQL
> 3. `QgsMeshCalc` (`src/core/mesh/qgsmeshcalcparser.yy`) — calcolatore mesh
> 4. `QgsEsriArcade` (`src/core/providers/arcgis/qgsesriarcadescriptparser.yy`) — script Arcade
> 5. `QgsVbScript` (`src/core/providers/arcgis/qgsvbscriptparser.yy`) — script VBScript ArcGIS
> 6. `QgsRasterCalc` (`src/analysis/raster/qgsrastercalcparser.yy`) — calcolatore raster

---

## 2. Struttura della root del repository

| Directory / File | Scopo |
|------------------|-------|
| `src/` | Tutto il codice sorgente C++: librerie (`core`, `gui`, `analysis`, `3d`, `server`, `quickgui`), eseguibili (`app`, `process`, `crssync`, `crashhandler`), provider, plugin C++, auth, file `.ui` |
| `python/` | Bindings SIP (`PyQt6/`), console Python, plugin installer, plugin Python core (`processing`, `db_manager`, `MetaSearch`, provider GDAL/GRASS/QGIS), helper testing |
| `tests/` | Suite di test automatici C++ e Python (`src/`), benchmark (`bench/`), controlli di stile/layout (`code_layout/`), dataset di prova (`testdata/`) |
| `external/` | Librerie terze vendored/embedded (es. `nlohmann`, `mdal`, `lazperf`, `untwine`, `pdal_wrench`, `libdxfrw`, `PDF4QT`, `blend2d`, `qwt-6.3.0`, `inja`, `nanoarrow`, `tinygltf`, `earcut`, `poly2tri`, `rtree`, `nmea`) |
| `resources/` | Risorse runtime: dati CRS/ellissoidi (`data/`), palette colori (`cpt-city-qgis-min/`, `palettes/`), help funzioni espressioni (`function_help/`), temi, programmi OpenCL, asset 3D e server |
| `cmake/` e `cmake_templates/` | Moduli `Find*.cmake`, macro SIP/Python (`SIPMacros.cmake`, `PythonMacros.cmake`), template di `qgsconfig.h.in` e `CTestCustom.cmake.in` |
| `doc/` | Documentazione Doxygen (`*.dox`), documenti di design (`design/`), crediti/licenze |
| `i18n/` e `.tx/` | Traduzioni Qt (`.ts`) e configurazione Transifex |
| `images/` | Icone, splash screen, SVG cartografici e asset grafici |
| `scripts/` | Script di manutenzione, pre-commit, generazione/verifica SIP, migrazione PyQt5→PyQt6 |
| `ms-windows/`, `linux/`, `debian/`, `rpm/`, `nix/`, `vcpkg/`, `platform/` | Packaging, toolchain e configurazioni specifiche per sistema operativo |
| `.ci/`, `.github/`, `.docker/` | Pipeline CI/CD, workflow GitHub Actions e immagini Docker |

---

## 3. Dimensioni della codebase (censimento reale)

### Codice C++ e UI in `src/`

| Modulo (`src/<mod>`) | File `.cpp`/`.c`/`.h`/`.hpp` | File `.ui` | Ruolo |
|----------------------|-----------------------------:|-----------:|-------|
| `core` | 2.162 | 0 | Libreria `qgis_core`: modello dati, geometrie, CRS, progetti, rendering, espressioni, provider core |
| `gui` | 1.643 | 0 | Libreria `qgis_gui`: `QgsMapCanvas`, widget riusabili, editor attributi, map tools, dialoghi |
| `analysis` | 862 | 0 | Libreria `qgis_analysis`: algoritmi nativi Processing, raster calc, interpolazione, rete, georeferenziazione |
| `app` | 677 | 0 | Applicazione Desktop `qgis` (`main.cpp`, `QgisApp`, gestione finestra principale, menu, azioni, dock) |
| `ui` | 0 | 563 | Definizioni interfaccia Qt Designer (`.ui`) usate da `gui` e `app` |
| `providers` | 442 | 3 | Plugin dinamici di accesso dati (PostGIS, SpatiaLite, WMS/WFS/WCS, MSSQL, Oracle, PDAL, MDAL, GRASS, ecc.) |
| `3d` | 311 | 0 | Libreria `qgis_3d`: scene 3D su Qt3D (terreni, chunk, shader, simboli, luci, materiali) |
| `server` | 179 | 0 | Libreria `qgis_server` + servizi OGC (WMS, WFS, WFS3/OGC API, WCS, WMTS, landing page) |
| `customwidgets` | 62 | 0 | Plugin Qt Designer per esporre i widget QGIS dentro Qt Designer |
| `plugins` | 61 | 13 | Plugin nativi C++ (`geometry_checker`, `grass`, `offline_editing`, `topology`) |
| `auth` | 44 | 10 | Plugin di autenticazione (`basic`, `oauth2`, `awss3`, `esritoken`, `pkipkcs12`, `pkipaths`, `identcert`, `apiheader`, ecc.) |
| `quickgui` | 16 | 0 | Componenti QtQuick/QML per viste mappa (`QgsQuickMapCanvasMap`, ecc.) |
| `native` | 10 | 0 | Integrazioni native di piattaforma (`QgsNative` — OS-specific) |
| `crashhandler` | 7 | 1 | Gestore crash separato per catturare stack trace |
| `python` | 4 | 0 | Libreria `qgispython`: ponte C++ che inizializza e pilota l'interprete Python embedded |
| `process` | 3 | 0 | Eseguibile CLI `qgis_process` per eseguire algoritmi Processing da terminale |
| `html_to_pdf` | 3 | 0 | Helper basato su QtWebEngine per esportazione HTML→PDF |
| `crssync` | 1 | 0 | Utility di build/post-install per sincronizzare il DB dei sistemi di riferimento (`srs.db`) con PROJ |
| `test` | 1 | 0 | Supporto infrastrutturale ai test (`qgstest`) |

### Codice Python e Bindings in `python/`

| Directory (`python/<mod>`) | File `.py` | File `.sip`/`.sip.in` | Ruolo |
|----------------------------|-----------:|----------------------:|-------|
| `PyQt6` | 1.486 | 1.565 | Definizioni SIP e wrapper Python dei moduli `qgis.core`, `qgis.gui`, `qgis.analysis`, `qgis.3d`, `qgis.server` |
| `plugins` | 274 | 0 | Plugin core scritti in Python: `processing`, `db_manager`, `MetaSearch`, `gdalprovider`, `grassprovider`, `qgisprovider` |
| `pyplugin_installer` | 11 | 0 | Gestore installazione/aggiornamento plugin dal repository QGIS |
| `console` | 8 | 0 | Console Python interattiva ed editor script integrato in QGIS Desktop |
| `testing`, `processing`, `common`, `custom_widgets`, `PyQt` | 7 | 0 | Helper di test, compatibilità, entry point Python |

---

## 4. Architettura C4 (Contesto e Container)

QGIS segue una separazione netta tra **motore headless** (`qgis_core`, `qgis_analysis`), **componenti grafici riusabili** (`qgis_gui`, `qgis_3d`, `qgis_quick`) e **applicazioni/host finali** (`qgis` desktop, `qgis_server`, `qgis_process`, script PyQGIS standalone).

> **Versione interattiva (App React + TypeScript):** questi diagrammi sono disponibili anche in formato JSON tipizzato in [`docs/diagrams/c4_l1_context.json`](diagrams/c4_l1_context.json) e [`docs/diagrams/c4_l2_containers.json`](diagrams/c4_l2_containers.json) per navigazione zoom/pan, filtri e drill-down C4.

### C4 Livello 1 — System Context

```mermaid
C4Context
    title QGIS — System Context (C4 Livello 1)

    Person(gis_user, "Analista / Cartografo GIS", "Usa QGIS Desktop per mappe 2D/3D, editing e analisi")
    Person(py_dev, "Sviluppatore PyQGIS / CLI", "Crea plugin Python, script standalone e pipeline qgis_process")
    System_Ext(web_client, "Client Web / GIS Remoti", "Consuma servizi OGC (WMS, WFS, OGC API)")

    System(qgis_sys, "Piattaforma QGIS 4.5", "Desktop, Server OGC, CLI qgis_process e librerie C++20/Qt6/PyQt6")

    SystemDb_Ext(local_files, "File Geospaziali & Progetti", "GeoPackage, GeoTIFF, Shapefile, LAS/LAZ, NetCDF, .qgs/.qgz")
    SystemDb_Ext(spatial_dbs, "Database Spaziali", "PostGIS, SpatiaLite, MSSQL, Oracle, SAP HANA")
    System_Ext(ogc_srv, "Servizi Web Geospaziali", "WMS, WFS, WCS, ArcGIS REST, Vector Tiles, STAC")

    Rel(gis_user, qgis_sys, "Interagisce via Desktop UI")
    Rel(py_dev, qgis_sys, "Estende / automatizza", "Python / CLI")
    Rel(web_client, qgis_sys, "Richiede mappe e feature", "FastCGI / OGC")
    Rel(qgis_sys, local_files, "Legge e scrive", "GDAL / OGR / PDAL / MDAL")
    Rel(qgis_sys, spatial_dbs, "Interroga ed edita", "SQL")
    Rel(qgis_sys, ogc_srv, "Consuma layer remoti", "HTTPS")
```

### C4 Livello 2 — Containers (Librerie, Eseguibili e Bindings)

```mermaid
C4Container
    title QGIS — Containers e Dipendenze a Strati (C4 Livello 2)

    System_Boundary(qgis_b, "QGIS 4.5.0 Master") {
        Container(app, "QGIS Desktop", "C++20 / Qt6 (src/app)", "Finestra principale QgisApp, menu, dock, plugin manager")
        Container(srv, "QGIS Server", "C++20 / FastCGI (src/server)", "Servizi OGC headless: WMS, WMTS, WFS, WFS3, WCS")
        Container(proc, "qgis_process", "C++20 CLI (src/process)", "Esecuzione algoritmi Processing da terminale")

        Container(qpy, "Embedded Python Bridge", "C++ / CPython (src/python)", "Avvia e pilota Python dentro Desktop/Server/CLI")
        Container(sip, "Bindings PyQGIS", "SIP / PyQt6 (python/PyQt6)", "Espone core, gui, analysis, 3d e server a Python")
        Container(pyplug, "Plugin Core Python", "Python (python/plugins)", "processing, db_manager, MetaSearch, provider GDAL/GRASS")

        Container(gui, "qgis_gui", "C++20 / Qt6 (src/gui + src/ui)", "QgsMapCanvas, map tools, widget riusabili e QgsGui")
        Container(d3, "qgis_3d", "C++20 / Qt3D (src/3d)", "Terreni, chunk, shader, luci e simboli 3D")
        Container(ana, "qgis_analysis", "C++20 (src/analysis)", "Algoritmi nativi Processing, interpolazione, rete, raster calc")
        Container(prov, "Provider Dinamici", "Plugin C++ (src/providers)", "PostGIS, SpatiaLite, WMS/WFS/WCS, PDAL, MDAL, GRASS")
        Container(auth, "Auth Plugins", "Plugin C++ (src/auth)", "OAuth2, Basic, PKI, AWS S3, Esri Token")
        Container(core, "qgis_core", "C++20 / Qt6 Core (src/core)", "QgsApplication, QgsProject, 9 tipi QgsMapLayer, rendering, provider built-in")
    }

    System_Ext(ext, "Librerie Geospatial & Qt6", "Qt 6.4+, GDAL/OGR, PROJ 8.1+, GEOS, SQLite3, spatialindex")

    Rel(app, gui, "Usa widget e canvas")
    Rel(app, d3, "Integra viste 3D")
    Rel(app, ana, "Usa analisi")
    Rel(app, qpy, "Avvia Python")
    Rel(srv, core, "Rendering headless")
    Rel(srv, ana, "Analisi server")
    Rel(proc, core, "Core headless")
    Rel(proc, ana, "Algoritmi CLI")
    Rel(qpy, pyplug, "Carica plugin")
    Rel(pyplug, sip, "Chiama API PyQGIS")
    Rel(sip, core, "Wrappa C++", "SIP")
    Rel(sip, gui, "Wrappa UI", "SIP")
    Rel(gui, core, "Visualizza dati")
    Rel(d3, core, "Legge geometrie")
    Rel(ana, core, "Elabora dati")
    Rel(core, prov, "Carica a runtime", "QgsProviderRegistry")
    Rel(core, auth, "Carica metodi", "QgsAuthManager")
    Rel(core, ext, "Delega I/O, CRS, geometria")
```

---

## 5. Sottosistemi principali emersi dalla prima lettura

### 5.1 `src/core` — Il cuore di QGIS (~52 sottocartelle)

- **Dati spaziali e modello:** `geometry/`, `vector/`, `raster/`, `mesh/`, `pointcloud/`, `vectortile/`, `tiledscene/`, `providers/`, `proj/`
- **Progetto e organizzazione:** `project/` (`QgsProject`), `layertree/`, `metadata/`, `settings/`, `validity/`, `externalstorage/`, `browser/`
- **Cartografia e rendering:** `maprenderer/`, `symbology/`, `painting/`, `effects/`, `labeling/`, `pal/` (algoritmo di posizionamento etichette), `textrenderer/`, `callouts/`, `diagram/`, `scalebar/`, `classification/`, `annotations/`, `layout/`, `elevation/`, `plot/`, `pdf/`, `dxf/`, `3d/`
- **Interrogazione, automazione e rete:** `expression/`, `processing/`, `locator/`, `actions/`, `editform/`, `fieldformatter/`, `numericformats/`, `network/`, `auth/`, `geocoding/`, `gps/`, `sensor/`, `stac/`, `web/`, `graph/`, `simplify/`, `multimedia/`

### 5.2 Tre classi cardinali di `qgis_core`

1. **`QgsApplication`** (`src/core/qgsapplication.h`): sottoclasse di `QApplication`. Centralizza percorsi portabili, profili utente e funge da contenitore di **oltre 40 Registry singleton**.
2. **`QgsProject`** (`src/core/project/qgsproject.h`): incapsula lo stato persistente di un progetto QGIS (`.qgs` / `.qgz`), i layer (`QgsMapLayerStore`), l'albero dei layer (`QgsLayerTree`), CRS, trasformazioni, relazioni, layout, segnalibri, temi mappa, snapping, sensori, profili altimetrici.
3. **`QgsMapLayer`** (`src/core/qgsmaplayer.h`): classe base polimorfica di tutti i layer caricabili su mappa. In QGIS 4.5 supporta **9 tipi di layer** (`Qgis::LayerType`):
   - `Vector` (`QgsVectorLayer`)
   - `Raster` (`QgsRasterLayer`)
   - `Mesh` (`QgsMeshLayer`)
   - `VectorTile` (`QgsVectorTileLayer`)
   - `PointCloud` (`QgsPointCloudLayer`)
   - `TiledScene` (`QgsTiledSceneLayer`)
   - `Annotation` (`QgsAnnotationLayer`)
   - `Group` (`QgsGroupLayer`)
   - `Plugin` (`QgsPluginLayer`)

### 5.3 Architettura duale dei Data Provider

- **Provider integrati (built-in) in `src/core/providers/`:** compilati direttamente dentro `qgis_core` (`ogr`, `gdal`, `memory`, `meshmemory`, `arcgis`, `ept`, `copc`, `vpc`, `sensorthings`), insieme alle interfacce base (`QgsDataProvider`, `QgsProviderRegistry`, `QgsProviderMetadata`).
- **Provider esterni (dinamici/plugin) in `src/providers/`:** compilati come librerie condivise caricate a runtime da `QgsProviderRegistry` (`postgres`, `spatialite`, `wms`, `wfs`, `wcs`, `arcgisrest`, `delimitedtext`, `gpx`, `mssql`, `oracle`, `hana`, `mdal`, `pdal`, `grass`, `virtual`, `virtualraster`).

### 5.4 `src/gui` vs `src/app`

- **`src/gui` (`qgis_gui`)**: libreria pubblica e riusabile (esposta a PyQGIS come `qgis.gui` e a Qt Designer via `customwidgets`).
- **`src/app` (`qgis`)**: applicazione Desktop vera e propria (`main.cpp`, `QgisApp`, menu, toolbar, dock); non è esposta come libreria pubblica.

---

## Concetti da ricordare

- QGIS **non** è un monolite GUI: `qgis_core` e `qgis_analysis` funzionano anche in ambienti headless (Server, `qgis_process`, script standalone).
- **QGIS 4.5** è su **C++20 + Qt 6 + PyQt6/SIP**, non più Qt 5.
- Esistono **9 tipi di `QgsMapLayer`**, non solo Vector e Raster (include Mesh, PointCloud, VectorTile, TiledScene, Annotation, Group, Plugin).
- I data provider sono divisi in **built-in** (`src/core/providers/`) e **plugin dinamici** (`src/providers/`).

---

## Domande di verifica

<details>
<summary>1. Perché <code>src/gui</code> e <code>src/app</code> sono separati?</summary>
<code>src/gui</code> (<code>qgis_gui</code>) è una libreria riusabile di widget cartografici (come <code>QgsMapCanvas</code>) esposta anche ai plugin C++/Python tramite <code>qgis.gui</code>. <code>src/app</code> invece contiene la finestra principale e la logica specifica dell'eseguibile Desktop (<code>QgisApp</code>, <code>main.cpp</code>), che assembla i componenti ma non funge da libreria riusabile.
</details>

<details>
<summary>2. Quali sono le librerie geospaziali obbligatorie alla base di <code>qgis_core</code>?</summary>
<strong>GDAL/OGR</strong> (I/O raster e vettoriale), <strong>PROJ</strong> (&gt;= 8.1, sistemi di riferimento e riproiezioni), <strong>GEOS</strong> (operazioni geometriche e topologia), <strong>SQLite3</strong> e <strong>libspatialindex</strong> (indici spaziali R-tree).
</details>

<details>
<summary>3. Che differenza c'è tra un provider in <code>src/core/providers/</code> e uno in <code>src/providers/</code>?</summary>
I provider in <code>src/core/providers/</code> (es. <code>ogr</code>, <code>gdal</code>, <code>memory</code>, <code>ept</code>, <code>copc</code>) sono compilati direttamente dentro <code>qgis_core</code>. Quelli in <code>src/providers/</code> (es. <code>postgres</code>, <code>wms</code>, <code>wfs</code>, <code>spatialite</code>) sono moduli plugin dinamici caricati a runtime da <code>QgsProviderRegistry</code>.
</details>

<details>
<summary>4. Come fanno gli eseguibili <code>qgis_server</code> e <code>qgis_process</code> a condividere la cartografia e gli algoritmi con QGIS Desktop?</summary>
Entrambi linkano direttamente le librerie headless <code>qgis_core</code> e <code>qgis_analysis</code> (e opzionalmente il bridge Python <code>src/python</code>) senza dipendere dall'applicazione Desktop <code>src/app</code>.
</details>
