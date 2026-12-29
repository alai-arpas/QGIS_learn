---
id: "05-bindings-pyqgis-e-plugin"
order: 5
title: "Bindings Python (SIP/PyQt6), src/python e Architettura Plugin"
subtitle: "Da header C++ a PyQGIS tramite sipify.py e SIP 6, embedded Python in src/python, QgisInterface (iface) e ciclo di vita dei plugin C++/Python"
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

# 05 — Bindings Python (SIP/PyQt6), `src/python` e Architettura Plugin

QGIS è scritto in C++20 ma il suo ecosistema vive soprattutto grazie a **PyQGIS** e a migliaia di plugin Python. In questo capitolo vediamo come le API C++ vengono esposte automaticamente a Python, come l'eseguibile Desktop incorpora l'interprete CPython senza dipenderne staticamente e come vengono caricati i plugin.

## Obiettivi di apprendimento

Al termine di questo capitolo saprai:
- Tracciare la pipeline **Header C++ → `sipify.py` → `.sip` → `SIP 6 / PyQt-builder` → moduli binari `qgis._*` + stub `.pyi`**.
- Capire perché `src/python` (`qgispython`) è compilata come libreria dinamica caricata a runtime invece di linkare direttamente CPython dentro `qgis`.
- Spiegare il ruolo del contratto `QgisInterface` (`iface`) e della sua implementazione `QgisAppInterface`.
- Conoscere il ciclo di vita completo di un plugin Python (`classFactory(iface)` → `initGui()` → `unload()`) e Server (`serverClassFactory(serverIface)`).

---

## 1. Architettura C4 Livello 3 — Bindings SIP/PyQt6 e Plugin

> **Versione interattiva (App React + TypeScript):** esplora la pipeline di build SIP e il runtime plugin in [`docs/diagrams/c4_l3_pyqgis_plugins.json`](diagrams/c4_l3_pyqgis_plugins.json).

```mermaid
C4Component
    title Bindings PyQGIS (SIP/PyQt6), Embedded Python Bridge e Architettura Plugin (C4 Livello 3)

    Container_Boundary(build_b, "Pipeline Bindings (Build-Time)") {
        Component(sipify, "scripts/sipify.py", "Generatore Python", "Traduce header C++ (SIP_SKIP, SIP_FACTORY...) in file .sip")
        Component(sipb, "SIP 6 + PyQt-builder", "python/PyQt6/", "Compila i 5 moduli binari qgis._core/_gui/_analysis/_3d/_server + .pyi")
    }

    Container_Boundary(app_b, "qgis_app & qgis_gui (Host C++)") {
        Component(preg, "QgsPluginRegistry", "src/app/qgspluginregistry.h", "Gestisce plugin C++ (QLibrary) e Python (QgsPythonUtils)")
        Component(iface, "QgisInterface / QgisAppInterface", "src/gui/qgisinterface.h", "Unica API applicativa esposta ai plugin (canvas, menu, messageBar...)")
    }

    Container_Boundary(py_b, "Embedded Python Bridge & Runtime") {
        Component(qpy, "qgispython (QgsPythonUtilsImpl)", "src/python/", "Caricata dinamicamente, avvia CPython, gestisce GIL e PYQGIS_STARTUP")
        Component(utils, "qgis.utils", "python/utils.py", "initInterface(ptr), loadPlugin, startPlugin, unloadPlugin")
        Component(plugs, "Plugin Python & C++", "python/plugins/ & utente", "classFactory(iface) -> initGui() -> unload()")
    }

    Rel(sipify, sipb, "Genera 1.565 file .sip")
    Rel(preg, qpy, "Delega caricamento Python")
    Rel(qpy, utils, "Chiama initInterface e load/start")
    Rel(iface, utils, "Passa puntatore C++ -> sip.wrapinstance", "iface")
    Rel(utils, plugs, "classFactory(iface) / initGui()")
    Rel(plugs, sipb, "Importa qgis.core / qgis.gui / qgis.analysis")
```

---

## 2. Come nascono le API PyQGIS (`sipify.py` → SIP 6 → PyQt6)

Mantenere a mano i bindings Python per migliaia di classi C++ sarebbe impossibile. QGIS automatizza l'intero processo:

1. **Annotazioni negli header C++ (`src/core/`, `src/gui/`, ecc.):**
   Gli header C++ includono `qgis_sip.h` e usano macro che non hanno effetto sul compilatore C++ ma guidano il generatore di bindings:
   - `SIP_SKIP`: esclude metodi/classi non adatti a Python (es. template o puntatori raw interni).
   - `SIP_FACTORY` / `SIP_TRANSFER` / `SIP_TRANSFERBACK` / `SIP_KEEPREFERENCE`: gestiscono l'**ownership della memoria** tra C++ e garbage collector Python (evitando crash da double-free o dangling pointer!).
   - `SIP_CONVERT_TO_SUBCLASS_CODE`: converte automaticamente puntatori base (es. `QgsMapLayer*`, `QgsDataProvider*`, `QgsFeatureRenderer*`) nella sottoclasse Python concreta (`QgsVectorLayer`, `QgsSingleSymbolRenderer`, ecc.).
   - `#ifdef SIP_RUN ... #endif`: permette blocchi `%MethodCode` scritti ad hoc (come `__iter__` su `QgsFeature`).
2. **Generazione `.sip` (`scripts/sipify.py`):**
   Parsa gli header C++ e produce i file `.sip` dentro `python/PyQt6/` suddivisi nei **5 moduli**:
   - `core` → `qgis._core` / `qgis.core`
   - `gui` → `qgis._gui` / `qgis.gui`
   - `analysis` → `qgis._analysis` / `qgis.analysis`
   - `3d` → `qgis._3d` / `qgis._3d`
   - `server` → `qgis._server` / `qgis.server`
3. **Compilazione CMake (`python/CMakeLists.txt`):**
   Usa `SIP >= 5.0.0, < 7` e `PyQt-builder` (con ABI `13.9` su SIP >= 6.9) per compilare le estensioni C++ Python **e generare gli stub tipizzati `.pyi`** (`_core.pyi`, `_gui.pyi`, ecc.) usati dagli IDE per autocompletamento e type-checking.
4. **Compatibilità Qt (`qgis.PyQt`):**
   I plugin importano `from qgis.PyQt.QtCore import ...` anziché `PyQt6` direttamente, così il codice resta portabile tra versioni Qt.

---

## 3. Il Ponte C++ → Python (`src/python/`)

Un design molto intelligente di `src/python/` (`qgispython.cpp`, `qgspythonutilsimpl.cpp`):
- **`qgis` (Desktop) non linka direttamente `libpython`!** Invece `QgisApp::loadPythonSupport()` carica dinamicamente la libreria condivisa `qgispython` a runtime e chiama `instance()` (`src/python/qgispython.cpp:19`), ottenendo `QgsPythonUtilsImpl*`. Se Python manca o è disabilitato (`--nopython`), QGIS Desktop parte comunque senza crash.
- **`QgsPythonUtilsImpl`** (`src/python/qgspythonutilsimpl.cpp`):
  - Inizializza CPython (`Py_Initialize`) e gestisce il `PyThreadState *_mainState` (GIL).
  - Esegue eventuali script di avvio definiti dalla variabile `PYQGIS_STARTUP` (prima ancora di `startup.py` dell'utente, utile per pulire `sys.path` in ambienti embedded).
  - Imposta gli hook per eccezioni e warning Python in `python/utils.py` (`showException`, `showWarning`) che mostrano gli errori nella `QgsMessageBar` e nel `QgsMessageLog`.

---

## 4. `QgisInterface` (`iface`) e il Ciclo di Vita dei Plugin

### 4.1 Il contratto `QgisInterface` (`src/gui/qgisinterface.h`)

I plugin **non** hanno accesso diretto alla classe privata `QgisApp`. Possono interagire con l'applicazione solo tramite la classe astratta **`QgisInterface`** (implementata da `QgisAppInterface` in `src/app/`), che espone metodi stabili e sicuri:
- `mapCanvas()`, `layerTreeView()`, `messageBar()`, `mainWindow()`, `addVectorLayer()`, `addToolBarIcon()`, `addPluginToMenu()`, `registerOptionsWidgetFactory()`, `registerLocatorFilter()`, ecc.
- In `python/utils.py:249`, `initInterface(pointer)` converte l'indirizzo C++ in un oggetto Python `qgis.utils.iface`.

### 4.2 `QgsPluginRegistry` (`src/app/qgspluginregistry.h`)

Unifica la gestione di entrambi i tipi di plugin:
- **Plugin C++ (`src/plugins/`):** `geometry_checker`, `grass`, `offline_editing`, `topology`. Chiave = basename della libreria (es. `libgrassplugin`). Caricati via `QLibrary`, implementano `QgisPlugin`.
- **Plugin Python (`python/plugins/` + cartella profilo utente):** core (`processing`, `db_manager`, `MetaSearch`, `gdalprovider`, `grassprovider`, `qgisprovider`) e di terze parti. Chiave = nome del package Python.

### 4.3 Fasi di un plugin Python (`python/utils.py`)

| Fase | Funzione in `python/utils.py` | Metodo chiamato sul plugin | Scopo |
|------|-------------------------------|----------------------------|-------|
| **1. Controllo compatibilità** | `QgsPluginRegistry::checkQgisVersion` | Legge `metadata.txt` (`qgisMinimumVersion`, `qgisMaximumVersion`) | Verifica compatibilità (default `max = floor(min) + 0.99.99`) |
| **2. Caricamento** | `loadPlugin(packageName)` (riga 437) | `package.classFactory(iface)` (riga 495) | Importa il modulo e istanzia la classe principale del plugin |
| **3. Avvio UI** | `startPlugin(packageName)` (riga 528) | `plugin.initGui()` (riga 537) | Registra voci di menu, bottoni toolbar, dock o provider Processing |
| **4. Scaricamento** | `unloadPlugin(packageName)` (riga 657) | `plugin.unload()` | Rimuove azioni/menu e rilascia risorse |
| **Variante Server** | `initServerInterface` (riga 949) | `package.serverClassFactory(serverIface)` | Carica plugin server-side (`QgsServerFilter`, access control, cache) |

---

## Concetti da ricordare

- I 1.565 file `.sip` in `python/PyQt6/` sono generati dagli header C++ annotati tramite `scripts/sipify.py` e compilati con SIP 6 in 5 moduli (`core`, `gui`, `analysis`, `3d`, `server`) più stub `.pyi`.
- Le macro `SIP_FACTORY`, `SIP_TRANSFER` e `SIP_KEEPREFERENCE` evitano memory leak e crash di ownership tra C++ e Python.
- `qgispython` (`src/python/`) è caricata dinamicamente così QGIS può avviarsi anche senza Python (`--nopython`).
- I plugin parlano con QGIS Desktop solo attraverso **`QgisInterface` (`iface`)**, mai con `QgisApp` direttamente.
- Il contratto di un plugin Python Desktop è `classFactory(iface)` → `initGui()` → `unload()` (e `serverClassFactory(serverIface)` per QGIS Server).

---

## Domande di verifica

<details>
<summary>1. Come evita QGIS di scrivere manualmente i file <code>.sip</code> per oltre 2.000 file C++?</summary>
Gli header C++ pubblici usano macro di annotazione (<code>SIP_SKIP</code>, <code>SIP_FACTORY</code>, <code>SIP_TRANSFER</code>, <code>SIP_CONVERT_TO_SUBCLASS_CODE</code>, ecc.) e lo script <code>scripts/sipify.py</code> genera automaticamente i file <code>.sip</code> in <code>python/PyQt6/</code>.
</details>

<details>
<summary>2. Perché <code>src/python</code> è una libreria dinamica separata (<code>qgispython</code>) invece di essere linkata staticamente in <code>qgis</code>?</summary>
Per disaccoppiare l'eseguibile principale dalla libreria condivisa di Python: se l'ambiente non ha Python o l'utente avvia QGIS con <code>--nopython</code>, l'applicazione funziona ugualmente senza fallire al caricamento del binario.
</details>

<details>
<summary>3. Che differenza c'è tra <code>QgisInterface</code> e <code>QgisAppInterface</code>?</summary>
<code>QgisInterface</code> (in <code>qgis_gui</code>) è la classe base astratta pubblica che definisce il contratto <code>iface</code> visibile ai plugin; <code>QgisAppInterface</code> (in <code>src/app</code>) è la sua implementazione concreta collegata a <code>QgisApp</code>.
</details>

<details>
<summary>4. Qual è la sequenza di metodi invocata da <code>python/utils.py</code> per attivare un plugin Desktop?</summary>
Prima <code>loadPlugin()</code> importa il package e chiama <code>classFactory(iface)</code>; poi <code>startPlugin()</code> chiama <code>initGui()</code>; infine alla disattivazione <code>unloadPlugin()</code> chiama <code>unload()</code>.
</details>
