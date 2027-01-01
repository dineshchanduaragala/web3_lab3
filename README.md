# Experiment 03 — Merkle Tree Generator

An interactive **Web3 with Blockchain** lab application for constructing binary **Merkle Trees** using **SHA-256**, visualizing every level as an SVG diagram, comparing roots after transaction tampering, and generating/verifying compact **Merkle Inclusion Proofs**.

## Tasks Covered

- **In-Lab Task 01 & 02 — Transactions & Merkle Root:** Add between 1 and 64 transactions (or load sample transactions) and compute the Merkle root using SHA-256. Odd nodes at any level are automatically duplicated.
- **In-Lab Task 03 — Visual Merkle Tree & Calculations:** Renders an interactive SVG tree with labeled root, intermediate, leaf, and duplicated nodes, along with a leaf hash table and step-by-step parent hash calculations.
- **In-Lab Task 04 — Compare Merkle Roots:** Modify a single transaction and compare the original and modified Merkle roots to observe how tampering propagates to the root.
- **Post-Lab Task 01 — Merkle Proof Generation & Verification:** Generate the minimal sibling hash path for any transaction, verify it step-by-step against the expected root, and test tampering the transaction to watch verification fail.

## Tech Stack

- **Runtime:** Node.js (CommonJS)
- **Backend:** Express 5, Node `crypto`
- **Frontend:** Vanilla HTML, CSS, JavaScript, inline SVG

## Project Structure

```text
MerkleTree_Lab03/
├── public/
│   ├── index.html      # Lab UI layout
│   ├── script.js       # Client-side API calls, SVG renderer, and proof verifier
│   └── style.css       # Responsive dark-theme styles
├── .gitattributes      # Line-ending normalization
├── .gitignore          # Ignored files and folders
├── package.json        # Dependencies and npm scripts
├── package-lock.json   # Locked dependency versions
├── server.js           # Express server, Merkle tree logic, and REST API
└── README.md
```

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher (recommended v20+)
- npm (included with Node.js)

## Setup & Run

```bash
# Install dependencies
npm install

# Start the server
npm start

# Or start in watch mode during development
npm run dev
```

Open your browser at:

```text
http://localhost:3002
```

> **Note:** On Windows PowerShell, if execution policy blocks `npm`, use `npm.cmd install` and `npm.cmd start`.

To use a custom port, set the `PORT` environment variable before starting the server:

```bash
# Linux / macOS
PORT=4002 npm start

# Windows PowerShell
$env:PORT=4002; npm.cmd start
```

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/merkle/generate` | Body: `{ "transactions": ["tx1", "tx2", ...] }` (1–64 items) — returns leaves, all tree levels, root, count, and height. |
| `POST` | `/api/merkle/compare` | Body: `{ "transactions": [...], "index": 0, "modified": "new tx" }` — compares original and modified Merkle roots. |
| `POST` | `/api/merkle/proof` | Body: `{ "transactions": [...], "index": 0 }` — returns the Merkle inclusion proof path and verification result. |
| `POST` | `/api/merkle/verify` | Body: `{ "transaction": "tx1", "proof": [...], "root": "<64-hex>" }` — verifies a transaction against a proof and root. |

## Author

- **Dinesh Chandu**
- Course: Web3 with Blockchain — B.Tech CSE

## License

ISC
