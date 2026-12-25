[README.md](https://github.com/user-attachments/files/36829975/README.md)
# Komunikasi Antar Microservices E-Commerce (NestJS)

| Service | Port | Peran |
|---|---|---|
| user-service | 3001 | Data user |
| product-service | 3002 | Data produk, memanggil user-service |
| order-service | 3003 | Membuat order, memanggil product-service |

## Menjalankan (Node.js 22, tiga terminal)

    cd user-service    && npm ci && npm run build && npm run start:prod
    cd product-service && npm ci && npm run build && npm run start:prod
    cd order-service   && npm ci && npm run build && npm run start:prod

Data disimpan di memori, sehingga kembali ke awal setiap service dimulai ulang.

## Endpoint utama

- `POST /products`, `GET /products/:id`, `GET /health` (port 3002)
- `GET /products/:id/stock`, `POST /products/:id/reduce-stock` (port 3002)
- `POST /orders` `{ "productId": 1, "quantity": 2 }` (port 3003)

## Skenario uji

    curl -X POST http://localhost:3002/products -H 'Content-Type: application/json' \
      -d '{"name":"Mouse","slug":"mouse","price":250000,"stock":20,"createdBy":1}'

- **404**: ganti `createdBy` menjadi 99.
- **503**: matikan user-service, restart product-service (agar cache kosong), ulangi POST.
- **504**: jalankan user-service dengan `SIMULATE_DELAY_MS=8000`, restart product-service, ulangi POST.
  Di PowerShell: `$env:SIMULATE_DELAY_MS=8000; npm run start:prod`
- **Fallback**: POST sekali saat user-service hidup, matikan, lalu POST lagi.

Konfigurasi opsional: `USER_SERVICE_URL`, `PRODUCT_SERVICE_URL`, `HTTP_TIMEOUT_MS`, `USER_CACHE_TTL_MS`.

Perbandingan protokol: [docs/perbandingan-protokol.md](docs/perbandingan-protokol.md)
