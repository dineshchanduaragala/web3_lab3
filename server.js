
const express = require("express");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3002;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ==========================================
// SHA-256 HASH FUNCTION
// ==========================================

function sha256(data) {
    return crypto
        .createHash("sha256")
        .update(data)
        .digest("hex");
}

// ==========================================
// VALIDATE TRANSACTIONS
// ==========================================

function validateTransactions(transactions) {
    return (
        Array.isArray(transactions) &&
        transactions.length > 0 &&
        transactions.length <= 64 &&
        transactions.every(
            tx => typeof tx === "string" && tx.trim()
        )
    );
}

// ==========================================
// TASK 1, 2 & 3: GENERATE MERKLE TREE
// ==========================================

function generateMerkleTree(transactions) {

    // Hash each transaction
    const leaves = transactions.map(tx => sha256(tx));

    const levels = [leaves];

    let currentLevel = [...leaves];

    while (currentLevel.length > 1) {

        const nextLevel = [];

        for (let i = 0; i < currentLevel.length; i += 2) {

            const left = currentLevel[i];

            // Duplicate last hash for odd nodes
            const right = currentLevel[i + 1] || left;

            const parent = sha256(left + right);

            nextLevel.push(parent);
        }

        levels.push(nextLevel);

        currentLevel = nextLevel;
    }

    return {
        transactions,
        leaves,
        levels,
        root: currentLevel[0],
        transactionCount: transactions.length,
        height: levels.length - 1
    };
}

// ==========================================
// GENERATE MERKLE TREE API
// ==========================================

app.post("/api/merkle/generate", (req, res) => {

    const { transactions } = req.body || {};

    if (!validateTransactions(transactions)) {
        return res.status(400).json({
            error: "Enter between 1 and 64 valid transactions."
        });
    }

    res.json(generateMerkleTree(transactions));
});

// ==========================================
// TASK 4: COMPARE MERKLE ROOTS
// ==========================================

app.post("/api/merkle/compare", (req, res) => {

    const { transactions, index, modified } = req.body || {};

    if (!validateTransactions(transactions)) {
        return res.status(400).json({
            error: "Invalid transactions."
        });
    }

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= transactions.length
    ) {
        return res.status(400).json({
            error: "Select a valid transaction."
        });
    }

    if (typeof modified !== "string" || !modified.trim()) {
        return res.status(400).json({
            error: "Enter modified transaction data."
        });
    }

    const originalTree = generateMerkleTree(transactions);

    const modifiedTransactions = [...transactions];

    modifiedTransactions[index] = modified;

    const modifiedTree = generateMerkleTree(
        modifiedTransactions
    );

    res.json({
        originalTransaction: transactions[index],
        modifiedTransaction: modified,
        originalRoot: originalTree.root,
        modifiedRoot: modifiedTree.root,
        changed: originalTree.root !== modifiedTree.root,
        originalTree,
        modifiedTree
    });
});

// ==========================================
// POST-LAB: GENERATE MERKLE PROOF
// ==========================================

function generateMerkleProof(levels, index) {

    const proof = [];

    let currentIndex = index;

    for (let level = 0; level < levels.length - 1; level++) {

        const nodes = levels[level];

        const isRight = currentIndex % 2 === 1;

        const siblingIndex = isRight
            ? currentIndex - 1
            : currentIndex + 1;

        const siblingHash =
            nodes[siblingIndex] || nodes[currentIndex];

        proof.push({
            position: isRight ? "left" : "right",
            hash: siblingHash
        });

        currentIndex = Math.floor(currentIndex / 2);
    }

    return proof;
}

// ==========================================
// VERIFY MERKLE PROOF
// ==========================================

function verifyMerkleProof(transaction, proof, root) {

    let hash = sha256(transaction);

    const steps = [{
        step: "Transaction leaf",
        hash
    }];

    for (const sibling of proof) {

        hash = sibling.position === "left"
            ? sha256(sibling.hash + hash)
            : sha256(hash + sibling.hash);

        steps.push({
            step: `Combine with ${sibling.position} sibling`,
            hash
        });
    }

    return {
        valid: hash === root,
        calculatedRoot: hash,
        expectedRoot: root,
        steps
    };
}

// ==========================================
// GENERATE PROOF API
// ==========================================

app.post("/api/merkle/proof", (req, res) => {

    const { transactions, index } = req.body || {};

    if (!validateTransactions(transactions)) {
        return res.status(400).json({
            error: "Invalid transactions."
        });
    }

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= transactions.length
    ) {
        return res.status(400).json({
            error: "Invalid transaction index."
        });
    }

    const tree = generateMerkleTree(transactions);

    const proof = generateMerkleProof(tree.levels, index);

    const verification = verifyMerkleProof(
        transactions[index],
        proof,
        tree.root
    );

    res.json({
        transaction: transactions[index],
        index,
        leaf: tree.leaves[index],
        root: tree.root,
        proof,
        proofLength: proof.length,
        verification
    });
});

// ==========================================
// VERIFY PROOF API
// ==========================================

app.post("/api/merkle/verify", (req, res) => {

    const { transaction, proof, root } = req.body || {};

    const hashPattern = /^[a-f0-9]{64}$/;

    if (
        typeof transaction !== "string" ||
        !Array.isArray(proof) ||
        proof.length > 6 ||
        typeof root !== "string" ||
        !hashPattern.test(root)
    ) {
        return res.status(400).json({
            error: "Invalid verification data."
        });
    }

    for (const item of proof) {
        if (
            !item ||
            !["left", "right"].includes(item.position) ||
            typeof item.hash !== "string" ||
            !hashPattern.test(item.hash)
        ) {
            return res.status(400).json({
                error: "Invalid proof node."
            });
        }
    }

    res.json(
        verifyMerkleProof(transaction, proof, root)
    );
});

// ==========================================
// UNKNOWN API ROUTE
// ==========================================

app.use("/api", (req, res) => {
    res.status(404).json({
        error: "API endpoint not found."
    });
});

// ==========================================
// ERROR HANDLING
// ==========================================

app.use((err, req, res, next) => {

    if (err.status === 400 || err.status === 413) {
        return res.status(err.status).json({
            error: "Invalid or oversized request."
        });
    }

    console.error(err);

    res.status(500).json({
        error: "Internal server error."
    });
});

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, "127.0.0.1", () => {
    console.log("--------------------------------");
    console.log("Experiment 03: Merkle Tree");
    console.log(`http://localhost:${PORT}`);
    console.log("--------------------------------");
});
