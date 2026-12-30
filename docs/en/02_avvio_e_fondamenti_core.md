---
id: "02-avvio-e-fondamenti-core"
order: 2
title: "Startup Lifecycle, Singletons/Registries & qgis_core Fundamentals"
subtitle: "What happens from main.cpp to the Qt event loop, and how QgsApplication, QgsGui, QgsProject, and the Bridges work"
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

# 02 — Startup Lifecycle, Singletons/Registries & `qgis_core` Fundamentals

In this chapter we trace the real execution of QGIS Desktop from `main()` (`src/app/main.cpp`) up to the appearance of the main window (`QgisApp`) and clean shutdown (`exitQgis()`), unpacking the architectural patterns that underpin all of `qgis_core` and `qgis_gui`.

## Learning Objectives

By the end of this chapter you will be able to:
- Trace the bootstrap and shutdown phases of QGIS Desktop in chronological order.
- Explain the difference between `QgsApplication::init()`, `QgsApplication::initQgis()`, and `QgsApplication::exitQgis()` (and why Python plugins running inside QGIS cannot call them).
- Understand the centralized **Registry Pattern** in `QgsApplication::ApplicationMembers` (core) and `QgsGui` (UI) and the importance of destruction order.
- Explain how `QgsProject`, `QgsMapLayerStore`, `QgsLayerTree`, and the two **Bridges** connect data to the map without tight coupling.

---

## 1. Complete QGIS Desktop Startup & Shutdown Sequence

The entry point of QGIS Desktop is `src/app/main.cpp`. Startup is not monolithic: it is split into strict stages because **Qt**, **user profiles**, **settings (`QgsSettings`)**, **plugins/providers**, and **networking/authentication** depend on one another in a precise order.

> **Interactive version (React + TypeScript App):** available as a step-by-step sequence in [`docs/en/diagrams/c4_l3_bootstrap_sequence.json`](diagrams/c4_l3_bootstrap_sequence.json).

```mermaid
sequenceDiagram
    autonumber
    participant OS as Operating System
    participant Main as main() (src/app/main.cpp)
    participant App as QgsApplication (qgis_core)
    participant Prof as QgsUserProfileManager
    participant Win as QgisApp (src/app/qgisapp.cpp)
    participant Prov as QgsProviderRegistry
    participant Proj as QgsProject::instance()
    participant Py as Python / PluginRegistry

    OS->>Main: Launch qgis executable (argc, argv)
    Main->>App: new QgsApplication(argc, argv, gui, "", "desktop")
    Note over Main,App: Created BEFORE choosing the profile<br/>so Qt can display UI dialogs if needed
    Main->>Prof: Resolve profile folder and policy<br/>(LastProfile / AskUser / DefaultProfile)
    Prof-->>Main: profileFolder & profileName (initializes QgsSettings)
    Main->>App: QgsApplication::init(profileFolder)
    Note over App: Creates ApplicationMembers (~45 Registries),<br/>registers Qt MetaTypes, resolves paths<br/>(build dir vs install prefix)
    Main->>Main: Configure Qt libraryPaths, splash screen, fonts
    Main->>Win: new QgisApp(splash, options, profile...)
    Win->>App: QgsApplication::initQgis()
    App->>Prov: QgsProviderRegistry::instance(pluginPath)
    App->>Proj: QgsProject::instance()
    App->>App: authManager()->setup() + QgsNetworkAccessManager
    Win->>Win: setupUi(), creates QgsMapCanvas, QgsLayerTreeView,<br/>QgsLayerTreeMapCanvasBridge, QgsGui registries
    Win->>Py: loadPythonSupport() + restoreSessionPlugins()
    Main->>Win: Load optional CLI project/layers/script
    Main->>Win: qgis->show() + completeInitialization()
    Main->>App: QgsApplication::exec() (Qt Event Loop)
    Note over App: ... User session ...
    Main->>Win: delete qgis
    Win->>App: QgsApplication::exitQgis()
    Note over App: Waits for thread pool, cleans up Auth, Project,<br/>DeferredDelete, ProviderRegistry, caches, GDAL/OGR
```

### Code-Level Breakdown of Key Steps

1. **Early creation of `QgsApplication` (`src/app/main.cpp:1160`)**
   ```cpp
   QgsApplication myApp( argc, argv, myUseGuiFlag, QString(), u"desktop"_s );
   ```
   The `"desktop"` platform tag is passed in. This must happen *before* choosing a profile because if the policy is `AskUser`, Qt already needs a live `QApplication` instance to open `QgsUserProfileSelectionDialog`.

2. **User profile resolution (`src/app/main.cpp:1181-1255`)**
   `QgsUserProfileManager` handles three policies (`Qgis::UserProfileSelectionPolicy`): `LastProfile`, `AskUser`, `DefaultProfile`. Only after calling `manager.getProfile(profileName, true)` does the profile directory exist and `QgsSettings` point to the right configuration file. (QGIS 4 also includes `copyProfileNamesFromQgis3()` to surface QGIS 3 profiles.)

3. **`QgsApplication::init(profileFolder)` (`src/app/main.cpp:1349` → `src/core/qgsapplication.cpp:379`)**
   - When `platform() == "desktop"`, instantiates `mApplicationMembers = std::make_unique<ApplicationMembers>()` and migrates legacy settings (`migrateOldSettings()`).
   - Registers all custom Qt types once (`std::call_once(..., registerMetaTypes)`).
   - Determines whether QGIS is running from a **build directory** (`mRunningFromBuildDir`, detected via `qgisbuildpath.txt` generated by CMake) or from an installation (`QGIS_PREFIX_PATH` or `applicationDirPath()`), configuring `pluginPath()`, `pkgDataPath()`, `libraryPath()`, and `libexecPath()`.

4. **Constructing `QgisApp` and calling `QgsApplication::initQgis()` (`src/app/qgisapp.cpp:1040-1710`)**
   At the start of the `QgisApp` constructor (line 1069), `QgsApplication::initQgis()` (`src/core/qgsapplication.cpp:1630`) is invoked and performs 5 core tasks in order:
   1. Calls `init()` if it has not been run yet (e.g. standalone scripts).
   2. Creates `QgsProviderRegistry::instance(pluginPath())` — **loads data providers**.
   3. Initializes `QgsApplication::dataItemProviderRegistry()` (Browser tree).
   4. Ensures `QgsProject::instance()` exists.
   5. Configures `authManager()->setup(...)` and creates `QgsNetworkAccessManager::instance()` on the main thread (**after** the auth manager, since proxy configuration may depend on credentials).

5. **Assembling the UI and Python inside `QgisApp`**
   - Creates `mMapCanvas = new QgsMapCanvas(...)` (guarded by `QgsCanvasRefreshBlocker` to avoid wasted redraws during boot), `mInfoBar` (`QgsMessageBar`), `mLayerTreeView` (`QgsLayerTreeView`), and `mLayerTreeCanvasBridge` (`QgsLayerTreeMapCanvasBridge`).
   - Populates `QgsGui` registries (map tool shapes, data item GUI, editor widgets, processing GUI, map layer actions).
   - Starts the Python interpreter (`loadPythonSupport()`, line 1674) and restores plugins from the previous session via `QgsPluginRegistry::instance()->restoreSessionPlugins(...)` (unless `--noplugins` was passed).

6. **Special command-line modes before the event loop (`src/app/main.cpp:1700-1925`)**
   Before calling `qgis->show()` and `QgsApplication::exec()`, `main.cpp` supports non-interactive or semi-automated workflows: opening a `.qgs/.qgz` project, loading layers/`.qlr` files, setting initial extent, running Python scripts (`--code`), `--snapshot` mode (renders an image and exits), and `--dxf-export`.

> **Why must Python plugins inside QGIS never call `QgsApplication.initQgis()` or `exitQgis()`?**
> In `src/app/qgisapp.cpp:12637-12650`, `QgisApp::loadPythonSupport()` **dynamically monkey-patches** `QgsApplication.initQgis` and `QgsApplication.exitQgis` in Python so they raise `RuntimeError`: those methods must be called **only** in external standalone PyQGIS scripts, whereas inside Desktop the lifecycle is already managed by `QgisApp`.

---

## 2. The Registry Pattern: `QgsApplication::ApplicationMembers` and `QgsGui`

Instead of scattering dozens of unordered static globals (which in C++ causes the infamous *Static Initialization/Destruction Order Fiasco*), QGIS concentrates nearly all extensible subsystems in **two central Registry containers**:

| Container | Library | Where it lives | What it holds |
|-----------|---------|----------------|---------------|
| **`QgsApplication::ApplicationMembers`** | `qgis_core` | `src/core/qgsapplication.cpp:2813` | ~45 headless registries and services (CRS, renderers, symbols, expressions, processing, layout items, task manager, SVG/image caches, connections, numeric formats, profiles, sensors, 3D core, logs) |
| **`QgsGui`** | `qgis_gui` | `src/gui/qgsgui.h` | ~25 UI-specific registries (attribute editor widgets, provider GUI, source select dialogs, map layer actions, map tool shapes, layout/annotation item GUI, shortcuts, window manager, `QgsNative`) |

### Main Registry Groups inside `QgsApplication::ApplicationMembers`

Every creation step is instrumented with `QgsRuntimeProfiler` (so in QGIS's *Debugging/Development Tools* panel you can inspect to the millisecond how long each registry took during startup!):

- **Infrastructure & System:** `mSettingsRegistryCore`, `mMessageLog`, `mQueryLogger`, `mTaskManager`, `mNetworkContentFetcherRegistry`, `mTileDownloadManager`, `mFontManager`, `mLocalizedDataPathRegistry`
- **Geospatial & Data:** `mCrsRegistry`, `mConnectionRegistry`, `mProjectStorageRegistry`, `mLayerMetadataProviderRegistry`, `mExternalStorageRegistry`, `mPluginLayerRegistry`, `mGpsConnectionRegistry`, `mGpsBabelFormatRegistry`, `mSensorRegistry`
- **Cartography & Rendering:** `mColorSchemeRegistry`, `mPaintEffectRegistry`, `mSymbolLayerRegistry`, `mCalloutRegistry`, `mRendererRegistry`, `mRasterRendererRegistry`, `mPointCloudRendererRegistry`, `mTiledSceneRendererRegistry`, `mClassificationMethodRegistry`, `mLabelingEngineRuleRegistry`, `mSymbolConverterRegistry`, `mScaleBarRendererRegistry`, `mSvgCache`, `mImageCache`, `mSourceCache`
- **Layouts, Plots, 3D & Processing:** `mProcessingRegistry`, `mPageSizeRegistry`, `mLayoutItemRegistry`, `mAnnotationRegistry`, `mAnnotationItemRegistry`, `mPlotRegistry`, `mProfileSourceRegistry`, `mMaterialRegistry`, `m3DSymbolRegistry`, `m3DRendererRegistry`, `mValidityCheckRegistry`, `mBookmarkManager`

### Controlled Destruction Order

In `ApplicationMembers::~ApplicationMembers()` (`src/core/qgsapplication.cpp:3050`), all `std::unique_ptr` fields are reset **manually one by one** (e.g. `mStyleModel` and renderers before caches, `mTaskManager` before networking, and `mCrsRegistry`, `mQueryLogger`, and `mMessageLog` near the very end) because many objects log messages or release resources owned by other registries during destruction.

Likewise, `QgsApplication::exitQgis()` (`src/core/qgsapplication.cpp:1681`) follows a strict defensive sequence:
1. `QThreadPool::globalInstance()->waitForDone()` — stops all background threads.
2. Deletes `mAuthManager` and flushes the `QEvent::DeferredDelete` queue.
3. Clears functions registered in `QgsExpression`.
4. Deletes `QgsProject::instance()` (closing all layers).
5. **Flushes `DeferredDelete` a second time:** explicit code comment notes that e.g. `QgsOgrConnPool` uses `deleteLater()` when layers release references, so actual deletion of OGR handles must be forced *before* destroying `QgsProviderRegistry`!
6. Deletes `QgsProviderRegistry`, invalidating caches and the default style.
7. Calls `OGRCleanupAll()` and `GDALDestroyDriverManager()` **only if `GDALDumpOpenDatasets(...) == 0`**, avoiding shutdown crashes if any dataset is still open.

---

## 3. Anatomy of `QgsProject` and the Bridge Chain

`QgsProject` (`src/core/project/qgsproject.h` / `.cpp`) represents the live state of a QGIS document. A key detail to grasp early is that **`QgsProject` can exist both as a singleton (`QgsProject::instance()`) and as an independent instance** (for example, QGIS Server maintains caches of multiple projects without relying on a single global project).

### What a `QgsProject` Owns Internally

From the constructor `QgsProject::QgsProject()` (`src/core/project/qgsproject.cpp:367`):

- **`mLayerStore` (`QgsMapLayerStore`)**: the actual owning container of `QgsMapLayer*` pointers (ID → Layer map). `QgsProject` proxies all of its signals (`layersAdded`, `layersWillBeRemoved`, `layersRemoved`, etc.).
- **`mRootGroup` (`QgsLayerTree`)**: tree structure of groups and layer nodes (draw order, visibility checkboxes, nested groups).
- **`mLayerTreeRegistryBridge` (`QgsLayerTreeRegistryBridge`)**: automatically synchronizes `mLayerStore` and `mRootGroup`.
- **Project managers:** `mLayoutManager` (print layouts), `mRelationManager` (table relations), `mAnnotationManager` + `mMainAnnotationLayer`, `mElevationProfileManager`, `m3DViewsManager`, `mBookmarkManager`, `mSensorManager`, `mSelectiveMaskingSourceSetManager`.
- **Settings & storage:** `mViewSettings`, `mStyleSettings`, `mTimeSettings`, `mElevationProperties`, `mDisplaySettings`, `mGpsSettings`, `mLabelingEngineSettings`, `mSnappingConfig`, `mArchive` (for `.qgz`), `mAuxiliaryStorage` (auxiliary SQLite database attached to the project).

### The Two-Bridge Pattern — C4 Level 3 (Components)

One of QGIS's cleanest architectural decisions is that **`QgsMapCanvas` never reads `QgsMapLayerStore` directly**, and **`QgsLayerTree` has no knowledge of `QgsMapCanvas`**. Synchronization happens through two *Bridge* objects driven by Qt signals and slots.

> **Interactive version (React + TypeScript App):** full C4 L3 graph (Registries + Bridges) available in [`docs/en/diagrams/c4_l3_core_bridges.json`](diagrams/c4_l3_core_bridges.json).

```mermaid
C4Component
    title Core Components, QgsProject, and the Two-Bridge Chain (C4 Level 3)

    Container_Boundary(proj_b, "qgis_core — QgsProject (Headless)") {
        Component(store, "QgsMapLayerStore", "ID -> Layer* Map", "Owns QgsMapLayer* pointers")
        Component(b1, "QgsLayerTreeRegistryBridge", "Core Bridge", "Synchronizes additions and removals")
        Component(tree, "QgsLayerTree", "mRootGroup", "Group hierarchy, visibility, and order")
    }

    Container_Boundary(gui_b, "qgis_gui — UI Components") {
        Component(view, "QgsLayerTreeView + Model", "Qt Model/View", "Layers panel in the UI")
        Component(b2, "QgsLayerTreeMapCanvasBridge", "GUI Bridge", "Propagates visibility, order, and CRS")
        Component(canvas, "QgsMapCanvas", "2D QGraphicsView", "Interactive 2D map view")
    }

    Rel(store, b1, "layersAdded / layersRemoved")
    Rel(b1, tree, "Creates / removes nodes")
    Rel(tree, view, "Exposes tree", "Model/View")
    Rel(tree, b2, "Notifies visibility and order")
    Rel(b2, canvas, "setLayers() / setDestinationCrs()")
```

**Why is this separation so powerful?**
- In **headless** environments (e.g. `qgis_process` or QGIS Server), only `QgsProject`, `QgsMapLayerStore`, `QgsLayerTree`, and `QgsLayerTreeRegistryBridge` exist (all in `qgis_core`). Zero UI dependency!
- In **Desktop**, you can open **multiple map views** (secondary `QgsMapCanvas` instances or overviews) linked to the same project, each with different map themes or configurations, without duplicating layers.

---

## Key Takeaways

- QGIS startup is a 3-stage pipeline: **`QgsApplication` construction + profile** → **`QgsApplication::init()`** (creates ~45 core registries and resolves paths) → **`QgsApplication::initQgis()`** (loads providers, project, auth, and networking).
- **Two macro Registry containers:** `QgsApplication::ApplicationMembers` for `qgis_core` (headless) and `QgsGui` for `qgis_gui` (UI).
- **Never call `initQgis()`/`exitQgis()` from a plugin inside QGIS Desktop**: they are reserved for standalone scripts; Desktop actively blocks them in Python.
- Synchronization between loaded data, the Layers panel, and the Map view passes through **two decoupled Bridges**: `QgsLayerTreeRegistryBridge` (`core`) and `QgsLayerTreeMapCanvasBridge` (`gui`).
- Shutdown (`exitQgis()`) also enforces a strict order with a double `QEvent::DeferredDelete` flush so OGR connection pools release handles before providers are unloaded.

---

## Review Questions

<details>
<summary>1. Why is <code>QgsApplication</code> instantiated in <code>main.cpp</code> <em>before</em> selecting the user profile?</summary>
Because the profile selection policy may be <code>AskUser</code>, which requires displaying the Qt dialog <code>QgsUserProfileSelectionDialog</code>; in Qt no window or dialog can be created before a <code>QApplication</code> instance exists.
</details>

<details>
<summary>2. What is the difference in responsibility between <code>QgsApplication::init()</code> and <code>QgsApplication::initQgis()</code>?</summary>
<code>init()</code> initializes the ~45 core registries (<code>ApplicationMembers</code>), registers Qt MetaTypes, and resolves paths (build dir vs installed prefix). <code>initQgis()</code> starts the heavier runtime subsystems: it loads data providers (<code>QgsProviderRegistry</code>), the browser (<code>QgsDataItemProviderRegistry</code>), creates <code>QgsProject::instance()</code>, sets up <code>QgsAuthManager</code>, and creates <code>QgsNetworkAccessManager</code>.
</details>

<details>
<summary>3. What is the difference between <code>QgsMapLayerStore</code> and <code>QgsLayerTree</code> inside <code>QgsProject</code>?</summary>
<code>QgsMapLayerStore</code> is the flat container that owns the <code>QgsMapLayer*</code> objects indexed by ID. <code>QgsLayerTree</code> is the tree structure storing groups, draw order, and visibility state; the two are kept in sync by <code>QgsLayerTreeRegistryBridge</code>.
</details>

<details>
<summary>4. Why does <code>QgsApplication::exitQgis()</code> call <code>sendPostedEvents(nullptr, QEvent::DeferredDelete)</code> between destroying <code>QgsProject</code> and destroying <code>QgsProviderRegistry</code>?</summary>
Because some layers/providers (such as <code>QgsOgrConnPool</code>) release internal resources using <code>deleteLater()</code>. Explicitly flushing the <code>DeferredDelete</code> queue guarantees all layer handles are destroyed before <code>QgsProviderRegistry</code> unloads the providers themselves.
</details>
