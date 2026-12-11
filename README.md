# BuktiRantai — Sistem Manajemen Barang Bukti Digital Berbasis Blockchain

**BuktiRantai** adalah aplikasi web *Chain of Custody* barang bukti digital yang diamankan menggunakan kombinasi tiga lapis kriptografi:

1. **SHA-256 Digest Lokal (Client-Side):** Sidik jari kriptografis 256-bit dihitung langsung di peramban sebelum berkas dikirim ke server.
2. **Tanda Tangan Digital ECDSA P-256 (WebCrypto / Node Crypto):** Menjamin otentikasi dan *non-repudiation* dari otoritas penyidik atau auditor forensik.
3. **Proof of Work (PoW Prefix `0000`):** Mengunci setiap blok transaksi (`ACQUIRE`, `TRANSFER`) ke dalam rantai blok persisten yang divalidasi lima lapis (`Genesis`, `PoW`, `previousHash`, `Payload`, dan `ECDSA P-256`).

## Tautan Dokumentasi & Demo
* **Video Presentasi & Demo Sistem (Google Drive):** https://drive.google.com/drive/folders/1leX3afuIAI83r4H4TvA9wsxD8IIbgg2R
* **Repositori Kode Sumber:** https://github.com/cattlevya/blockchain

## Fitur Utama
* **Dashboard Komando (Dark & Light Mode):** Ringkasan integritas berkas fisik, status rantai PoW, dan antrean barang bukti.
* **Registri & Custody:** Pencatatan perpindahan hak simpan barang bukti antar otoritas.
* **Akuisisi Bukti PoW:** Unggah berkas atau muat contoh simulasi, komputasi SHA-256 lokal, penandatanganan ECDSA P-256, dan *mining* blok baru.
* **Explorer Blok PoW:** Inspeksi header, `previousHash`, `nonce`, `signature`, serta tombol **Validasi Seluruh Rantai** 5 lapis.
* **Lab Deteksi Manipulasi:** Simulasi ubah 1-byte *off-chain* (dengan *AvalancheMatrix* perbandingan karakter hex & bit) dan simulasi manipulasi blok *on-chain* serta uji serangan *Re-Mine* tanpa kunci privat.
* **Verifikasi Independen:** Pemeriksaan keaslian berkas oleh auditor atau hakim terhadap buku besar blockchain.

## Menjalankan Aplikasi Secara Lokal

```bash
npm install
npm run build
npm start
```

Aplikasi berjalan pada `http://localhost:4000`.
