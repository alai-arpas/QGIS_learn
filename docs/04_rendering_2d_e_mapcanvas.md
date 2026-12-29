---
id: "04-rendering-2d-e-mapcanvas"
order: 4
title: "Pipeline di Rendering 2D, Symbology, PAL e QgsMapCanvas"
subtitle: "Rendering asincrono multi-thread con QgsMapRendererParallelJob, QgsMapLayerRenderer, Symbology, etichettatura PAL e interazione su QgsMapCanvas"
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

# 04 — Pipeline di Rendering 2D, Symbology, PAL e `QgsMapCanvas`

Uno dei motivi per cui QGIS resta fluido anche con decine di layer pesanti è la sua **pipeline di rendering 2D asincrona e multi-thread**, separata nettamente tra fase di preparazione sul thread GUI e disegno parallelo su worker thread senza lock.

## Obiettivi di apprendimento

Al termine di questo capitolo saprai:
- Distinguere i ruoli di `QgsMapSettings`, `QgsMapRendererJob` (`Parallel`, `Sequential`, `CustomPainter`) e `QgsMapRendererCache`.
- Spiegare il ciclo di vita thread-safe di `QgsMapLayerRenderer` (creato sul thread GUI, eseguito su worker thread con `QtConcurrent::map`).
- Capire la gerarchia della simbologia vettoriale (`QgsFeatureRenderer` → `QgsSymbol` → `QgsSymbolLayer` + `QgsPaintEffect`).
- Comprendere come `QgsLabelingEngine` e la libreria `PAL` posizionano le etichette globalmente senza sovrapposizioni e come `QgsMapCanvas` + `QgsMapTool` gestiscono l'interazione.

---

## 1. Architettura C4 Livello 3 — Rendering 2D, Symbology & Canvas

> **Versione interattiva (App React + TypeScript):** esplora i componenti nel grafo [`docs/diagrams/c4_l3_rendering_2d.json`](diagrams/c4_l3_rendering_2d.json) e la sequenza passo-passo in [`docs/diagrams/c4_l3_rendering_sequence.json`](diagrams/c4_l3_rendering_sequence.json).

```mermaid
C4Component
    title Pipeline di Rendering 2D, Symbology, Etichettatura PAL e QgsMapCanvas (C4 Livello 3)

    Container_Boundary(gui_r, "qgis_gui — Interazione & Vista Mappa") {
        Component(canvas, "QgsMapCanvas", "QGraphicsView", "Orchestra refresh, preview progressive e compositing su schermo")
        Component(mtool, "QgsMapTool / RubberBand", "Input Utente", "Pan, Zoom, Identify, Digitizing e overlay temporanei")
    }

    Container_Boundary(core_r, "qgis_core — Motore di Rendering Asincrono") {
        Component(mset, "QgsMapSettings", "Snapshot Immutabile", "Extent, CRS, dimensione output, DPI, lista layer, flag")
        Component(mjob, "QgsMapRendererParallelJob", "QtConcurrent + QThreadPool", "Coordina cache, render parallelo, labeling e second pass")
        Component(mcache, "QgsMapRendererCache", "Cache QImage per Layer", "Riusa immagini dei layer invariati durante pan/editing")
        Component(lrend, "QgsMapLayerRenderer", "Worker Thread Safe", "Snapshot isolato del singolo layer (Vector, Raster, Mesh...)")
    }

    Container_Boundary(sym_r, "qgis_core — Symbology & Labeling Engine") {
        Component(frend, "QgsFeatureRenderer", "Single / Categorized / Graduated / Rule", "Sceglie il QgsSymbol per ogni feature")
        Component(sym, "QgsSymbol / SymbolLayer", "QPainter + PaintEffect", "Disegna geometrie con data-defined overrides e blend modes")
        Component(lbl, "QgsLabelingEngine + PAL", "Ottimizzazione Globale", "Raccoglie candidati da tutti i layer e risolve collisioni")
    }

    Rel(mtool, canvas, "Modifica extent / selezioni / overlay")
    Rel(canvas, mset, "Costruisce snapshot")
    Rel(canvas, mjob, "Avvia e cancella job asincroni")
    Rel(mjob, mcache, "Legge/salva immagini per layer")
    Rel(mjob, lrend, "Esegue in parallelo", "QtConcurrent::map")
    Rel(lrend, frend, "Renderizza feature vettoriali")
    Rel(frend, sym, "Disegna su QPainter")
    Rel(lrend, lbl, "Registra label candidates")
    Rel(mjob, lbl, "Risolve layout etichette e disegna")
```

---

## 2. Sequenza del Rendering Parallelo (`QgsMapRendererParallelJob`)

Dal codice reale di `src/core/maprenderer/qgsmaprendererparalleljob.cpp:54-135` e `src/core/qgsmaplayerrenderer.h:35-55`:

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
    Job->>Cache: Verifica cache per ogni layer (e label cache)
    Job->>Layer: prepareJobs() -> createMapRenderer(QgsRenderContext)
    Note over Job,Layer: Sul GUI thread ogni layer crea uno snapshot isolato<br/>(QgsMapLayerRenderer) senza bisogno di mutex durante il disegno
    Job->>Pool: QtConcurrent::map(mLayerJobs, renderLayerStatic)
    Note over Pool: Ogni layer non in cache renderizza in parallelo<br/>su una propria QImage + raccoglie candidati etichette
    Pool-->>Job: QFutureWatcher::finished -> renderLayersFinished()
    Job->>PAL: Avvia job asincrono di calcolo posizionamento (PAL)
    PAL-->>Job: Etichette posizionate e disegnate (background/callout + testo)
    Job->>Pool: Eventuale Second Pass (selective masking / renderAboveLabels)
    Job->>Job: Compositing finale (opacity + QPainter::CompositionMode)
    Job-->>Canvas: emit finished() -> rendererJobFinished()
    Canvas->>Canvas: Aggiorna QgsMapCanvasMap (QGraphicsScene)
```

### I 4 tipi di `QgsMapRendererJob` (`src/core/maprenderer/`)

| Classe | Uso tipico | Note tecniche |
|--------|------------|---------------|
| `QgsMapRendererParallelJob` | **`QgsMapCanvas` interattivo** | Disegna ogni layer su una `QImage` separata via `QtConcurrent::map` e poi compone; ignora `ForceVectorOutput` perché il compositing è raster |
| `QgsMapRendererSequentialJob` | Rendering su singola `QImage` in sequenza | Minore uso RAM (non alloca una `QImage` per layer), utile per export raster o ambienti con poca memoria |
| `QgsMapRendererCustomPainterJob` | **Layout di stampa, PDF, SVG** | Disegna direttamente su un `QPainter` vettoriale esterno (`ForceVectorOutput`), preservando geometrie vettoriali nitide |
| `QgsMapRendererStagedRenderJob` | Rendering incrementale a stadi | Permette controllo fine sui singoli stadi di disegno |

### Cancellazione reattiva (Pan/Zoom fluido)

Se l'utente trascina la mappa mentre un render è ancora in corso, `QgsMapCanvas` chiama `cancel()` / `cancelWithoutBlocking()` sul job: il flag `context()->setRenderingStopped(true)` e `QgsFeedback::cancel()` interrompono cooperativamente sia gli iteratori dei provider sia il motore PAL senza congelare la UI.

---

## 3. Regola aurea del Multi-Threading: `QgsMapLayerRenderer`

Come documentato direttamente in `src/core/qgsmaplayerrenderer.h:35-55`:
1. **Preparazione (GUI thread):** `QgsMapLayer::createMapRenderer(QgsRenderContext&)` copia tutto ciò che serve al disegno (clone del renderer/simboli, `QgsVectorLayerFeatureSource` o clone di `QgsRasterPipe`, trasformazioni CRS). Grazie al Copy-on-Write di Qt/QGIS il costo è minimo.
2. **Esecuzione (Worker thread):** `QgsMapLayerRenderer::render()` **non tocca mai** il `QgsMapLayer` originale (che nel frattempo l'utente può star modificando nella UI).
3. **Raccolta risultati (GUI thread):** a fine job si leggono `errors()` e `QgsRenderedItemResults` (usato anche per sapere quali etichette o simboli sono stati effettivamente disegnati a schermo!).

---

## 4. Symbology: `QgsFeatureRenderer`, `QgsSymbol` e `QgsRenderContext`

Per i layer vettoriali, il rendering di ogni feature passa per una pipeline a 3 livelli (`src/core/symbology/qgsrenderer.h`):

1. **`QgsFeatureRenderer`** decide *quale* simbolo usare per una feature:
   - `QgsSingleSymbolRenderer` (`singleSymbol`)
   - `QgsCategorizedSymbolRenderer` (`categorizedSymbol`)
   - `QgsGraduatedSymbolRenderer` (`graduatedSymbol`)
   - `QgsRuleBasedRenderer` (`RuleRenderer`)
   - Renderer speciali: `heatmapRenderer`, `pointCluster`, `pointDisplacement`, `invertedPolygonRenderer`, `mergedFeatureRenderer`, `25dRenderer`, `nullSymbol`, `embeddedSymbol`.
2. **`QgsSymbol`** (`Marker`, `Line`, `Fill`) è una pila ordinata di **`QgsSymbolLayer`** (es. SimpleFill + GeometryGenerator + Outline + FontMarker), ciascuno con supporto a **Data-Defined Overrides** valutati tramite `QgsExpression` nel `QgsExpressionContext` del `QgsRenderContext`.
3. **Symbol Levels e Paint Effects:** `QgsSymbolLevelItem` permette di controllare l'ordine di sovrapposizione tra i vari `QgsSymbolLayer` (es. strade con contorno fuso agli incroci), mentre `QgsPaintEffect` applica ombre, glow e blur.

---

## 5. Etichettatura Globale: `QgsLabelingEngine` e `PAL`

Le etichette **non** vengono disegnate subito mentre si disegna il singolo layer, perché un'etichetta del layer A potrebbe coprire un'etichetta o un ostacolo del layer B.

In `src/core/labeling/qgslabelingengine.h` e `src/core/pal/`:
1. Durante il rendering parallelo dei layer, ogni `QgsAbstractLabelProvider` registra le **feature candidabili** e gli **ostacoli** nel `QgsLabelingEngine`.
2. Terminati i layer, il motore **`PAL`** (*Placement Automated Labeling*, in `src/core/pal/`) calcola una soluzione globale che massimizza le etichette piazzate riducendo sovrapposizioni e costi (priorità, distanza, curvatura lungo linee, regole di collisione).
3. Il disegno finale avviene in due passaggi: prima `drawLabelBackground()` per **tutti** i provider (sfondi e linee callout sempre *sotto* tutti i testi), poi `drawLabel()` (e opzionalmente `drawUnplacedLabel()` per debugging).

---

## 6. `QgsMapCanvas` e `QgsMapTool` (`src/gui`)

`QgsMapCanvas` (`src/gui/qgsmapcanvas.h` / `.cpp`) eredita da `QGraphicsView` e funge da ponte interattivo per l'utente:
- Ospita `QgsMapCanvasMap` (l'item grafico che mostra la `QImage` prodotta dal job, più i job di *preview* ai margini per pan fluido).
- Delega mouse, tastiera e gesti allo strumento attivo **`QgsMapTool`** (`setMapTool()`), ad es. `QgsMapToolPan`, `QgsMapToolZoom`, `QgsMapToolIdentify`, `QgsMapToolCapture`, `QgsVertexTool`.
- Disegna geometrie temporanee reattive (misure, vertici, selezioni, highlight) sopra la mappa tramite `QgsRubberBand` e `QgsHighlight` come `QGraphicsItem`, senza dover rilanciare l'intero rendering dei layer.

---

## Concetti da ricordare

- Il rendering 2D è **asincrono e lock-free**: preparazione sul thread GUI (`createMapRenderer()`), disegno parallelo su `QThreadPool` (`QtConcurrent::map`), compositing e visualizzazione su GUI thread.
- `QgsMapRendererParallelJob` è usato per la mappa interattiva (compositing raster di `QImage` per layer), mentre `QgsMapRendererCustomPainterJob` preserva l'output vettoriale per PDF/SVG/Layout.
- `QgsMapRendererCache` evita di ridisegnare i layer invariati; `QgsFeedback` permette cancellazioni immediate durante pan/zoom.
- `QgsLabelingEngine` + `PAL` risolvono il posizionamento etichette **dopo** il pass dei layer per evitare collisioni cross-layer, disegnando prima tutti i background/callout e poi tutti i testi.
- `QgsMapCanvas` (basato su `QGraphicsView`) separa il rendering cartografico dagli overlay interattivi (`QgsMapTool`, `QgsRubberBand`).

---

## Domande di verifica

<details>
<summary>1. Perché <code>QgsMapLayer::createMapRenderer()</code> viene chiamato sul GUI thread ma <code>render()</code> su un worker thread?</summary>
Perché <code>createMapRenderer()</code> scatta uno snapshot isolato e Copy-on-Write dei dati/stili del layer sul thread GUI. In questo modo <code>render()</code> può lavorare in parallelo su un worker thread senza mutex e senza rischiare race condition se l'utente modifica il layer nella UI.
</details>

<details>
<summary>2. Perché <code>QgsMapRendererParallelJob</code> ignora il flag <code>ForceVectorOutput</code>?</summary>
Perché il rendering parallelo disegna ogni layer su una propria <code>QImage</code> raster separata per poi fonderle insieme (compositing con opacità e blend mode). Per preservare geometrie vettoriali in PDF/SVG si usa invece <code>QgsMapRendererCustomPainterJob</code>.
</details>

<details>
<summary>3. Perché le etichette vengono calcolate da <code>QgsLabelingEngine</code> (PAL) in una fase separata dopo il disegno dei layer?</summary>
Per risolvere le collisioni e gli ostacoli <strong>globalmente tra tutti i layer</strong> e poter disegnare prima tutti gli sfondi/callout (<code>drawLabelBackground</code>) sotto a tutti i testi (<code>drawLabel</code>).
</details>

<details>
<summary>4. Come fa QGIS a mostrare linee di misura o vertici di editing a 60 fps senza ridisegnare l'intera mappa?</summary>
<code>QgsMapCanvas</code> è una <code>QGraphicsView</code>: la mappa renderizzata è un item di sfondo (<code>QgsMapCanvasMap</code>), mentre gli overlay temporanei dei <code>QgsMapTool</code> sono disegnati come <code>QgsRubberBand</code> / <code>QGraphicsItem</code> leggeri sopra la scena.
</details>
