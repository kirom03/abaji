# Abaji — Panduan Setup Fitur Kunci/Blur & Panel Pemilik

Yang berubah dari web kamu:

1. **index.html** (situs utama) — hasil Cek Khodam, Cek Weton, dan Kecocokan
   Pasangan sekarang sebagian **diblur**:
   - **Khodam**: nama khodam + statistik diblur semua (penjelasannya dikunci).
   - **Weton** & **Pasangan**: hanya **angka** (neptu, persentase) dan
     **nama/sebutan** (nama hari-pasaran, nama kategori jodoh) yang diblur.
     Watak/arti tetap tampil sebagai bocoran gratis.
   - Tiap hasil terkunci punya tombol **"🔓 Minta Izin Buka"**. Saat ditekan,
     permintaan (berisi nama yang diketik pengunjung + jenis cek) dikirim ke
     database bersama.
2. **admin.html** — panel privat terpisah, dilindungi password, untuk kamu
   melihat semua permintaan yang masuk (nama + jenis cek) dan memilih
   **Setujui** atau **Tolak** satu per satu. Begitu kamu klik Setujui, blur di
   layar pengunjung itu otomatis hilang (real-time, tanpa reload).
3. **firebase-config.js** — file konfigurasi bersama yang dipakai kedua
   halaman untuk terhubung ke database yang sama.

Supaya permintaan bisa "terhubung" antara pengunjung dan kamu, dibutuhkan
database kecil di belakang layar. Dipakai **Firebase Realtime Database**
(gratis, tanpa kartu kredit, tanpa perlu nulis kode server — cocok untuk
situs statis yang akan di-deploy ke Vercel).

## 1. Buat project Firebase (±5 menit)

1. Buka https://console.firebase.google.com → **Add project** → beri nama
   bebas (mis. `abaji`) → lanjutkan (Google Analytics boleh dimatikan).
2. Di sidebar kiri: **Build → Realtime Database → Create Database**.
   - Pilih lokasi server (mis. Singapore).
   - Pilih **Start in test mode** (nanti kita ganti aturannya di langkah 3).
3. Buka tab **Rules** pada Realtime Database, ganti isinya jadi:
   ```json
   {
     "rules": {
       "requests": {
         ".read": true,
         ".write": true,
         "$id": {
           ".validate": "newData.hasChildren(['nama','type','waktu','status'])"
         }
       }
     }
   }
   ```
   lalu **Publish**. (Catatan keamanan ada di bagian bawah README ini.)
4. Di sidebar: klik ikon ⚙️ **Project settings** → scroll ke **Your apps** →
   klik ikon **</>** (Web) → beri nama apa saja → **Register app**.
5. Firebase akan menampilkan objek `firebaseConfig` seperti ini:
   ```js
   const firebaseConfig = {
     apiKey: "AIzaSy...",
     authDomain: "abaji-xxxx.firebaseapp.com",
     databaseURL: "https://abaji-xxxx-default-rtdb.asia-southeast1.firebasedatabase.app",
     projectId: "abaji-xxxx",
     storageBucket: "abaji-xxxx.appspot.com",
     messagingSenderId: "...",
     appId: "..."
   };
   ```
   Salin semua nilainya.

## 2. Isi `firebase-config.js`

Buka file `firebase-config.js`, ganti semua nilai `"GANTI_..."` dengan nilai
asli dari langkah di atas. Pastikan `databaseURL` ikut disalin persis (ini
yang paling sering terlewat).

## 3. Set password panel pemilik

Tidak perlu diedit manual. Cukup buka `admin.html` di browser kamu untuk
pertama kali — halaman akan meminta kamu **membuat password baru**.
Password disimpan (dalam bentuk terenkripsi/hash) hanya di browser kamu
sendiri (localStorage), bukan di database maupun di kode.

> Karena ini web statis tanpa server, password hanya melindungi tampilan di
> **perangkat/browser kamu**. Lihat catatan keamanan di bawah.

## 4. Deploy ke Vercel

Tidak ada perubahan konfigurasi Vercel yang dibutuhkan — cukup deploy folder
ini seperti biasa (`vercel.json` yang sudah ada tetap dipakai). Setelah
deploy:
- Situs utama: `https://domainmu.vercel.app/`
- Panel pemilik: `https://domainmu.vercel.app/admin`

**Saran:** supaya alamat panel tidak mudah ditebak orang lain, kamu bisa
mengganti nama file `admin.html` menjadi sesuatu yang acak, misalnya
`panel-x7k2.html`, lalu buka panel itu lewat `/panel-x7k2`.

## Cara kerja singkat

- Pengunjung cek khodam/weton/jodoh → hasil tertentu tampil blur dengan
  tombol "Minta Izin Buka" → klik → tersimpan di
  `requests/{id} = {nama, type, waktu, status:"pending"}`.
- Kamu buka `admin.html` → semua permintaan `pending` muncul real-time →
  klik Setujui/Tolak → status berubah jadi `disetujui`/`ditolak`.
- Browser pengunjung yang masih menunggu otomatis mendengarkan perubahan
  status itu; begitu `disetujui`, blur di layar mereka langsung hilang.
- Tombol 🗑️ di riwayat untuk menghapus data lama yang sudah tidak perlu.

## Catatan keamanan (penting dibaca)

Karena seluruh situs ini statis (tidak ada server yang memvalidasi password),
dua hal berikut berlaku:
1. Siapa pun yang menemukan URL panel **dan belum pernah membuat password di
   browsernya** bisa membuat password sendiri lalu ikut melihat/menyetujui
   permintaan. Mitigasi: jaga URL panel tetap rahasia (ganti nama file, jangan
   dibagikan/ditaut dari situs utama).
2. Firebase rules di atas mengizinkan siapa pun yang tahu `firebaseConfig`
   (yang memang ikut ter-upload ke publik karena berjalan di browser) untuk
   menulis data ke `requests`. Risikonya rendah karena data yang tersimpan
   cuma nama + jenis cek, bukan data sensitif — tapi kalau kamu mau lebih
   aman, opsi upgrade-nya adalah menambah Firebase Authentication atau
   Vercel Serverless Function supaya validasi password terjadi di server,
   bukan di browser. Beri tahu saya kalau kamu mau versi itu dibuatkan.
