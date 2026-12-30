---
id: "03-data-providers-e-modello-dati"
order: 3
title: "Data Providers, QgsMapLayer, Features & Geometries"
subtitle: "Provider discovery, QgsVectorLayer & EditBuffer, thread-safe iteration, QgsFeature, QgsGeometry/GEOS, and QgsRasterPipe"
level: "intermedio"
estimated_minutes: 25
prerequisites:
  - "02-avvio-e-fondamenti-core"
tags:
  - "providers"
  - "vector"
  - "raster"
  - "geometry"
  - "geos"
  - "feature-iterator"
  - "edit-buffer"
  - "copy-on-write"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "src/core/providers/qgsproviderregistry.cpp"
  - "src/core/providers/qgsdataprovider.h"
  - "src/core/qgsmaplayer.h"
  - "src/core/vector/qgsvectorlayer.h"
  - "src/core/qgsfeature.h"
  - "src/core/qgsfeatureiterator.h"
  - "src/core/geometry/qgsgeometry.h"
  - "src/core/raster/qgsrasterlayer.h"
key_classes:
  - "QgsProviderRegistry"
  - "QgsProviderMetadata"
  - "QgsDataProvider"
  - "QgsVectorDataProvider"
  - "QgsVectorLayer"
  - "QgsVectorLayerEditBuffer"
  - "QgsFeatureRequest"
  - "QgsFeatureIterator"
  - "QgsFeature"
  - "QgsGeometry"
  - "QgsAbstractGeometry"
  - "QgsGeos"
  - "QgsDistanceArea"
  - "QgsRasterLayer"
  - "QgsRasterPipe"
diagram_ids:
  - "c4-l3-data-model-providers"
---

# 03 — Data Providers, `QgsMapLayer`, Features & Geometries

In this chapter we examine how QGIS abstracts local files, spatial databases, and web services behind a uniform data model, how it reads and edits features safely, and how it represents geometries.

## Learning Objectives

By the end of this chapter you will be able to:
- Explain how `QgsProviderRegistry::init()` loads both built-in providers and dynamic libraries (`*.dll` / `*.so`).
- Distinguish the role of `QgsVectorLayer` from `QgsVectorDataProvider` and how edit buffering works (`QgsVectorLayerEditBuffer`).
- Understand how `QgsFeatureRequest`, `QgsFeatureIterator`, and provider-side expression compilation make feature reading fast and thread-safe.
- Understand the **Copy-on-Write** design of `QgsFeature` and `QgsGeometry`, the split between planar geometry (`QgsGeometry`/`QgsGeos`) and geodesy (`QgsDistanceArea`), and the modular `QgsRasterPipe` pipeline.

---

## 1. C4 Level 3 Architecture — Data Providers & Data Model

> **Interactive version (React + TypeScript App):** available as a navigable C4 L3 graph (with *All*, *Vector*, *Geometry & CRS*, and *Raster* views) in [`docs/en/diagrams/c4_l3_data_model_providers.json`](diagrams/c4_l3_data_model_providers.json).

```mermaid
C4Component
    title Data Providers, Vector Model, Geometries & Raster Pipeline (C4 Level 3)

    Container_Boundary(prov_b, "Provider Discovery & Abstraction") {
        Component(preg, "QgsProviderRegistry", "Core Singleton", "Registers built-in providers and loads *.dll/*.so plugins via QLibrary")
        Component(pmeta, "QgsProviderMetadata", "Factory & Metadata", "Exposes providerMetadataFactory, encode/decodeUri, initProvider")
        Component(dprov, "QgsDataProvider", "Abstract Base Class", "crs(), dataSourceUri(expandAuthConfig=false), extent()")
    }

    Container_Boundary(vec_b, "Vector Model (qgis_core)") {
        Component(vlayer, "QgsVectorLayer", "QgsMapLayer", "Unified interface for vector layers")
        Component(ebuf, "QgsVectorLayerEditBuffer", "In-Memory Transactions", "Buffers edits between startEditing() and commitChanges()/rollBack()")
        Component(fiter, "QgsFeatureIterator / Request", "Iteration & Filters", "Iterates features, compiles SQL expressions provider-side")
        Component(feat, "QgsFeature", "Implicitly Shared (CoW)", "ID + QgsFields + QgsAttributes + QgsGeometry")
    }

    Container_Boundary(geom_b, "Geometry & Geodesy (qgis_core)") {
        Component(geom, "QgsGeometry", "Planar CoW Container", "Wraps QgsAbstractGeometry (Point, Curve, Polygon, Z/M)")
        Component(geos, "QgsGeos", "Topological Engine", "Delegates buffer, union, intersection, validity to GEOS")
        Component(dist, "QgsDistanceArea", "Geodesic Calculation", "Area and distance on ellipsoid (PROJ / GeographicLib)")
    }

    Container_Boundary(rast_b, "Raster Model (qgis_core)") {
        Component(rlayer, "QgsRasterLayer", "QgsMapLayer", "Manages raster layers (GDAL, WMS, WCS, VirtualRaster)")
        Component(rpipe, "QgsRasterPipe", "Filter Chain", "Provider -> Nuller -> Projector -> Renderer -> Color Filters")
    }

    Rel(preg, pmeta, "Discovers and registers")
    Rel(pmeta, dprov, "Instantiates subclasses")
    Rel(vlayer, dprov, "Uses QgsVectorDataProvider")
    Rel(vlayer, ebuf, "Buffers edits")
    Rel(vlayer, fiter, "getFeatures(request)")
    Rel(fiter, feat, "Populates features")
    Rel(feat, geom, "Contains geometry")
    Rel(geom, geos, "Topological operations")
    Rel(geom, dist, "Ellipsoidal measurements")
    Rel(rlayer, dprov, "Uses QgsRasterDataProvider")
    Rel(rlayer, rpipe, "Processes pixel blocks")
```

---

## 2. How `QgsProviderRegistry` Loads Data Providers

In `src/core/providers/qgsproviderregistry.cpp:250-405`, `QgsProviderRegistry::init()` populates the `mProviders` map (string key → `QgsProviderMetadata*`) in two phases:

1. **Built-in providers (compiled into `qgis_core`):** registered directly in C++ (`ogr`, `gdal`, `memory`, `meshmemory`, `ept`, `copc`, `vpc`, `sensorthings`, `arcgis`/I3S). In static builds (`HAVE_STATIC_PROVIDERS`), `wms`, `wcs`, `delimitedtext`, `spatialite`, `wfs`, `postgres`, and `virtual` are also registered statically.
2. **Dynamic providers (`src/providers/`):** scans `pluginPath()` for `*.dll` (Windows) or `*.so` (Linux/macOS, `*provider_*.so` on Android):
   - Ignores plugins containing `authmethod` in their name (handled by `QgsAuthManager`).
   - Supports the `QGIS_PROVIDER_FILE` environment variable (regex) to filter which providers get loaded (very handy for debugging/testing).
   - Loads each shared library with `QLibrary` and resolves the exported C symbol `providerMetadataFactory` (or `multipleProviderMetadataFactory` when one library exposes multiple providers, e.g. WFS + OAPIF).
   - Invokes `meta->initProvider()` on every registered provider and rebuilds file filters (`rebuildFilterStrings()`) for Vector, Raster, Mesh, PointCloud, VectorTile, and TiledScene.

### URI Security (`QgsDataProvider::dataSourceUri`)

In `src/core/providers/qgsdataprovider.h:129-140`, `dataSourceUri(bool expandAuthConfig = false)` **never expands** the `authcfg=...` parameter by default: `.qgs/.qgz` project files only store the authentication configuration ID and **never** plaintext passwords or tokens. Expansion is requested only by the provider at actual connection time.

---

## 3. Vector Model: `QgsVectorLayer`, Edit Buffer, and `QgsFeatureIterator`

### 3.1 Separating Layer, Provider, and Edit Buffer

From the inline documentation in `src/core/vector/qgsvectorlayer.h:108-127`:
- **`QgsVectorLayer`** is the application-level layer the user interacts with: it manages styling, labels, selections, joins, virtual fields, and edit transactions.
- **`QgsVectorDataProvider`** is the driver talking to the real storage backend (GeoPackage/OGR, PostGIS, WFS, Memory, etc.).
- **`QgsVectorLayerEditBuffer`**: once `startEditing()` is called, all geometry/attribute additions, deletions, and edits are **held strictly in memory inside the buffer** without touching the underlying data source.
  - `commitChanges()` atomically (when supported) flushes the buffer to `QgsVectorDataProvider`.
  - `rollBack()` discards the buffer, leaving the source intact.

### 3.2 `QgsFeatureRequest`, `QgsFeatureIterator`, and SQL Compilation

To read features you pass a `QgsFeatureRequest` (spatial bounding box filter, subset of requested attributes, `NoGeometry`, filter expression, sorting, limit, destination CRS).

From `src/core/qgsfeatureiterator.h:35-125`:
- Each provider implements `QgsAbstractFeatureIterator::fetchFeature(QgsFeature &f)`.
- If the request includes a `QgsExpression`, the provider attempts to **compile it into its native query language** (e.g. SQL `WHERE` on PostGIS/SpatiaLite/OGR). The status is exposed via `compileStatus()`:
  - `Compiled`: filter executed entirely on the server/DB (maximum speed).
  - `PartiallyCompiled`: partially filtered by the DB, refined client-side in QGIS.
  - `NoCompilation`: full client-side fallback in QGIS memory.
- Supports cooperative cancellation via `QgsFeedback` (`setInterruptionChecker`) to abort long queries (e.g. WFS) when the user pans or zooms.
- **Thread-safety:** for background rendering or Processing algorithms, a `QgsVectorLayerFeatureSource` (lightweight thread-safe snapshot) is created rather than iterating directly over the GUI thread's `QgsVectorLayer`.

### 3.3 `QgsFeature` (Copy-on-Write)

`QgsFeature` (`src/core/qgsfeature.h:54`) encapsulates:
- `QgsFeatureId` (unique 64-bit integer within the layer)
- `QgsFields` (field schema)
- `QgsAttributes` (`QVector<QVariant>` storing values)
- `QgsGeometry` (optional geometry)

It is **implicitly shared (Copy-on-Write)**: passing or copying a `QgsFeature` by value costs virtually nothing until it is mutated.

---

## 4. Geometry Model: `QgsGeometry`, `QgsAbstractGeometry`, `QgsGeos`, and `QgsDistanceArea`

From the header `src/core/geometry/qgsgeometry.h:240-264`:

1. **`QgsGeometry` is a Copy-on-Write wrapper** around a `QgsAbstractGeometry` (`get()` / `set()`), also serializable inside `QVariant`.
2. **`QgsAbstractGeometry` hierarchy** (full **ISO WKB** support, circular/compound curves, **Z** and **M** coordinates):
   - `QgsPoint` (with Z/M, unlike the legacy 2D `QgsPointXY`)
   - `QgsCurve` → `QgsLineString`, `QgsCircularString`, `QgsCompoundCurve`
   - `QgsSurface` → `QgsPolygon`, `QgsCurvePolygon`, `QgsTriangle`
   - `QgsGeometryCollection` → `QgsMultiPoint`, `QgsMultiLineString`, `QgsMultiPolygon`, `QgsMultiCurve`, `QgsMultiSurface`, `QgsPolyhedralSurface`, `QgsTIN`
3. **Golden rule — Planar vs. Geodesic:**
   - `QgsGeometry` is **strictly Cartesian/planar**: `area()`, `length()`, and `buffer()` know nothing about Earth's curvature!
   - Topological and boolean operations (`intersection`, `union`, `difference`, `makeValid`, `coverageClean` with `QgsGeometryParameters` / `QgsCoverageCleanParameters`) run through **`QgsGeos`** (C++ wrapper over the **GEOS** library).
   - For true measurements on Earth's surface (WGS84 or project ellipsoid), use **`QgsDistanceArea`** (powered by PROJ / GeographicLib).

---

## 5. Raster Model: `QgsRasterLayer` and `QgsRasterPipe`

Unlike vector layers (discrete features), a `QgsRasterLayer` (`src/core/raster/qgsrasterlayer.h`) operates on **pixel blocks (`QgsRasterBlock`)** flowing through a composable chain called **`QgsRasterPipe`**:

```text
QgsRasterDataProvider (GDAL / WMS / WCS / VirtualRaster)
   └─▶ QgsRasterNuller (NoData values)
        └─▶ QgsRasterProjector (on-the-fly reprojection)
             └─▶ QgsRasterRenderer (SinglebandGray, Pseudocolor, Multiband, Hillshade, Contours...)
                  └─▶ QgsBrightnessContrastFilter / QgsHueSaturationFilter
                       └─▶ QgsRasterResampleFilter (Nearest, Bilinear, Cubic)
```

Every stage implements `QgsRasterInterface`, allowing stages to be inserted, replaced, or cloned as a complete pipe for multi-threaded rendering without locking the original layer.

---

## Key Takeaways

- `QgsProviderRegistry` loads built-in providers from `qgis_core` and discovers dynamic ones in `pluginPath()` by resolving `providerMetadataFactory` via `QLibrary`.
- `QgsDataProvider::dataSourceUri()` does not expand `authcfg` by default so credentials are never written into `.qgs/.qgz` files.
- `QgsVectorLayer` isolates unsaved edits inside `QgsVectorLayerEditBuffer`; reads use `QgsFeatureRequest` + `QgsFeatureIterator` (with optional SQL pushdown) and `QgsVectorLayerFeatureSource` for multi-threading.
- `QgsFeature` and `QgsGeometry` use **Copy-on-Write** (implicit sharing).
- `QgsGeometry` is **always planar** (delegating topology to `QgsGeos`); ellipsoidal measurements require `QgsDistanceArea`.
- Rasters flow through a cloneable chain of `QgsRasterInterface` stages managed by `QgsRasterPipe`.

---

## Review Questions

<details>
<summary>1. How does <code>QgsProviderRegistry</code> load a dynamic provider (e.g. PostGIS) at runtime?</summary>
It scans <code>pluginPath()</code> for <code>*.dll</code>/<code>*.so</code> shared libraries (skipping <code>authmethod</code> plugins), loads them via <code>QLibrary</code>, resolves the C symbol <code>providerMetadataFactory</code> (or <code>multipleProviderMetadataFactory</code>) to obtain <code>QgsProviderMetadata*</code>, and then calls <code>initProvider()</code>.
</details>

<details>
<summary>2. Why aren't edits on a <code>QgsVectorLayer</code> written immediately to disk or the database?</summary>
Because <code>startEditing()</code> activates an in-memory <code>QgsVectorLayerEditBuffer</code> that accumulates additions, modifications, and deletions. Only <code>commitChanges()</code> flushes them to the <code>QgsVectorDataProvider</code>, while <code>rollBack()</code> safely discards them.
</details>

<details>
<summary>3. If you call <code>geom.area()</code> on a <code>QgsGeometry</code> in EPSG:4326 (degrees), do you get square meters?</summary>
No! <code>QgsGeometry</code> is strictly Cartesian/planar and returns square degrees. To obtain real geodesic areas or lengths on an ellipsoid you must use <code>QgsDistanceArea</code>.
</details>

<details>
<summary>4. What is the <code>CompileStatus</code> of a <code>QgsFeatureIterator</code>?</summary>
It indicates whether a filter expression in <code>QgsFeatureRequest</code> was translated into the provider's native query (<code>Compiled</code>, e.g. SQL <code>WHERE</code>), partially translated (<code>PartiallyCompiled</code>), or evaluated entirely client-side in QGIS (<code>NoCompilation</code>).
</details>
