# WiseCart Frontend

React + Vite frontend for WiseCart. Code is organised by feature: each folder in `src/features/` holds the pages, components, hooks and helpers for one area of the business.

## Run it

```
npm install
npm run dev      # local dev server
npm run build    # production build
```

## Project structure

```
src/
  app/        App shell: Layout, Sidebar, SidebarRoute, Maintenance screens
  features/   One folder per business area (see table below)
  shared/     Code used by several features
  context/    AuthContext, ReferenceDataContext (app-wide)
  services/   api.js (app-wide HTTP client)
  utils/      authUtils, uiAccess (app-wide access helpers)
  App.jsx     Routes
  main.jsx    Entry point
```

Inside a feature, the usual layout is `pages/` (routed screens), `components/`, `hooks/`, and small helper files at the feature root.

## Features

| Folder | What it does |
| --- | --- |
| `auth` | Login, welcome and 404 pages |
| `bir` | BIR tax reports, including withholding |
| `branch-company` | Branch and company management |
| `dashboard` | Dashboard cards and charts, alert management |
| `delivery` | Delivery management |
| `field` | Field app for employees |
| `inventory` | Inventory records and stock views (product, warehouse and branch) |
| `payroll` | Employees, DTR, leave, overtime, payroll runs, payslips, statutory contributions |
| `procurement` | Inventory requests, product quotations, unit costing, upload payments |
| `products` | Product management |
| `sales` | Sales, invoicing, sales reports |
| `suppliers` | Supplier management |
| `transmittal` | Transmittal management |
| `users` | User management and access matrices |
| `warehouses` | Warehouse management |

## Shared and app-wide code

- `src/shared/components`: Pagination, LoadingOverlay and the dropdown and picker components used by several features.
- `src/shared/hooks`: `usePendingCounts` (used by the sidebar and dashboard).
- `src/shared/utils`: `currencyUtils`, `dateUtils`, `fileUtils`, `salesUtils`.
- `src/shared/styles`: `table-fit.css`, imported once in `main.jsx`.
- `AuthContext`, `ReferenceDataContext`, `api`, `uiAccess` and `authUtils` are used by nearly every feature, so they stay in `context/`, `services/` and `utils/`.

## Known cross-feature dependencies

- `field` imports `EmployeeAvatar` from `payroll`.
- `users` imports `SearchableSelect` from `payroll`.
- `sales` and `inventory` both use `salesUtils` (in `shared/utils`).

## Known follow-ups

- `features/procurement/pages/UploadPaymentManagement.jsx` is about 166 KB and should be split into smaller components.
- `features/payroll/components/SearchableSelect.jsx` and `features/dashboard/components/SearchableSelect.jsx` are two different components with the same name.
