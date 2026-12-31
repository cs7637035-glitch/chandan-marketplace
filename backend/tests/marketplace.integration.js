const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const net = require("node:net");
const path = require("node:path");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

async function freePort() {
    const server = net.createServer();
    await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    await new Promise(resolve => server.close(resolve));
    return port;
}

test("marketplace customer, seller and admin flow", {
    skip: !process.env.MONGO_TEST_URI, timeout: 60000
}, async () => {
    const uri = new URL(process.env.MONGO_TEST_URI);
    if (!["localhost", "127.0.0.1"].includes(uri.hostname)) {
        throw new Error("Integration tests require a local MongoDB replica set");
    }
    const dbName = "chandan_marketplace_test_" + randomBytes(10).toString("hex");
    uri.pathname = "/" + dbName;
    const port = await freePort();
    const base = "http://127.0.0.1:" + port;
    const child = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], {
        cwd: path.join(__dirname, ".."),
        env: { ...process.env, MONGO_URI: uri.toString(), JWT_SECRET: randomBytes(48).toString("hex"), PORT: String(port), SMTP_HOST: "", SMTP_FROM: "", SMTP_PORT: "", RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "" },
        stdio: "ignore"
    });
    async function request(url, method = "GET", body, token) {
        const response = await fetch(base + url, {
            method,
            headers: {
                ...(body ? { "Content-Type": "application/json" } : {}),
                ...(token ? { Authorization: "Bearer " + token } : {})
            },
            ...(body ? { body: JSON.stringify(body) } : {})
        });
        return { status: response.status, data: await response.json() };
    }
    try {
        let ready = false;
        for (let i = 0; i < 100; i++) {
            if (child.exitCode !== null) throw new Error("Test server stopped before startup");
            try { ready = (await fetch(base + "/api/health")).ok; } catch {}
            if (ready) break;
            await new Promise(resolve => setTimeout(resolve, 150));
        }
        assert.ok(ready, "test server ready");
        await mongoose.connect(uri.toString(), { serverSelectionTimeoutMS: 5000 });
        assert.equal(mongoose.connection.name, dbName);
        const password = "TestPassword123!";
        assert.equal((await request("/api/auth/register", "POST", {
            name: "Test Customer", email: "customer@example.test", password
        })).status, 201);
        assert.equal((await request("/api/auth/register-seller", "POST", {
            name: "Test Seller", email: "seller@example.test", password
        })).status, 201);
        await User.create({
            name: "Test Admin", email: "admin@example.test",
            password: await bcrypt.hash(password, 10), role: "admin"
        });
        async function login(email) {
            const result = await request("/api/auth/login", "POST", { email, password });
            assert.equal(result.status, 200);
            return result.data.token;
        }
        const customer = await login("customer@example.test");
        const seller = await login("seller@example.test");
        const admin = await login("admin@example.test");
        assert.equal((await request("/api/admin/overview", "GET", undefined, customer)).status, 403);
        assert.equal((await request("/api/admin/overview", "GET", undefined, admin)).status, 200);
        assert.equal((await request("/api/admin/delivery-coverage", "PUT", { pincodes: ["123456"] }, customer)).status, 403);
        assert.equal((await request("/api/admin/delivery-coverage", "PUT", { pincodes: ["123456"] }, admin)).status, 200);
        assert.equal((await request("/api/shopping/pincode/123456")).data.available, true);
        assert.equal((await request("/api/shopping/pincode/654321")).data.available, false);
        const created = await request("/api/products", "POST", {
            name: "Test Mouse", description: "Test product", category: "Accessories", price: 99, stock: 5
        }, seller);
        assert.equal(created.status, 201);
        const productId = created.data.product._id;
        assert.equal((await request("/api/cart/add", "POST", { productId, quantity: 1 }, customer)).status, 200);
        assert.equal((await request("/api/cart/update/" + productId, "PUT", { quantity: 2 }, customer)).status, 200);
        const order = await request("/api/orders", "POST", {
            paymentMethod: "COD",
            shippingAddress: { fullName: "Test Customer", phone: "1234567890",
                address: "Test Street", city: "Test City", state: "Test State", pincode: "123456" }
        }, customer);
        assert.equal(order.status, 201, JSON.stringify(order.data));
        assert.equal(order.data.order.totalAmount, 198);
        const orderId = order.data.order.orderId;
        for (const status of ["processing", "shipped", "delivered"]) {
            assert.equal((await request("/api/orders/seller-update/" + orderId, "PUT", { productId, status }, seller)).status, 200);
        }
        assert.equal((await request("/api/orders/seller-earnings", "GET", undefined, seller)).status, 200);
        assert.equal((await request("/api/admin/analytics", "GET", undefined, admin)).status, 200);
        const ticket = await request("/api/support", "POST", {
            orderId, subject: "Delivery question", message: "Please check this delivery."
        }, customer);
        assert.equal(ticket.status, 201);
        assert.equal((await request("/api/support/admin", "GET", undefined, customer)).status, 403);
        assert.equal((await request("/api/support/" + ticket.data.ticket._id + "/reply", "POST",
            { message: "Delivery confirmed." }, admin)).status, 200);
        assert.equal((await request("/api/support/" + ticket.data.ticket._id + "/close", "PUT", undefined, admin)).status, 200);
        assert.equal((await request("/api/reviews/" + productId, "POST", {
            rating: 5, comment: "Good product"
        }, customer)).status, 201);
        assert.equal((await request("/api/products/admin/" + productId + "/block", "PUT", { adminBlocked: true }, admin)).status, 200);
        assert.equal((await request("/api/cart/add", "POST", { productId, quantity: 1 }, customer)).status, 404);
        assert.equal((await request("/api/auth/password", "PUT", {
            currentPassword: password, newPassword: "NewTestPassword123!"
        }, customer)).status, 200);
        assert.equal((await request("/api/auth/profile", "GET", undefined, customer)).status, 401);
        assert.equal((await request("/api/auth/login", "POST", {
            email: "customer@example.test", password: "NewTestPassword123!"
        })).status, 200);
    } finally {
        if (mongoose.connection.name === dbName && /^chandan_marketplace_test_[a-f0-9]{20}$/.test(dbName)) {
            await mongoose.connection.dropDatabase();
        }
        await mongoose.disconnect();
        child.kill();
    }
});