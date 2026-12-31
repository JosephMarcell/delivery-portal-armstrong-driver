# Arsitektur Bridge Portal Utama ↔ Web Driver

`delivery-portal-armstrong-driver` beroperasi secara **Online-Only** (port `7810`) tanpa akses langsung ke PostgreSQL / ERP.

## Alur Komunikasi

1. **Browser HP Supir → Web Driver (same-origin `/api/driver/*`)**
   - `GET /api/driver/trips/[token]`
   - `POST /api/driver/trips/[token]/pod-photos`
   - `PATCH /api/driver/trips/[token]/progress`
   - `GET /api/driver/pod-photos/[plantId]/[shipmentId]/[fileName]?token=[token]`
2. **Server Web Driver → Server Portal Utama (`/api/driver-bridge/*` di port `7809`)**
   - Disertai header server-to-server `x-driver-bridge-secret` (dari `DRIVER_BRIDGE_SECRET`).
   - Portal Utama memvalidasi token acak `TRK-...`, memastikan urutan stop ketat (**Opsi A**), memakai jam server Portal, menyimpan foto POD per `(plantId, shipmentId, deliveryOrderId)`, dan menyinkronkan status selesai ke ERP secara otomatis.

## Environment Variables (Server-Only)

- `PORTAL_BRIDGE_BASE_URL="http://127.0.0.1:7809/api/driver-bridge"`
- `DRIVER_BRIDGE_SECRET="<secret minimal 32 karakter, sama dengan Portal Utama>"`
