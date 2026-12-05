const assert = require("node:assert/strict");
const readline = require("node:readline/promises");

const BASE = "http://localhost:5000/api";
let token;

async function request(path, method = "GET", body) {
    const response = await fetch(BASE + path, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: body ? JSON.stringify(body) : undefined
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(`${response.status}: ${data.message}`);
    }

    return data;
}

async function run() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const password = await rl.question("Enter StockFlow admin password: ");
    rl.close();

    const login = await request("/auth/login", "POST", {
        email: "admin@stockflow.test",
        password
    });

    token = login.token;
    assert.ok(token);
    console.log("PASS: Admin login");

    const product = await request("/products", "POST", {
        name: "Demo Banarasi Silk Saree",
        sku: "TEST-" + Date.now(),
        pricePaise: 250000,
        costPaise: 150000,
        stock: 20,
        lowStockThreshold: 5
    });

    assert.equal(product.stock, 20);
    console.log("PASS: Product created");
    console.log("Generated barcode:", product.barcode);

    const found = await request(
        "/products/barcode/" + encodeURIComponent(product.barcode)
    );

    assert.equal(found._id, product._id);
    console.log("PASS: Barcode lookup");

    const updated = await request(
        "/products/" + product._id + "/stock",
        "POST",
        {
            quantityDelta: 10,
            reason: "Test stock delivery"
        }
    );

    assert.equal(updated.stock, 30);
    console.log("PASS: Stock adjustment");

    const movements = await request(
        "/products/" + product._id + "/movements"
    );

    assert.ok(movements.some(m => m.quantityDelta === 10));
    assert.ok(movements.some(m => m.quantityDelta === 20));
    console.log("PASS: Stock movement history");

    const saved = await request(
        "/products/barcode/" + encodeURIComponent(product.barcode)
    );

    assert.equal(saved.stock, 30);
    console.log("PASS: Updated inventory retrieved");

    console.log("\nALL INVENTORY TESTS PASSED");
}

run().catch(error => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
});

