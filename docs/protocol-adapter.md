# Driver Protocol Adapter Contract

`delivery-portal-driver` berkomunikasi dengan layanan eksternal secara eksklusif melalui interface `DriverProtocolAdapter` di `src/lib/protocol/adapter.ts`. Aplikasi ini tidak terhubung langsung ke PostgreSQL / Prisma.

## Memilih Adapter

Diatur lewat environment variable:

- `NEXT_PUBLIC_DRIVER_PROTOCOL_ADAPTER="mock"` *(default)* — memakai `MockDriverProtocolAdapter` berbasis `localStorage` dengan sample shipping `SI-NKB-260802001` & `SI-NKB-260802002`.
- `NEXT_PUBLIC_DRIVER_PROTOCOL_ADAPTER="bridge"` — memakai `BridgeProtocolAdapter` di `src/lib/protocol/bridge-adapter.ts` yang akan memanggil protokol komunikasi khusus antar-service ke `delivery-portal-pt-armstrong-industri`.

## Kontrak Method

### 1. `fetchTripByCode(code: string): Promise<TripTrackingDetailResponse>`
- Input `code` berasal dari hasil scan QR (`SI-NKB-...` atau token shipping).
- Mengembalikan payload `TripTrackingDetailResponse` yang strukturnya selaras 100% dengan `delivery-progress` di portal utama (`trip`, `orderTimelines`, `activityEvents`), dengan tambahan field opsional `customerAddress` pada tiap item `orderTimelines`.

### 2. `uploadPodPhoto({ shipmentId, deliveryOrderId, blob, fileName }): Promise<DriverPhotoUploadResult>`
- Dipanggil sebelum `submitProgressMutation` ketika aksi `MARK_COMPLETED` memiliki lampiran foto POD terkompresi + watermark dari IndexedDB `blobs` store.
- Mengembalikan `{ photoUrl, uploadedAt }` yang kemudian disematkan pada field `photoUrl` di mutation payload.

### 3. `submitProgressMutation(shipmentId: string, payload: DriverProgressMutationPayload): Promise<DriverMutationResult>`
- Mengirim salah satu dari 6 aksi driver (`source: 'DRIVER_APP'`):
  - `MARK_ARRIVED`
  - `START_UNLOADING`
  - `FINISH_UNLOADING`
  - `MARK_COMPLETED` (dengan `receivedByName`, `photoUrl`, `latitude`, `longitude`, `notes`)
  - `LOG_REMARK` (dengan `issueCategory` dari 6 kategori `STOP_ISSUE_CATEGORIES` dan/atau `notes`)
  - `MARK_RETURNED` (ketika seluruh stop sudah `COMPLETED`)
- **Idempotensi**: setiap mutasi membawa `clientEventId` (UUID unik saat driver menekan tombol, tetap sama meski dikirim ulang dari antrean offline). Backend / bridge protocol WAJIB mendeduplikasi berdasarkan `clientEventId` agar replay antrean offline tidak menghasilkan event ganda.
- **Timestamp Asli**: `occurredAt` selalu mencantumkan waktu aktual saat driver melakukan aksi di lapangan (bukan waktu saat sinkronisasi ulang berlangsung).

## Error & Retry Semantics (`ProtocolError`)
- `retryable: true` (`code: 'OFFLINE'` atau `5xx` / timeout): mutasi tetap berada di IndexedDB queue (`PENDING`) dan sinkronisasi FIFO berhenti agar urutan kronologis antar-tahap (`MARK_ARRIVED` -> `START_UNLOADING` -> `FINISH_UNLOADING` -> `MARK_COMPLETED`) terjaga.
- `retryable: false` (`400`/`404`/`409`): mutasi ditandai `FAILED` beserta `lastError`, lalu menunggu penanganan / retry manual di tab **Riwayat & Sync**.
