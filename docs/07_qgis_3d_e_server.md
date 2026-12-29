---
id: "07-qgis-3d-e-server"
order: 7
title: "QGIS 3D (Qt3D) e QGIS Server (FastCGI / OGC)"
subtitle: "Scena Qt3D ECS, quadtree asincrono QgsChunkedEntity, Framegraph multi-pass, e architettura headless FastCGI / OGC API di QGIS Server"
level: "avanzato"
estimated_minutes: 25
prerequisites:
  - "04-rendering-2d-e-mapcanvas"
tags:
  - "3d"
  - "qt3d"
  - "chunks"
  - "framegraph"
  - "server"
  - "fastcgi"
  - "ogc-api"
  - "wms"
  - "wfs"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "src/3d/qgs3dmapscene.h"
  - "src/3d/chunks/qgschunkedentity.h"
  - "src/3d/framegraph/"
  - "src/server/CMakeLists.txt"
  - "src/server/qgsserver.h"
  - "src/server/qgsserverapi.h"
  - "src/server/services/CMakeLists.txt"
key_classes:
  - "Qgs3DMapScene"
  - "QgsTerrainEntity"
  - "QgsGlobeEntity"
  - "QgsChunkedEntity"
  - "QgsFrameGraph"
  - "QgsServer"
  - "QgsServiceRegistry"
  - "QgsServerApi"
  - "QgsConfigCache"
  - "QgsServerFilter"
  - "QgsAccessControlFilter"
diagram_ids:
  - "c4-l3-3d-and-server"
---

# 07 — QGIS 3D (`src/3d` / Qt3D) e QGIS Server (`src/server` / FastCGI & OGC)

In questo capitolo esploriamo due grandi sottosistemi specializzati costruiti sopra `qgis_core`: il motore di visualizzazione tridimensionale **`qgis_3d`** (basato su **Qt3D**) e il map server headless **`qgis_server`** (basato su **FastCGI** e standard **OGC / OGC API**).

## Obiettivi di apprendimento

Al termine di questo capitolo saprai:
- Spiegare la struttura ECS (Entity-Component-System) di `Qgs3DMapScene` (terreno piano e `QgsGlobeEntity`).
- Capire come `QgsChunkedEntity` gestisce lo streaming asincrono LOD a quadtree e il ray-casting 3D (`rayIntersection`).
- Conoscere i passaggi principali del Framegraph multi-pass (`src/3d/framegraph/`: Forward, Shadow, Depth, SSAO, Bloom, Post-processing).
- Tracciare il ciclo di una richiesta HTTP/FastCGI dentro `QgsServer`, distinguendo servizi OGC classici (`QgsService`) da API REST moderne (`QgsServerApi`) e comprendendo cache e filtri plugin.

---

## 1. Architettura C4 Livello 3 — QGIS 3D e QGIS Server

> **Versione interattiva (App React + TypeScript):** esplora separatamente i due sottosistemi (viste *Entrambi*, *Solo QGIS 3D*, *Solo QGIS Server*) in [`docs/diagrams/c4_l3_3d_and_server.json`](diagrams/c4_l3_3d_and_server.json).

```mermaid
C4Component
    title QGIS 3D (Qt3D ECS & Framegraph) e QGIS Server (FastCGI & OGC) — C4 Livello 3

    Container_Boundary(d3_b, "qgis_3d (src/3d) — Motore 3D su Qt3D") {
        Component(scene, "Qgs3DMapScene", "Qt3DCore::QEntity", "Radice scena: CameraController, TerrainEntity / GlobeEntity, Skybox, luci")
        Component(chunk, "QgsChunkedEntity", "Quadtree LOD + QFuture", "Streaming asincrono tile 3D, budget primitive e rayIntersection()")
        Component(fgraph, "QgsFrameGraph", "Multi-Pass Rendering", "Forward, Shadow, Depth, AmbientOcclusion (SSAO), Bloom, PostProcessing")
    }

    Container_Boundary(srv_b, "qgis_server (src/server) — Map Server Headless") {
        Component(qgsrv, "QgsServer", "FastCGI / Buffer Request", "handleRequest(), QgsConfigCache, QgsCapabilitiesCache")
        Component(sreg, "QgsServiceRegistry", "Routing OGC & REST", "Carica moduli dinamici (QgsServiceNativeLoader) e API REST")
        Component(ogc, "Servizi OGC Classici", "QgsService (src/server/services)", "WMS, WMTS, WFS, WCS")
        Component(rest, "API RESTful Moderne", "QgsServerApi / Inja", "WFS3 (OGC API Features), Landing Page")
        Component(sfilt, "Filtri & Plugin Server", "QgsServerInterface + Python", "QgsServerFilter, QgsAccessControlFilter, QgsServerCacheFilter")
    }

    Container(core_ref, "qgis_core", "Progetti, Layer, Symbology, Rendering 2D", "Motore condiviso tra Desktop, 3D e Server")

    Rel(scene, chunk, "Gestisce entità LOD (terreno, vettori, point cloud, 3D tiles)")
    Rel(scene, fgraph, "Renderizza tramite pipeline GPU")
    Rel(chunk, core_ref, "Legge geometrie, raster e tile 3D")
    Rel(qgsrv, sreg, "Instrada richiesta HTTP/FastCGI")
    Rel(sreg, ogc, "Parametro SERVICE=WMS/WFS/WCS/WMTS")
    Rel(sreg, rest, "Routing URL via accept(url)")
    Rel(qgsrv, sfilt, "Esegue hook filtro, ACL e cache")
    Rel(ogc, core_ref, "Renderizza mappe e feature dal QgsProject")
    Rel(rest, core_ref, "Espone collezioni e feature GeoJSON/HTML")
```

---

## 2. QGIS 3D (`src/3d/` — Qt3D)

### 2.1 `Qgs3DMapScene`: Entity-Component-System (ECS)

`Qgs3DMapScene` (`src/3d/qgs3dmapscene.h:68`) eredita da `Qt3DCore::QEntity` e funge da radice della scena 3D:
- **`QgsCameraController`:** gestisce movimento orbitale, walk mode e conversione tra extent 2D e frustum 3D (`setViewFrom2DExtent()`, `viewFrustum2DExtent()`).
- **Superficie di base:** supporta sia il classico terreno piano/DEM (**`QgsTerrainEntity`**) sia la scena a **Globo 3D** (**`QgsGlobeEntity`**, introdotto da QGIS 3.44!).
- **Stato asincrono:** `SceneState::Ready` vs `SceneState::Updating`, monitorato tramite `totalPendingJobsCount()`.

### 2.2 `QgsChunkedEntity`: Streaming Quadtree e LOD

Caricare milioni di punti o edifici 3D tutti insieme saturerebbe GPU e RAM. `QgsChunkedEntity` (`src/3d/chunks/qgschunkedentity.h:73`) risolve il problema con un **albero gerarchico di chunk** (quadtree/octree):
- Valuta dinamicamente quali nodi (`QgsChunkNode`) sono visibili nel frustum e se il loro errore geometrico supera la soglia `tau`.
- Schedula job asincroni (`QgsChunkQueueJob` basati su `QFuture<void>`: `Load`, `Update`, `CreateChildren`), rispetta un `primitivesBudget` massimo e scarica i nodi fuori vista (`pruneLoaderQueue`).
- Espone **`rayIntersection(QgsRay3D, QgsRayCastContext)`** per l'*Identify 3D*: un raggio dalla camera interseca le entità 3D restituendo `fid` vettoriali o attributi di nuvole di punti!

### 2.3 Il Framegraph Multi-Pass (`src/3d/framegraph/`)

Anziché un singolo passo di disegno OpenGL, `QgsFrameGraph` concatena viste di rendering dedicate:
- `QgsForwardRenderView`: passaggio principale dei materiali e luci (`src/3d/materials/`, `lights/`, `shaders/`).
- `QgsShadowRenderView`: generazione shadow map direzionali.
- `QgsDepthRenderView` + `QgsAmbientOcclusionRenderView` + `QgsAmbientOcclusionBlurEntity`: **SSAO** (Screen-Space Ambient Occlusion).
- `QgsBloomRenderView` (downsample + upsample) e `QgsPostProcessingRenderView`: effetti di post-produzione e eye-dome lighting (fondamentale per leggere le nuvole di punti!).
- `QgsHighlightsRenderView`, `QgsRubberBandRenderView`, `Qgs3DAxisRenderView`: overlay interattivi 3D.

---

## 3. QGIS Server (`src/server/` — FastCGI & OGC)

QGIS Server riutilizza **esattamente lo stesso motore cartografico** di QGIS Desktop (`qgis_core` + `qgis_analysis`), garantendo che un progetto `.qgs/.qgz` pubblicato sul web abbia resa cartografica e di stampa identica a quella progettata in Desktop.

### 3.1 Ciclo di una richiesta in `QgsServer` (`src/server/qgsserver.h`)

1. Un web server (Apache/Nginx via FastCGI, oppure il server standalone di sviluppo) consegna la richiesta come **`QgsFcgiServerRequest`** (o `QgsBufferServerRequest` nei test/embedding) a `QgsServer::handleRequest(request, response, project)`.
2. **Risoluzione del progetto con cache:** se non è passato un `QgsProject*`, `QgsServer` legge il parametro `MAP` (o `QGIS_PROJECT_FILE`) e recupera il progetto dalla cache LRU **`QgsConfigCache`** (che rileva modifiche sul file su disco evitando di riparsare il `.qgs` a ogni richiesta!). Anche i documenti XML di `GetCapabilities` vengono messi in cache in **`QgsCapabilitiesCache`**.
3. **Hook dei filtri (`QgsServerFilter`):** prima e dopo l'esecuzione, i plugin C++/Python registrati su `QgsServerInterface` possono ispezionare/modificare richiesta e risposta (`onRequestReady`, `onResponseComplete`, `onSendResponse`), applicare regole ACL per-utente/per-feature (**`QgsAccessControlFilter`**) o servire risposte da cache (**`QgsServerCacheFilter`**).

### 3.2 Due famiglie di servizi in `QgsServiceRegistry` (`src/server/services/`)

| Famiglia | Classe base | Moduli in `src/server/services/` | Meccanismo di routing |
|----------|-------------|----------------------------------|-----------------------|
| **Servizi OGC classici** | `QgsService` | `wms`, `wmts`, `wfs`, `wcs` | Caricati come moduli condivisi (`QgsServiceNativeLoader`) e selezionati via parametro query `SERVICE=...` |
| **API RESTful moderne** | `QgsServerApi` / `QgsServerOgcApi` | `wfs3` (OGC API Features), `landingpage` | Instradati per prefisso path URL tramite `accept(url)` (`src/server/qgsserverapi.h:45-120`); usano `QgsServerOgcApiHandler` e template HTML **Inja** (`external/inja`) |

> **Dettaglio di routing da `src/server/qgsserverapi.h:45-55`:** poiché il metodo `accept(url)` predefinito controlla la presenza di `rootPath()` nell'URL, le API più specifiche (es. `/wfs3`) vanno registrate prima di quelle più generiche (es. `/wfs`), oppure devono implementare un `accept()` rigoroso.

---

## Concetti da ricordare

- **`qgis_3d`** usa l'architettura ECS di **Qt3D** (`Qgs3DMapScene`), supporta sia terreni piani (`QgsTerrainEntity`) che globi 3D (`QgsGlobeEntity`) e carica i dati on-demand tramite quadtree asincroni (`QgsChunkedEntity`).
- Il **Framegraph** (`src/3d/framegraph/`) gestisce passaggi multipli GPU: Forward, Shadow, Depth, SSAO, Bloom, Highlight e Post-processing.
- **`qgis_server`** condivide `qgis_core` con Desktop e usa **`QgsConfigCache`** e **`QgsCapabilitiesCache`** per servire richieste FastCGI ad alte prestazioni senza ricaricare il `.qgs` a ogni chiamata.
- `QgsServiceRegistry` gestisce sia servizi OGC tradizionali (`wms`, `wmts`, `wfs`, `wcs`) sia API RESTful moderne (`wfs3` / OGC API Features, `landingpage` con template Inja), estensibili via **`QgsServerFilter`** e **`QgsAccessControlFilter`**.

---

## Domande di verifica

<details>
<summary>1. A cosa serve <code>QgsChunkedEntity</code> in QGIS 3D?</summary>
Gestisce lo streaming asincrono basato su quadtree e livello di dettaglio (LOD) per terreni, vettori 3D, point cloud e 3D tiles: carica in background (<code>QFuture</code>) solo i chunk visibili rispettando soglia di errore <code>tau</code> e budget primitive, scaricando i nodi non più visibili e supportando <code>rayIntersection()</code> per l'identify 3D.
</details>

<details>
<summary>2. Perché QGIS Server garantisce cartografia e stampe identiche a QGIS Desktop?</summary>
Perché <code>qgis_server</code> linka direttamente <code>qgis_core</code> (stesso motore di simbologia, PAL, layout e provider) e legge direttamente lo stesso file di progetto <code>.qgs/.qgz</code>.
</details>

<details>
<summary>3. Che differenza c'è tra <code>QgsService</code> e <code>QgsServerApi</code> in <code>qgis_server</code>?</summary>
<code>QgsService</code> implementa i servizi OGC tradizionali basati su query parameter (<code>SERVICE=WMS/WMTS/WFS/WCS</code>). <code>QgsServerApi</code> (usato da <code>wfs3</code> / OGC API Features e <code>landingpage</code>) implementa API RESTful instradate per path URL tramite <code>rootPath()</code> e <code>accept(url)</code>.
</details>

<details>
<summary>4. A cosa servono <code>QgsConfigCache</code> e <code>QgsAccessControlFilter</code> in QGIS Server?</summary>
<code>QgsConfigCache</code> mantiene in memoria i progetti <code>QgsProject</code> già caricati (evitando il parsing ripetuto a ogni richiesta HTTP/FastCGI). <code>QgsAccessControlFilter</code> consente ai plugin server di filtrare layer, feature e attributi in base ai permessi dell'utente.
</details>
