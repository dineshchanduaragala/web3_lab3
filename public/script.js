
const $ = id => document.getElementById(id);

let currentTree = null;
let currentProof = null;
let toastTimer;

// ==========================================
// API UTILITIES
// ==========================================

async function postJSON(url, body) {

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || "Request failed.");
    }

    return result;
}

// ==========================================
// NOTIFICATION
// ==========================================

function notify(message, error = false) {

    const toast = $("toast");

    toast.textContent = message;

    toast.className = error
        ? "toast show error"
        : "toast show";

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.className = "toast";
    }, 3500);
}

function showStatus(id, message, valid) {

    const element = $(id);

    element.textContent = message;

    element.className = valid
        ? "status valid"
        : "status invalid";
}

// ==========================================
// TRANSACTION MANAGEMENT
// ==========================================

function invalidateResults() {

    currentTree = null;
    currentProof = null;

    $("transactionCount").textContent = "0";
    $("treeHeight").textContent = "0";

    $("merkleRoot").textContent =
        "Generate a Merkle tree first.";

    [
        "treeVisualization",
        "leafTable",
        "parentCalculations",
        "modifyIndex",
        "proofIndex",
        "proofTable",
        "verificationSteps"
    ].forEach(id => $(id).replaceChildren());

    [
        "treeStatus",
        "compareStatus",
        "proofStatus"
    ].forEach(id => $(id).textContent = "");

    [
        "oldRoot",
        "newRoot",
        "proofLeaf",
        "proofRoot",
        "calculatedRoot"
    ].forEach(id => $(id).textContent = "—");

    $("verifyTransaction").value = "";
}

function updateTransactionLabels() {

    document.querySelectorAll(".transaction-row")
        .forEach((row, index) => {
            row.querySelector("label").textContent =
                `Transaction ${index + 1}`;
        });
}

function addTransaction(value = "") {

    const container = $("transactionList");

    if (container.children.length >= 64) {
        notify("Maximum 64 transactions allowed.", true);
        return;
    }

    const row = document.createElement("div");

    row.className = "transaction-row";

    const label = document.createElement("label");

    const input = document.createElement("input");

    input.type = "text";
    input.className = "transaction-input";
    input.placeholder = "Enter transaction data";
    input.value = value;

    input.addEventListener("input", invalidateResults);

    const button = document.createElement("button");

    button.className = "danger";
    button.textContent = "Remove";

    button.onclick = () => {
        row.remove();
        updateTransactionLabels();
        invalidateResults();
    };

    const fields = document.createElement("div");

    fields.className = "transaction-fields";

    fields.append(input, button);

    row.append(label, fields);

    container.appendChild(row);

    updateTransactionLabels();

    invalidateResults();
}

function clearTransactions() {

    $("transactionList").replaceChildren();

    invalidateResults();

    addTransaction();
}

function loadSamples() {

    $("transactionList").replaceChildren();

    const samples = [
        "Alice sends Rs. 1000 to Bob",
        "Bob sends Rs. 500 to Charlie",
        "Charlie sends Rs. 250 to David",
        "David sends Rs. 100 to Eve"
    ];

    samples.forEach(tx => addTransaction(tx));
}

function getTransactions() {

    return Array.from(
        document.querySelectorAll(".transaction-input")
    ).map(input => input.value.trim());
}

// ==========================================
// GENERATE MERKLE TREE
// ==========================================

async function generateTree() {

    try {

        const transactions = getTransactions();

        if (!transactions.length ||
            transactions.some(tx => !tx)) {
            throw new Error(
                "Enter all transaction values."
            );
        }

        const result = await postJSON(
            "/api/merkle/generate",
            { transactions }
        );

        invalidateResults();

        currentTree = result;

        $("transactionCount").textContent =
            result.transactionCount;

        $("treeHeight").textContent = result.height;

        $("merkleRoot").textContent = result.root;

        renderTree(result);

        renderLeafTable(result);

        renderParentCalculations(result);

        updateSelectors(result.transactions);

        showStatus(
            "treeStatus",
            "Merkle tree generated successfully.",
            true
        );

        notify("Merkle tree generated.");

    } catch (error) {
        notify(error.message, true);
    }
}

// ==========================================
// VISUAL MERKLE TREE
// ==========================================

function renderTree(tree) {

    const container = $("treeVisualization");

    container.replaceChildren();

    const namespace = "http://www.w3.org/2000/svg";

    const nodeWidth = 150;
    const nodeHeight = 65;
    const gap = 24;
    const levelGap = 120;

    const leafCount = tree.leaves.length;

    const width = Math.max(
        700,
        leafCount * (nodeWidth + gap)
    );

    const height = tree.levels.length * levelGap;

    const svg = document.createElementNS(
        namespace, "svg"
    );

    svg.setAttribute("width", width);
    svg.setAttribute("height", height);

    svg.setAttribute(
        "viewBox",
        `0 0 ${width} ${height}`
    );

    const positions = [];

    // Position leaf nodes and parent nodes
    tree.levels.forEach((level, levelIndex) => {

        positions[levelIndex] = level.map((hash, i) => {

            let x;

            if (levelIndex === 0) {

                x = (i + 0.5) * width / leafCount;

            } else {

                const children = positions[levelIndex - 1];

                const left = children[i * 2];

                const right = children[i * 2 + 1] || left;

                x = (left.x + right.x) / 2;
            }

            return {
                x,
                y: (tree.levels.length - 1 - levelIndex)
                    * levelGap + 20
            };
        });
    });

    // Draw parent-child links
    for (let level = 1; level < positions.length; level++) {

        positions[level].forEach((parent, i) => {

            const children = positions[level - 1];

            const left = children[i * 2];

            const right = children[i * 2 + 1];

            [left, right].filter(Boolean).forEach(child => {

                const line = document.createElementNS(
                    namespace, "line"
                );

                line.setAttribute("x1", parent.x);
                line.setAttribute("y1", parent.y + nodeHeight);
                line.setAttribute("x2", child.x);
                line.setAttribute("y2", child.y);
                line.setAttribute("stroke", "#64748b");
                line.setAttribute("stroke-width", "2");

                svg.appendChild(line);
            });

            if (!right) {

                const text = document.createElementNS(
                    namespace, "text"
                );

                text.setAttribute("x", left.x + 8);
                text.setAttribute("y", left.y - 12);
                text.setAttribute("fill", "#fbbf24");
                text.setAttribute("font-size", "11");

                text.textContent = "Duplicated";

                svg.appendChild(text);
            }
        });
    }

    // Draw hash nodes
    tree.levels.forEach((level, levelIndex) => {

        level.forEach((hash, i) => {

            const position = positions[levelIndex][i];

            const isRoot =
                levelIndex === tree.levels.length - 1;

            const isLeaf = levelIndex === 0;

            const color = isRoot
                ? "#38bdf8"
                : isLeaf ? "#22c55e" : "#a78bfa";

            const group = document.createElementNS(
                namespace, "g"
            );

            const rect = document.createElementNS(
                namespace, "rect"
            );

            rect.setAttribute(
                "x", position.x - nodeWidth / 2
            );

            rect.setAttribute("y", position.y);
            rect.setAttribute("width", nodeWidth);
            rect.setAttribute("height", nodeHeight);
            rect.setAttribute("rx", "8");
            rect.setAttribute("fill", "#1e293b");
            rect.setAttribute("stroke", color);
            rect.setAttribute("stroke-width", "2");

            const label = document.createElementNS(
                namespace, "text"
            );

            label.setAttribute("x", position.x);
            label.setAttribute("y", position.y + 23);
            label.setAttribute("text-anchor", "middle");
            label.setAttribute("fill", color);
            label.setAttribute("font-size", "13");

            label.textContent = isRoot
                ? "MERKLE ROOT"
                : isLeaf
                    ? `LEAF ${i + 1}`
                    : `LEVEL ${levelIndex} - ${i + 1}`;

            const hashText = document.createElementNS(
                namespace, "text"
            );

            hashText.setAttribute("x", position.x);
            hashText.setAttribute("y", position.y + 45);
            hashText.setAttribute("text-anchor", "middle");
            hashText.setAttribute("fill", "#e2e8f0");
            hashText.setAttribute("font-size", "11");

            hashText.textContent =
                hash.slice(0, 12) + "...";

            const title = document.createElementNS(
                namespace, "title"
            );

            title.textContent = hash;

            group.append(rect, label, hashText, title);

            svg.appendChild(group);
        });
    });

    container.appendChild(svg);
}

// ==========================================
// LEAF HASH TABLE
// ==========================================

function appendTableRow(table, values) {

    const row = document.createElement("tr");

    values.forEach(value => {

        const cell = document.createElement("td");

        cell.textContent = value;

        row.appendChild(cell);
    });

    table.appendChild(row);
}

function renderLeafTable(tree) {

    const table = $("leafTable");

    table.replaceChildren();

    tree.transactions.forEach((tx, index) => {

        appendTableRow(table, [
            index + 1,
            tx,
            tree.leaves[index]
        ]);
    });
}

// ==========================================
// PARENT HASH CALCULATIONS
// ==========================================

function createHashField(label, value) {

    const wrapper = document.createElement("div");

    const heading = document.createElement("label");

    heading.textContent = label;

    const hash = document.createElement("div");

    hash.className = "hash-value";

    hash.textContent = value;

    wrapper.append(heading, hash);

    return wrapper;
}

function renderParentCalculations(tree) {

    const container = $("parentCalculations");

    container.replaceChildren();

    for (let level = 0; level < tree.levels.length - 1; level++) {

        const nodes = tree.levels[level];

        for (let i = 0; i < nodes.length; i += 2) {

            const left = nodes[i];

            const right = nodes[i + 1] || left;

            const parent =
                tree.levels[level + 1][Math.floor(i / 2)];

            const card = document.createElement("div");

            card.className = "output";

            const title = document.createElement("h3");

            title.textContent =
                `Level ${level + 1} — Parent ${Math.floor(i / 2) + 1}`;

            card.append(
                title,
                createHashField("Left Child", left),
                createHashField("Right Child", right),
                createHashField("Parent Hash", parent)
            );

            if (!nodes[i + 1]) {

                const note = document.createElement("p");

                note.className = "metadata";

                note.textContent =
                    "Odd node: last hash duplicated.";

                card.appendChild(note);
            }

            container.appendChild(card);
        }
    }
}

// ==========================================
// TRANSACTION SELECTORS
// ==========================================

function updateSelectors(transactions) {

    ["modifyIndex", "proofIndex"].forEach(id => {

        const select = $(id);

        select.replaceChildren();

        transactions.forEach((tx, index) => {

            const option = document.createElement("option");

            option.value = index;

            option.textContent =
                `TX ${index + 1}: ${tx}`;

            select.appendChild(option);
        });
    });
}

// ==========================================
// TASK 4: ROOT COMPARISON
// ==========================================

async function compareRoots() {

    try {

        if (!currentTree) {
            throw new Error("Generate a Merkle tree first.");
        }

        const index = Number($("modifyIndex").value);

        const modified = $("modifiedTransaction").value.trim();

        const result = await postJSON(
            "/api/merkle/compare",
            {
                transactions: currentTree.transactions,
                index,
                modified
            }
        );

        $("oldRoot").textContent = result.originalRoot;

        $("newRoot").textContent = result.modifiedRoot;

        showStatus(
            "compareStatus",
            result.changed
                ? "Roots differ. Transaction modification detected."
                : "Roots are identical.",
            result.changed
        );

    } catch (error) {
        notify(error.message, true);
    }
}

// ==========================================
// POST-LAB: GENERATE MERKLE PROOF
// ==========================================

async function generateProof() {

    try {

        if (!currentTree) {
            throw new Error("Generate a Merkle tree first.");
        }

        const index = Number($("proofIndex").value);

        const result = await postJSON(
            "/api/merkle/proof",
            {
                transactions: currentTree.transactions,
                index
            }
        );

        currentProof = result;

        $("proofLeaf").textContent = result.leaf;

        $("proofRoot").textContent = result.root;

        $("verifyTransaction").value = result.transaction;

        $("proofTable").replaceChildren();

        result.proof.forEach((item, index) => {

            appendTableRow($("proofTable"), [
                index + 1,
                item.position.toUpperCase(),
                item.hash
            ]);
        });

        displayVerification(result.verification);

        notify(
            `Merkle proof generated: ${result.proofLength} sibling hashes.`
        );

    } catch (error) {
        notify(error.message, true);
    }
}

// ==========================================
// VERIFY MERKLE PROOF
// ==========================================

async function verifyProof() {

    try {

        if (!currentProof) {
            throw new Error("Generate a Merkle proof first.");
        }

        const result = await postJSON(
            "/api/merkle/verify",
            {
                transaction: $("verifyTransaction").value,
                proof: currentProof.proof,
                root: currentProof.root
            }
        );

        displayVerification(result);

    } catch (error) {
        notify(error.message, true);
    }
}

function displayVerification(result) {

    $("calculatedRoot").textContent =
        result.calculatedRoot;

    showStatus(
        "proofStatus",
        result.valid
            ? "VALID PROOF: Transaction verified successfully."
            : "INVALID PROOF: Transaction verification failed.",
        result.valid
    );

    const container = $("verificationSteps");

    container.replaceChildren();

    result.steps.forEach((step, index) => {

        container.appendChild(
            createHashField(
                `Step ${index + 1}: ${step.step}`,
                step.hash
            )
        );
    });
}

function tamperTransaction() {

    if (!currentProof) {
        notify("Generate a proof first.", true);
        return;
    }

    $("verifyTransaction").value =
        currentProof.transaction + " (Modified)";

    verifyProof();
}

// ==========================================
// COPY ROOT
// ==========================================

async function copyRoot() {

    if (!currentTree) {
        notify("Generate a Merkle tree first.", true);
        return;
    }

    try {

        await navigator.clipboard.writeText(
            currentTree.root
        );

        notify("Merkle root copied.");

    } catch {
        notify("Unable to copy root.", true);
    }
}

// ==========================================
// INITIALIZATION
// ==========================================

document.addEventListener("DOMContentLoaded", loadSamples);
