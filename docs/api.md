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
