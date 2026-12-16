// ============================================================
// Abaji — konfigurasi Firebase (dipakai oleh index.html & admin.html)
// PENTING: file ini dimuat sebagai <script> biasa (bukan module),
// jadi JANGAN pakai "import" atau initializeApp() di sini — itu
// format khusus npm/bundler dan akan GAGAL di browser biasa
// (itulah sebabnya panel admin kamu macet di "menghubungkan...").
// Cukup object biasa seperti ini, lalu index.html/app.js & admin.html
// yang akan memanggil firebase.initializeApp(firebaseConfig).
// ============================================================
const firebaseConfig = {
  apiKey: "AIzaSyA58UrMl3upLL7vFeU4vPXZtyD1NJ6gJro",
  authDomain: "abaji-73634.firebaseapp.com",
  databaseURL: "https://abaji-73634-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "abaji-73634",
  storageBucket: "abaji-73634.firebasestorage.app",
  messagingSenderId: "98457832457",
  appId: "1:98457832457:web:80fdbad70f18c3c1aa3cd8",
  measurementId: "G-YR14P1X9EN"
};
