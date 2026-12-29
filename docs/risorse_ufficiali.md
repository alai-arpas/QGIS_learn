# Risorse Ufficiali e Link di Riferimento per Studiare QGIS

Raccolta curata dei siti ufficiali di **QGIS**, **Qt 6 / PyQt6 / SIP**, **librerie geospaziali OSGeo** e **toolchain C++20 / CMake / vcpkg** citati nei capitoli `01`–`08` di `QGIS_learn`.

---

## 1. QGIS — Documentazione, API, Governance e Community

| Risorsa | URL | Utile per |
|---------|-----|-----------|
| **Sito ufficiale QGIS** | https://qgis.org/ | Panoramica progetto, download, roadmap, community |
| **Repository GitHub `qgis/QGIS`** | https://github.com/qgis/QGIS | Codice sorgente ufficiale, issue, release |
| **QEP-408 — AI Tool Policy** | https://github.com/qgis/QGIS-Enhancement-Proposals/blob/master/qep-408-ai-tool-policy.md | Regole ufficiali sull'uso di AI nei repository QGIS |
| **QGIS Enhancement Proposals (QEP)** | https://github.com/qgis/QGIS-Enhancement-Proposals | Proposte architetturali e decisioni di design di QGIS |
| **QGIS C++ API Documentation** | https://qgis.org/api/ | Riferimento Doxygen completo di `qgis_core`, `qgis_gui`, `qgis_analysis`, `qgis_3d`, `qgis_server` |
| **QGIS Python (PyQGIS) API** | https://qgis.org/pyqgis/ | Riferimento API Python (`qgis.core`, `qgis.gui`, `qgis.analysis`, `qgis.3d`, `qgis.server`) |
| **PyQGIS Developer Cookbook** | https://docs.qgis.org/latest/en/docs/pyqgis_developer_cookbook/index.html | Guide pratiche su layer, espressioni, rendering, Processing e plugin Python |
| **QGIS Developers Guide** | https://docs.qgis.org/latest/en/docs/developers_guide/index.html | Coding guidelines, unit test, Qt/C++ conventions e processi di sviluppo |
| **QGIS User Guide** | https://docs.qgis.org/latest/en/docs/user_manual/index.html | Manuale utente completo (espressioni, simbologia, layout, 3D, Processing) |
| **QGIS Server Guide** | https://docs.qgis.org/latest/en/docs/server_manual/index.html | Configurazione FastCGI, WMS/WMTS/WFS/WCS, OGC API Features e plugin Server |
| **QGIS Training Manual** | https://docs.qgis.org/latest/en/docs/training_manual/index.html | Percorso didattico guidato con esercizi GIS |
| **QGIS Plugin Repository** | https://plugins.qgis.org/ | Ecosistema di plugin Python ufficiali e di terze parti |
| **Supporto & Community (Mailing List / Matrix)** | https://qgis.org/resources/support/ | Canali ufficiali (`qgis-user`, `qgis-developer`, Matrix `#qgis:osgeo.org`) |
| **GIS Stack Exchange** | https://gis.stackexchange.com/ | Q&A tecnico su QGIS, PyQGIS, GDAL, PostGIS e geospaziale |

---

## 2. Qt 6, PyQt6, SIP e Librerie UI

| Risorsa | URL | Ruolo in QGIS 4.5 |
|---------|-----|-------------------|
| **Qt 6 Documentation (Home)** | https://doc.qt.io/qt-6/ | Documentazione generale del framework C++ alla base di QGIS 4.5 |
| **Qt Signals & Slots / Meta-Object** | https://doc.qt.io/qt-6/signalsandslots.html | Meccanismo chiave dietro `QgsProject`, i Bridge e tutta la UI |
| **Qt Widgets & Graphics View** | https://doc.qt.io/qt-6/qtwidgets-index.html | Base di `QgisApp`, `QgsMapCanvas` (`QGraphicsView`), `QgsLayerTreeView` |
| **Qt Concurrent & Threading** | https://doc.qt.io/qt-6/qtconcurrent-index.html | `QThreadPool`, `QtConcurrent::map` usati da `QgsMapRendererParallelJob` |
| **Qt 3D Documentation** | https://doc.qt.io/qt-6/qt3d-index.html | Architettura ECS, entità e Framegraph usati da `qgis_3d` (`src/3d/`) |
| **Qt Test (`QTest`)** | https://doc.qt.io/qt-6/qttest-index.html | Framework usato dai 464 test C++ in `tests/src/` tramite `QgsTest` |
| **PyQt6 Reference Guide** | https://www.riverbankcomputing.com/static/Docs/PyQt6/ | Bindings Python per Qt 6 esposti da `qgis.PyQt` |
| **SIP Documentation** | https://www.riverbankcomputing.com/static/Docs/sip/ | Generatore di bindings C++→Python usato da `python/PyQt6/*.sip` e `scripts/sipify.py` |
| **QScintilla2** | https://www.riverbankcomputing.com/software/qscintilla/ | Editor di codice usato nella console Python e negli editor espressioni/SQL |
| **Qwt** | https://qwt.sourceforge.io/ | Widget tecnici e grafici usati in `qgis_gui` |

---

## 3. Librerie Geospaziali e Standard OGC (OSGeo)

| Risorsa | URL | Ruolo in QGIS |
|---------|-----|---------------|
| **OSGeo Foundation** | https://www.osgeo.org/ | Fondazione open source che ospita QGIS, GDAL, PROJ, GEOS, PostGIS, GRASS |
| **GDAL / OGR** | https://gdal.org/ | Driver di lettura/scrittura per centinaia di formati raster e vettoriali |
| **PROJ** | https://proj.org/ | Sistemi di riferimento (CRS), datum, griglie e trasformazioni di coordinate (`>= 8.1`) |
| **GEOS** | https://libgeos.org/ | Operazioni geometriche topologiche, buffer, validità, coverage (`QgsGeos`) |
| **SQLite** | https://www.sqlite.org/ | Storage per GeoPackage, `srs.db`, `qgis.db` e `QgsAuxiliaryStorage` |
| **SpatiaLite** | https://www.gaia-gis.it/fossil/libspatialite/ | Estensione spaziale di SQLite usata da `spatialite`, `virtual` e `wfs` |
| **PostGIS** | https://postgis.net/ | Database spaziale PostgreSQL supportato dal provider `postgres` |
| **PDAL** | https://pdal.io/ | Lettura ed elaborazione di Point Cloud (LAS/LAZ/COPC/EPT) e `QgsPdalAlgorithms` |
| **MDAL** | https://www.mdal.xyz/ | Accesso a dati Mesh (NetCDF, GRIB, 2DM, ecc.) |
| **SFCGAL** | https://sfcgal.org/ | Operazioni geometriche 3D avanzate (opzionale, `>= 2.0`) |
| **libspatialindex** | https://libspatialindex.org/ | Indici spaziali R-tree usati da `QgsSpatialIndex` |
| **GeographicLib** | https://geographiclib.sourceforge.io/ | Algoritmi geodetici di alta precisione |
| **OGC Standards** | https://www.ogc.org/standards/ | Specifiche WMS, WMTS, WFS, WCS, OGC API Features, GeoPackage, SensorThings |

---

## 4. C++20, Build System, Qualità e Modellazione Architetturale

| Risorsa | URL | Ruolo nello studio / build |
|---------|-----|----------------------------|
| **cppreference (C++20)** | https://en.cppreference.com/ | Riferimento C++20 (`std::unique_ptr`, `std::call_once`, smart pointers, STL) |
| **CMake Documentation** | https://cmake.org/documentation/ | Build system principale di QGIS (`CMakeLists.txt`, `CTest`) |
| **vcpkg Documentation** | https://learn.microsoft.com/vcpkg/ | Gestione dipendenze C++ usata in `vcpkg/` (`SDK_PATH`, `WITH_VCPKG`) |
| **Ninja Build** | https://ninja-build.org/ | Generatore di build veloce consigliato per compilare QGIS |
| **ccache** | https://ccache.dev/ | Cache di compilazione C/C++ per velocizzare le ricompilazioni |
| **GNU Bison** | https://www.gnu.org/software/bison/ | Generatore di parser usato per i 6 parser di QGIS (Expression, SQL, Mesh, Arcade, VBScript, RasterCalc) |
| **Flex** | https://github.com/westes/flex | Generatore di lexer accoppiato a Bison |
| **pre-commit** | https://pre-commit.com/ | Orchestratore hook di qualità definito in `.pre-commit-config.yaml` |
| **ClangFormat** | https://clang.llvm.org/docs/ClangFormat.html | Formattatore C++ configurato in `.clang-format` |
| **Ruff** | https://docs.astral.sh/ruff/ | Linter e formattatore Python configurato in `.ruff.toml` |
| **C4 Model** | https://c4model.com/ | Metodologia architetturale (Context, Container, Component, Code) usata in `QGIS_learn` |
| **Mermaid.js** | https://mermaid.js.org/ | Sintassi dei diagrammi C4 e di sequenza renderizzati nativamente su GitHub |
