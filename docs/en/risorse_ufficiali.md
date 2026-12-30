# Official Resources & Reference Links for Studying QGIS

A curated collection of official portals for **QGIS**, **Qt 6 / PyQt6 / SIP**, **OSGeo geospatial libraries**, and the **C++20 / CMake / vcpkg toolchain** referenced across chapters `01`–`08` of `QGIS_learn`.

---

## 1. QGIS — Documentation, APIs, Governance & Community

| Resource | URL | Useful for |
|----------|-----|------------|
| **QGIS Official Website** | https://qgis.org/ | Project overview, downloads, roadmap, community |
| **GitHub Repository `qgis/QGIS`** | https://github.com/qgis/QGIS | Official source code, issues, releases |
| **QEP-408 — AI Tool Policy** | https://github.com/qgis/QGIS-Enhancement-Proposals/blob/master/qep-408-ai-tool-policy.md | Official rules governing AI usage in QGIS repositories |
| **QGIS Enhancement Proposals (QEP)** | https://github.com/qgis/QGIS-Enhancement-Proposals | Architectural proposals and core QGIS design decisions |
| **QGIS C++ API Documentation** | https://qgis.org/api/ | Complete Doxygen reference for `qgis_core`, `qgis_gui`, `qgis_analysis`, `qgis_3d`, `qgis_server` |
| **QGIS Python (PyQGIS) API** | https://qgis.org/pyqgis/ | Python API reference (`qgis.core`, `qgis.gui`, `qgis.analysis`, `qgis.3d`, `qgis.server`) |
| **PyQGIS Developer Cookbook** | https://docs.qgis.org/latest/en/docs/pyqgis_developer_cookbook/index.html | Practical guides for layers, expressions, rendering, Processing, and Python plugins |
| **QGIS Developers Guide** | https://docs.qgis.org/latest/en/docs/developers_guide/index.html | Coding guidelines, unit testing, Qt/C++ conventions, and development workflows |
| **QGIS User Guide** | https://docs.qgis.org/latest/en/docs/user_manual/index.html | Complete user manual (expressions, symbology, print layouts, 3D, Processing) |
| **QGIS Server Guide** | https://docs.qgis.org/latest/en/docs/server_manual/index.html | FastCGI setup, WMS/WMTS/WFS/WCS, OGC API Features, and Server plugins |
| **QGIS Training Manual** | https://docs.qgis.org/latest/en/docs/training_manual/index.html | Guided learning path with hands-on GIS exercises |
| **QGIS Plugin Repository** | https://plugins.qgis.org/ | Ecosystem of official and third-party Python plugins |
| **Support & Community (Mailing List / Matrix)** | https://qgis.org/resources/support/ | Official channels (`qgis-user`, `qgis-developer`, Matrix `#qgis:osgeo.org`) |
| **GIS Stack Exchange** | https://gis.stackexchange.com/ | Technical Q&A on QGIS, PyQGIS, GDAL, PostGIS, and geospatial engineering |

---

## 2. Qt 6, PyQt6, SIP & UI Libraries

| Resource | URL | Role in QGIS 4.5 |
|----------|-----|------------------|
| **Qt 6 Documentation (Home)** | https://doc.qt.io/qt-6/ | General documentation for the C++ framework powering QGIS 4.5 |
| **Qt Signals & Slots / Meta-Object** | https://doc.qt.io/qt-6/signalsandslots.html | Core mechanism behind `QgsProject`, the Bridges, and the entire UI |
| **Qt Widgets & Graphics View** | https://doc.qt.io/qt-6/qtwidgets-index.html | Foundation of `QgisApp`, `QgsMapCanvas` (`QGraphicsView`), and `QgsLayerTreeView` |
| **Qt Concurrent & Threading** | https://doc.qt.io/qt-6/qtconcurrent-index.html | `QThreadPool` and `QtConcurrent::map` used by `QgsMapRendererParallelJob` |
| **Qt 3D Documentation** | https://doc.qt.io/qt-6/qt3d-index.html | ECS architecture, entities, and Framegraph used by `qgis_3d` (`src/3d/`) |
| **Qt Test (`QTest`)** | https://doc.qt.io/qt-6/qttest-index.html | Framework powering the 464 C++ tests in `tests/src/` via `QgsTest` |
| **PyQt6 Reference Guide** | https://www.riverbankcomputing.com/static/Docs/PyQt6/ | Python bindings for Qt 6 exposed through `qgis.PyQt` |
| **SIP Documentation** | https://www.riverbankcomputing.com/static/Docs/sip/ | C++→Python binding generator used by `python/PyQt6/*.sip` and `scripts/sipify.py` |
| **QScintilla2** | https://www.riverbankcomputing.com/software/qscintilla/ | Code editor widget used in the Python console and expression/SQL editors |
| **Qwt** | https://qwt.sourceforge.io/ | Technical and plotting widgets used in `qgis_gui` |

---

## 3. Geospatial Libraries & OGC Standards (OSGeo)

| Resource | URL | Role in QGIS |
|----------|-----|--------------|
| **OSGeo Foundation** | https://www.osgeo.org/ | Open-source foundation hosting QGIS, GDAL, PROJ, GEOS, PostGIS, GRASS |
| **GDAL / OGR** | https://gdal.org/ | Read/write drivers for hundreds of raster and vector geospatial formats |
| **PROJ** | https://proj.org/ | Coordinate Reference Systems (CRS), datums, grids, and transforms (`>= 8.1`) |
| **GEOS** | https://libgeos.org/ | Topological geometry operations, buffers, validation, coverage (`QgsGeos`) |
| **SQLite** | https://www.sqlite.org/ | Embedded storage for GeoPackage, `srs.db`, `qgis.db`, and `QgsAuxiliaryStorage` |
| **SpatiaLite** | https://www.gaia-gis.it/fossil/libspatialite/ | Spatial SQLite extension used by `spatialite`, `virtual`, and `wfs` providers |
| **PostGIS** | https://postgis.net/ | PostgreSQL spatial database supported by the `postgres` provider |
| **PDAL** | https://pdal.io/ | Point Cloud reading and processing (LAS/LAZ/COPC/EPT) and `QgsPdalAlgorithms` |
| **MDAL** | https://www.mdal.xyz/ | Mesh data access (NetCDF, GRIB, 2DM, etc.) |
| **SFCGAL** | https://sfcgal.org/ | Advanced 3D geometric operations (optional, `>= 2.0`) |
| **libspatialindex** | https://libspatialindex.org/ | R-tree spatial indexing powering `QgsSpatialIndex` |
| **GeographicLib** | https://geographiclib.sourceforge.io/ | High-precision geodesic algorithms |
| **OGC Standards** | https://www.ogc.org/standards/ | WMS, WMTS, WFS, WCS, OGC API Features, GeoPackage, and SensorThings specs |

---

## 4. C++20, Build System, Quality & Architectural Modeling

| Resource | URL | Role in study / build |
|----------|-----|-----------------------|
| **cppreference (C++20)** | https://en.cppreference.com/ | C++20 reference (`std::unique_ptr`, `std::call_once`, smart pointers, STL) |
| **CMake Documentation** | https://cmake.org/documentation/ | Primary build system of QGIS (`CMakeLists.txt`, `CTest`) |
| **vcpkg Documentation** | https://learn.microsoft.com/vcpkg/ | C++ dependency manager used in `vcpkg/` (`SDK_PATH`, `WITH_VCPKG`) |
| **Ninja Build** | https://ninja-build.org/ | Fast build generator recommended for compiling QGIS |
| **ccache** | https://ccache.dev/ | C/C++ compiler cache to dramatically speed up rebuilds |
| **GNU Bison** | https://www.gnu.org/software/bison/ | Parser generator powering QGIS's 6 parsers (Expression, SQL, Mesh, Arcade, VBScript, RasterCalc) |
| **Flex** | https://github.com/westes/flex | Lexer generator paired with Bison |
| **pre-commit** | https://pre-commit.com/ | Code quality hook orchestrator defined in `.pre-commit-config.yaml` |
| **ClangFormat** | https://clang.llvm.org/docs/ClangFormat.html | C++ formatter configured in `.clang-format` |
| **Ruff** | https://docs.astral.sh/ruff/ | Python linter and formatter configured in `.ruff.toml` |
| **C4 Model** | https://c4model.com/ | Architectural modeling methodology (Context, Container, Component, Code) used in `QGIS_learn` |
| **Mermaid.js** | https://mermaid.js.org/ | Syntax for C4 and sequence diagrams rendered natively on GitHub |
