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

    const admin = await request("/auth/login", "POST", {
        email: "admin@stockflow.test",
        password
    });

    token = admin.token;
    const adminToken = token;
    assert.ok(token);
    console.log("PASS: Admin login");

    const supplier = await request("/suppliers", "POST", {
        name: "Demo Textile Supplier",
        company: "Demo Silk Traders",
        phone: "0000000000"
    }, 201);

    assert.ok(supplier._id);
    console.log("PASS: Supplier creation");

    const suppliers = await request("/suppliers");
    assert.ok(suppliers.some(s => s._id === supplier._id));
    console.log("PASS: Supplier retrieval");

    const updated = await request(
        "/suppliers/" + supplier._id,
        "PATCH",
        { company: "Demo Textile Traders" }
    );

    assert.equal(updated.company, "Demo Textile Traders");
    console.log("PASS: Supplier update");

    const customer = await request("/customers", "POST", {
        name: "Demo Customer",
        phone: "0000000000"
    }, 201);

    const customers = await request("/customers");
    assert.ok(customers.some(c => c._id === customer._id));
    console.log("PASS: Customer creation and retrieval");

    const report = await request("/reports/summary");

    assert.ok(report.inventory.products > 0);
    assert.ok(report.sales.revenuePaise > 0);
    assert.ok(report.sales.transactions > 0);
    assert.ok(Array.isArray(report.topProducts));
    assert.ok(Array.isArray(report.dailySales));

    console.log("PASS: Dashboard analytics");
    console.log("Revenue: Rs.", report.sales.revenuePaise / 100);
    console.log("Transactions:", report.sales.transactions);
    console.log("Inventory units:", report.inventory.units);

    const email = `test-${randomUUID()}@stockflow.test`;
    const testPassword = randomUUID();

    const cashier = await request("/users", "POST", {
        name: "Demo Test Cashier",
        email,
        password: testPassword,
        role: "cashier"
    }, 201);

    assert.equal(cashier.role, "cashier");
    assert.equal(cashier.passwordHash, undefined);
    console.log("PASS: Cashier account creation");

    const users = await request("/users");
    assert.ok(users.some(u => u._id === cashier._id));
    console.log("PASS: User management");

    const cashierLogin = await request("/auth/login", "POST", {
        email,
        password: testPassword
    });

    token = cashierLogin.token;

    await request("/customers");
    console.log("PASS: Cashier can access customers");

    await request("/users", "GET", undefined, 403);
    await request("/reports/summary", "GET", undefined, 403);
    await request("/suppliers", "GET", undefined, 403);

    console.log("PASS: Restricted cashier permissions");

    token = adminToken;

    await request("/suppliers/" + supplier._id, "DELETE");

    const remaining = await request("/suppliers");
    assert.ok(!remaining.some(s => s._id === supplier._id));

    console.log("PASS: Supplier archival");

    await request("/customers/" + customer._id, "DELETE");
    console.log("PASS: Customer archival");

    console.log("\nALL BUSINESS TESTS PASSED");
}

run().catch(error => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
});

