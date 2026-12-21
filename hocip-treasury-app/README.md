<div align="center">
  <img src="public/logo.png" alt="HOCIP Treasury App Logo" width="120" />

  # HOCIP Treasury Application

  *A digital treasury management system developed for the AFM Dzingidzingi Church of SA.*

  [![React](https://img.shields.io/badge/React-19-blue?style=flat&logo=react)](https://react.dev/)
  [![Tauri](https://img.shields.io/badge/Tauri-2.0-yellow?style=flat&logo=tauri)](https://tauri.app/)
  [![Vite](https://img.shields.io/badge/Vite-7-purple?style=flat&logo=vite)](https://vitejs.dev/)
  [![License: Private](https://img.shields.io/badge/License-Private-red.svg)](#)
</div>

---

## Project Overview

The HOCIP Treasury Application is designed to modernize and streamline financial record-keeping. By transitioning from manual, paper-based ledgers to a structured digital system, this application significantly reduces calculation errors during month-end and year-end balancing while ensuring consistent and auditable reporting.

## Download (Windows)

1. Open the [**Latest build** release](https://github.com/ororisengpaadi/hocip-treasury-app/releases/tag/latest-build) (or the newest versioned release on the [Releases page](https://github.com/ororisengpaadi/hocip-treasury-app/releases)).
2. Download **`HOCIP-Treasury-Setup.exe`** and run it. No administrator rights are needed.
3. If Windows shows *"Windows protected your PC"*, click **More info**, then **Run anyway**. The installer is not code-signed yet.

Every push to `main` rebuilds the Latest build automatically. Updating keeps existing data: it lives in the user's AppData folder, not in the install folder.

## Core Features

*   **Comprehensive Dashboard:** Provides a high-level overview of year-to-date income, expenses, and current balances through data visualization.
*   **Income Management:** One row per contributor, with an amount per income category (tithes, offerings, pledges, building fund, bank interest, or any category the treasurer adds). Totals are calculated automatically, receipt numbers are suggested, and duplicate entries are flagged.
*   **Expense Tracking:** Category and approver dropdowns (with "+ Add new" in place), bank charges, and a live **funds available** check that warns before overspending.
*   **Settings:** Manage income categories, expense categories and approvers (rename, reorder, hide, delete unused), and set the opening balance carried over from the previous year.
*   **Automated Reporting:** Instantly generates monthly and annual financial reports aligned with the organizational financial year (October to September).
*   **Data Export:** Excel (.xlsx) workbook for auditors, and PDF reports with charts: an annual report (KPIs, income vs expenses, running balance, income mix, top expenses, monthly breakdown, all transactions) and a one-month report.
*   **Secure Storage:** Utilizes local persistent storage to ensure treasury data remains secure on the host device.

## Technical Stack

*   **Frontend Framework:** React 19 powered by Vite
*   **Desktop Application Shell:** Tauri 2
*   **Data Visualization:** Recharts
*   **Icons:** Lucide React
*   **Utility Libraries:** Day.js (Dates), UUID (Identifiers), SheetJS/xlsx (Excel Export), jsPDF + jspdf-autotable (PDF Reports)

## Getting Started

### Prerequisites

Ensure the following dependencies are installed on your system before proceeding:
*   [Node.js](https://nodejs.org/) (v18 or newer)
*   [Rust Toolchain](https://www.rust-lang.org/tools/install)
*   Platform-specific Tauri prerequisites (e.g., Xcode Command Line Tools for macOS, Visual Studio C++ Build Tools for Windows).

### Installation

Clone the repository and install the Node.js dependencies:

```bash
npm install
```

### Development

To run the application in a standard web browser for UI development:

```bash
npm run dev
```

To run the application within the Tauri desktop shell:

```bash
npm run tauri dev
```

### Build and Deployment

To compile the frontend and build the standalone desktop application binaries (.msi, .dmg, .app):

```bash
npm run tauri build
```

**CI/CD:** GitHub Actions builds the Windows installers on every push and pull request. Pushes to `main` update the **Latest build** release; pushing a version tag (e.g. `v1.0.0`) publishes a permanent versioned release with that version number:

```bash
git tag v1.0.0 && git push origin v1.0.0
```

## Future Roadmap

*   Implementation of strict role-based access and approval controls.
*   Development of an immutable audit trail to track record modifications and deletions.
*   Support for historical multi-year data switching.
*   Automated backup and secure restore workflows.
*   Counter / verifier sign-off for each service's collection.

---

<div align="center">
  <i>Internal project for HOCIP treasury digitization.</i>
</div>
