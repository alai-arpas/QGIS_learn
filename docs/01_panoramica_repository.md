# 01 — Panoramica del Repository QGIS e Architettura Generale

Analisi iniziale (sola lettura) del repository QGIS alla versione **4.5.0 Master** (`master` @ `5efa25dd9fc`).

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

> **Nota curiosa dai file `CMakeLists.txt`:** QGIS genera ben **6 parser Flex/Bison** in fase di build:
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

## 4. Architettura a strati

QGIS segue una separazione netta tra **motore headless** (`qgis_core`, `qgis_analysis`), **componenti grafici riusabili** (`qgis_gui`, `qgis_3d`, `qgis_quick`) e **applicazioni/host finali** (`qgis` desktop, `qgis_server`, `qgis_process`, script PyQGIS standalone).

```mermaid
flowchart TB
    subgraph Apps["Applicazioni & Entry Point"]
        APP["QGIS Desktop (src/app)"]
        SRV["QGIS Server (src/server)"]
        PROC["qgis_process CLI (src/process)"]
        PYAPP["Script & Plugin PyQGIS (python/)"]
    end

    subgraph Bridges["Estensibilità & Bindings"]
        SIP["Bindings SIP / PyQt6 (python/PyQt6)"]
        QPY["Embedded Python Bridge (src/python)"]
        CPLUG["Plugin C++ (src/plugins)"]
        PYPLUG["Plugin Python (python/plugins)"]
    end

    subgraph UI["Strato Grafico (opzionale per server/CLI)"]
        GUI["qgis_gui (src/gui + src/ui)"]
        D3["qgis_3d (src/3d)"]
        QGUI["qgis_quick (src/quickgui)"]
    end

    subgraph Domain["Strato Analisi & Dati"]
        ANA["qgis_analysis (src/analysis)"]
        PROV["Provider Dinamici (src/providers)"]
        AUTH["Auth Plugins (src/auth)"]
    end

    subgraph Core["Fondamenta"]
        CORE["qgis_core (src/core)\nQgsApplication • QgsProject • QgsMapLayer\nGeometry • CRS • Symbology • Rendering • Expressions • Core Providers"]
    end

    subgraph External["Librerie Esterne"]
        LIBS["Qt6 • GDAL/OGR • PROJ • GEOS • SQLite • PDAL • MDAL • QCA"]
    end

    APP --> GUI
    APP --> D3
    APP --> ANA
    APP --> QPY
    APP --> CPLUG

    SRV --> CORE
    SRV --> ANA
    SRV --> QPY

    PROC --> CORE
    PROC --> ANA
    PROC --> QPY

    PYAPP --> SIP
    PYPLUG --> SIP
    QPY --> PYPLUG
    SIP --> CORE
    SIP --> GUI
    SIP --> ANA
    SIP --> D3
    SIP --> SRV

    GUI --> CORE
    D3 --> CORE
    QGUI --> CORE
    ANA --> CORE
    PROV --> CORE
    AUTH --> CORE

    CORE --> LIBS
```

---

## 5. Sottosistemi principali emersi dalla prima lettura

### 5.1 `src/core` — Il cuore di QGIS (~52 sottocartelle)

I domini funzionali di `qgis_core` sono organizzati in sottocartelle tematiche:

- **Dati spaziali e modello:** `geometry/`, `vector/`, `raster/`, `mesh/`, `pointcloud/`, `vectortile/`, `tiledscene/`, `providers/`, `proj/`
- **Progetto e organizzazione:** `project/` (`QgsProject`), `layertree/`, `metadata/`, `settings/`, `validity/`, `externalstorage/`, `browser/`
- **Cartografia e rendering:** `maprenderer/`, `symbology/`, `painting/`, `effects/`, `labeling/`, `pal/` (algoritmo di posizionamento etichette), `textrenderer/`, `callouts/`, `diagram/`, `scalebar/`, `classification/`, `annotations/`, `layout/`, `elevation/`, `plot/`, `pdf/`, `dxf/`, `3d/`
- **Interrogazione, automazione e rete:** `expression/`, `processing/`, `locator/`, `actions/`, `editform/`, `fieldformatter/`, `numericformats/`, `network/`, `auth/`, `geocoding/`, `gps/`, `sensor/`, `stac/`, `web/`, `graph/`, `simplify/`, `multimedia/`

### 5.2 Tre classi cardinali di `qgis_core`

1. **`QgsApplication`** (`src/core/qgsapplication.h`): sottoclasse di `QApplication`. Centralizza percorsi portabili, profili utente e soprattutto funge da contenitore di **oltre 40 Registry singleton** (es. `QgsRendererRegistry`, `QgsSymbolLayerRegistry`, `QgsProcessingRegistry`, `QgsLayoutItemRegistry`, `QgsDataItemProviderRegistry`, `QgsTaskManager`, `QgsAuthManager`, `QgsMessageLog`, `QgsFontManager`, `QgsSvgCache`, ecc.).
2. **`QgsProject`** (`src/core/project/qgsproject.h`): incapsula lo stato persistente di un progetto QGIS (`.qgs` / `.qgz`), i layer (`QgsMapLayerStore`), l'albero dei layer (`QgsLayerTree`), CRS, trasformazioni, relazioni, layout, segnalibri, temi mappa, snapping, sensori, profili altimetrici. Esiste sia come singleton globale (`QgsProject::instance()`) sia come istanza standalone (usato ad es. da QGIS Server o test).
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

Un dettaglio architetturale molto importante scoperto esaminando `src/core/providers/` e `src/providers/`:

- **Provider integrati (built-in) in `src/core/providers/`:** sempre compilati dentro `qgis_core` perché fondamentali: `ogr`, `gdal`, `memory`, `meshmemory`, `arcgis`, `ept`, `copc`, `vpc` (Virtual Point Cloud), `sensorthings`. Qui vivono anche le interfacce base (`QgsDataProvider`, `QgsProviderRegistry`, `QgsProviderMetadata`, `QgsAbstractDatabaseProviderConnection`).
- **Provider esterni (dinamici/plugin) in `src/providers/`:** compilati come librerie condivise caricate a runtime da `QgsProviderRegistry` (o staticamente se `FORCE_STATIC_LIBS`): `postgres`, `spatialite`, `wms`, `wfs`, `wcs`, `arcgisrest`, `delimitedtext`, `gpx`, `mssql`, `oracle`, `hana`, `mdal`, `pdal`, `grass`, `virtual`, `virtualraster`.

### 5.4 `src/gui` vs `src/app`

- **`src/gui` (`qgis_gui`)** è una libreria **riusabile** (esposta anche a Python come `qgis.gui` e a Qt Designer via `customwidgets`). Contiene `QgsMapCanvas` (basato su `QGraphicsView`), `maptools/`, `attributetable/`, `editorwidgets/`, `symbology/`, `layout/`, `processing/`, ecc.
- **`src/app` (`qgis`)** è l'**applicazione Desktop vera e propria** (non esposta come libreria pubblica): contiene `main.cpp`, `QgisApp` (la `QMainWindow` principale), la gestione di menu/toolbar/dock, georeferenziatore, vertextool, opzioni, plugin manager e le integrazioni di alto livello.

### 5.5 `src/analysis`, `src/process` e `python/plugins/processing`

- **`src/analysis` (`qgis_analysis`)** implementa in C++ gli algoritmi di elaborazione geospaziale (`processing/qgsalgorithm*.cpp`), interpolazione, analisi di rete (`network/`), georeferenziazione, calcolatore raster (`raster/`) e analisi mesh/vettoriali.
- **`python/plugins/processing`** fornisce il framework UI/Python di Processing, modelli, batch processing e i wrapper verso provider esterni (`gdalprovider`, `grassprovider`, `qgisprovider`).
- **`src/process` (`qgis_process`)** è un eseguibile leggero che avvia `QgsApplication` in modalità headless per lanciare algoritmi Processing da riga di comando (con supporto a `--profile`, `--json`, ecc.).

### 5.6 `src/server` — QGIS Server

Condivide `qgis_core` e `qgis_analysis` ma espone le mappe via **FastCGI** (`qgs_mapserv.fcgi` / `qgis_server`) tramite servizi modulari in `src/server/services/`:
- `wms`, `wmts`, `wfs`, `wfs3` (OGC API Features), `wcs`, `landingpage`
- Supporta filtri e plugin server-side (`QgsServerFilter`, `QgsAccessControlFilter`, `QgsServerCacheFilter`).

---

## 6. Prossimo passo

Questa panoramica mappa "cosa c'è e dove si trova". Per il **Passo 2**, possiamo scendere nel codice reale di uno di questi filoni:

1. **Fondamenti di `qgis_core` e ciclo di avvio**: cosa succede da `src/app/main.cpp` all'inizializzazione di `QgsApplication`, `QgsProviderRegistry` e `QgsProject`.
2. **Modello dati e Provider**: `QgsMapLayer`, `QgsVectorLayer`, `QgsDataProvider`, `QgsFeature` e `QgsGeometry`.
3. **Pipeline di Rendering 2D**: da `QgsMapCanvas` a `QgsMapRendererJob`, threading e `QgsFeatureRenderer`.
4. **Come funzionano i bindings Python (SIP/PyQt6)** e `src/python`.
5. **Come si compila e si testa QGIS** (CMake, vcpkg su Windows, CTest).
