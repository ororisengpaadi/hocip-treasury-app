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

## Core Features

*   **Comprehensive Dashboard:** Provides a high-level overview of year-to-date income, expenses, and current balances through data visualization.
*   **Income Management:** Structured logging for tithes, offerings, pledges, and bank interest with automated total calculations.
*   **Expense Tracking:** Detailed capture of expenditures, including bank charges and approver information.
*   **Automated Reporting:** Instantly generates monthly and annual financial reports aligned with the organizational financial year (October to September).
*   **Data Export:** One-click Excel (.xlsx) export functionality to support financial audits and secure data sharing.
*   **Secure Storage:** Utilizes local persistent storage to ensure treasury data remains secure on the host device.

## Technical Stack

*   **Frontend Framework:** React 19 powered by Vite
*   **Desktop Application Shell:** Tauri 2
*   **Data Visualization:** Recharts
*   **Icons:** Lucide React
*   **Utility Libraries:** Day.js (Dates), UUID (Identifiers), SheetJS/xlsx (Excel Export)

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

**Note:** This repository is configured with a fully automated CI/CD pipeline via GitHub Actions. Pushing a version tag (e.g., `v1.0.0`) will automatically build the application for macOS and Windows and publish the installers to GitHub Releases.

## Future Roadmap

*   Implementation of strict role-based access and approval controls.
*   Development of an immutable audit trail to track record modifications and deletions.
*   Support for historical multi-year data switching.
*   Automated backup and secure restore workflows.

---

<div align="center">
  <i>Internal project for HOCIP treasury digitization.</i>
</div>
