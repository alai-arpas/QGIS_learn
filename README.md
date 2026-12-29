# QGIS Learn — Studio e Documentazione del Progetto QGIS

Spazio personale di studio per comprendere in profondità l'architettura, i moduli C++/Python e i meccanismi interni di **QGIS**, costruendo documentazione progressiva (e in seguito un'applicazione di esplorazione/apprendimento).

> **Nota sulla policy QGIS (QEP-408 / `AGENTS.md`)**
> Il repository QGIS (`../QGIS`) viene consultato **esclusivamente in sola lettura** a scopo didattico. Nessun file viene modificato in `../QGIS` e nessun codice o testo prodotto qui è destinato a contributi, PR, issue o review verso il progetto QGIS.

---

## Snapshot analizzato

- **Repository di riferimento:** `C:\Users\alai\__github_originali\QGIS` (sola lettura)
- **Versione:** QGIS **4.5.0 Master** (C++20, Qt 6 / PyQt6)
- **Branch / Commit di riferimento:** `master` @ `5efa25dd9fc`

---

## Indice della documentazione

| # | Documento | Stato | Argomento |
|---|-----------|-------|-----------|
| 01 | [Panoramica del repository e architettura generale](docs/01_panoramica_repository.md) | Completato | Struttura cartelle, stack tecnico, dipendenze, dimensioni dei moduli, mappa a strati di librerie ed eseguibili |
| 02 | *(Prossimo passo da scegliere)* | Pianificato | Approfondimento su un sottosistema a scelta (es. `src/core`, ciclo di vita e avvio, rendering 2D, provider dati, bindings PyQGIS/SIP, Processing, Build CMake) |

---

## Percorso di studio suggerito (passo passo)

1. **Passo 1 — Mappa del repository e architettura ad alto livello** (`docs/01_panoramica_repository.md`) ✅
2. **Passo 2 — Ciclo di vita e fondamenti di `qgis_core`**: `QgsApplication`, il pattern dei Registry, `QgsProject`, `QgsMapLayer` e gestione dei CRS.
3. **Passo 3 — Data Providers e accesso ai dati**: differenza tra provider built-in (`src/core/providers`) e provider plugin (`src/providers`), `QgsDataProvider`, `QgsFeatureIterator`, geometrie (`QgsGeometry`).
4. **Passo 4 — Motore di rendering 2D e UI (`qgis_gui` / `qgis_app`)**: `QgsMapCanvas`, `QgsMapSettings`, `QgsMapRendererJob`, simbologia, etichettatura (`PAL`) e `QgisApp`.
5. **Passo 5 — Bindings Python (SIP / PyQt6) e ecosistema plugin**: come C++ espone le API a PyQGIS (`python/PyQt6/*.sip`) e come `src/python` avvia l'interprete Python dentro QGIS.
6. **Passo 6 — Analisi, Processing e CLI (`qgis_analysis`, `qgis_process`)**: algoritmi nativi C++, provider Python e esecuzione headless.
7. **Passo 7 — QGIS 3D e QGIS Server**: architettura Qt3D (`src/3d`) e servizi OGC FastCGI (`src/server`).
8. **Passo 8 — Build system (CMake / vcpkg) e suite di test (`tests/`)**: come QGIS si compila, si configura e si testa.
