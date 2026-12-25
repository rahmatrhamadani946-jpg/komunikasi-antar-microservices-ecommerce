# Perbandingan HTTP (REST) vs gRPC vs Kafka

| Aspek | HTTP/REST | gRPC | Kafka |
|---|---|---|---|
| Pola komunikasi | Sinkron, request-response | Request-response dan streaming | Asinkron, publish-subscribe |
| Transport | HTTP/1.1 atau HTTP/2 | HTTP/2 | Protokol biner di atas TCP |
| Format data | Umumnya JSON | Umumnya Protocol Buffers | Bebas (JSON, Avro, Protobuf) |
| Kontrak | Opsional (OpenAPI) | Wajib (.proto) | Skema opsional (Schema Registry) |
| Keterikatan waktu | Kedua service harus hidup | Kedua service harus hidup | Konsumen boleh mati sementara |
| Performa | Cukup | Latensi rendah, payload kecil | Throughput sangat tinggi |
| Debugging | Mudah (curl, browser) | Perlu alat khusus | Perlu memantau topik dan offset |
| Infrastruktur | Tidak ada tambahan | Tooling protobuf | Klaster broker |

**Pilihan untuk studi kasus ini: HTTP**, karena validasi user dan stok membutuhkan jawaban
langsung, mudah diuji, dan didukung `HttpModule` NestJS. gRPC layak dipertimbangkan bila trafik
internal padat. Kafka cocok untuk kejadian setelah order dibuat (notifikasi, analitik), bukan
pengganti pengecekan stok yang harus dijawab saat itu juga.
