---
id: "05-bindings-pyqgis-e-plugin"
order: 5
title: "Python Bindings (SIP/PyQt6), src/python & Plugin Architecture"
subtitle: "From C++ headers to PyQGIS via sipify.py and SIP 6, embedded Python in src/python, QgisInterface (iface), and C++/Python plugin lifecycles"
level: "intermedio"
estimated_minutes: 25
prerequisites:
  - "02-avvio-e-fondamenti-core"
tags:
  - "pyqgis"
  - "sip"
  - "pyqt6"
  - "sipify"
  - "plugins"
  - "iface"
  - "embedded-python"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "python/CMakeLists.txt"
  - "scripts/sipify.py"
  - "src/python/qgispython.cpp"
  - "src/python/qgspythonutilsimpl.cpp"
  - "src/gui/qgisinterface.h"
  - "src/app/qgspluginregistry.h"
  - "python/utils.py"
key_classes:
  - "QgsPythonUtils"
  - "QgsPythonUtilsImpl"
  - "QgisInterface"
  - "QgisAppInterface"
  - "QgsPluginRegistry"
  - "QgisPlugin"
diagram_ids:
  - "c4-l3-pyqgis-plugins"
---

# 05 — Python Bindings (SIP/PyQt6), `src/python` & Plugin Architecture

QGIS is written in C++20, yet its ecosystem thrives largely thanks to **PyQGIS** and thousands of Python plugins. In this chapter we explore how C++ APIs are automatically exposed to Python, how the Desktop executable embeds CPython without linking against it statically, and how plugins are loaded.

## Learning Objectives

By the end of this chapter you will be able to:
- Trace the pipeline **C++ Headers → `sipify.py` → `.sip` → `SIP 6 / PyQt-builder` → binary modules `qgis._*` + `.pyi` stubs**.
- Explain why `src/python` (`qgispython`) is built as a dynamic library loaded at runtime instead of linking CPython directly into `qgis`.
- Explain the role of the `QgisInterface` (`iface`) contract and its `QgisAppInterface` implementation.
- Describe the full lifecycle of a Python plugin (`classFactory(iface)` → `initGui()` → `unload()`) and a Server plugin (`serverClassFactory(serverIface)`).

---

## 1. C4 Level 3 Architecture — SIP/PyQt6 Bindings & Plugins

> **Interactive version (React + TypeScript App):** explore the SIP build pipeline and plugin runtime in [`docs/en/diagrams/c4_l3_pyqgis_plugins.json`](diagrams/c4_l3_pyqgis_plugins.json).

```mermaid
C4Component
    title PyQGIS Bindings (SIP/PyQt6), Embedded Python Bridge & Plugin Architecture (C4 Level 3)

    Container_Boundary(build_b, "Bindings Pipeline (Build-Time)") {
        Component(sipify, "scripts/sipify.py", "Python Generator", "Translates C++ headers (SIP_SKIP, SIP_FACTORY...) into .sip files")
        Component(sipb, "SIP 6 + PyQt-builder", "python/PyQt6/", "Compiles the 5 binary modules qgis._core/_gui/_analysis/_3d/_server + .pyi")
    }

    Container_Boundary(app_b, "qgis_app & qgis_gui (C++ Host)") {
        Component(preg, "QgsPluginRegistry", "src/app/qgspluginregistry.h", "Manages C++ plugins (QLibrary) and Python plugins (QgsPythonUtils)")
        Component(iface, "QgisInterface / QgisAppInterface", "src/gui/qgisinterface.h", "Single application API exposed to plugins (canvas, menus, messageBar...)")
    }

    Container_Boundary(py_b, "Embedded Python Bridge & Runtime") {
        Component(qpy, "qgispython (QgsPythonUtilsImpl)", "src/python/", "Dynamically loaded; boots CPython, manages GIL and PYQGIS_STARTUP")
        Component(utils, "qgis.utils", "python/utils.py", "initInterface(ptr), loadPlugin, startPlugin, unloadPlugin")
        Component(plugs, "Python & C++ Plugins", "python/plugins/ & user", "classFactory(iface) -> initGui() -> unload()")
    }

    Rel(sipify, sipb, "Generates 1,565 .sip files")
    Rel(preg, qpy, "Delegates Python loading")
    Rel(qpy, utils, "Calls initInterface and load/start")
    Rel(iface, utils, "Passes C++ pointer -> sip.wrapinstance", "iface")
    Rel(utils, plugs, "classFactory(iface) / initGui()")
    Rel(plugs, sipb, "Imports qgis.core / qgis.gui / qgis.analysis")
```

---

## 2. How PyQGIS APIs Are Built (`sipify.py` → SIP 6 → PyQt6)

Maintaining Python bindings by hand for thousands of C++ classes would be impossible. QGIS automates the entire workflow:

1. **Annotations in C++ headers (`src/core/`, `src/gui/`, etc.):**
   C++ headers include `qgis_sip.h` and use macros that expand to nothing for the C++ compiler while guiding the binding generator:
   - `SIP_SKIP`: excludes methods or classes unsuitable for Python (e.g. templates or internal raw pointers).
   - `SIP_FACTORY` / `SIP_TRANSFER` / `SIP_TRANSFERBACK` / `SIP_KEEPREFERENCE`: govern **memory ownership** between C++ and Python's garbage collector (preventing double-free or dangling-pointer crashes!).
   - `SIP_CONVERT_TO_SUBCLASS_CODE`: automatically downcasts base pointers (e.g. `QgsMapLayer*`, `QgsDataProvider*`, `QgsFeatureRenderer*`) to their concrete Python subclass (`QgsVectorLayer`, `QgsSingleSymbolRenderer`, etc.).
   - `#ifdef SIP_RUN ... #endif`: enables custom `%MethodCode` blocks (such as `__iter__` on `QgsFeature`).
2. **`.sip` generation (`scripts/sipify.py`):**
   Parses C++ headers and writes `.sip` files into `python/PyQt6/` split across the **5 modules**:
   - `core` → `qgis._core` / `qgis.core`
   - `gui` → `qgis._gui` / `qgis.gui`
   - `analysis` → `qgis._analysis` / `qgis.analysis`
   - `3d` → `qgis._3d` / `qgis._3d`
   - `server` → `qgis._server` / `qgis.server`
3. **CMake compilation (`python/CMakeLists.txt`):**
   Uses `SIP >= 5.0.0, < 7` and `PyQt-builder` (ABI `13.9` on SIP >= 6.9) to compile the Python C++ extension modules **and generate typed `.pyi` stubs** (`_core.pyi`, `_gui.pyi`, etc.) used by IDEs for autocompletion and static type-checking.
4. **Qt compatibility (`qgis.PyQt`):**
   Plugins import `from qgis.PyQt.QtCore import ...` rather than `PyQt6` directly so code stays portable across Qt versions.

---

## 3. The C++ → Python Bridge (`src/python/`)

A smart design choice in `src/python/` (`qgispython.cpp`, `qgspythonutilsimpl.cpp`):
- **`qgis` (Desktop) does not link directly against `libpython`!** Instead, `QgisApp::loadPythonSupport()` dynamically loads the shared library `qgispython` at runtime and calls `instance()` (`src/python/qgispython.cpp:19`), obtaining `QgsPythonUtilsImpl*`. If Python is missing or disabled (`--nopython`), QGIS Desktop still launches cleanly without crashing.
- **`QgsPythonUtilsImpl`** (`src/python/qgspythonutilsimpl.cpp`):
  - Initializes CPython (`Py_Initialize`) and manages `PyThreadState *_mainState` (the GIL).
  - Executes any startup scripts configured via the `PYQGIS_STARTUP` environment variable (even before the user's `startup.py`, useful for sanitizing `sys.path` in embedded environments).
  - Installs Python exception and warning hooks in `python/utils.py` (`showException`, `showWarning`) that route errors to `QgsMessageBar` and `QgsMessageLog`.

---

## 4. `QgisInterface` (`iface`) and Plugin Lifecycle

### 4.1 The `QgisInterface` Contract (`src/gui/qgisinterface.h`)

Plugins **do not** have direct access to the private `QgisApp` class. They interact with the application exclusively through the abstract class **`QgisInterface`** (implemented by `QgisAppInterface` in `src/app/`), which exposes stable, safe methods:
- `mapCanvas()`, `layerTreeView()`, `messageBar()`, `mainWindow()`, `addVectorLayer()`, `addToolBarIcon()`, `addPluginToMenu()`, `registerOptionsWidgetFactory()`, `registerLocatorFilter()`, and more.
- In `python/utils.py:249`, `initInterface(pointer)` wraps the C++ address into the Python object `qgis.utils.iface`.

### 4.2 `QgsPluginRegistry` (`src/app/qgspluginregistry.h`)

Unifies management of both plugin types:
- **C++ plugins (`src/plugins/`):** `geometry_checker`, `grass`, `offline_editing`, `topology`. Key = library basename (e.g. `libgrassplugin`). Loaded via `QLibrary`, implementing `QgisPlugin`.
- **Python plugins (`python/plugins/` + user profile directory):** core (`processing`, `db_manager`, `MetaSearch`, `gdalprovider`, `grassprovider`, `qgisprovider`) and third-party plugins. Key = Python package name.

### 4.3 Lifecycle Stages of a Python Plugin (`python/utils.py`)

| Stage | Function in `python/utils.py` | Method called on plugin | Purpose |
|-------|-------------------------------|-------------------------|---------|
| **1. Compatibility check** | `QgsPluginRegistry::checkQgisVersion` | Reads `metadata.txt` (`qgisMinimumVersion`, `qgisMaximumVersion`) | Verifies version compatibility (default `max = floor(min) + 0.99.99`) |
| **2. Loading** | `loadPlugin(packageName)` (line 437) | `package.classFactory(iface)` (line 495) | Imports the module and instantiates the main plugin class |
| **3. UI startup** | `startPlugin(packageName)` (line 528) | `plugin.initGui()` (line 537) | Registers menu items, toolbar buttons, docks, or Processing providers |
| **4. Unloading** | `unloadPlugin(packageName)` (line 657) | `plugin.unload()` | Removes actions/menus and releases resources |
| **Server variant** | `initServerInterface` (line 949) | `package.serverClassFactory(serverIface)` | Loads server-side plugins (`QgsServerFilter`, access control, cache) |

---

## Key Takeaways

- The 1,565 `.sip` files in `python/PyQt6/` are generated from annotated C++ headers via `scripts/sipify.py` and compiled with SIP 6 into 5 modules (`core`, `gui`, `analysis`, `3d`, `server`) plus `.pyi` stubs.
- Macros like `SIP_FACTORY`, `SIP_TRANSFER`, and `SIP_KEEPREFERENCE` prevent memory leaks and ownership crashes between C++ and Python.
- `qgispython` (`src/python/`) is loaded dynamically so QGIS can still start without Python (`--nopython`).
- Plugins communicate with QGIS Desktop strictly through **`QgisInterface` (`iface`)**, never directly with `QgisApp`.
- A Desktop Python plugin follows the contract `classFactory(iface)` → `initGui()` → `unload()` (and `serverClassFactory(serverIface)` for QGIS Server).

---

## Review Questions

<details>
<summary>1. How does QGIS avoid writing <code>.sip</code> files manually for over 2,000 C++ files?</summary>
Public C++ headers use annotation macros (<code>SIP_SKIP</code>, <code>SIP_FACTORY</code>, <code>SIP_TRANSFER</code>, <code>SIP_CONVERT_TO_SUBCLASS_CODE</code>, etc.) and <code>scripts/sipify.py</code> automatically generates the <code>.sip</code> files in <code>python/PyQt6/</code>.
</details>

<details>
<summary>2. Why is <code>src/python</code> a separate dynamic library (<code>qgispython</code>) rather than statically linked into <code>qgis</code>?</summary>
To decouple the main executable from the shared Python library: if Python is absent or the user launches QGIS with <code>--nopython</code>, the application still starts cleanly without failing at binary load time.
</details>

<details>
<summary>3. What is the difference between <code>QgisInterface</code> and <code>QgisAppInterface</code>?</summary>
<code>QgisInterface</code> (in <code>qgis_gui</code>) is the public abstract base class defining the <code>iface</code> contract visible to plugins; <code>QgisAppInterface</code> (in <code>src/app</code>) is its concrete implementation wired to <code>QgisApp</code>.
</details>

<details>
<summary>4. What sequence of methods does <code>python/utils.py</code> invoke to activate a Desktop plugin?</summary>
First <code>loadPlugin()</code> imports the package and calls <code>classFactory(iface)</code>; then <code>startPlugin()</code> calls <code>initGui()</code>; finally, on deactivation, <code>unloadPlugin()</code> calls <code>unload()</code>.
</details>
