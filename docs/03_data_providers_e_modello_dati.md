---
id: "03-data-providers-e-modello-dati"
order: 3
title: "Data Providers, QgsMapLayer, Feature e Geometrie"
subtitle: "Discovery dei provider, QgsVectorLayer ed EditBuffer, iterazione thread-safe, QgsFeature, QgsGeometry/GEOS e QgsRasterPipe"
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

# 03 — Data Providers, `QgsMapLayer`, Feature e Geometrie

In questo capitolo analizziamo come QGIS astrae file locali, database spaziali e servizi web dietro un modello dati uniforme, come legge e modifica feature in sicurezza e come rappresenta le geometrie.

## Obiettivi di apprendimento

Al termine di questo capitolo saprai:
- Spiegare come `QgsProviderRegistry::init()` carica sia i provider built-in che le librerie dinamiche (`*.dll` / `*.so`).
- Distinguere il ruolo di `QgsVectorLayer` da quello di `QgsVectorDataProvider` e il funzionamento del buffering delle modifiche (`QgsVectorLayerEditBuffer`).
- Capire come `QgsFeatureRequest`, `QgsFeatureIterator` e la compilazione di espressioni lato provider rendono veloce e thread-safe la lettura delle feature.
- Comprendere il design **Copy-on-Write** di `QgsFeature` e `QgsGeometry`, la separazione tra geometria planare (`QgsGeometry`/`QgsGeos`) e geodesia (`QgsDistanceArea`), e la pipeline modulare `QgsRasterPipe`.

---

## 1. Architettura C4 Livello 3 — Data Providers e Modello Dati

> **Versione interattiva (App React + TypeScript):** disponibile come grafo C4 L3 navigabile (con viste *Tutti*, *Vettoriale*, *Geometria & CRS*, *Raster*) in [`docs/diagrams/c4_l3_data_model_providers.json`](diagrams/c4_l3_data_model_providers.json).

```mermaid
C4Component
    title Data Providers, Modello Vettoriale, Geometrie e Pipeline Raster (C4 Livello 3)

    Container_Boundary(prov_b, "Discovery & Astrazione Provider") {
        Component(preg, "QgsProviderRegistry", "Singleton Core", "Registra provider built-in e carica plugin *.dll/*.so via QLibrary")
        Component(pmeta, "QgsProviderMetadata", "Factory & Metadata", "Espone providerMetadataFactory, encode/decodeUri, initProvider")
        Component(dprov, "QgsDataProvider", "Classe Base Astratta", "crs(), dataSourceUri(expandAuthConfig=false), extent()")
    }

    Container_Boundary(vec_b, "Modello Vettoriale (qgis_core)") {
        Component(vlayer, "QgsVectorLayer", "QgsMapLayer", "Interfaccia unificata per layer vettoriali")
        Component(ebuf, "QgsVectorLayerEditBuffer", "Transazioni in Memoria", "Bufferizza modifiche tra startEditing() e commitChanges()/rollBack()")
        Component(fiter, "QgsFeatureIterator / Request", "Iterazione & Filtri", "Itera feature, compila espressioni SQL lato provider")
        Component(feat, "QgsFeature", "Implicitly Shared (CoW)", "ID + QgsFields + QgsAttributes + QgsGeometry")
    }

    Container_Boundary(geom_b, "Geometria & Geodesia (qgis_core)") {
        Component(geom, "QgsGeometry", "Container CoW Planare", "Wrappa QgsAbstractGeometry (Point, Curve, Polygon, Z/M)")
        Component(geos, "QgsGeos", "Engine Topologico", "Delega buffer, union, intersection, validità a GEOS")
        Component(dist, "QgsDistanceArea", "Calcolo Geodetico", "Area e distanza su ellissoide (PROJ / GeographicLib)")
    }

    Container_Boundary(rast_b, "Modello Raster (qgis_core)") {
        Component(rlayer, "QgsRasterLayer", "QgsMapLayer", "Gestisce layer raster (GDAL, WMS, WCS, VirtualRaster)")
        Component(rpipe, "QgsRasterPipe", "Catena di Filtri", "Provider -> Nuller -> Projector -> Renderer -> Filtri Colore")
    }

    Rel(preg, pmeta, "Scopre e registra")
    Rel(pmeta, dprov, "Istanzia sottoclassi")
    Rel(vlayer, dprov, "Usa QgsVectorDataProvider")
    Rel(vlayer, ebuf, "Bufferizza editing")
    Rel(vlayer, fiter, "getFeatures(request)")
    Rel(fiter, feat, "Popola feature")
    Rel(feat, geom, "Contiene geometria")
    Rel(geom, geos, "Operazioni topologiche")
    Rel(geom, dist, "Misure ellissoidiche")
    Rel(rlayer, dprov, "Usa QgsRasterDataProvider")
    Rel(rlayer, rpipe, "Elabora blocchi pixel")
```

---

## 2. Come `QgsProviderRegistry` carica i Data Provider

In `src/core/providers/qgsproviderregistry.cpp:250-405`, il metodo `QgsProviderRegistry::init()` popola la mappa `mProviders` (chiave stringa → `QgsProviderMetadata*`) in due fasi:

1. **Provider built-in (compilati in `qgis_core`):** registrati direttamente in C++ (`ogr`, `gdal`, `memory`, `meshmemory`, `ept`, `copc`, `vpc`, `sensorthings`, `arcgis`/I3S). In build statiche (`HAVE_STATIC_PROVIDERS`) anche `wms`, `wcs`, `delimitedtext`, `spatialite`, `wfs`, `postgres`, `virtual` vengono registrati staticamente.
2. **Provider dinamici (`src/providers/`):** scansiona `pluginPath()` cercando `*.dll` (Windows) o `*.so` (Linux/macOS, `*provider_*.so` su Android):
   - Ignora i plugin che contengono `authmethod` nel nome (gestiti da `QgsAuthManager`).
   - Supporta la variabile d'ambiente `QGIS_PROVIDER_FILE` (regex) per filtrare quali provider caricare (utilissimo in debug/test).
   - Carica la libreria condivisa con `QLibrary` e risolve la funzione C esportata `providerMetadataFactory` (o `multipleProviderMetadataFactory` quando una libreria espone più provider, es. WFS + OAPIF).
   - Invoca `meta->initProvider()` su ogni provider registrato e ricostruisce i filtri file (`rebuildFilterStrings()`) per Vector, Raster, Mesh, PointCloud, VectorTile e TiledScene.

### Sicurezza nelle URI (`QgsDataProvider::dataSourceUri`)

In `src/core/providers/qgsdataprovider.h:129-140`, `dataSourceUri(bool expandAuthConfig = false)` **non espande mai di default** il parametro `authcfg=...`: in questo modo i file di progetto `.qgs/.qgz` salvano solo l'identificativo della configurazione di autenticazione e **mai** password o token in chiaro. L'espansione viene richiesta solo dal provider al momento della connessione reale.

---

## 3. Modello Vettoriale: `QgsVectorLayer`, Edit Buffer e `QgsFeatureIterator`

### 3.1 Separazione tra Layer, Provider ed Edit Buffer

Dalla documentazione interna di `src/core/vector/qgsvectorlayer.h:108-127`:
- **`QgsVectorLayer`** è il layer applicativo che l'utente vede: gestisce stile, etichette, selezioni, join, campi virtuali e transazioni di modifica.
- **`QgsVectorDataProvider`** è il driver verso lo storage reale (GeoPackage/OGR, PostGIS, WFS, Memory, ecc.).
- **`QgsVectorLayerEditBuffer`**: quando chiami `startEditing()`, tutte le aggiunte, cancellazioni e modifiche di geometrie/attributi sono **tenute solo in memoria nel buffer** senza alterare la sorgente dati.
  - `commitChanges()` applica atomicamente (quando supportato) il buffer al `QgsVectorDataProvider`.
  - `rollBack()` scarta il buffer lasciando intatta la sorgente.

### 3.2 `QgsFeatureRequest`, `QgsFeatureIterator` e compilazione SQL

Per leggere le feature si passa una `QgsFeatureRequest` (filtro rettangolo spaziale, lista attributi richiesti, `NoGeometry`, espressione filtro, ordinamento, limite, CRS di destinazione).

Da `src/core/qgsfeatureiterator.h:35-125`:
- Ogni provider implementa `QgsAbstractFeatureIterator::fetchFeature(QgsFeature &f)`.
- Se la richiesta contiene un'espressione (`QgsExpression`), il provider tenta di **compilarla nel proprio linguaggio nativo** (es. `WHERE` SQL su PostGIS/SpatiaLite/OGR). Lo stato è esposto da `compileStatus()`:
  - `Compiled`: filtro eseguito interamente sul server/DB (massima velocità).
  - `PartiallyCompiled`: parte filtrata dal DB, parte rifinita lato client in QGIS.
  - `NoCompilation`: fallback completo in memoria su QGIS.
- Supporta l'interruzione cooperativa tramite `QgsFeedback` (`setInterruptionChecker`) per fermare query lunghe (es. WFS) quando l'utente fa pan/zoom.
- **Thread-safety:** per rendering in background o algoritmi Processing, si crea un `QgsVectorLayerFeatureSource` (snapshot leggero e thread-safe) invece di iterare direttamente sul `QgsVectorLayer` del thread GUI.

### 3.3 `QgsFeature` (Copy-on-Write)

`QgsFeature` (`src/core/qgsfeature.h:54`) incapsula:
- `QgsFeatureId` (intero 64-bit univoco nel layer)
- `QgsFields` (schema dei campi)
- `QgsAttributes` (`QVector<QVariant>` con i valori)
- `QgsGeometry` (geometria opzionale)

È **implicitly shared (Copy-on-Write)**: passare o copiare una `QgsFeature` per valore costa praticamente zero finché non viene modificata.

---

## 4. Modello Geometrico: `QgsGeometry`, `QgsAbstractGeometry`, `QgsGeos` e `QgsDistanceArea`

Dall'header `src/core/geometry/qgsgeometry.h:240-264`:

1. **`QgsGeometry` è un wrapper Copy-on-Write** intorno a un `QgsAbstractGeometry` (`get()` / `set()`), serializzabile anche dentro `QVariant`.
2. **Gerarchia `QgsAbstractGeometry`** (supporto pieno **ISO WKB**, curve circolari/composte, coordinate **Z** e **M**):
   - `QgsPoint` (con Z/M, a differenza del vecchio `QgsPointXY` 2D)
   - `QgsCurve` → `QgsLineString`, `QgsCircularString`, `QgsCompoundCurve`
   - `QgsSurface` → `QgsPolygon`, `QgsCurvePolygon`, `QgsTriangle`
   - `QgsGeometryCollection` → `QgsMultiPoint`, `QgsMultiLineString`, `QgsMultiPolygon`, `QgsMultiCurve`, `QgsMultiSurface`, `QgsPolyhedralSurface`, `QgsTIN`
3. **Regola d'oro — Planare vs Geodetico:**
   - `QgsGeometry` è **strettamente cartesiano/planare**: `area()`, `length()`, `buffer()` non conoscono la curvatura terrestre!
   - Le operazioni topologiche e booleane (`intersection`, `union`, `difference`, `makeValid`, `coverageClean` con `QgsGeometryParameters` / `QgsCoverageCleanParameters`) passano attraverso **`QgsGeos`** (wrapper C++ sopra la libreria **GEOS**).
   - Per misure reali sulla superficie terrestre (ellissoide WGS84 o del progetto) si usa **`QgsDistanceArea`** (che usa PROJ / GeographicLib).

---

## 5. Modello Raster: `QgsRasterLayer` e `QgsRasterPipe`

A differenza del vettoriale (basato su feature discrete), un `QgsRasterLayer` (`src/core/raster/qgsrasterlayer.h`) lavora su **blocchi di pixel (`QgsRasterBlock`)** che attraversano una catena componibile chiamata **`QgsRasterPipe`**:

```text
QgsRasterDataProvider (GDAL / WMS / WCS / VirtualRaster)
   └─▶ QgsRasterNuller (valori NoData)
        └─▶ QgsRasterProjector (riproiezione on-the-fly)
             └─▶ QgsRasterRenderer (SinglebandGray, Pseudocolor, Multiband, Hillshade, Contours...)
                  └─▶ QgsBrightnessContrastFilter / QgsHueSaturationFilter
                       └─▶ QgsRasterResampleFilter (Nearest, Bilinear, Cubic)
```

Ogni stadio implementa `QgsRasterInterface`, quindi è possibile inserire, sostituire o clonare la pipe per il rendering multi-thread senza bloccare il layer originale.

---

## Concetti da ricordare

- `QgsProviderRegistry` carica i provider built-in da `qgis_core` e scopre quelli dinamici in `pluginPath()` risolvendo `providerMetadataFactory` tramite `QLibrary`.
- `QgsDataProvider::dataSourceUri()` non espande `authcfg` di default per evitare di salvare credenziali nei file `.qgs/.qgz`.
- `QgsVectorLayer` isola le modifiche non salvate dentro `QgsVectorLayerEditBuffer`; le letture usano `QgsFeatureRequest` + `QgsFeatureIterator` (con eventuale pushdown SQL) e `QgsVectorLayerFeatureSource` per il multi-threading.
- `QgsFeature` e `QgsGeometry` usano **Copy-on-Write** (implicit sharing).
- `QgsGeometry` è **sempre planare** (delega la topologia a `QgsGeos`); per calcoli ellissoidici serve `QgsDistanceArea`.
- I raster fluiscono attraverso una catena clonabile di `QgsRasterInterface` gestita da `QgsRasterPipe`.

---

## Domande di verifica

<details>
<summary>1. Come fa <code>QgsProviderRegistry</code> a caricare un provider dinamico (es. PostGIS) a runtime?</summary>
Scansiona <code>pluginPath()</code> cercando librerie <code>*.dll</code>/<code>*.so</code> (saltando i plugin <code>authmethod</code>), le carica con <code>QLibrary</code>, risolve il simbolo C <code>providerMetadataFactory</code> (o <code>multipleProviderMetadataFactory</code>) per ottenere <code>QgsProviderMetadata*</code> e poi chiama <code>initProvider()</code>.
</details>

<details>
<summary>2. Perché le modifiche su un <code>QgsVectorLayer</code> non vengono scritte subito su disco/DB?</summary>
Perché <code>startEditing()</code> attiva un <code>QgsVectorLayerEditBuffer</code> in memoria che accumula aggiunte, modifiche e cancellazioni. Solo <code>commitChanges()</code> le invia al <code>QgsVectorDataProvider</code>, mentre <code>rollBack()</code> le scarta in sicurezza.
</details>

<details>
<summary>3. Se chiami <code>geom.area()</code> su un <code>QgsGeometry</code> in EPSG:4326 (gradi), ottieni metri quadrati?</summary>
No! <code>QgsGeometry</code> è strettamente cartesiano/planare e restituisce gradi quadrati. Per ottenere aree o lunghezze geodetiche reali su ellissoide bisogna usare <code>QgsDistanceArea</code>.
</details>

<details>
<summary>4. Cos'è il <code>CompileStatus</code> di un <code>QgsFeatureIterator</code>?</summary>
Indica se un'espressione di filtro nella <code>QgsFeatureRequest</code> è stata tradotta nella query nativa del provider (<code>Compiled</code>, es. SQL <code>WHERE</code>), solo in parte (<code>PartiallyCompiled</code>) o valutata interamente lato client in QGIS (<code>NoCompilation</code>).
</details>
