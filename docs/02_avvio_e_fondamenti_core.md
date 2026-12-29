---
id: "02-avvio-e-fondamenti-core"
order: 2
title: "Ciclo di Avvio, Singleton/Registry e Fondamenti di qgis_core"
subtitle: "Cosa succede da main.cpp all'event loop di Qt, come funzionano QgsApplication, QgsGui, QgsProject e i Bridge"
level: "base"
estimated_minutes: 20
prerequisites:
  - "01-panoramica-repository"
tags:
  - "core"
  - "lifecycle"
  - "bootstrap"
  - "registry-pattern"
  - "qgsapplication"
  - "qgsproject"
  - "qgisapp"
  - "qgsgui"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "src/app/main.cpp"
  - "src/app/qgisapp.cpp"
  - "src/core/qgsapplication.h"
  - "src/core/qgsapplication.cpp"
  - "src/core/project/qgsproject.h"
  - "src/core/project/qgsproject.cpp"
  - "src/gui/qgsgui.h"
key_classes:
  - "QgsApplication"
  - "QgsApplication::ApplicationMembers"
  - "QgsUserProfileManager"
  - "QgisApp"
  - "QgsGui"
  - "QgsProject"
  - "QgsMapLayerStore"
  - "QgsLayerTree"
  - "QgsLayerTreeRegistryBridge"
  - "QgsLayerTreeMapCanvasBridge"
  - "QgsProviderRegistry"
  - "QgsPluginRegistry"
diagram_ids:
  - "c4-l3-bootstrap-sequence"
  - "c4-l3-core-bridges"
---

# 02 — Ciclo di Avvio, Singleton/Registry e Fondamenti di `qgis_core`

In questo capitolo seguiamo l'esecuzione reale di QGIS Desktop dalla funzione `main()` (`src/app/main.cpp`) fino alla comparsa della finestra principale (`QgisApp`) e allo spegnimento pulito (`exitQgis()`), smontando i pattern architetturali che reggono tutto `qgis_core` e `qgis_gui`.

## Obiettivi di apprendimento

Al termine di questo capitolo saprai:
- Tracciare in ordine cronologico le fasi di bootstrap e shutdown di QGIS Desktop.
- Capire la differenza tra `QgsApplication::init()`, `QgsApplication::initQgis()` e `QgsApplication::exitQgis()` (e perché i plugin Python dentro QGIS non possono chiamarle).
- Comprendere il **Registry Pattern** centralizzato in `QgsApplication::ApplicationMembers` (core) e `QgsGui` (UI) e l'importanza dell'ordine di distruzione.
- Capire come `QgsProject`, `QgsMapLayerStore`, `QgsLayerTree` e i due **Bridge** collegano i dati alla mappa senza accoppiamento diretto.

---

## 1. Sequenza completa di avvio e chiusura di QGIS Desktop

Il punto di ingresso di QGIS Desktop è `src/app/main.cpp`. L'avvio non è monolitico: è diviso in stadi rigidi perché **Qt**, **profili utente**, **impostazioni (`QgsSettings`)**, **plugin/provider** e **rete/autenticazione** dipendono gli uni dagli altri in un ordine preciso.

> **Versione interattiva (App React + TypeScript):** disponibile come sequenza step-by-step in [`docs/diagrams/c4_l3_bootstrap_sequence.json`](diagrams/c4_l3_bootstrap_sequence.json).

```mermaid
sequenceDiagram
    autonumber
    participant OS as Sistema Operativo
    participant Main as main() (src/app/main.cpp)
    participant App as QgsApplication (qgis_core)
    participant Prof as QgsUserProfileManager
    participant Win as QgisApp (src/app/qgisapp.cpp)
    participant Prov as QgsProviderRegistry
    participant Proj as QgsProject::instance()
    participant Py as Python / PluginRegistry

    OS->>Main: Avvio eseguibile qgis (argc, argv)
    Main->>App: new QgsApplication(argc, argv, gui, "", "desktop")
    Note over Main,App: Creato PRIMA di scegliere il profilo<br/>così Qt può mostrare eventuali dialoghi UI
    Main->>Prof: Risoluzione cartella profili e politica<br/>(LastProfile / AskUser / DefaultProfile)
    Prof-->>Main: profileFolder & profileName (inizializza QgsSettings)
    Main->>App: QgsApplication::init(profileFolder)
    Note over App: Crea ApplicationMembers (~45 Registry),<br/>registra MetaType Qt, risolve percorsi<br/>(build dir vs install prefix)
    Main->>Main: Configura Qt libraryPaths, splash screen, font
    Main->>Win: new QgisApp(splash, options, profile...)
    Win->>App: QgsApplication::initQgis()
    App->>Prov: QgsProviderRegistry::instance(pluginPath)
    App->>Proj: QgsProject::instance()
    App->>App: authManager()->setup() + QgsNetworkAccessManager
    Win->>Win: setupUi(), crea QgsMapCanvas, QgsLayerTreeView,<br/>QgsLayerTreeMapCanvasBridge, QgsGui registries
    Win->>Py: loadPythonSupport() + restoreSessionPlugins()
    Main->>Win: Carica eventuale progetto/layer/script CLI
    Main->>Win: qgis->show() + completeInitialization()
    Main->>App: QgsApplication::exec() (Event Loop Qt)
    Note over App: ... Sessione utente ...
    Main->>Win: delete qgis
    Win->>App: QgsApplication::exitQgis()
    Note over App: Attende thread pool, pulisce Auth, Project,<br/>DeferredDelete, ProviderRegistry, cache, GDAL/OGR
```

### Dettaglio dei passaggi chiave nel codice

1. **Creazione anticipata di `QgsApplication` (`src/app/main.cpp:1160`)**
   ```cpp
   QgsApplication myApp( argc, argv, myUseGuiFlag, QString(), u"desktop"_s );
   ```
   Viene passato il platform tag `"desktop"`. Serve *prima* della scelta del profilo perché, se la politica è `AskUser`, Qt deve già avere un'istanza `QApplication` viva per aprire `QgsUserProfileSelectionDialog`.

2. **Gestione dei profili utente (`src/app/main.cpp:1181-1255`)**
   `QgsUserProfileManager` gestisce tre politiche (`Qgis::UserProfileSelectionPolicy`): `LastProfile`, `AskUser`, `DefaultProfile`. Solo dopo aver chiamato `manager.getProfile(profileName, true)` la cartella del profilo esiste e `QgsSettings` punta al file di configurazione corretto. (In QGIS 4 è presente anche `copyProfileNamesFromQgis3()` per rendere visibili i profili di QGIS 3).

3. **`QgsApplication::init(profileFolder)` (`src/app/main.cpp:1349` → `src/core/qgsapplication.cpp:379`)**
   - Se `platform() == "desktop"`, istanzia `mApplicationMembers = std::make_unique<ApplicationMembers>()` e migra eventuali impostazioni legacy (`migrateOldSettings()`).
   - Registra una sola volta tutti i tipi Qt custom (`std::call_once(..., registerMetaTypes)`).
   - Determina se QGIS sta girando dalla **directory di build** (`mRunningFromBuildDir`, rilevata tramite `qgisbuildpath.txt` generato da CMake) oppure da un'installazione (`QGIS_PREFIX_PATH` o `applicationDirPath()`), configurando `pluginPath()`, `pkgDataPath()`, `libraryPath()`, `libexecPath()`.

4. **Costruzione di `QgisApp` e chiamata a `QgsApplication::initQgis()` (`src/app/qgisapp.cpp:1040-1710`)**
   All'inizio del costruttore di `QgisApp` (riga 1069) viene chiamato `QgsApplication::initQgis()` (`src/core/qgsapplication.cpp:1630`), che esegue 5 operazioni fondamentali in ordine:
   1. Se `init()` non era ancora stato chiamato (es. script standalone), lo esegue.
   2. Crea `QgsProviderRegistry::instance(pluginPath())` — **carica i data provider**.
   3. Inizializza `QgsApplication::dataItemProviderRegistry()` (albero del Browser).
   4. Assicura l'esistenza di `QgsProject::instance()`.
   5. Configura `authManager()->setup(...)` e crea `QgsNetworkAccessManager::instance()` sul thread principale (**dopo** l'auth manager, perché il proxy può dipendere dalle credenziali).

5. **Montaggio della UI e di Python in `QgisApp`**
   - Crea `mMapCanvas = new QgsMapCanvas(...)` (con `QgsCanvasRefreshBlocker` per evitare redraw inutili durante il boot), `mInfoBar` (`QgsMessageBar`), `mLayerTreeView` (`QgsLayerTreeView`), e `mLayerTreeCanvasBridge` (`QgsLayerTreeMapCanvasBridge`).
   - Popola i registry di `QgsGui` (map tool shapes, data item GUI, editor widgets, processing GUI, map layer actions).
   - Avvia l'interprete Python (`loadPythonSupport()`, riga 1674) e ripristina i plugin dell'ultima sessione tramite `QgsPluginRegistry::instance()->restoreSessionPlugins(...)` (a meno che l'utente non passi `--noplugins`).

6. **Modalità speciali da riga di comando prima dell'event loop (`src/app/main.cpp:1700-1925`)**
   Prima di chiamare `qgis->show()` e `QgsApplication::exec()`, `main.cpp` supporta flussi non interattivi o semi-automatici: apertura progetto `.qgs/.qgz`, caricamento layer/file `.qlr`, extent iniziale, esecuzione di script Python (`--code`), modalità `--snapshot` (salva immagine e termina) ed esportazione `--dxf-export`.

> **Perché nei plugin Python dentro QGIS non si deve mai chiamare `QgsApplication.initQgis()` o `exitQgis()`?**
> In `src/app/qgisapp.cpp:12637-12650`, `QgisApp::loadPythonSupport()` **sovrascrive dinamicamente** (`monkey-patch`) `QgsApplication.initQgis` e `QgsApplication.exitQgis` in Python affinché lancino `RuntimeError`: quei metodi vanno chiamati **solo** in script PyQGIS standalone esterni, mentre dentro Desktop il ciclo di vita è già governato da `QgisApp`.

---

## 2. Il Pattern dei Registry: `QgsApplication::ApplicationMembers` e `QgsGui`

Invece di spargere decine di variabili globali statiche disordinate (che in C++ causano il celebre *Static Initialization/Destruction Order Fiasco*), QGIS concentra quasi tutti i sottosistemi estensibili in **due contenitori centrali di Registry**:

| Contenitore | Libreria | Dove vive | Cosa raccoglie |
|-------------|----------|-----------|----------------|
| **`QgsApplication::ApplicationMembers`** | `qgis_core` | `src/core/qgsapplication.cpp:2813` | ~45 registry e servizi headless (CRS, renderer, simboli, espressioni, processing, layout item, task manager, cache SVG/immagini, connessioni, formati numerici, profili, sensori, 3D core, log) |
| **`QgsGui`** | `qgis_gui` | `src/gui/qgsgui.h` | ~25 registry specifici della UI (editor widget attributi, provider GUI, source select dialogs, map layer actions, map tool shapes, layout/annotation item GUI, scorciatoie, window manager, `QgsNative`) |

### Gruppi principali di Registry dentro `QgsApplication::ApplicationMembers`

Ogni creazione è strumentata con `QgsRuntimeProfiler` (così nel pannello *Debugging/Development Tools* di QGIS puoi vedere al millisecondo quanto ha impiegato ogni registry all'avvio!):

- **Infrastruttura & Sistema:** `mSettingsRegistryCore`, `mMessageLog`, `mQueryLogger`, `mTaskManager`, `mNetworkContentFetcherRegistry`, `mTileDownloadManager`, `mFontManager`, `mLocalizedDataPathRegistry`
- **Geospatial & Dati:** `mCrsRegistry`, `mConnectionRegistry`, `mProjectStorageRegistry`, `mLayerMetadataProviderRegistry`, `mExternalStorageRegistry`, `mPluginLayerRegistry`, `mGpsConnectionRegistry`, `mGpsBabelFormatRegistry`, `mSensorRegistry`
- **Cartografia & Rendering:** `mColorSchemeRegistry`, `mPaintEffectRegistry`, `mSymbolLayerRegistry`, `mCalloutRegistry`, `mRendererRegistry`, `mRasterRendererRegistry`, `mPointCloudRendererRegistry`, `mTiledSceneRendererRegistry`, `mClassificationMethodRegistry`, `mLabelingEngineRuleRegistry`, `mSymbolConverterRegistry`, `mScaleBarRendererRegistry`, `mSvgCache`, `mImageCache`, `mSourceCache`
- **Layout, Grafici, 3D & Processing:** `mProcessingRegistry`, `mPageSizeRegistry`, `mLayoutItemRegistry`, `mAnnotationRegistry`, `mAnnotationItemRegistry`, `mPlotRegistry`, `mProfileSourceRegistry`, `mMaterialRegistry`, `m3DSymbolRegistry`, `m3DRendererRegistry`, `mValidityCheckRegistry`, `mBookmarkManager`

### Ordine controllato di distruzione

Nel distruttore `ApplicationMembers::~ApplicationMembers()` (`src/core/qgsapplication.cpp:3050`), tutti gli `std::unique_ptr` vengono azzerati **manualmente uno per uno** (es. `mStyleModel` e i renderer prima delle cache, `mTaskManager` prima della rete, `mCrsRegistry`, `mQueryLogger` e `mMessageLog` quasi per ultimi) perché molti oggetti scrivono nel log o rilasciano risorse di altri registry durante la propria distruzione.

Allo stesso modo, `QgsApplication::exitQgis()` (`src/core/qgsapplication.cpp:1681`) segue una sequenza difensiva precisa:
1. `QThreadPool::globalInstance()->waitForDone()` — ferma tutti i thread di background.
2. Elimina `mAuthManager` e svuota la coda `QEvent::DeferredDelete`.
3. Pulisce le funzioni registrate in `QgsExpression`.
4. Elimina `QgsProject::instance()` (che chiude tutti i layer).
5. **Svuota di nuovo `DeferredDelete`**: commento esplicito nel codice — es. `QgsOgrConnPool` usa `deleteLater()` quando i layer rilasciano riferimenti, quindi bisogna forzare l'eliminazione effettiva degli oggetti OGR *prima* di distruggere `QgsProviderRegistry`!
6. Elimina `QgsProviderRegistry`, invalida cache e stile default.
7. Chiama `OGRCleanupAll()` e `GDALDestroyDriverManager()` **solo se `GDALDumpOpenDatasets(...) == 0`**, per evitare crash in uscita se qualche dataset è ancora aperto.

---

## 3. Anatomia di `QgsProject` e la Catena dei Bridge

`QgsProject` (`src/core/project/qgsproject.h` / `.cpp`) è lo stato vivo di un documento QGIS. Un punto chiave da capire subito è che **`QgsProject` può esistere sia come singleton (`QgsProject::instance()`) sia come oggetto indipendente** (per esempio QGIS Server gestisce cache di progetti multipli senza dipendere da un singolo progetto globale).

### Cosa possiede internamente un `QgsProject`

Dal costruttore `QgsProject::QgsProject()` (`src/core/project/qgsproject.cpp:367`):

- **`mLayerStore` (`QgsMapLayerStore`)**: il contenitore proprietario reale dei puntatori `QgsMapLayer*` (mappa ID → Layer). `QgsProject` fa da proxy verso tutti i suoi segnali (`layersAdded`, `layersWillBeRemoved`, `layersRemoved`, ecc.).
- **`mRootGroup` (`QgsLayerTree`)**: struttura ad albero di gruppi e nodi layer (ordine di visualizzazione, spunta visibilità, gruppi nidificati).
- **`mLayerTreeRegistryBridge` (`QgsLayerTreeRegistryBridge`)**: collega automaticamente `mLayerStore` e `mRootGroup`.
- **Manager di progetto:** `mLayoutManager` (layout di stampa), `mRelationManager` (relazioni tra tabelle), `mAnnotationManager` + `mMainAnnotationLayer`, `mElevationProfileManager`, `m3DViewsManager`, `mBookmarkManager`, `mSensorManager`, `mSelectiveMaskingSourceSetManager`.
- **Impostazioni e storage:** `mViewSettings`, `mStyleSettings`, `mTimeSettings`, `mElevationProperties`, `mDisplaySettings`, `mGpsSettings`, `mLabelingEngineSettings`, `mSnappingConfig`, `mArchive` (per `.qgz`), `mAuxiliaryStorage` (database SQLite ausiliario allegato al progetto).

### Il pattern dei Due Bridge — C4 Livello 3 (Componenti)

Una delle scelte architetturali più eleganti di QGIS è che **`QgsMapCanvas` non legge direttamente `QgsMapLayerStore`**, e **`QgsLayerTree` non conosce `QgsMapCanvas`**. Il collegamento avviene tramite due oggetti *Bridge* guidati dai segnali/slot di Qt.

> **Versione interattiva (App React + TypeScript):** grafo C4 L3 completo (Registry + Bridge) disponibile in [`docs/diagrams/c4_l3_core_bridges.json`](diagrams/c4_l3_core_bridges.json).

```mermaid
C4Component
    title Componenti Core, QgsProject e Catena dei Due Bridge (C4 Livello 3)

    Container_Boundary(proj_b, "qgis_core — QgsProject (Headless)") {
        Component(store, "QgsMapLayerStore", "Mappa ID -> Layer*", "Possiede i puntatori QgsMapLayer*")
        Component(b1, "QgsLayerTreeRegistryBridge", "Bridge Core", "Sincronizza aggiunte e rimozioni")
        Component(tree, "QgsLayerTree", "mRootGroup", "Gerarchia gruppi, visibilità e ordine")
    }

    Container_Boundary(gui_b, "qgis_gui — Componenti UI") {
        Component(view, "QgsLayerTreeView + Model", "Qt Model/View", "Pannello Layer nell'interfaccia")
        Component(b2, "QgsLayerTreeMapCanvasBridge", "Bridge GUI", "Propaga visibilità, ordine e CRS")
        Component(canvas, "QgsMapCanvas", "QGraphicsView 2D", "Vista mappa interattiva 2D")
    }

    Rel(store, b1, "layersAdded / layersRemoved")
    Rel(b1, tree, "Crea / rimuove nodi")
    Rel(tree, view, "Espone albero", "Model/View")
    Rel(tree, b2, "Notifica visibilità e ordine")
    Rel(b2, canvas, "setLayers() / setDestinationCrs()")
```

**Perché questa separazione è potente?**
- In ambiente **headless** (es. `qgis_process` o QGIS Server), esistono solo `QgsProject`, `QgsMapLayerStore`, `QgsLayerTree` e `QgsLayerTreeRegistryBridge` (tutti in `qgis_core`). Nessuna dipendenza dalla UI!
- In **Desktop**, puoi avere **più viste mappa** (`QgsMapCanvas` secondarie o overview) collegate allo stesso progetto, ognuna con temi o configurazioni diverse, senza duplicare i layer.

---

## Concetti da ricordare

- L'avvio di QGIS è una pipeline in 3 stadi: **costruzione `QgsApplication` + profilo** → **`QgsApplication::init()`** (crea i ~45 registry core e risolve i path) → **`QgsApplication::initQgis()`** (carica provider, progetto, auth e rete).
- **Due macro-contenitori di Registry:** `QgsApplication::ApplicationMembers` per `qgis_core` (headless) e `QgsGui` per `qgis_gui` (UI).
- **Mai chiamare `initQgis()`/`exitQgis()` da un plugin dentro QGIS Desktop**: sono riservati agli script standalone; Desktop li blocca attivamente in Python.
- La sincronizzazione tra dati caricati, pannello Layer e vista Mappa passa da **due Bridge disaccoppiati**: `QgsLayerTreeRegistryBridge` (`core`) e `QgsLayerTreeMapCanvasBridge` (`gui`).
- Anche lo spegnimento (`exitQgis()`) ha un ordine rigoroso con doppia pulizia di `QEvent::DeferredDelete` per rilasciare i pool di connessione OGR prima di scaricare i provider.

---

## Domande di verifica

<details>
<summary>1. Perché in <code>main.cpp</code> l'oggetto <code>QgsApplication</code> viene creato <em>prima</em> di selezionare il profilo utente?</summary>
Perché la politica di scelta profilo può essere <code>AskUser</code>, che richiede di aprire la finestra di dialogo Qt <code>QgsUserProfileSelectionDialog</code>; in Qt nessuna finestra/dialogo può essere creata prima che esista un'istanza di <code>QApplication</code>.
</details>

<details>
<summary>2. Qual è la differenza di responsabilità tra <code>QgsApplication::init()</code> e <code>QgsApplication::initQgis()</code>?</summary>
<code>init()</code> inizializza i ~45 registry core (<code>ApplicationMembers</code>), registra i MetaType Qt e risolve i percorsi (build dir vs prefix installato). <code>initQgis()</code> avvia invece i sottosistemi runtime pesanti: carica i data provider (<code>QgsProviderRegistry</code>), il browser (<code>QgsDataItemProviderRegistry</code>), crea <code>QgsProject::instance()</code>, imposta <code>QgsAuthManager</code> e crea <code>QgsNetworkAccessManager</code>.
</details>

<details>
<summary>3. Che differenza c'è tra <code>QgsMapLayerStore</code> e <code>QgsLayerTree</code> dentro <code>QgsProject</code>?</summary>
<code>QgsMapLayerStore</code> è il contenitore piatto che detiene la proprietà (ownership) degli oggetti <code>QgsMapLayer*</code> indicizzati per ID. <code>QgsLayerTree</code> è invece la struttura ad albero che memorizza gruppi, ordine di disegno e stato di visibilità; i due sono tenuti allineati da <code>QgsLayerTreeRegistryBridge</code>.
</details>

<details>
<summary>4. Perché in <code>QgsApplication::exitQgis()</code> viene chiamato <code>sendPostedEvents(nullptr, QEvent::DeferredDelete)</code> tra la distruzione di <code>QgsProject</code> e quella di <code>QgsProviderRegistry</code>?</summary>
Perché alcuni layer/provider (come <code>QgsOgrConnPool</code>) rilasciano risorse interne usando <code>deleteLater()</code>. Svuotare esplicitamente la coda di <code>DeferredDelete</code> garantisce che tutti gli handle dei layer vengano distrutti prima che <code>QgsProviderRegistry</code> scarichi i provider stessi.
</details>
