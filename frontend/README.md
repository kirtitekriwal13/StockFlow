# StockFlow frontend

React and Vite client for the StockFlow retail workspace.

## Development

From this directory, run `npm ci` and `npm run dev`. Start the backend separately as described in the [root README](../README.md). Vite proxies `/api` to the local backend.

## Production

Run `npm run build` to generate `dist/`. The Express backend serves this build in production. Do not commit `dist/` or local environment files.

## Main modules

- Landing and registration: public introduction and independent workspace creation.
- Inventory and POS: product management, barcode labels, checkout and invoices.
- Business and staff: suppliers, customers and role management.
- Analytics and settings: reports, exports and store configuration.

See the [live application](https://getstockflow.onrender.com), [architecture](../docs/architecture.md) and [API overview](../docs/api.md).
