# StockFlow

**Your business, beautifully in flow.**

A multi-tenant retail inventory and point-of-sale web application, developed with the needs of a family textile business in mind and designed for other independent retailers. StockFlow brings inventory, checkout, customer records and operational reporting into one workspace.

> Development prototype with locally verified workflows. Public deployment and production hardening are planned.

## Features

- Independent business registration, persistent sign-in and role-based staff management.
- Product and category management, SKU/barcode lookup, printable barcode labels, stock adjustments and movement history.
- POS cart, product search, webcam barcode scanning interface, keyboard-input barcode support, discounts, tax calculation and printable/PDF invoices.
- Transactional checkout with stock availability checks and idempotency keys.
- Automatic customer creation or matching by normalized phone during checkout; customer purchase history.
- Supplier directory, staff activation/deactivation and configurable store details.
- Sales and inventory analytics, date filters, Excel and PDF exports.

Cash, UPI and card are recorded payment methods, not integrated payment processing.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, React Router, Axios, CSS, Lucide |
| Backend | Node.js, Express, REST APIs |
| Database | MongoDB Atlas, Mongoose |
| Security | JWT, bcrypt, HttpOnly cookies, Helmet, rate limiting |
| Reporting and POS | Recharts, SheetJS, jsPDF, JsBarcode, html5-qrcode |

## Architecture

```mermaid
flowchart LR
    U[Retail staff] --> R[React workspace]
    R -->|REST /api| E[Express API]
    E --> A[Authentication and role checks]
    A --> B[Store-scoped business routes]
    B --> M[(MongoDB Atlas)]
```

Development uses a Vite proxy; production mode serves the compiled frontend from Express. The server derives tenant identity from the authenticated user rather than trusting a client-supplied store ID.

See [architecture and data model](docs/architecture.md) and [API overview](docs/api.md).

## Local setup

Prerequisites: Node.js 24 (tested version), npm, and a MongoDB Atlas cluster or transaction-capable MongoDB replica set. Use a dedicated development database.

Clone this repository, then open a Windows CMD terminal:

```cmd
cd backend
npm ci
copy .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Edit `backend/.env` locally: set `MONGODB_URI` to your database connection string and `JWT_SECRET` to the generated random value. Keep `NODE_ENV=development`, `PORT=5000` and `FRONTEND_ORIGIN=http://localhost:5173`. Never commit credentials.

```cmd
npm run dev
```

In another terminal, from the repository root:

```cmd
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 and register a new business. Registration creates a store and its administrator. No shared demo password is required. Health endpoint: http://localhost:5000/api/health.

## Engineering highlights

- Checkout groups sales, stock deductions and stock movements in a MongoDB transaction. Conditional stock updates guard against overselling; unique store-scoped checkout keys support retry safety.
- Monetary values are stored as integer paise. Sale line items preserve product names, SKUs and prices at checkout.
- Compound unique indexes scope product identifiers and customer phone keys to individual stores.
- Staff session versions allow revocation on account changes.
- Route-level lazy loading separates feature bundles.

## Verification and performance

Local development checks reported on 5 December 2026:

| Check | Result |
|---|---|
| Inventory, checkout and business integration scripts | Passed in development |
| Checkout retry, overselling and concurrent purchase checks | Passed in development |
| Cross-store read checks | 10 passed, 1 skipped (supplier fixture missing) |
| Cross-store write checks | 4 passed, 1 skipped (customer fixture missing); optional cashier login incomplete |
| Frontend build and eight post-cleanup UI checks | Passed |
| npm audits (frontend, backend, production backend) | 0 reported vulnerabilities at time of check |

Main minified JS chunk decreased from 1,993.38 kB to 728.27 kB (63.5%); gzip size decreased from 605.87 kB to 218.33 kB. These are build output measurements, not measured page-load speed. A chunk-size warning remains.

Integration scripts live in `backend/tests/`. Run individual scripts with `node tests/<script>.js` from the backend directory against a running development API. Inspect each script before running; some create test records and change stock. Use disposable accounts and data, never production records. The default npm test script is not a test runner.

## Limitations and roadmap

- Public hosting, email verification, password recovery, payment gateway integration and full GST compliance are not yet verified or implemented.
- Physical scanner and webcam reliability require real-device testing.
- Security checks are partial, not an independent penetration test; manager and remaining cashier checks need coverage.
- Historical invoice store details may reflect current settings; historical gross profit is not available.
- Production deployment requires HTTPS, secure environment configuration, backups, monitoring and operational testing.

