# Architecture and data model

## Logical relationships

```mermaid
erDiagram
    STORE ||--o{ USER : employs
    STORE ||--o{ PRODUCT : owns
    STORE ||--o{ CATEGORY : defines
    STORE ||--o{ SUPPLIER : manages
    STORE ||--o{ CUSTOMER : serves
    STORE ||--o{ SALE : records
    STORE ||--o{ STOCK_MOVEMENT : tracks
    CATEGORY o|--o{ PRODUCT : classifies
    SUPPLIER o|--o{ PRODUCT : supplies
    CUSTOMER o|--o{ SALE : purchases
    USER ||--o{ SALE : processes
    PRODUCT ||--o{ STOCK_MOVEMENT : changes
    SALE o|--o{ STOCK_MOVEMENT : generates
```

These are logical Mongoose references, not relational foreign-key constraints. Sale items are embedded snapshots, each referencing a product. All business collections carry a store reference. The Store model holds business and invoice settings.

## Checkout sequence

```mermaid
sequenceDiagram
    participant P as POS
    participant A as Express API
    participant D as MongoDB
    P->>A: Checkout with items and checkout key
    A->>A: Authenticate and validate
    A->>D: Look up existing checkout key
    alt Existing matching checkout
        D-->>A: Existing sale
    else New checkout
        A->>D: Transaction: resolve customer, deduct stock, create sale and movements
        D-->>A: Commit or rollback
    end
    A-->>P: Sale receipt or error
```

The transaction requires a replica set or Atlas cluster. Stock adjustments also record movement history. The database uses integer paise to avoid floating-point currency storage. Authentication validates JWT claims, active account/store and session version; authorization checks role permissions. Origin checks protect cookie-authenticated writes. These controls are not a substitute for production security testing.

## Deployment design

Development: browser → Vite proxy → Express → MongoDB. Production: browser → HTTPS hosting proxy → Express (static frontend and API) → MongoDB. Build the frontend before starting Express with `NODE_ENV=production`. Set `FRONTEND_ORIGIN` to the exact public HTTPS origin and configure trusted proxy hops only after confirming hosting topology. The public prototype is deployed at [getstockflow.onrender.com](https://getstockflow.onrender.com) on Render with MongoDB Atlas. The deployed registration, login, inventory, checkout, stock deduction and session persistence flows were checked during development. The free hosting tier may have a cold-start delay. Development and production use separate databases. Commercial deployment requires additional security, monitoring and recovery work.

## Frontend and operational boundaries

The React workspace uses route-level lazy loading for feature modules. The POS supports keyboard-input barcode readers and a webcam scanning interface; physical-device reliability remains to be tested. Barcode labels and report exports are generated in the frontend. Payment methods are recorded, not processed through a gateway. Historical invoice store details may reflect current store settings.

## Deployment commands

The Render service builds from the repository root:

```sh
npm ci --prefix frontend --include=dev && npm run build --prefix frontend && npm ci --prefix backend
```

Start command:

```sh
npm start --prefix backend
```

Configure `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production` and `FRONTEND_ORIGIN` in the hosting environment. Do not commit secrets. Render supplies the listening port. Use a transaction-capable database and a database user scoped to the intended database.
