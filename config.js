const APP_CONFIG = {
  APP_NAME: 'Kas Kita',
  APP_VERSION: '3.0.0',
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbzM5hnNihGa4uL3gUdCqBydPAf3P8t_BoFIid6o-jDkcFihiVwp0rvNIy9c_NT0SADqbw/exec',
  STORAGE_KEY: 'kas_kita_state_v1',
  DEFAULT_PINS: {
    Ayah: '2121',
    Bunda: '3321'
  },
  DEFAULT_CATEGORIES: [
    { id: 'cat-makan-ayah', nama: 'Makan & Minum', jenis: 'Pengeluaran', ikon: 'utensils', budget_bulanan: 1500000, pemilik: 'Ayah' },
    { id: 'cat-transport-ayah', nama: 'Transportasi', jenis: 'Pengeluaran', ikon: 'car', budget_bulanan: 800000, pemilik: 'Ayah' },
    { id: 'cat-tagihan-ayah', nama: 'Listrik & Air', jenis: 'Pengeluaran', ikon: 'zap', budget_bulanan: 750000, pemilik: 'Ayah' },
    { id: 'cat-lainnya-ayah', nama: 'Lainnya', jenis: 'Pengeluaran', ikon: 'tag', budget_bulanan: 450000, pemilik: 'Ayah' },
    { id: 'cat-belanja-bunda', nama: 'Belanja Dapur', jenis: 'Pengeluaran', ikon: 'shopping-bag', budget_bulanan: 1500000, pemilik: 'Bunda' },
    { id: 'cat-anak-bunda', nama: 'Kebutuhan Anak', jenis: 'Pengeluaran', ikon: 'smile', budget_bulanan: 1000000, pemilik: 'Bunda' },
    { id: 'cat-kesehatan-bunda', nama: 'Kesehatan', jenis: 'Pengeluaran', ikon: 'heart-pulse', budget_bulanan: 500000, pemilik: 'Bunda' },
    { id: 'cat-lainnya-bunda', nama: 'Kebutuhan Rumah', jenis: 'Pengeluaran', ikon: 'tag', budget_bulanan: 500000, pemilik: 'Bunda' },
    { id: 'cat-gaji', nama: 'Gaji Bulanan', jenis: 'Pemasukan', ikon: 'wallet', budget_bulanan: 0, pemilik: 'Bersama' },
    { id: 'cat-bonus', nama: 'Bonus & Usaha', jenis: 'Pemasukan', ikon: 'sparkles', budget_bulanan: 0, pemilik: 'Bersama' },
    { id: 'cat-lain-in', nama: 'Pemasukan Lain', jenis: 'Pemasukan', ikon: 'plus-circle', budget_bulanan: 0, pemilik: 'Bersama' }
  ],
  DEFAULT_WALLETS: [
    { id: 'dom-bca-ayah', nama_akun: 'BCA Ayah', pemilik: 'Ayah', jenis_akun: 'Bank', saldo_awal: 0, saldo_terakhir: 0, is_default: true, color: '#EA580C', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'dom-mandiri-bunda', nama_akun: 'Mandiri Bunda', pemilik: 'Bunda', jenis_akun: 'Bank', saldo_awal: 0, saldo_terakhir: 0, is_default: true, color: '#16A34A', created_at: '2026-01-01T00:00:00.000Z' },
    { id: 'dom-cash-bersama', nama_akun: 'Dompet Tunai', pemilik: 'Ayah', jenis_akun: 'Tunai', saldo_awal: 0, saldo_terakhir: 0, is_default: false, color: '#2563EB', created_at: '2026-01-01T00:00:00.000Z' }
  ],
  DEFAULT_SETTINGS: {
    budget_total: 7000000,
    pagu_ayah: 3500000,
    pagu_bunda: 3500000,
    rollover_ayah: false,
    rollover_bunda: false,
    pengisi_aktif: 'Ayah',
    tema: 'clean',
    hide_nominal: false,
    gas_url: ''
  }
};
