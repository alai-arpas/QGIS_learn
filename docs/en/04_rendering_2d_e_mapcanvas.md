---
id: "04-rendering-2d-e-mapcanvas"
order: 4
title: "2D Rendering Pipeline, Symbology, PAL & QgsMapCanvas"
subtitle: "Asynchronous multi-threaded rendering with QgsMapRendererParallelJob, QgsMapLayerRenderer, Symbology, PAL labeling, and QgsMapCanvas interaction"
level: "intermedio"
estimated_minutes: 25
prerequisites:
  - "03-data-providers-e-modello-dati"
tags:
  - "rendering"
  - "mapcanvas"
  - "symbology"
  - "pal"
  - "labeling"
  - "qtconcurrent"
  - "multithreading"
  - "maptools"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "src/core/maprenderer/qgsmaprendererjob.h"
  - "src/core/maprenderer/qgsmaprendererparalleljob.cpp"
  - "src/core/qgsmaplayerrenderer.h"
  - "src/core/symbology/qgsrenderer.h"
  - "src/core/labeling/qgslabelingengine.h"
  - "src/gui/qgsmapcanvas.h"
  - "src/gui/qgsmapcanvas.cpp"
key_classes:
  - "QgsMapCanvas"
  - "QgsMapSettings"
  - "QgsMapRendererJob"
  - "QgsMapRendererParallelJob"
  - "QgsMapRendererCache"
  - "QgsMapLayerRenderer"
  - "QgsRenderContext"
  - "QgsFeatureRenderer"
  - "QgsSymbol"
  - "QgsLabelingEngine"
  - "QgsMapTool"
diagram_ids:
  - "c4-l3-rendering-2d"
  - "c4-l3-rendering-sequence"
---

# 04 — 2D Rendering Pipeline, Symbology, PAL & `QgsMapCanvas`

One reason QGIS stays responsive even with dozens of heavy layers is its **asynchronous, multi-threaded 2D rendering pipeline**, cleanly split between preparation on the GUI thread and lock-free parallel drawing on worker threads.

## Learning Objectives

By the end of this chapter you will be able to:
- Distinguish the roles of `QgsMapSettings`, `QgsMapRendererJob` (`Parallel`, `Sequential`, `CustomPainter`), and `QgsMapRendererCache`.
- Explain the thread-safe lifecycle of `QgsMapLayerRenderer` (created on the GUI thread, executed on worker threads via `QtConcurrent::map`).
- Understand the vector symbology hierarchy (`QgsFeatureRenderer` → `QgsSymbol` → `QgsSymbolLayer` + `QgsPaintEffect`).
- Explain how `QgsLabelingEngine` and the `PAL` library position labels globally without overlaps and how `QgsMapCanvas` + `QgsMapTool` handle interaction.

---

## 1. C4 Level 3 Architecture — 2D Rendering, Symbology & Canvas

> **Interactive version (React + TypeScript App):** explore the components in the graph [`docs/en/diagrams/c4_l3_rendering_2d.json`](diagrams/c4_l3_rendering_2d.json) and the step-by-step sequence in [`docs/en/diagrams/c4_l3_rendering_sequence.json`](diagrams/c4_l3_rendering_sequence.json).

```mermaid
C4Component
    title 2D Rendering Pipeline, Symbology, PAL Labeling & QgsMapCanvas (C4 Level 3)

    Container_Boundary(gui_r, "qgis_gui — Interaction & Map View") {
        Component(canvas, "QgsMapCanvas", "QGraphicsView", "Orchestrates refresh, progressive previews, and screen compositing")
        Component(mtool, "QgsMapTool / RubberBand", "User Input", "Pan, Zoom, Identify, Digitizing, and temporary overlays")
    }

    Container_Boundary(core_r, "qgis_core — Asynchronous Rendering Engine") {
        Component(mset, "QgsMapSettings", "Immutable Snapshot", "Extent, CRS, output size, DPI, layer list, flags")
        Component(mjob, "QgsMapRendererParallelJob", "QtConcurrent + QThreadPool", "Coordinates cache, parallel rendering, labeling, and second pass")
        Component(mcache, "QgsMapRendererCache", "Per-Layer QImage Cache", "Reuses unchanged layer images during pan/editing")
        Component(lrend, "QgsMapLayerRenderer", "Worker Thread Safe", "Isolated snapshot of a single layer (Vector, Raster, Mesh...)")
    }

    Container_Boundary(sym_r, "qgis_core — Symbology & Labeling Engine") {
        Component(frend, "QgsFeatureRenderer", "Single / Categorized / Graduated / Rule", "Selects the QgsSymbol for each feature")
        Component(sym, "QgsSymbol / SymbolLayer", "QPainter + PaintEffect", "Draws geometries with data-defined overrides and blend modes")
        Component(lbl, "QgsLabelingEngine + PAL", "Global Optimization", "Collects candidates from all layers and resolves collisions")
    }

    Rel(mtool, canvas, "Updates extent / selections / overlays")
    Rel(canvas, mset, "Builds snapshot")
    Rel(canvas, mjob, "Starts and cancels async jobs")
    Rel(mjob, mcache, "Reads/stores per-layer images")
    Rel(mjob, lrend, "Runs in parallel", "QtConcurrent::map")
    Rel(lrend, frend, "Renders vector features")
    Rel(frend, sym, "Draws onto QPainter")
    Rel(lrend, lbl, "Registers label candidates")
    Rel(mjob, lbl, "Resolves label layout and draws")
```

---

## 2. Parallel Rendering Sequence (`QgsMapRendererParallelJob`)

From the real implementation in `src/core/maprenderer/qgsmaprendererparalleljob.cpp:54-135` and `src/core/qgsmaplayerrenderer.h:35-55`:

```mermaid
sequenceDiagram
    autonumber
    participant Canvas as QgsMapCanvas (GUI Thread)
    participant Job as QgsMapRendererParallelJob
    participant Cache as QgsMapRendererCache
    participant Layer as QgsMapLayer (GUI Thread)
    participant Pool as QThreadPool (Worker Threads)
    participant PAL as QgsDefaultLabelingEngine (PAL)

    Canvas->>Job: new QgsMapRendererParallelJob(renderSettings) + start()
    Job->>Cache: Check cache per layer (and label cache)
    Job->>Layer: prepareJobs() -> createMapRenderer(QgsRenderContext)
    Note over Job,Layer: On the GUI thread each layer builds an isolated snapshot<br/>(QgsMapLayerRenderer) requiring no mutex during drawing
    Job->>Pool: QtConcurrent::map(mLayerJobs, renderLayerStatic)
    Note over Pool: Each non-cached layer renders in parallel<br/>onto its own QImage + collects label candidates
    Pool-->>Job: QFutureWatcher::finished -> renderLayersFinished()
    Job->>PAL: Start async placement optimization job (PAL)
    PAL-->>Job: Labels placed and drawn (background/callouts + text)
    Job->>Pool: Optional Second Pass (selective masking / renderAboveLabels)
    Job->>Job: Final compositing (opacity + QPainter::CompositionMode)
    Job-->>Canvas: emit finished() -> rendererJobFinished()
    Canvas->>Canvas: Updates QgsMapCanvasMap (QGraphicsScene)
```

### The 4 Types of `QgsMapRendererJob` (`src/core/maprenderer/`)

| Class | Typical Use | Technical Notes |
|-------|-------------|-----------------|
| `QgsMapRendererParallelJob` | **Interactive `QgsMapCanvas`** | Draws each layer onto a separate `QImage` via `QtConcurrent::map` and then composites; ignores `ForceVectorOutput` because compositing is raster |
| `QgsMapRendererSequentialJob` | Sequential render onto a single `QImage` | Lower RAM usage (does not allocate one `QImage` per layer), useful for raster export or memory-constrained environments |
| `QgsMapRendererCustomPainterJob` | **Print layouts, PDF, SVG** | Draws directly onto an external vector `QPainter` (`ForceVectorOutput`), preserving crisp vector geometries |
| `QgsMapRendererStagedRenderJob` | Incremental staged rendering | Provides fine-grained control over individual drawing stages |

### Reactive Cancellation (Smooth Pan/Zoom)

If the user pans or zooms while a render is still running, `QgsMapCanvas` calls `cancel()` / `cancelWithoutBlocking()` on the job: `context()->setRenderingStopped(true)` and `QgsFeedback::cancel()` cooperatively interrupt both provider iterators and the PAL engine without freezing the UI.

---

## 3. Golden Rule of Multi-Threading: `QgsMapLayerRenderer`

As documented directly in `src/core/qgsmaplayerrenderer.h:35-55`:
1. **Preparation (GUI thread):** `QgsMapLayer::createMapRenderer(QgsRenderContext&)` copies everything needed for drawing (cloned renderer/symbols, `QgsVectorLayerFeatureSource` or cloned `QgsRasterPipe`, CRS transforms). Thanks to Qt/QGIS Copy-on-Write, the overhead is minimal.
2. **Execution (Worker thread):** `QgsMapLayerRenderer::render()` **never touches** the original `QgsMapLayer` (which the user may be editing in the UI at the same time).
3. **Result collection (GUI thread):** once the job finishes, `errors()` and `QgsRenderedItemResults` are harvested (also used to track which labels or symbols were actually rendered on screen!).

---

## 4. Symbology: `QgsFeatureRenderer`, `QgsSymbol`, and `QgsRenderContext`

For vector layers, rendering each feature flows through a 3-level pipeline (`src/core/symbology/qgsrenderer.h`):

1. **`QgsFeatureRenderer`** decides *which* symbol to apply to a feature:
   - `QgsSingleSymbolRenderer` (`singleSymbol`)
   - `QgsCategorizedSymbolRenderer` (`categorizedSymbol`)
   - `QgsGraduatedSymbolRenderer` (`graduatedSymbol`)
   - `QgsRuleBasedRenderer` (`RuleRenderer`)
   - Specialized renderers: `heatmapRenderer`, `pointCluster`, `pointDisplacement`, `invertedPolygonRenderer`, `mergedFeatureRenderer`, `25dRenderer`, `nullSymbol`, `embeddedSymbol`.
2. **`QgsSymbol`** (`Marker`, `Line`, `Fill`) is an ordered stack of **`QgsSymbolLayer`** items (e.g. SimpleFill + GeometryGenerator + Outline + FontMarker), each supporting **Data-Defined Overrides** evaluated via `QgsExpression` inside `QgsRenderContext`'s `QgsExpressionContext`.
3. **Symbol Levels & Paint Effects:** `QgsSymbolLevelItem` controls draw ordering across `QgsSymbolLayer` passes (e.g. roads with merged casings at intersections), while `QgsPaintEffect` applies drop shadows, glows, and blurs.

---

## 5. Global Labeling: `QgsLabelingEngine` and `PAL`

Labels are **not** drawn immediately while rendering an individual layer, because a label from layer A could cover a label or obstacle from layer B.

In `src/core/labeling/qgslabelingengine.h` and `src/core/pal/`:
1. During parallel layer rendering, each `QgsAbstractLabelProvider` registers **candidate features** and **obstacles** into `QgsLabelingEngine`.
2. Once all layers finish, the **`PAL`** engine (*Placement Automated Labeling*, in `src/core/pal/`) computes a global solution maximizing placed labels while minimizing overlaps and placement costs (priority, distance, curved line following, collision rules).
3. Final drawing runs in two passes: first `drawLabelBackground()` across **all** providers (so backgrounds and callout lines always sit *beneath* all text), then `drawLabel()` (plus optional `drawUnplacedLabel()` for debugging).

---

## 6. `QgsMapCanvas` and `QgsMapTool` (`src/gui`)

`QgsMapCanvas` (`src/gui/qgsmapcanvas.h` / `.cpp`) inherits from `QGraphicsView` and serves as the user's interactive viewport:
- Hosts `QgsMapCanvasMap` (the graphics item displaying the `QImage` produced by the job, plus margin *preview* jobs for smooth panning).
- Delegates mouse, keyboard, and gesture input to the active **`QgsMapTool`** (`setMapTool()`), e.g. `QgsMapToolPan`, `QgsMapToolZoom`, `QgsMapToolIdentify`, `QgsMapToolCapture`, `QgsVertexTool`.
- Draws responsive temporary geometries (measurements, vertices, selections, highlights) on top of the map using `QgsRubberBand` and `QgsHighlight` as lightweight `QGraphicsItem`s without re-rendering all map layers.

---

## Key Takeaways

- 2D rendering is **asynchronous and lock-free**: preparation on the GUI thread (`createMapRenderer()`), parallel drawing on `QThreadPool` (`QtConcurrent::map`), compositing and display on the GUI thread.
- `QgsMapRendererParallelJob` powers the interactive map (raster compositing of per-layer `QImage`s), while `QgsMapRendererCustomPainterJob` preserves vector output for PDF/SVG/Layouts.
- `QgsMapRendererCache` avoids redrawing unchanged layers; `QgsFeedback` enables instant cancellation during pan/zoom.
- `QgsLabelingEngine` + `PAL` solve label placement **after** the layer pass to avoid cross-layer collisions, drawing all backgrounds/callouts before all label text.
- `QgsMapCanvas` (built on `QGraphicsView`) separates cartographic rendering from interactive overlays (`QgsMapTool`, `QgsRubberBand`).

---

## Review Questions

<details>
<summary>1. Why is <code>QgsMapLayer::createMapRenderer()</code> called on the GUI thread while <code>render()</code> runs on a worker thread?</summary>
Because <code>createMapRenderer()</code> captures an isolated Copy-on-Write snapshot of the layer's data and styling on the GUI thread. That allows <code>render()</code> to run in parallel on a worker thread with no mutexes and no race conditions even if the user edits the layer in the UI.
</details>

<details>
<summary>2. Why does <code>QgsMapRendererParallelJob</code> ignore the <code>ForceVectorOutput</code> flag?</summary>
Because parallel rendering draws each layer onto its own separate raster <code>QImage</code> and composites them together with opacity and blend modes. To preserve vector geometries in PDF/SVG exports, <code>QgsMapRendererCustomPainterJob</code> is used instead.
</details>

<details>
<summary>3. Why are labels calculated by <code>QgsLabelingEngine</code> (PAL) in a separate stage after layer drawing?</summary>
To resolve collisions and obstacles <strong>globally across all layers</strong> and to render all label backgrounds/callouts (<code>drawLabelBackground</code>) underneath all label text (<code>drawLabel</code>).
</details>

<details>
<summary>4. How does QGIS draw measurement lines or editing vertices at 60 fps without redrawing the entire map?</summary>
<code>QgsMapCanvas</code> is a <code>QGraphicsView</code>: the rendered map sits as a background item (<code>QgsMapCanvasMap</code>), while temporary <code>QgsMapTool</code> overlays are drawn as lightweight <code>QgsRubberBand</code> / <code>QGraphicsItem</code> elements on top of the scene.
</details>
