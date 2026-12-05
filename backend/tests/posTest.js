const assert = require("node:assert/strict");
const readline = require("node:readline/promises");
const { randomUUID } = require("node:crypto");

const BASE = "http://localhost:5000/api";
let token;

async function request(path, method = "GET", body, expected = 200) {
    const response = await fetch(BASE + path, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: body ? JSON.stringify(body) : undefined
    });

    const data = await response.json();

    assert.equal(
        response.status,
        expected,
        `${path}: ${data.message || response.status}`
    );

    return data;
}

async function run() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const password = await rl.question("Enter admin password: ");
    rl.close();

    const login = await request("/auth/login", "POST", {
        email: "admin@stockflow.test",
        password
    });

    token = login.token;
    assert.ok(token);
    console.log("PASS: Admin login");

    const product = await request("/products", "POST", {
        name: "POS Test Silk Saree",
        sku: "POS-" + randomUUID(),
        pricePaise: 250000,
        costPaise: 150000,
        stock: 20,
        lowStockThreshold: 5
    }, 201);

    console.log("PASS: Test product created");

    const checkout = {
        checkoutKey: randomUUID(),
        items: [
            { productId: product._id, quantity: 3 }
        ],
        paymentMethod: "cash",
        discountPaise: 0,
        taxBps: 0
    };

    const sale = await request(
        "/sales/checkout", "POST", checkout, 201
    );

    assert.equal(sale.totalPaise, 750000);
    assert.ok(sale.invoiceNo);
    console.log("PASS: Checkout and invoice calculation");

    async function getStock() {
        const saved = await request(
            "/products/barcode/" +
            encodeURIComponent(product.barcode)
        );
        return saved.stock;
    }

    assert.equal(await getStock(), 17);
    console.log("PASS: Automatic stock deduction");

    const invoice = await request("/sales/" + sale._id);
    assert.equal(invoice.invoiceNo, sale.invoiceNo);
    console.log("PASS: Persistent sales record");

    const repeated = await request(
        "/sales/checkout", "POST", checkout, 200
    );

    assert.equal(repeated._id, sale._id);
    assert.equal(await getStock(), 17);
    console.log("PASS: Duplicate checkout prevented");

    await request("/sales/checkout", "POST", {
        ...checkout,
        checkoutKey: randomUUID(),
        items: [
            { productId: product._id, quantity: 100 }
        ]
    }, 409);

    assert.equal(await getStock(), 17);
    console.log("PASS: Insufficient stock rejected");

    const movements = await request(
        "/products/" + product._id + "/movements"
    );

    assert.ok(movements.some(m =>
        m.type === "sale" &&
        m.quantityDelta === -3 &&
        String(m.saleId) === sale._id
    ));

    console.log("PASS: Sale recorded in stock history");

    const competingCheckout = () =>
        fetch(BASE + "/sales/checkout", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                ...checkout,
                checkoutKey: randomUUID(),
                items: [
                    { productId: product._id, quantity: 10 }
                ]
            })
        });

    const responses = await Promise.all([
        competingCheckout(),
        competingCheckout()
    ]);

    const statuses = responses.map(r => r.status)
        .sort((a, b) => a - b);

    assert.deepEqual(statuses, [201, 409]);
    assert.equal(await getStock(), 7);

    console.log("PASS: Concurrent checkout without overselling");
    console.log("\nALL POS TESTS PASSED");
}

run().catch(error => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
});
