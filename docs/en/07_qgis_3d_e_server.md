---
id: "07-qgis-3d-e-server"
order: 7
title: "QGIS 3D (Qt3D) & QGIS Server (FastCGI / OGC)"
subtitle: "Qt3D ECS scene, asynchronous QgsChunkedEntity quadtree, multi-pass Framegraph, and headless FastCGI / OGC API architecture in QGIS Server"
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

# 07 — QGIS 3D (`src/3d` / Qt3D) & QGIS Server (`src/server` / FastCGI & OGC)

In this chapter we explore two major specialized subsystems built on top of `qgis_core`: the three-dimensional visualization engine **`qgis_3d`** (powered by **Qt3D**) and the headless map server **`qgis_server`** (powered by **FastCGI** and **OGC / OGC API** standards).

## Learning Objectives

By the end of this chapter you will be able to:
- Explain the ECS (Entity-Component-System) structure of `Qgs3DMapScene` (flat terrain and `QgsGlobeEntity`).
- Understand how `QgsChunkedEntity` handles asynchronous quadtree LOD streaming and 3D ray-casting (`rayIntersection`).
- Identify the main stages of the multi-pass Framegraph (`src/3d/framegraph/`: Forward, Shadow, Depth, SSAO, Bloom, Post-processing).
- Trace the lifecycle of an HTTP/FastCGI request inside `QgsServer`, distinguishing classic OGC services (`QgsService`) from modern REST APIs (`QgsServerApi`) and understanding caching and plugin filters.

---

## 1. C4 Level 3 Architecture — QGIS 3D & QGIS Server

> **Interactive version (React + TypeScript App):** explore both subsystems together or independently (*Both*, *QGIS 3D Only*, *QGIS Server Only* views) in [`docs/en/diagrams/c4_l3_3d_and_server.json`](diagrams/c4_l3_3d_and_server.json).

```mermaid
C4Component
    title QGIS 3D (Qt3D ECS & Framegraph) and QGIS Server (FastCGI & OGC) — C4 Level 3

    Container_Boundary(d3_b, "qgis_3d (src/3d) — 3D Engine on Qt3D") {
        Component(scene, "Qgs3DMapScene", "Qt3DCore::QEntity", "Scene root: CameraController, TerrainEntity / GlobeEntity, Skybox, lights")
        Component(chunk, "QgsChunkedEntity", "Quadtree LOD + QFuture", "Async 3D tile streaming, primitive budget, and rayIntersection()")
        Component(fgraph, "QgsFrameGraph", "Multi-Pass Rendering", "Forward, Shadow, Depth, AmbientOcclusion (SSAO), Bloom, PostProcessing")
    }

    Container_Boundary(srv_b, "qgis_server (src/server) — Headless Map Server") {
        Component(qgsrv, "QgsServer", "FastCGI / Buffer Request", "handleRequest(), QgsConfigCache, QgsCapabilitiesCache")
        Component(sreg, "QgsServiceRegistry", "OGC & REST Routing", "Loads dynamic modules (QgsServiceNativeLoader) and REST APIs")
        Component(ogc, "Classic OGC Services", "QgsService (src/server/services)", "WMS, WMTS, WFS, WCS")
        Component(rest, "Modern RESTful APIs", "QgsServerApi / Inja", "WFS3 (OGC API Features), Landing Page")
        Component(sfilt, "Server Filters & Plugins", "QgsServerInterface + Python", "QgsServerFilter, QgsAccessControlFilter, QgsServerCacheFilter")
    }

    Container(core_ref, "qgis_core", "Projects, Layers, Symbology, 2D Rendering", "Shared engine across Desktop, 3D, and Server")

    Rel(scene, chunk, "Manages LOD entities (terrain, vectors, point clouds, 3D tiles)")
    Rel(scene, fgraph, "Renders through GPU pipeline")
    Rel(chunk, core_ref, "Reads geometries, rasters, and 3D tiles")
    Rel(qgsrv, sreg, "Routes HTTP/FastCGI request")
    Rel(sreg, ogc, "SERVICE=WMS/WFS/WCS/WMTS parameter")
    Rel(sreg, rest, "URL routing via accept(url)")
    Rel(qgsrv, sfilt, "Executes filter, ACL, and cache hooks")
    Rel(ogc, core_ref, "Renders maps and features from QgsProject")
    Rel(rest, core_ref, "Exposes GeoJSON/HTML collections and features")
```

---

## 2. QGIS 3D (`src/3d/` — Qt3D)

### 2.1 `Qgs3DMapScene`: Entity-Component-System (ECS)

`Qgs3DMapScene` (`src/3d/qgs3dmapscene.h:68`) inherits from `Qt3DCore::QEntity` and acts as the 3D scene root:
- **`QgsCameraController`:** handles orbital camera navigation, walk mode, and conversion between 2D map extents and the 3D view frustum (`setViewFrom2DExtent()`, `viewFrustum2DExtent()`).
- **Base surface:** supports both classic flat/DEM terrain (**`QgsTerrainEntity`**) and a **3D Globe** scene (**`QgsGlobeEntity`**, introduced in QGIS 3.44!).
- **Asynchronous state:** `SceneState::Ready` vs. `SceneState::Updating`, tracked via `totalPendingJobsCount()`.

### 2.2 `QgsChunkedEntity`: Quadtree Streaming & LOD

Loading millions of points or 3D buildings all at once would overwhelm GPU memory and RAM. `QgsChunkedEntity` (`src/3d/chunks/qgschunkedentity.h:73`) solves this with a **hierarchical chunk tree** (quadtree/octree):
- Dynamically determines which nodes (`QgsChunkNode`) lie inside the view frustum and whether their geometric error exceeds threshold `tau`.
- Schedules asynchronous jobs (`QgsChunkQueueJob` backed by `QFuture<void>`: `Load`, `Update`, `CreateChildren`), enforces a maximum `primitivesBudget`, and unloads out-of-view nodes (`pruneLoaderQueue`).
- Exposes **`rayIntersection(QgsRay3D, QgsRayCastContext)`** for *3D Identify*: a ray cast from the camera intersects 3D entities to return vector `fid`s or point cloud attributes!

### 2.3 The Multi-Pass Framegraph (`src/3d/framegraph/`)

Instead of a single OpenGL draw pass, `QgsFrameGraph` chains dedicated render views:
- `QgsForwardRenderView`: primary material and lighting pass (`src/3d/materials/`, `lights/`, `shaders/`).
- `QgsShadowRenderView`: directional shadow map generation.
- `QgsDepthRenderView` + `QgsAmbientOcclusionRenderView` + `QgsAmbientOcclusionBlurEntity`: **SSAO** (Screen-Space Ambient Occlusion).
- `QgsBloomRenderView` (downsample + upsample) and `QgsPostProcessingRenderView`: post-processing effects and eye-dome lighting (essential for reading point clouds!).
- `QgsHighlightsRenderView`, `QgsRubberBandRenderView`, `Qgs3DAxisRenderView`: interactive 3D overlays.

---

## 3. QGIS Server (`src/server/` — FastCGI & OGC)

QGIS Server reuses **the exact same cartographic engine** as QGIS Desktop (`qgis_core` + `qgis_analysis`), guaranteeing that a `.qgs/.qgz` project published to the web has identical cartography and print layouts to what was designed in Desktop.

### 3.1 Request Lifecycle in `QgsServer` (`src/server/qgsserver.h`)

1. A web server (Apache/Nginx via FastCGI, or the standalone development server) delivers the request as **`QgsFcgiServerRequest`** (or `QgsBufferServerRequest` in tests/embedding) to `QgsServer::handleRequest(request, response, project)`.
2. **Cached project resolution:** if no `QgsProject*` is passed in, `QgsServer` reads the `MAP` parameter (or `QGIS_PROJECT_FILE`) and retrieves the project from the LRU cache **`QgsConfigCache`** (which watches the file on disk for changes so `.qgs` is never re-parsed on every request!). `GetCapabilities` XML documents are similarly cached in **`QgsCapabilitiesCache`**.
3. **Filter hooks (`QgsServerFilter`):** before and after service execution, C++/Python plugins registered on `QgsServerInterface` can inspect or modify requests and responses (`onRequestReady`, `onResponseComplete`, `onSendResponse`), enforce per-user/per-feature ACL rules (**`QgsAccessControlFilter`**), or serve cached responses (**`QgsServerCacheFilter`**).

### 3.2 Two Service Families in `QgsServiceRegistry` (`src/server/services/`)

| Family | Base class | Modules in `src/server/services/` | Routing mechanism |
|--------|------------|-----------------------------------|-------------------|
| **Classic OGC services** | `QgsService` | `wms`, `wmts`, `wfs`, `wcs` | Loaded as shared modules (`QgsServiceNativeLoader`) and selected via query parameter `SERVICE=...` |
| **Modern RESTful APIs** | `QgsServerApi` / `QgsServerOgcApi` | `wfs3` (OGC API Features), `landingpage` | Routed by URL path prefix via `accept(url)` (`src/server/qgsserverapi.h:45-120`); uses `QgsServerOgcApiHandler` and **Inja** HTML templates (`external/inja`) |

> **Routing detail from `src/server/qgsserverapi.h:45-55`:** because the default `accept(url)` checks whether `rootPath()` occurs in the URL, more specific APIs (e.g. `/wfs3`) must be registered before more general ones (e.g. `/wfs`), or implement a stricter `accept()`.

---

## Key Takeaways

- **`qgis_3d`** builds on **Qt3D**'s ECS architecture (`Qgs3DMapScene`), supports both flat terrain (`QgsTerrainEntity`) and 3D globes (`QgsGlobeEntity`), and streams data on demand through asynchronous quadtrees (`QgsChunkedEntity`).
- The **Framegraph** (`src/3d/framegraph/`) coordinates multi-pass GPU rendering: Forward, Shadow, Depth, SSAO, Bloom, Highlight, and Post-processing.
- **`qgis_server`** shares `qgis_core` with Desktop and uses **`QgsConfigCache`** and **`QgsCapabilitiesCache`** to serve high-throughput FastCGI requests without reloading `.qgs` on every call.
- `QgsServiceRegistry` serves both classic OGC services (`wms`, `wmts`, `wfs`, `wcs`) and modern RESTful APIs (`wfs3` / OGC API Features, `landingpage` with Inja templates), extensible via **`QgsServerFilter`** and **`QgsAccessControlFilter`**.

---

## Review Questions

<details>
<summary>1. What is the role of <code>QgsChunkedEntity</code> in QGIS 3D?</summary>
It manages asynchronous quadtree-based level-of-detail (LOD) streaming for terrain, 3D vectors, point clouds, and 3D tiles: it loads only visible chunks in the background (<code>QFuture</code>) respecting error threshold <code>tau</code> and primitive budgets, prunes out-of-view nodes, and supports <code>rayIntersection()</code> for 3D Identify.
</details>

<details>
<summary>2. Why does QGIS Server guarantee identical cartography and print output to QGIS Desktop?</summary>
Because <code>qgis_server</code> links directly against <code>qgis_core</code> (the same symbology, PAL labeling, layout, and provider engine) and reads the exact same <code>.qgs/.qgz</code> project file.
</details>

<details>
<summary>3. What is the difference between <code>QgsService</code> and <code>QgsServerApi</code> in <code>qgis_server</code>?</summary>
<code>QgsService</code> implements classic query-parameter OGC services (<code>SERVICE=WMS/WMTS/WFS/WCS</code>). <code>QgsServerApi</code> (used by <code>wfs3</code> / OGC API Features and <code>landingpage</code>) implements RESTful APIs routed by URL path via <code>rootPath()</code> and <code>accept(url)</code>.
</details>

<details>
<summary>4. What do <code>QgsConfigCache</code> and <code>QgsAccessControlFilter</code> do in QGIS Server?</summary>
<code>QgsConfigCache</code> keeps loaded <code>QgsProject</code> instances in memory (avoiding repeated parsing on every HTTP/FastCGI request). <code>QgsAccessControlFilter</code> enables server plugins to filter layers, features, and attributes according to user permissions.
</details>
