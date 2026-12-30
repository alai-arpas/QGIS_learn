---
id: "08-build-cmake-vcpkg-e-test"
order: 8
title: "Build System (CMake, vcpkg) & Test Suite (CTest)"
subtitle: "CMake options, vcpkg SDK/local, running from the build dir (qgisbuildpath.txt), 1,185 C++/Python tests, QgsRenderChecker, and pre-commit"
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

# 08 — Build System (`CMake` / `vcpkg`) & Test Suite (`CTest`)

Understanding how QGIS is configured, compiled, and automatically verified is essential for navigating a codebase with more than 6,500 C++ files and 1,700 Python files with confidence.

## Learning Objectives

By the end of this chapter you will be able to:
- Navigate the primary `CMake` options in QGIS 4.5 (optional modules, `ccache`, PCH, `ASAN`, `Clazy`, `Tracy`).
- Distinguish the dependency management workflows (**system libraries**, **vcpkg SDK vs. local vcpkg**, **OSGeo4W / MingW64**, **Nix**).
- Explain how QGIS runs directly from the build directory via `output/bin/qgisbuildpath.txt` without requiring installation.
- Understand the structure of the **1,185-file test suite** (464 C++ `QtTest` + 721 Python `unittest`), visual regression testing (`QgsRenderChecker`), `tests/code_layout/` checks, and `.pre-commit-config.yaml` hooks.

---

## 1. C4 Level 3 Architecture — Build, Quality & Test Pipeline

> **Interactive version (React + TypeScript App):** explore the CMake/vcpkg build phases and CTest/pre-commit verification pipeline in [`docs/en/diagrams/c4_l3_build_and_testing.json`](diagrams/c4_l3_build_and_testing.json).

```mermaid
C4Component
    title Build System (CMake / vcpkg), Code Quality & CTest Suite (C4 Level 3)

    Container_Boundary(deps_b, "Dependencies & Toolchain") {
        Component(vcpkg, "vcpkg (SDK_PATH or WITH_VCPKG)", "vcpkg/vcpkg.json + ports/triplets", "Reproducible Qt6, GDAL, PROJ, GEOS, PDAL on Windows/macOS/Linux")
        Component(sysdeps, "System / OSGeo4W / Nix", "apt, dnf, OSGeo4W, flake.nix", "Native OS dependencies or Docker container environments")
    }

    Container_Boundary(build_b, "Configuration & Compilation (CMake)") {
        Component(cmake, "CMakeLists.txt (C++20 / Qt6)", "CMake >= 3.22 + Ninja + ccache", "Generates qgsconfig.h, qgsversion.h, 6 Flex/Bison parsers, and modular targets")
        Component(sipgen, "SIP 6 & PyQt-builder", "python/CMakeLists.txt", "Compiles PyQGIS modules qgis._* and .pyi stubs")
        Component(out, "Build Output Dir", "build/output/bin + qgisbuildpath.txt", "Lets QGIS run directly from the build directory without install")
    }

    Container_Boundary(test_b, "Verification & Quality (CTest + Pre-commit)") {
        Component(cppt, "464 C++ Tests (QtTest)", "tests/src/* + QgsTest", "Isolated unit tests (QGSTEST_MAIN, QTemporaryDir, 96 DPI)")
        Component(pyt, "721 Python Tests (unittest)", "tests/src/python/", "PyQGIS API, Processing, Server, and Provider coverage")
        Component(rchk, "QgsRenderChecker + testdata", "tests/testdata/", "Pixel-by-pixel visual comparison for cartographic regressions")
        Component(qual, "Code Layout & Pre-commit", "tests/code_layout + .pre-commit-config.yaml", "clang-format, ruff, sip coverage, doc coverage, spellcheck, licenses")
    }

    Rel(vcpkg, cmake, "Provides VcpkgToolchain / TARGET_SYSROOT")
    Rel(sysdeps, cmake, "Provides system Find*.cmake modules")
    Rel(cmake, sipgen, "Invokes when WITH_BINDINGS=ON")
    Rel(cmake, out, "Produces libraries, executables, and plugins")
    Rel(out, cppt, "Executed by CTest")
    Rel(out, pyt, "Imports qgis.* from output/python")
    Rel(cppt, rchk, "Verifies rendered maps")
    Rel(pyt, rchk, "Verifies rendered maps")
    Rel(qual, cmake, "Checks style, SIP, and Doxygen before commit")
```

---

## 2. `CMake` Configuration & Build Paths

### 2.1 Main Dependency Management Paths (`CMakeLists.txt`, `INSTALL.md`)

| Strategy | Platforms | How it works |
|----------|-----------|--------------|
| **System libraries** | Linux (Debian/Ubuntu, Fedora) | `apt`/`dnf` packages + `Ninja` + `ccache`; fast for day-to-day Linux development |
| **`vcpkg` with prebuilt SDK (`-DSDK_PATH=...`)** | **Windows**, macOS, Linux | Uses `vcpkg.cmake` from an already compiled SDK (`vcpkg/vcpkg.json`, `ports/`, `triplets/`); avoids hours of building dependencies |
| **Local `vcpkg` (`-DWITH_VCPKG=ON`)** | Windows, macOS, Linux | Downloads and builds all dependencies locally into `build/vcpkg_installed` |
| **OSGeo4W / MingW64 / Nix** | Windows (VS 2022 or Docker cross-compile), Linux (`flake.nix`) | Official Windows packaging and reproducible Nix builds |

### 2.2 Most Useful Development `CMake` Options (`CMakeLists.txt`)

- **Core modules:** `WITH_DESKTOP`, `WITH_GUI`, `WITH_PYTHON`, `WITH_BINDINGS`, `WITH_3D`, `WITH_SERVER`, `WITH_QGIS_PROCESS`, `WITH_AUTH`, `WITH_PDAL`, `WITH_ORACLE`, `WITH_SFCGAL`.
- **Compilation speed:**
  - `USE_CCACHE=ON` (auto-detects `ccache`; disables PCH on MSVC to avoid known conflicts)
  - `USE_PRECOMPILED_HEADERS=ON` (precompiles `qgis.h` across all primary targets)
  - `ENABLE_LOCAL_BUILD_SHORTCUTS=ON` (skips steps meant only for releases)
  - `ENABLE_UNITY_BUILDS=ON` (experimental, merges multiple `.cpp` files per translation unit)
- **Quality & profiling:**
  - `ENABLE_TESTS=ON` (enables `CTest` and `tests/`)
  - `WITH_ASAN=ON` (AddressSanitizer for memory bugs)
  - `WITH_CLAZY=ON` (Qt/C++ static analysis)
  - `WITH_TRACY=ON` (Tracy Profiler integration)
  - `DISABLE_DEPRECATED=ON` (checks for zero deprecated APIs heading toward QGIS 5)

### 2.3 Running from the Build Directory (`qgisbuildpath.txt`)

In `CMakeLists.txt:1150-1160`, CMake automatically writes `output/bin/qgisbuildpath.txt` containing the source and output directory paths (and on Windows with `vcpkg` generates `qgis.env`). On startup, `QgsApplication::init()` detects this file, sets `mRunningFromBuildDir = true`, and points plugins, resources, data, and Python modules (`staged-plugins`) directly at the build directory — making the *edit → compile → run* loop fast without `make install`.

---

## 3. The Test Suite (`tests/` & `CTest`)

QGIS 4.5 ships one of the largest automated test suites in the FOSS GIS ecosystem (**1,185 test files** in `tests/src/`):

| Suite (`tests/src/<mod>`) | C++ test files (`test*.cpp`) | Python test files (`test_*.py`) |
|---------------------------|-----------------------------:|--------------------------------:|
| `python` | 0 | **721** |
| `core` | **247** | 0 |
| `gui` | **74** | 0 |
| `app` | **66** | 0 |
| `3d` | **24** | 0 |
| `analysis` | **23** | 0 |
| `providers` | **17** | 0 |
| `server` | **8** | 0 |
| `geometry_checker`, `auth`, `native`, `quickgui` | **5** | 0 |
| **Total** | **464** | **721** |

### 3.1 How C++ Tests Work (`src/test/qgstest.h`)

- **`QGSTEST_MAIN(TestObject)`** (`src/test/qgstest.h:59-72`):
  - Creates a `QTemporaryDir` and sets `QGIS_CUSTOM_CONFIG_PATH` so the test is **100% isolated** from the user's profile.
  - Instantiates `QgsApplication app(argc, argv, false)` (headless) and sets `Qt::AA_Use96Dpi` so font and symbol rendering stay deterministic on HiDPI monitors!
- **Geospatial comparison macros:** `QGSCOMPARENEAR`, `QGSCOMPARENEARPOINT`, `QGSCOMPARENEARRECTANGLE`, `QGSCOMPARENEARVECTOR3D`.
- **Visual regression testing (`QgsRenderChecker` / `QgsMultiRenderChecker`):** renders a map or layout and compares the resulting image pixel-by-pixel against reference images in `tests/testdata/` (with tolerance thresholds for antialiasing differences across Qt/FreeType versions).

### 3.2 Structural Checks (`tests/code_layout/`) & `.pre-commit-config.yaml`

Beyond functional tests, QGIS enforces strict automated quality gates:
- **`tests/code_layout/`:** verifies SIP binding coverage (`test_qgssipcoverage.py`), Doxygen doc coverage (`test_qgsdoccoverage.py`), license headers (`test_licenses.sh`), proper Qt imports (`test_qt_imports.sh`), and `QVariant` anti-patterns (`test_qvariant_no_brace_init.sh`).
- **`.pre-commit-config.yaml`:** runs in order `banned_keywords`, `class_names`, `spell_check`, `doxygen_test`, `code_fixup`, `shellcheck`, **`clang-format`** (C++), **`ruff-check` + `ruff-format`** (Python), and **finally `prepare_sip`** so `.sip` files always stay synchronized with C++ headers.

---

## Key Takeaways

- QGIS 4.5 uses **CMake (>= 3.22)** and **C++20** with native support for **`vcpkg`** (`SDK_PATH` or `WITH_VCPKG`), `ccache`, PCH, `ASAN`, `Clazy`, and `Tracy`.
- `output/bin/qgisbuildpath.txt` lets QGIS and its tests run directly from the build directory without installation.
- The suite spans **464 C++ tests (`QtTest`)** and **721 Python tests (`unittest`)**, plus benchmarks (`tests/bench/`) and `tests/code_layout/` checks.
- `QGSTEST_MAIN` isolates every test with `QTemporaryDir` + `96 DPI`, while `QgsRenderChecker` catches cartographic regressions by comparing images against `tests/testdata/`.
- Hooks in `.pre-commit-config.yaml` enforce code style (`clang-format`, `ruff`), Doxygen coverage, and SIP binding synchronization (`prepare_sip` always runs last).

---

## Review Questions

<details>
<summary>1. How does QGIS run directly from the build directory without running <code>make install</code>?</summary>
<code>CMakeLists.txt</code> writes <code>output/bin/qgisbuildpath.txt</code> containing the source tree and <code>output/</code> paths. When <code>QgsApplication::init()</code> detects that file, it enables <code>mRunningFromBuildDir</code> and resolves plugins, resources, and Python modules directly inside the build directory.
</details>

<details>
<summary>2. Why does <code>QGSTEST_MAIN</code> point <code>QGIS_CUSTOM_CONFIG_PATH</code> to a <code>QTemporaryDir</code> and force <code>Qt::AA_Use96Dpi</code>?</summary>
The temporary directory isolates the test from the user's profile and settings; forcing 96 DPI ensures text, symbols, and rendered sizes stay deterministic regardless of the host display.
</details>

<details>
<summary>3. How does QGIS verify that a change to the rendering engine does not visually break maps?</summary>
Via <code>QgsRenderChecker</code> / <code>QgsMultiRenderChecker</code>, which perform pixel-by-pixel comparisons of rendered test outputs against reference images stored in <code>tests/testdata/</code>.
</details>

<details>
<summary>4. Why must the <code>prepare_sip</code> hook in <code>.pre-commit-config.yaml</code> always run last?</summary>
Because <code>.sip</code> files are generated from C++ headers: they must be regenerated <em>after</em> <code>code_fixup</code> and <code>clang-format</code> have finished modifying header formatting.
</details>
