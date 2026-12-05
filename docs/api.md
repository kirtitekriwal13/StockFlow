# REST API overview

All paths are relative to `/api`. Protected routes accept the session cookie or a Bearer JWT. Permissions and validation vary by endpoint; see the route implementations for exact payloads.

| Area | Method and path |
|---|---|
| Health | GET `/health` |
| Authentication | POST `/auth/register`, `/auth/login`, `/auth/logout`; GET `/auth/me`, `/auth/admin-check` |
| Products | GET/POST `/products`; PATCH/DELETE `/products/:id` |
| Barcode | GET `/products/barcode/:barcode` |
| Stock | POST `/products/:id/stock`; GET `/products/:id/movements` |
| Categories | GET/POST `/categories` |
| Checkout | POST `/sales/checkout` |
| Sales | GET `/sales`, `/sales/:id` |
| Suppliers | GET/POST `/suppliers`; PATCH/DELETE `/suppliers/:id` |
| Customers | GET/POST `/customers`; PATCH/DELETE `/customers/:id`; GET `/customers/directory`, `/customers/:id/history`; POST `/customers/:id/restore` |
| Reports | GET `/reports/summary`, `/reports/analytics` |
| Staff | GET/POST `/users`; PATCH `/users/:id` |
| Store settings | GET/PATCH `/settings` |

## Checkout

Example checkout body (replace the illustrative product ID and generate a fresh checkout key for each new sale):

```json
{
  "checkoutKey": "example-unique-checkout-key",
  "items": [{"productId": "507f1f77bcf86cd799439011", "quantity": 2}],
  "paymentMethod": "cash",
  "discountPaise": 0,
  "taxBps": 0
}
```

Prices are determined by the server. A retry should reuse the same checkout key and payload. Cashier sales access is restricted to their own sales. Product archive requires admin access and zero stock. Never include real credentials or customer data in API examples.

## Request and response conventions

- Product and sales lists return `items`, `total` and `page`; the default page contains up to 100 records.
- Customer directory accepts `q`, `status` and `page`; customer history includes the customer, aggregate statistics and a page of sales.
- Analytics accepts `start` and `end` in `YYYY-MM-DD` format, with a maximum range of 366 days and Asia/Kolkata date boundaries.
- Checkout optionally accepts `customerId` or `customerDetails` (name, phone and optional email), but not both. Without either, the sale is a walk-in transaction.
- Monetary request fields use integer paise; tax is expressed in basis points. Cashiers cannot override discount or tax.
- A successful new checkout returns HTTP 201; a matching retry returns HTTP 200. A conflicting checkout key or insufficient stock can return HTTP 409.
- Staff updates support name, email, role, active status and password; protected administrator accounts cannot be edited through the staff endpoint.
- Cookie-authenticated writes must originate from the configured frontend origin. Use disposable development accounts for API testing.

See [architecture](architecture.md) and the [project README](../README.md) for deployment and known limitations.
