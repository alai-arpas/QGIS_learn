---
id: "08-build-cmake-vcpkg-e-test"
order: 8
title: "Build System (CMake, vcpkg) e Suite di Test (CTest)"
subtitle: "Opzioni CMake, vcpkg SDK/locale, esecuzione da build dir (qgisbuildpath.txt), 1.185 test C++/Python, QgsRenderChecker e pre-commit"
level: "intermedio"
estimated_minutes: 25
prerequisites:
  - "01-panoramica-repository"
tags:
  - "cmake"
  - "vcpkg"
  - "build"
  - "ctest"
  - "testing"
  - "qgstest"
  - "renderchecker"
  - "pre-commit"
  - "ci"
qgis_version: "4.5.0 Master"
qgis_commit: "5efa25dd9fc"
qgis_paths:
  - "CMakeLists.txt"
  - "INSTALL.md"
  - "vcpkg/vcpkg.json"
  - "tests/CMakeLists.txt"
  - "src/test/qgstest.h"
  - ".pre-commit-config.yaml"
  - "tests/code_layout/"
key_classes:
  - "QgsTest"
  - "QgsRenderChecker"
  - "QgsMultiRenderChecker"
diagram_ids:
  - "c4-l3-build-and-testing"
---

# 08 — Build System (`CMake` / `vcpkg`) e Suite di Test (`CTest`)

Comprendere come QGIS si configura, si compila e si verifica automaticamente è fondamentale per muoversi con sicurezza in una codebase da oltre 6.500 file C++ e 1.700 file Python.

## Obiettivi di apprendimento

Al termine di questo capitolo saprai:
- Orientarti tra le principali opzioni `CMake` di QGIS 4.5 (moduli abilitabili, `ccache`, PCH, `ASAN`, `Clazy`, `Tracy`).
- Distinguere i percorsi di gestione dipendenze (**librerie di sistema**, **vcpkg SDK vs vcpkg locale**, **OSGeo4W / MingW64**, **Nix**).
- Capire come QGIS gira direttamente dalla cartella di build tramite `output/bin/qgisbuildpath.txt` senza dover installare.
- Conoscere la struttura della suite di **1.185 file di test** (464 C++ `QtTest` + 721 Python `unittest`), i test di regressione visiva (`QgsRenderChecker`), i controlli `tests/code_layout/` e gli hook `.pre-commit-config.yaml`.

---

## 1. Architettura C4 Livello 3 — Pipeline di Build, Qualità e Test

> **Versione interattiva (App React + TypeScript):** esplora le fasi di build CMake/vcpkg e verifica CTest/pre-commit in [`docs/diagrams/c4_l3_build_and_testing.json`](diagrams/c4_l3_build_and_testing.json).

```mermaid
C4Component
    title Build System (CMake / vcpkg), Qualità Codice e Suite di Test CTest (C4 Livello 3)

    Container_Boundary(deps_b, "Dipendenze & Toolchain") {
        Component(vcpkg, "vcpkg (SDK_PATH o WITH_VCPKG)", "vcpkg/vcpkg.json + ports/triplets", "Gestione riproducibile Qt6, GDAL, PROJ, GEOS, PDAL su Windows/macOS/Linux")
        Component(sysdeps, "System / OSGeo4W / Nix", "apt, dnf, OSGeo4W, flake.nix", "Dipendenze native di sistema o ambienti container Docker")
    }

    Container_Boundary(build_b, "Configurazione & Compilazione (CMake)") {
        Component(cmake, "CMakeLists.txt (C++20 / Qt6)", "CMake >= 3.22 + Ninja + ccache", "Genera qgsconfig.h, qgsversion.h, 6 parser Flex/Bison e target modulari")
        Component(sipgen, "SIP 6 & PyQt-builder", "python/CMakeLists.txt", "Compila moduli PyQGIS qgis._* e stub .pyi")
        Component(out, "Build Output Dir", "build/output/bin + qgisbuildpath.txt", "Permette di eseguire QGIS direttamente dalla build dir senza install")
    }

    Container_Boundary(test_b, "Verifica & Qualità (CTest + Pre-commit)") {
        Component(cppt, "464 Test C++ (QtTest)", "tests/src/* + QgsTest", "Unit test isolati (QGSTEST_MAIN, QTemporaryDir, 96 DPI)")
        Component(pyt, "721 Test Python (unittest)", "tests/src/python/", "Copertura API PyQGIS, Processing, Server e Provider")
        Component(rchk, "QgsRenderChecker + testdata", "tests/testdata/", "Confronto visivo pixel-per-pixel per regressioni cartografiche")
        Component(qual, "Code Layout & Pre-commit", "tests/code_layout + .pre-commit-config.yaml", "clang-format, ruff, sip coverage, doc coverage, spellcheck, licenses")
    }

    Rel(vcpkg, cmake, "Fornisce VcpkgToolchain / TARGET_SYSROOT")
    Rel(sysdeps, cmake, "Fornisce Find*.cmake di sistema")
    Rel(cmake, sipgen, "Invoca se WITH_BINDINGS=ON")
    Rel(cmake, out, "Produce librerie, eseguibili e plugin")
    Rel(out, cppt, "Eseguiti da CTest")
    Rel(out, pyt, "Importa qgis.* da output/python")
    Rel(cppt, rchk, "Verifica mappe renderizzate")
    Rel(pyt, rchk, "Verifica mappe renderizzate")
    Rel(qual, cmake, "Controlla stile, SIP e Doxygen prima del commit")
```

---

## 2. Configurazione `CMake` e Percorsi di Build

### 2.1 Percorsi principali di gestione dipendenze (`CMakeLists.txt`, `INSTALL.md`)

| Strategia | Piattaforme | Come funziona |
|-----------|-------------|---------------|
| **Librerie di sistema** | Linux (Debian/Ubuntu, Fedora) | Pacchetti `apt`/`dnf` + `Ninja` + `ccache`; veloce per sviluppo quotidiano su Linux |
| **`vcpkg` con SDK precompilato (`-DSDK_PATH=...`)** | **Windows**, macOS, Linux | Usa `vcpkg.cmake` da un SDK già compilato (`vcpkg/vcpkg.json`, `ports/`, `triplets/`); evita ore di compilazione delle dipendenze |
| **`vcpkg` locale (`-DWITH_VCPKG=ON`)** | Windows, macOS, Linux | Scarica e compila localmente tutte le dipendenze in `build/vcpkg_installed` |
| **OSGeo4W / MingW64 / Nix** | Windows (VS 2022 o cross-compile Docker), Linux (`flake.nix`) | Packaging ufficiale Windows e build riproducibili Nix |

### 2.2 Opzioni `CMake` più utili in sviluppo (`CMakeLists.txt`)

- **Moduli principali:** `WITH_DESKTOP`, `WITH_GUI`, `WITH_PYTHON`, `WITH_BINDINGS`, `WITH_3D`, `WITH_SERVER`, `WITH_QGIS_PROCESS`, `WITH_AUTH`, `WITH_PDAL`, `WITH_ORACLE`, `WITH_SFCGAL`.
- **Velocità di compilazione:**
  - `USE_CCACHE=ON` (rileva automaticamente `ccache`; disabilita PCH con MSVC per evitare conflitti noti)
  - `USE_PRECOMPILED_HEADERS=ON` (precompila `qgis.h` su tutti i target principali)
  - `ENABLE_LOCAL_BUILD_SHORTCUTS=ON` (salta step pensati solo per le release)
  - `ENABLE_UNITY_BUILDS=ON` (sperimentale, unisce più `.cpp` per unità di compilazione)
- **Qualità e profiling:**
  - `ENABLE_TESTS=ON` (abilita `CTest` e `tests/`)
  - `WITH_ASAN=ON` (AddressSanitizer per bug memoria)
  - `WITH_CLAZY=ON` (analisi statica specifica per Qt/C++)
  - `WITH_TRACY=ON` (integrazione con Tracy Profiler)
  - `DISABLE_DEPRECATED=ON` (verifica assenza di API deprecate verso QGIS 5)

### 2.3 Esecuzione dalla Build Directory (`qgisbuildpath.txt`)

In `CMakeLists.txt:1150-1160`, CMake scrive automaticamente `output/bin/qgisbuildpath.txt` contenente il percorso dei sorgenti e della directory di output (e su Windows con `vcpkg` genera `qgis.env`). All'avvio, `QgsApplication::init()` rileva questo file, attiva `mRunningFromBuildDir = true` e punta plugin, risorse, dati e moduli Python (`staged-plugins`) direttamente alla directory di build — rendendo il ciclo *modifica → compila → esegui* rapidissimo senza `make install`.

---

## 3. La Suite di Test (`tests/` e `CTest`)

QGIS 4.5 include una delle suite di test più estese nel mondo FOSS GIS (**1.185 file di test** in `tests/src/`):

| Suite (`tests/src/<mod>`) | File test C++ (`test*.cpp`) | File test Python (`test_*.py`) |
|---------------------------|----------------------------:|-------------------------------:|
| `python` | 0 | **721** |
| `core` | **247** | 0 |
| `gui` | **74** | 0 |
| `app` | **66** | 0 |
| `3d` | **24** | 0 |
| `analysis` | **23** | 0 |
| `providers` | **17** | 0 |
| `server` | **8** | 0 |
| `geometry_checker`, `auth`, `native`, `quickgui` | **5** | 0 |
| **Totale** | **464** | **721** |

### 3.1 Come funzionano i test C++ (`src/test/qgstest.h`)

- **`QGSTEST_MAIN(TestObject)`** (`src/test/qgstest.h:59-72`):
  - Crea una `QTemporaryDir` e imposta `QGIS_CUSTOM_CONFIG_PATH` così il test è **100% isolato** dal profilo dell'utente.
  - Istanzia `QgsApplication app(argc, argv, false)` (headless) e imposta `Qt::AA_Use96Dpi` per rendere deterministico il rendering di font e simboli su monitor HiDPI!
- **Macro di confronto geospaziale:** `QGSCOMPARENEAR`, `QGSCOMPARENEARPOINT`, `QGSCOMPARENEARRECTANGLE`, `QGSCOMPARENEARVECTOR3D`.
- **Regression testing visivo (`QgsRenderChecker` / `QgsMultiRenderChecker`):** renderizza una mappa o un layout e confronta l'immagine prodotta pixel-per-pixel con le immagini di riferimento in `tests/testdata/` (con soglia di tolleranza per differenze di antialiasing tra versioni di Qt/FreeType).

### 3.2 Controlli strutturali (`tests/code_layout/`) e `.pre-commit-config.yaml`

Oltre ai test funzionali, QGIS esegue controlli automatici rigorosi:
- **`tests/code_layout/`:** verifica copertura dei bindings SIP (`test_qgssipcoverage.py`), copertura Doxygen (`test_qgsdoccoverage.py`), intestazioni di licenza (`test_licenses.sh`), import Qt corretti (`test_qt_imports.sh`), anti-pattern `QVariant` (`test_qvariant_no_brace_init.sh`).
- **`.pre-commit-config.yaml`:** esegue in sequenza `banned_keywords`, `class_names`, `spell_check`, `doxygen_test`, `code_fixup`, `shellcheck`, **`clang-format`** (C++), **`ruff-check` + `ruff-format`** (Python) e **per ultimo `prepare_sip`** per mantenere sempre sincronizzati i `.sip` con gli header C++.

---

## Concetti da ricordare

- QGIS 4.5 usa **CMake (>= 3.22)** e **C++20** con supporto nativo a **`vcpkg`** (`SDK_PATH` o `WITH_VCPKG`), `ccache`, PCH, `ASAN`, `Clazy` e `Tracy`.
- Il file `output/bin/qgisbuildpath.txt` permette di eseguire QGIS e i test direttamente dalla directory di build senza installazione.
- La suite conta **464 test C++ (`QtTest`)** e **721 test Python (`unittest`)**, più benchmark (`tests/bench/`) e controlli `tests/code_layout/`.
- `QGSTEST_MAIN` isola ogni test con `QTemporaryDir` + `96 DPI`, mentre `QgsRenderChecker` rileva regressioni cartografiche confrontando immagini contro `tests/testdata/`.
- Gli hook di `.pre-commit-config.yaml` garantiscono coerenza di stile (`clang-format`, `ruff`), documentazione Doxygen e sincronizzazione dei bindings SIP (`prepare_sip` sempre per ultimo).

---

## Domande di verifica

<details>
<summary>1. Come fa QGIS a funzionare direttamente dalla cartella di build senza eseguire <code>make install</code>?</summary>
<code>CMakeLists.txt</code> scrive <code>output/bin/qgisbuildpath.txt</code> con i percorsi dei sorgenti e della cartella <code>output/</code>. Quando <code>QgsApplication::init()</code> rileva quel file, attiva <code>mRunningFromBuildDir</code> e risolve plugin, risorse e moduli Python direttamente nella build dir.
</details>

<details>
<summary>2. Perché <code>QGSTEST_MAIN</code> imposta <code>QGIS_CUSTOM_CONFIG_PATH</code> su una <code>QTemporaryDir</code> e forza <code>Qt::AA_Use96Dpi</code>?</summary>
La directory temporanea isola il test dalle impostazioni/profilo dell'utente; forzare 96 DPI assicura che testi, simboli e dimensioni di rendering siano deterministici indipendentemente dallo schermo su cui gira il test.
</details>

<details>
<summary>3. Come verifica QGIS che una modifica al motore di rendering non alteri visivamente le mappe?</summary>
Tramite <code>QgsRenderChecker</code> / <code>QgsMultiRenderChecker</code>, che confrontano pixel-per-pixel le immagini prodotte dai test con le immagini di riferimento salvate in <code>tests/testdata/</code>.
</details>

<details>
<summary>4. Perché l'hook <code>prepare_sip</code> in <code>.pre-commit-config.yaml</code> deve girare sempre per ultimo?</summary>
Perché i file <code>.sip</code> sono generati a partire dagli header C++: devono essere rigenerati <em>dopo</em> che <code>code_fixup</code> e <code>clang-format</code> hanno finito di modificare la formattazione degli header.
</details>
