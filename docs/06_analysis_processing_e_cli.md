---
id: "06-analysis-processing-e-cli"
order: 6
title: "qgis_analysis, Processing Framework e qgis_process CLI"
subtitle: "QgsProcessingRegistry, 315 algoritmi nativi C++, modelli .model3, provider Python/GDAL/GRASS/PDAL ed esecuzione headless con qgis_process"
level: "intermedio"
estimated_minutes: 25
prerequisites:
  - "03-data-providers-e-modello-dati"
tags:
  - "analysis"
  - "processing"
  - "qgis_process"
  - "cli"
  - "headless"
  - "native-algorithms"
  - "models"
  - "pdal"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "src/core/processing/qgsprocessingregistry.h"
  - "src/core/processing/qgsprocessingalgorithm.h"
  - "src/analysis/CMakeLists.txt"
  - "src/analysis/processing/qgsnativealgorithms.h"
  - "src/process/main.cpp"
  - "src/process/qgsprocess.cpp"
  - "python/plugins/processing/"
key_classes:
  - "QgsProcessingRegistry"
  - "QgsProcessingProvider"
  - "QgsProcessingAlgorithm"
  - "QgsProcessingFeatureBasedAlgorithm"
  - "QgsProcessingModelAlgorithm"
  - "QgsProcessingContext"
  - "QgsProcessingFeedback"
  - "QgsNativeAlgorithms"
  - "QgsPdalAlgorithms"
  - "QgsProcessingExec"
diagram_ids:
  - "c4-l3-processing-analysis"
---

# 06 — `qgis_analysis`, Processing Framework e `qgis_process` CLI

Il framework di **Processing** è la spina dorsale dell'analisi geospaziale di QGIS: consente di eseguire centinaia di algoritmi C++ e Python in modo uniforme dalla GUI Desktop, da modelli grafici (`.model3`), da script PyQGIS o da terminale senza interfaccia grafica tramite **`qgis_process`**.

## Obiettivi di apprendimento

Al termine di questo capitolo saprai:
- Capire come Processing è ripartito in 4 strati (`qgis_core`, `qgis_analysis`, `qgis_gui` + `python/plugins/processing`, `src/process`).
- Spiegare il modello `QgsProcessingRegistry` → `QgsProcessingProvider` → `QgsProcessingAlgorithm` (con `create()`, `initAlgorithm()`, `processAlgorithm()`).
- Distinguere gli **algoritmi C++ nativi** (315 file in `src/analysis/processing/` + PDAL + 3D) dai provider Python (`gdal`, `grass`, `qgis`, script utente) e dai modelli (`QgsProcessingModelAlgorithm`).
- Comprendere come `qgis_process` (`QgsProcessingExec`) esegue algoritmi headless da riga di comando con output testo o `--json`.

---

## 1. Architettura C4 Livello 3 — Processing Framework, `qgis_analysis` e `qgis_process`

> **Versione interattiva (App React + TypeScript):** esplora l'ecosistema Processing in [`docs/diagrams/c4_l3_processing_analysis.json`](diagrams/c4_l3_processing_analysis.json) con filtri per stack C++ nativo, CLI headless e modelli/Python.

```mermaid
C4Component
    title Processing Framework, qgis_analysis e qgis_process CLI (C4 Livello 3)

    Container_Boundary(hosts_p, "Host di Esecuzione") {
        Component(pcli, "qgis_process (QgsProcessingExec)", "src/process/", "CLI headless: list, help, run, plugins, output --json")
        Component(pgui, "Processing Toolbox & Model Designer", "qgis_gui + python/plugins/processing", "Genera dialoghi dai parametri, batch e grafi .model3")
    }

    Container_Boundary(core_p, "qgis_core — Motore Processing Headless") {
        Component(preg, "QgsProcessingRegistry", "QgsApplication::processingRegistry()", "Registra provider, algoritmi, tipi parametro e output")
        Component(palg, "QgsProcessingAlgorithm / Model", "Contratto Base", "create(), initAlgorithm(), processAlgorithm(ctx, feedback)")
        Component(pctx, "QgsProcessingContext & Feedback", "Stato & Cancellazione", "Gestisce layer temporanei, CRS, threading e progresso")
    }

    Container_Boundary(ana_p, "qgis_analysis & Provider") {
        Component(nat, "QgsNativeAlgorithms (315 alg. C++)", "src/analysis/processing/", "Buffer, Clip, FixGeometries, Coverage, SQL, Raster, Mesh...")
        Component(pdal, "QgsPdalAlgorithms & Qgs3DAlgorithms", "src/analysis + src/3d", "Elaborazione Point Cloud (PDAL/wrench) e algoritmi 3D")
        Component(eng, "Motori Specialistici Analysis", "src/analysis/", "RasterCalc (Flex/Bison), Interpolation, Network/Dijkstra, Georeferencing")
        Component(pyp, "Provider Python (GDAL / GRASS / QGIS)", "python/plugins/", "Wrapper esterni, script utente e modelli .model3")
    }

    Rel(pcli, preg, "Registra provider C++ e carica plugin")
    Rel(pgui, preg, "Interroga algoritmi e costruisce UI")
    Rel(preg, nat, "Provider native:*")
    Rel(preg, pdal, "Provider pdal:* e 3d:*")
    Rel(preg, pyp, "Provider gdal:*, grass:*, qgis:*, model:*")
    Rel(nat, palg, "Implementa")
    Rel(nat, eng, "Usa motori C++")
    Rel(palg, pctx, "Usa contesto, FeatureSource e FeatureSink")
```

---

## 2. I 4 strati del Processing Framework

Storicamente Processing nacque come plugin Python (SEXTANTE); oggi la sua architettura è stata portata in gran parte in C++ per prestazioni, multi-threading e uso headless:

1. **`qgis_core` (`src/core/processing/`):** contiene le interfacce astratte e il registro centrale `QgsProcessingRegistry` (posseduto da `QgsApplication::processingRegistry()`). Qui vivono anche i tipi di parametri (`QgsProcessingParameterDefinition`), le sorgenti thread-safe (`QgsProcessingFeatureSource`), i sink di output (`QgsFeatureSink`) e il motore dei modelli (`QgsProcessingModelAlgorithm`).
2. **`qgis_analysis` (`src/analysis/`):** libreria C++ headless che contiene:
   - **`QgsNativeAlgorithms`** (`src/analysis/processing/qgsnativealgorithms.h`): ben **315 algoritmi C++ nativi** (`qgsalgorithm*.cpp`) con prefisso `native:` (geometria, validazione/riparazione topologica, coverage cleaning, raster, mesh, SQL, geocoding, vector tiles, ecc.).
   - **`QgsPdalAlgorithms`**: algoritmi nativi per nuvole di punti (LAS/LAZ/COPC/EPT) basati su PDAL / `pdal_wrench`.
   - **Sottosistemi analitici C++ dedicati** (`src/analysis/CMakeLists.txt`):
     - `raster/`: calcolatore raster con parser Flex/Bison (`qgsrastercalcparser.yy`)
     - `interpolation/`: IDW, TIN, Clough-Tocher, triangolazione dual-edge
     - `network/`: grafi stradali e cammini minimi (`QgsGraphAnalyzer`, Dijkstra)
     - `georeferencing/`: trasformazioni GCP, minimi quadrati, warper vettoriale
     - `mesh/` e `vector/`: analisi avanzate su mesh e geometrie
3. **`qgis_gui` + `python/plugins/processing/`:** il plugin Python `processing` (insieme a `gdalprovider`, `grassprovider`, `qgisprovider`) costruisce il pannello **Processing Toolbox**, il **Model Designer**, il **Batch Processing**, la cronologia e genera **automaticamente i dialoghi dei parametri** leggendo `parameterDefinitions()` di ogni algoritmo!
4. **`src/process/` (`qgis_process`):** eseguibile CLI headless dedicato all'automazione server/CI/batch.

---

## 3. Anatomia di `QgsProcessingAlgorithm`

Dalla lettura di `src/core/processing/qgsprocessingalgorithm.h`:

- **Non è copiabile, ma clonabile via `create()`:** gli algoritmi registrati in `QgsProcessingRegistry` sono *prototipi*. Prima di ogni esecuzione QGIS chiama `alg->create(configuration)` per ottenere un'istanza pulita e pre-inizializzata (essenziale per eseguire lo stesso algoritmo più volte in parallelo o dentro un modello!).
- **ID univoco `provider:name`:** es. `native:buffer`, `gdal:warp`, `pdal:clip`, `qgis:exportaddgeometrycolumns`.
- **Ciclo di vita di esecuzione:**
  1. `initAlgorithm(configuration)`: dichiara input (`addParameter(...)`) e output (`addOutput(...)`).
  2. `prepareAlgorithm(parameters, context, feedback)`: eventuale preparazione sul **thread principale** (es. accesso al `QgsProject`).
  3. `processAlgorithm(parameters, context, feedback)`: esegue il calcolo vero e proprio su **background thread** (`QgsTask`), rispettando `feedback->isCanceled()` e aggiornando `feedback->setProgress(...)`.
  4. `postProcessAlgorithm(context, feedback)`: eventuale finalizzazione sul thread principale.
- **Sottoclassi specializzate:**
  - **`QgsProcessingFeatureBasedAlgorithm`**: pattern template per algoritmi che trasformano una feature alla volta (abilita automaticamente supporto **in-place editing** sul layer selezionato!).
  - **`QgsProcessingModelAlgorithm`**: rappresenta un intero grafo di algoritmi collegati (`.model3`), che è esso stesso un `QgsProcessingAlgorithm` componibile dentro altri modelli!

---

## 4. Come funziona `qgis_process` (`src/process/qgsprocess.cpp`)

`qgis_process` dimostra al meglio l'architettura headless di QGIS (`src/process/qgsprocess.cpp:278-625`):

1. Avvia `QgsApplication` in modalità headless (rispettando `--profile` / `--profiles-path` come Desktop).
2. Registra subito i provider C++ in `QgsApplication::processingRegistry()`:
   - `QgsNativeAlgorithms` (riga 278)
   - `Qgs3DAlgorithms` (riga 280, se compilato con `HAVE_3D`)
   - `QgsPdalAlgorithms` (riga 282)
   - `QgsProcessingModelProvider` (riga 619, modelli `.model3` del profilo)
3. Quando necessario (`list`, `help`, `run`, `plugins`), `QgsProcessingExec::loadPlugins()` carica opzionalmente i plugin Python abilitati (es. `gdalprovider`, `grassprovider`, plugin utente che supportano `hasProcessingProvider=yes` in `metadata.txt`).
4. Usa **`ConsoleFeedback`** (sottoclasse di `QgsProcessingFeedback`) che formatta progresso, info, warning ed errori sia per terminale umano sia in **JSON strutturato (`--json`)** tramite `nlohmann::json`, perfetto per pipeline CI/CD e integrazioni esterne.

---

## Concetti da ricordare

- Processing è disaccoppiato in 4 livelli: infrastruttura in `qgis_core`, 315 algoritmi C++ e motori analitici in `qgis_analysis`, UI/wrapper in `qgis_gui` + `python/plugins/processing`, e CLI headless in `qgis_process`.
- Gli algoritmi nel `QgsProcessingRegistry` sono prototipi non copiabili: ogni esecuzione chiama `create()` per isolare lo stato.
- `QgsProcessingModelAlgorithm` eredita da `QgsProcessingAlgorithm`: un modello `.model3` può essere eseguito da GUI, PyQGIS, `qgis_process` o annidato in un altro modello.
- `qgis_process` registra direttamente `QgsNativeAlgorithms`, `Qgs3DAlgorithms`, `QgsPdalAlgorithms` e `QgsProcessingModelProvider`, supportando output machine-readable `--json`.

---

## Domande di verifica

<details>
<summary>1. Perché un <code>QgsProcessingAlgorithm</code> ha costruttore di copia eliminato e usa <code>create()</code>?</summary>
Perché l'istanza registrata in <code>QgsProcessingRegistry</code> funge da prototipo immutabile. Chiamare <code>create(configuration)</code> produce una nuova istanza isolata e inizializzata per la singola esecuzione (sicura per thread concorrenti e modelli complessi).
</details>

<details>
<summary>2. Dove vivono gli algoritmi <code>native:*</code> e quanti sono in QGIS 4.5?</summary>
Vivono in C++ nella libreria headless <code>qgis_analysis</code> (<code>src/analysis/processing/qgsalgorithm*.cpp</code>, 315 file in QGIS 4.5) e sono esposti dal provider <code>QgsNativeAlgorithms</code>.
</details>

<details>
<summary>3. Perché un algoritmo basato su <code>QgsProcessingFeatureBasedAlgorithm</code> può modificare un layer "in-place"?</summary>
Perché opera feature-by-feature su geometrie/attributi con un contratto standardizzato, permettendo al framework Processing di applicare i risultati direttamente nel <code>QgsVectorLayerEditBuffer</code> del layer di input invece di creare un nuovo layer.
</details>

<details>
<summary>4. Come fa <code>qgis_process</code> a funzionare su un server Linux senza display grafico?</summary>
Linka solo le librerie headless (<code>qgis_core</code>, <code>qgis_analysis</code>, <code>qgis_3d</code> opzionale e <code>qgispython</code>), registra i provider C++ e carica i plugin Processing compatibili usando <code>ConsoleFeedback</code> (testo o <code>--json</code>) al posto di widget Qt GUI.
</details>
