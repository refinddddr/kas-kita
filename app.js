(() => {
  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const STORAGE_KEY = 'kas_pk_state_v1';

  const DEFAULT_KATEGORI = [
    { id: 'KAT01', jenis: 'Pemasukan', nama: 'Kas Rutin', ikon: 'wallet' },
    { id: 'KAT02', jenis: 'Pemasukan', nama: 'Sumbangan', ikon: 'gift' },
    { id: 'KAT03', jenis: 'Pemasukan', nama: 'Sisa Kegiatan', ikon: 'coins' },
    { id: 'KAT04', jenis: 'Pemasukan', nama: 'Lainnya', ikon: 'plus-circle' },
    { id: 'KAT05', jenis: 'Pengeluaran', nama: 'Galon / Air', ikon: 'droplet' },
    { id: 'KAT06', jenis: 'Pengeluaran', nama: 'Kebersihan & Ruang', ikon: 'sparkles' },
    { id: 'KAT07', jenis: 'Pengeluaran', nama: 'Perlengkapan & Listrik', ikon: 'zap' },
    { id: 'KAT08', jenis: 'Pengeluaran', nama: 'ATK & Cetak', ikon: 'printer' },
    { id: 'KAT09', jenis: 'Pengeluaran', nama: 'Konsumsi / Rapat', ikon: 'coffee' },
    { id: 'KAT10', jenis: 'Pengeluaran', nama: 'Kegiatan', ikon: 'flag' },
    { id: 'KAT11', jenis: 'Pengeluaran', nama: 'Lainnya', ikon: 'more-horizontal' }
  ];

  const DEFAULT_ANGGOTA = [
    { id: 'ANG01', nama: 'Refin Dragus Pratama', jabatan: 'Anggota PK', status: 'Aktif', created_at: '' },
    { id: 'ANG02', nama: 'Afifah Sholihah', jabatan: 'Anggota PK', status: 'Aktif', created_at: '' },
    { id: 'ANG03', nama: 'Hasnur Riri', jabatan: 'Anggota PK', status: 'Aktif', created_at: '' },
    { id: 'ANG04', nama: 'Adri Dwi Putra Sani', jabatan: 'Anggota PK', status: 'Aktif', created_at: '' },
    { id: 'ANG05', nama: 'Samsidar', jabatan: 'Anggota PK', status: 'Aktif', created_at: '' },
    { id: 'ANG06', nama: 'Aditya Dharma', jabatan: 'Anggota PK', status: 'Aktif', created_at: '' }
  ];

  const nowDate = new Date();

  const state = {
    tab: 'home',
    activeYear: nowDate.getFullYear(),
    activeMonth: nowDate.getMonth(),
    rekapIuranYear: nowDate.getFullYear(),
    riwayatFilterJenis: '',
    riwayatFilterTahun: '',
    riwayatFilterBulan: '',
    role: 'peserta',
    adminUser: null,
    darkMode: false,
    transaksi: [],
    kategori: [...DEFAULT_KATEGORI],
    anggota: [...DEFAULT_ANGGOTA],
    pengaturan: {
      nama_aplikasi: CONFIG.APP_NAME,
      instansi: CONFIG.INSTANSI,
      target_bulanan: CONFIG.DEFAULT_TARGET_BULANAN,
      iuran_rutin: CONFIG.DEFAULT_IURAN_RUTIN
    },
    sheet: {
      mode: 'satuan',
      flowJenis: 'Pemasukan',
      jenis: 'Pemasukan',
      nominalStr: '0',
      kategori: 'Sumbangan',
      tanggal: todayIso(),
      selectedAnggota: '',
      selectedMonths: [],
      iuranYear: nowDate.getFullYear(),
      fotoBase64: '',
      fotoUrl: '',
      editingId: null,
      batchCart: []
    },
    pinBuffer: '',
    currentNotaTx: null,
    entityContext: null
  };

  const el = (id) => document.getElementById(id);

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.transaksi)) state.transaksi = parsed.transaksi;
      if (Array.isArray(parsed.kategori) && parsed.kategori.length) state.kategori = parsed.kategori;
      if (Array.isArray(parsed.anggota) && parsed.anggota.length) state.anggota = parsed.anggota;
      if (parsed.pengaturan) state.pengaturan = { ...state.pengaturan, ...parsed.pengaturan };
      if (parsed.darkMode) state.darkMode = Boolean(parsed.darkMode);
      if (parsed.adminUser && parsed.role === 'admin') {
        state.adminUser = parsed.adminUser;
        state.role = 'admin';
      }
    } catch (err) {
      showToast('Gagal memuat cache lokal');
    }
  }

  function saveLocalState() {
    const payload = {
      transaksi: state.transaksi,
      kategori: state.kategori,
      anggota: state.anggota,
      pengaturan: state.pengaturan,
      darkMode: state.darkMode,
      role: state.role,
      adminUser: state.adminUser
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  function formatRp(num) {
    const n = Math.round(Number(num) || 0);
    return 'Rp ' + n.toLocaleString('id-ID');
  }

  function formatDateId(isoDate) {
    if (!isoDate) return '-';
    const parts = String(isoDate).slice(0, 10).split('-');
    if (parts.length !== 3) return isoDate;
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parseInt(parts[2], 10)} ${MONTHS_SHORT[mIdx] || parts[1]} ${parts[0]}`;
  }

  function todayIso() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function getActiveMonthKey() {
    return `${state.activeYear}-${String(state.activeMonth + 1).padStart(2, '0')}`;
  }

  function showToast(msg) {
    const toast = el('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2600);
  }

  function applyThemeAndRole() {
    document.body.classList.toggle('dark-mode', state.darkMode);
    document.body.classList.toggle('role-admin', state.role === 'admin');
    document.body.classList.toggle('role-peserta', state.role !== 'admin');

    const metaTheme = el('meta-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.darkMode ? '#1a1d24' : '#EFF1F5');
    }

    const switchBtn = el('btn-toggle-theme');
    if (switchBtn) {
      switchBtn.setAttribute('aria-checked', state.darkMode ? 'true' : 'false');
    }
    const themeLabel = el('theme-status-label');
    if (themeLabel) {
      themeLabel.textContent = state.darkMode ? 'Dark Mode' : 'Light Mode';
    }

    const pillText = el('role-pill-text');
    const pillBtn = el('role-pill-btn');
    if (state.role === 'admin' && state.adminUser) {
      pillText.textContent = `Admin · ${state.adminUser.nama}`;
      pillBtn.className = 'role-pill role-pill-admin';
    } else {
      pillText.textContent = 'Anggota';
      pillBtn.className = 'role-pill role-pill-peserta';
    }

    const akunName = el('akun-role-name');
    const akunAvatar = el('akun-avatar');
    const btnLogin = el('btn-admin-login');
    const btnLogout = el('btn-admin-logout');
    const adminPanels = el('admin-only-panels');

    const btnLaporan = el('btn-open-laporan');
    const btnCopyRekap = el('btn-copy-wa-rekap');
    if (state.role === 'admin' && state.adminUser) {
      akunName.textContent = `Admin: ${state.adminUser.nama}`;
      akunAvatar.textContent = state.adminUser.nama.charAt(0).toUpperCase();
      btnLogin.classList.add('hidden');
      btnLogout.classList.remove('hidden');
      adminPanels.classList.remove('hidden');
      if (btnLaporan) btnLaporan.classList.remove('hidden');
      if (btnCopyRekap) {
        btnCopyRekap.classList.remove('neu-btn-accent', 'full-span');
      }
    } else {
      akunName.textContent = 'Anggota (Mode Lihat)';
      akunAvatar.textContent = 'A';
      btnLogin.classList.remove('hidden');
      btnLogout.classList.add('hidden');
      adminPanels.classList.add('hidden');
      if (btnLaporan) btnLaporan.classList.add('hidden');
      if (btnCopyRekap) {
        btnCopyRekap.classList.add('neu-btn-accent', 'full-span');
      }
    }
  }

  async function apiGet(params) {
    if (!CONFIG.GAS_WEB_APP_URL) return null;
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${CONFIG.GAS_WEB_APP_URL}?${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    return res.json();
  }

  async function apiPost(payload) {
    if (!CONFIG.GAS_WEB_APP_URL) return null;
    const res = await fetch(CONFIG.GAS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    return res.json();
  }

  async function autoFetchFromGas(manual = false) {
    if (!CONFIG.GAS_WEB_APP_URL) {
      if (manual) showToast('Mode lokal aktif (URL GAS belum diisi di config.js)');
      return;
    }
    const syncBtn = el('btn-sync-now');
    syncBtn.classList.add('spinning');
    try {
      const data = await apiGet({ action: 'sync' });
      if (data && (data.status === 'ok' || Array.isArray(data.transaksi))) {
        state.transaksi = Array.isArray(data.transaksi) ? data.transaksi : [];
        if (Array.isArray(data.kategori) && data.kategori.length) state.kategori = data.kategori;
        if (Array.isArray(data.anggota) && data.anggota.length) state.anggota = data.anggota;
        if (data.pengaturan) {
          state.pengaturan = {
            ...state.pengaturan,
            ...data.pengaturan,
            target_bulanan: Number(data.pengaturan.target_bulanan) || CONFIG.DEFAULT_TARGET_BULANAN,
            iuran_rutin: Number(data.pengaturan.iuran_rutin) || CONFIG.DEFAULT_IURAN_RUTIN
          };
        }
        saveLocalState();
        renderAll();
        if (manual) showToast('Data tersinkronisasi');
      } else {
        console.error('autoFetchFromGas invalid response:', data);
        if (manual) showToast('Respons server tidak valid');
      }
    } catch (err) {
      console.error('autoFetchFromGas error:', err);
      if (manual) showToast('Gagal sinkronisasi dengan server');
    } finally {
      syncBtn.classList.remove('spinning');
    }
  }

  function switchTab(tabName) {
    state.tab = tabName;
    const titles = { home: 'Home', riwayat: 'Riwayat', rekap: 'Rekap', akun: 'Akun' };
    el('header-tab-title').textContent = titles[tabName] || 'Home';

    document.querySelectorAll('.tab-view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `tab-${tabName}`);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderAll();
  }

  function parsePeriodeKasRutin(tx) {
    if (!tx || tx.kategori !== 'Kas Rutin' || tx.jenis !== 'Pemasukan') return [];
    const note = String(tx.catatan || '').trim();
    const tgl = String(tx.tanggal || '').slice(0, 10);
    const defaultYear = /^\d{4}/.test(tgl) ? parseInt(tgl.slice(0, 4), 10) : nowDate.getFullYear();
    const defaultMonth = /^\d{4}-\d{2}/.test(tgl) ? parseInt(tgl.slice(5, 7), 10) : (nowDate.getMonth() + 1);

    const tagMatch = note.match(/Iuran:\s*([0-9,\-\s]+)/i);
    if (tagMatch && tagMatch[1]) {
      const tagged = tagMatch[1]
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^\d{4}-\d{2}$/.test(s))
        .map((ym) => ({
          tahun: parseInt(ym.slice(0, 4), 10),
          bulan: parseInt(ym.slice(5, 7), 10)
        }));
      if (tagged.length) return tagged;
    }

    const monthDict = {
      januari: 1, jan: 1,
      februari: 2, feb: 2,
      maret: 3, mar: 3,
      april: 4, apr: 4,
      mei: 5,
      juni: 6, jun: 6,
      juli: 7, jul: 7,
      agustus: 8, agu: 8, ags: 8,
      september: 9, sep: 9,
      oktober: 10, okt: 10,
      november: 11, nov: 11,
      desember: 12, des: 12
    };

    const lower = note.toLowerCase();
    const yearMatches = lower.match(/\b(20\d{2})\b/g);
    const noteYear = yearMatches && yearMatches.length ? parseInt(yearMatches[yearMatches.length - 1], 10) : defaultYear;

    const results = [];
    const seen = new Set();
    const pushPair = (tahun, bulan) => {
      if (bulan < 1 || bulan > 12) return;
      const key = `${tahun}-${bulan}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ tahun, bulan });
      }
    };

    const monthNamesPattern = Object.keys(monthDict).sort((a, b) => b.length - a.length).join('|');
    const rangeRegex = new RegExp(`\\b(${monthNamesPattern})\\b\\s*(?:-|–|s\\/d|sd|sampai)\\s*\\b(${monthNamesPattern})\\b(?:\\s*(20\\d{2}))?`, 'gi');

    let matchedRange = false;
    let mRange;
    while ((mRange = rangeRegex.exec(lower)) !== null) {
      matchedRange = true;
      const startM = monthDict[mRange[1].toLowerCase()];
      const endM = monthDict[mRange[2].toLowerCase()];
      const y = mRange[3] ? parseInt(mRange[3], 10) : noteYear;
      if (startM && endM) {
        if (startM <= endM) {
          for (let m = startM; m <= endM; m++) pushPair(y, m);
        } else {
          for (let m = startM; m <= 12; m++) pushPair(y, m);
          for (let m = 1; m <= endM; m++) pushPair(y + 1, m);
        }
      }
    }

    if (!matchedRange) {
      const singleRegex = new RegExp(`\\b(${monthNamesPattern})\\b(?:\\s*(20\\d{2}))?`, 'gi');
      let mSingle;
      while ((mSingle = singleRegex.exec(lower)) !== null) {
        const mNum = monthDict[mSingle[1].toLowerCase()];
        const y = mSingle[2] ? parseInt(mSingle[2], 10) : noteYear;
        if (mNum) pushPair(y, mNum);
      }
    }

    if (results.length) return results;
    return [{ tahun: defaultYear, bulan: defaultMonth }];
  }

  function extractIuranMonths(tx) {
    const pairs = parsePeriodeKasRutin(tx);
    return pairs.map((p) => `${p.tahun}-${String(p.bulan).padStart(2, '0')}`);
  }

  function formatPeriodeLabel(ymList) {
    if (!ymList.length) return '-';
    const sorted = [...ymList].sort();
    return sorted
      .map((ym) => {
        const [y, m] = ym.split('-');
        return `${MONTHS_SHORT[parseInt(m, 10) - 1]} ${y}`;
      })
      .join(', ');
  }

  function createTxItemElement(tx) {
    const div = document.createElement('div');
    div.className = 'tx-item';
    const isIn = tx.jenis === 'Pemasukan';
    const sign = isIn ? '+' : '-';
    const badgeIcon = isIn ? '↓' : '↑';
    const subParts = [tx.kategori];
    if (tx.lokasi) subParts.push(tx.lokasi);
    if (tx.foto_url) subParts.push('📷');

    div.innerHTML = `
      <div class="tx-left">
        <div class="tx-icon-box ${isIn ? 'tx-icon-in' : 'tx-icon-out'}">${badgeIcon}</div>
        <div class="tx-meta">
          <div class="tx-title">${escapeHtml(tx.nama || tx.kategori)}</div>
          <div class="tx-sub">${escapeHtml(subParts.join(' · '))}</div>
        </div>
      </div>
      <div class="tx-right">
        <div class="tx-amount ${isIn ? 'stat-in' : 'stat-out'}">${sign} ${formatRp(tx.nominal)}</div>
        <div class="tx-date">${formatDateId(tx.tanggal)}</div>
      </div>
    `;
    div.addEventListener('click', () => openDetailModal(tx));
    return div;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderHome() {
    const mKey = getActiveMonthKey();
    el('home-active-month-label').textContent = `${MONTHS_ID[state.activeMonth]} ${state.activeYear}`;

    let totalIn = 0;
    let totalOut = 0;
    let monthIn = 0;
    let monthOut = 0;

    state.transaksi.forEach((tx) => {
      const nom = Number(tx.nominal) || 0;
      const isMonth = String(tx.tanggal || '').slice(0, 7) === mKey;
      if (tx.jenis === 'Pemasukan') {
        totalIn += nom;
        if (isMonth) monthIn += nom;
      } else {
        totalOut += nom;
        if (isMonth) monthOut += nom;
      }
    });

    el('home-total-saldo').textContent = formatRp(totalIn - totalOut);
    el('home-month-in').textContent = formatRp(monthIn);
    el('home-month-out').textContent = formatRp(monthOut);

    const target = Number(state.pengaturan.target_bulanan) || 500000;
    const pct = Math.min(100, Math.round((monthIn / target) * 100));
    el('home-target-badge').textContent = `Target ${pct}%`;
    el('home-target-bar').style.width = `${pct}%`;

    const recent = [...state.transaksi]
      .filter((tx) => String(tx.tanggal || '').slice(0, 7) === mKey)
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 8);

    const listEl = el('home-recent-list');
    listEl.innerHTML = '';
    if (!recent.length) {
      listEl.innerHTML = '<div class="empty-state">Belum ada transaksi di bulan ini.</div>';
      return;
    }
    recent.forEach((tx) => listEl.appendChild(createTxItemElement(tx)));
  }

  function renderRiwayat() {
    el('riwayat-jenis-label').textContent = state.riwayatFilterJenis || 'Semua Jenis';
    el('riwayat-tahun-label').textContent = state.riwayatFilterTahun || 'Semua Tahun';
    if (state.riwayatFilterBulan) {
      const mIdx = parseInt(state.riwayatFilterBulan, 10) - 1;
      el('riwayat-bulan-label').textContent = MONTHS_SHORT[mIdx] || state.riwayatFilterBulan;
    } else {
      el('riwayat-bulan-label').textContent = 'Semua Bulan';
    }

    const q = el('riwayat-search').value.trim().toLowerCase();
    const fJenis = state.riwayatFilterJenis;
    const fTahun = state.riwayatFilterTahun;
    const fBulan = state.riwayatFilterBulan;

    const filtered = state.transaksi
      .filter((tx) => {
        const tgl = String(tx.tanggal || '');
        if (fJenis && tx.jenis !== fJenis) return false;
        if (fTahun && tgl.slice(0, 4) !== fTahun) return false;
        if (fBulan && tgl.slice(5, 7) !== fBulan) return false;
        if (q) {
          const hay = `${tx.nama} ${tx.kategori} ${tx.lokasi} ${tx.catatan}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));

    const listEl = el('riwayat-list');
    listEl.innerHTML = '';
    if (!filtered.length) {
      listEl.innerHTML = '<div class="empty-state">Tidak ada transaksi yang sesuai filter.</div>';
      return;
    }
    filtered.forEach((tx) => listEl.appendChild(createTxItemElement(tx)));
  }

  function renderRekap() {
    const mKey = getActiveMonthKey();
    el('rekap-active-month-label').textContent = `${MONTHS_ID[state.activeMonth]} ${state.activeYear}`;

    const monthTxs = state.transaksi.filter((tx) => String(tx.tanggal || '').slice(0, 7) === mKey);
    let mIn = 0;
    let mOut = 0;
    const catMap = {};

    monthTxs.forEach((tx) => {
      const nom = Number(tx.nominal) || 0;
      if (tx.jenis === 'Pemasukan') mIn += nom;
      else mOut += nom;

      const cKey = `${tx.jenis} · ${tx.kategori}`;
      catMap[cKey] = (catMap[cKey] || 0) + nom;
    });

    el('rekap-in').textContent = formatRp(mIn);
    el('rekap-out').textContent = formatRp(mOut);
    el('rekap-net').textContent = formatRp(mIn - mOut);

    el('rekap-iuran-year-label').textContent = state.rekapIuranYear;

    const monList = el('monitoring-iuran-list');
    monList.innerHTML = '';
    const activeMembers = state.anggota.filter((a) => String(a.status).toLowerCase() === 'aktif');

    const isAdmin = state.role === 'admin';
    activeMembers.forEach((member) => {
      const paidMap = {};
      state.transaksi.forEach((tx) => {
        if (
          tx.jenis === 'Pemasukan' &&
          tx.kategori === 'Kas Rutin' &&
          String(tx.nama || '').trim().toLowerCase() === String(member.nama).trim().toLowerCase()
        ) {
          parsePeriodeKasRutin(tx).forEach((p) => {
            if (p.tahun === Number(state.rekapIuranYear)) {
              const ym = `${p.tahun}-${String(p.bulan).padStart(2, '0')}`;
              paidMap[ym] = tx;
            }
          });
        }
      });

      const count = Object.keys(paidMap).length;
      const statusText = count >= 12 ? '12/12 bulan — Lunas' : `${count}/12 bulan`;
      const card = document.createElement('div');
      card.className = 'monitoring-card';

      const monthsWrap = document.createElement('div');
      monthsWrap.className = 'monitoring-months';

      for (let m = 0; m < 12; m++) {
        const ym = `${state.rekapIuranYear}-${String(m + 1).padStart(2, '0')}`;
        const paidTx = paidMap[ym] || null;
        const pill = document.createElement(isAdmin ? 'button' : 'div');
        if (isAdmin) pill.type = 'button';
        pill.className = `mon-pill ${paidTx ? 'paid' : ''} ${isAdmin ? 'interactive' : ''}`;
        pill.textContent = MONTHS_SHORT[m];
        if (isAdmin) {
          pill.addEventListener('click', () => {
            if (paidTx) {
              openInputSheetForEdit(paidTx);
            } else {
              openKasRutinForMemberMonth(member.nama, Number(state.rekapIuranYear), ym);
            }
          });
        }
        monthsWrap.appendChild(pill);
      }

      card.innerHTML = `
        <div class="monitoring-top">
          <span class="monitoring-name">${escapeHtml(member.nama)}</span>
          <span class="monitoring-status">${statusText}</span>
        </div>
      `;
      card.appendChild(monthsWrap);
      monList.appendChild(card);
    });

    const catEl = el('rekap-kategori-list');
    const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
    catEl.innerHTML = catEntries.length
      ? catEntries
          .map(([k, v]) => `<div class="breakdown-row"><span>${escapeHtml(k)}</span><strong>${formatRp(v)}</strong></div>`)
          .join('')
      : '<div class="empty-state">Belum ada data kategori bulan ini.</div>';
  }

  function renderAkun() {
    el('set-iuran-rutin').value = state.pengaturan.iuran_rutin;
    el('set-target-bulanan').value = state.pengaturan.target_bulanan;

    const angList = el('akun-anggota-list');
    angList.innerHTML = '';
    state.anggota.forEach((a) => {
      const row = document.createElement('div');
      row.className = 'manage-row';
      row.innerHTML = `
        <div class="manage-row-info">
          <div class="manage-row-title">${escapeHtml(a.nama)}</div>
          <div class="manage-row-sub">${escapeHtml(a.jabatan || 'Anggota PK')} · ${escapeHtml(a.status)}</div>
        </div>
        <div class="manage-row-actions">
          <button type="button" class="neu-btn-sm btn-edit-ang">Edit</button>
          <button type="button" class="neu-btn-sm btn-del-ang">Hapus</button>
        </div>
      `;
      row.querySelector('.btn-edit-ang').addEventListener('click', () => openAnggotaModal(a));
      row.querySelector('.btn-del-ang').addEventListener('click', () => deleteAnggota(a.id));
      angList.appendChild(row);
    });

    const katList = el('akun-kategori-list');
    katList.innerHTML = '';
    state.kategori.forEach((k) => {
      const row = document.createElement('div');
      row.className = 'manage-row';
      row.innerHTML = `
        <div class="manage-row-info">
          <div class="manage-row-title">${escapeHtml(k.nama)}</div>
          <div class="manage-row-sub">${escapeHtml(k.jenis)}</div>
        </div>
        <div class="manage-row-actions">
          <button type="button" class="neu-btn-sm btn-del-kat">Hapus</button>
        </div>
      `;
      row.querySelector('.btn-del-kat').addEventListener('click', () => deleteKategori(k.id));
      katList.appendChild(row);
    });
  }

  function renderAll() {
    applyThemeAndRole();
    renderHome();
    renderRiwayat();
    renderRekap();
    renderAkun();
  }

  function openModal(modalId) {
    el('modal-backdrop').classList.remove('hidden');
    document.querySelectorAll('.neu-modal').forEach((m) => {
      m.classList.toggle('hidden', m.id !== modalId);
    });
  }

  function closeAllModals() {
    el('modal-backdrop').classList.add('hidden');
    document.querySelectorAll('.neu-modal').forEach((m) => m.classList.add('hidden'));
  }

  function openMonthPicker() {
    let mpYear = state.activeYear;
    const renderMp = () => {
      el('mp-year-label').textContent = mpYear;
      const grid = el('mp-grid');
      grid.innerHTML = '';
      MONTHS_SHORT.forEach((mName, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `mp-item ${mpYear === state.activeYear && idx === state.activeMonth ? 'active' : ''}`;
        btn.textContent = mName;
        btn.addEventListener('click', () => {
          state.activeYear = mpYear;
          state.activeMonth = idx;
          closeAllModals();
          renderAll();
        });
        grid.appendChild(btn);
      });
    };
    el('mp-prev-year').onclick = () => { mpYear--; renderMp(); };
    el('mp-next-year').onclick = () => { mpYear++; renderMp(); };
    renderMp();
    openModal('modal-month');
  }

  function openTop3Modal() {
    const mKey = getActiveMonthKey();
    const targetRole = state.role;
    const roleLabel = targetRole === 'admin' ? 'Admin' : 'Anggota';
    el('top3-title').textContent = `3 Transaksi Terbesar (${roleLabel})`;

    const items = state.transaksi
      .filter((tx) => {
        const isMonth = String(tx.tanggal || '').slice(0, 7) === mKey;
        const txRole = String(tx.peran || 'peserta').toLowerCase();
        return isMonth && txRole === targetRole;
      })
      .sort((a, b) => (Number(b.nominal) || 0) - (Number(a.nominal) || 0))
      .slice(0, 3);

    const listEl = el('top3-list');
    listEl.innerHTML = '';
    if (!items.length) {
      listEl.innerHTML = `<div class="empty-state">Belum ada transaksi ${roleLabel} di bulan ${MONTHS_ID[state.activeMonth]}.</div>`;
    } else {
      items.forEach((tx) => listEl.appendChild(createTxItemElement(tx)));
    }
    openModal('modal-top3');
  }

  function openPinModal() {
    state.pinBuffer = '';
    updatePinDots();
    openModal('modal-pin');
  }

  function updatePinDots() {
    const spans = el('pin-dots').querySelectorAll('span');
    spans.forEach((s, i) => s.classList.toggle('filled', i < state.pinBuffer.length));
  }

  async function verifyAdminPin(pin) {
    if (CONFIG.GAS_WEB_APP_URL) {
      try {
        const res = await apiGet({ action: 'verifyPin', pin });
        if (res && res.status === 'ok') {
          if (res.valid) {
            state.role = 'admin';
            state.adminUser = res.admin;
            saveLocalState();
            closeAllModals();
            renderAll();
            showToast(`Selamat datang, Admin ${res.admin.nama}`);
            return;
          }
          showToast('PIN Admin salah');
          state.pinBuffer = '';
          updatePinDots();
          return;
        }
      } catch (err) {
        console.error('verifyAdminPin error:', err);
        showToast('Gagal verifikasi ke server, mencoba lokal');
      }
    }

    const fallbackAdmins = {
      '1221': { id: 'ADM01', nama: 'Refin Dragus Pratama' },
      '3321': { id: 'ADM02', nama: 'Afifah Sholihah' }
    };
    if (fallbackAdmins[pin]) {
      state.role = 'admin';
      state.adminUser = fallbackAdmins[pin];
      saveLocalState();
      closeAllModals();
      renderAll();
      showToast(`Selamat datang, Admin ${fallbackAdmins[pin].nama}`);
    } else {
      showToast('PIN Admin salah');
      state.pinBuffer = '';
      updatePinDots();
    }
  }

  function openDetailModal(tx) {
    const content = el('detail-content');
    const isIn = tx.jenis === 'Pemasukan';
    content.innerHTML = `
      <div class="detail-row"><span>ID</span><strong>${escapeHtml(tx.id)}</strong></div>
      <div class="detail-row"><span>Tanggal</span><strong>${formatDateId(tx.tanggal)}</strong></div>
      <div class="detail-row"><span>Jenis</span><strong>${escapeHtml(tx.jenis)}</strong></div>
      <div class="detail-row"><span>Kategori</span><strong>${escapeHtml(tx.kategori)}</strong></div>
      <div class="detail-row"><span>Nama</span><strong>${escapeHtml(tx.nama)}</strong></div>
      <div class="detail-row"><span>Nominal</span><strong class="${isIn ? 'stat-in' : 'stat-out'}">${formatRp(tx.nominal)}</strong></div>
      ${tx.lokasi ? `<div class="detail-row"><span>Kegiatan / Toko</span><strong>${escapeHtml(tx.lokasi)}</strong></div>` : ''}
      ${tx.catatan ? `<div class="detail-row"><span>Catatan</span><strong>${escapeHtml(tx.catatan)}</strong></div>` : ''}
      ${tx.foto_url ? `<img src="${escapeHtml(tx.foto_url)}" class="detail-photo" alt="Foto Nota">` : ''}
    `;

    const actions = el('detail-actions');
    actions.innerHTML = '';

    if (tx.jenis === 'Pemasukan' && tx.kategori === 'Kas Rutin') {
      const btnNota = document.createElement('button');
      btnNota.type = 'button';
      btnNota.className = 'neu-btn neu-btn-accent';
      btnNota.textContent = 'Nota Iuran Digital';
      btnNota.onclick = () => openNotaModal(tx);
      actions.appendChild(btnNota);
    }

    if (state.role === 'admin') {
      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.className = 'neu-btn';
      btnEdit.textContent = 'Edit';
      btnEdit.onclick = () => {
        closeAllModals();
        openInputSheetForEdit(tx);
      };
      actions.appendChild(btnEdit);

      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'neu-btn';
      btnDel.style.color = 'var(--danger)';
      btnDel.textContent = 'Hapus';
      btnDel.onclick = () => deleteTransaksi(tx.id);
      actions.appendChild(btnDel);
    }

    openModal('modal-detail');
  }

  function openNotaModal(tx) {
    state.currentNotaTx = tx;
    const canvas = el('nota-canvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#EFF1F5';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, 40, 40, w - 80, h - 80, 32);
    ctx.fill();

    ctx.fillStyle = '#10B981';
    roundRect(ctx, 40, 40, w - 80, 140, 32);
    ctx.fill();
    ctx.fillRect(40, 130, w - 80, 50);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TANDA TERIMA KAS PK', w / 2, 102);
    ctx.font = '600 18px sans-serif';
    ctx.fillText('Bidang Pencegahan & Kesiapsiagaan — BPBD Kab. OKU Timur', w / 2, 142);

    const months = extractIuranMonths(tx);
    const periodeText = `${formatPeriodeLabel(months)} (${months.length || 1} bulan)`;
    const adminName = (state.adminUser && state.adminUser.nama) ? state.adminUser.nama : 'Admin Kas PK';

    const rows = [
      ['No. Nota', tx.id],
      ['Nama Anggota', tx.nama || '-'],
      ['Periode Iuran', periodeText],
      ['Nominal', formatRp(tx.nominal)],
      ['Tanggal', formatDateId(tx.tanggal)],
      ['Penerima', adminName]
    ];

    ctx.textAlign = 'left';
    let y = 250;
    rows.forEach(([label, val]) => {
      ctx.fillStyle = '#64748B';
      ctx.font = '600 20px sans-serif';
      ctx.fillText(label, 80, y);

      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(String(val), 80, y + 32, w - 160);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(80, y + 48, w - 160, 2);
      y += 86;
    });

    ctx.fillStyle = '#059669';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LUNAS — TERCATAT DI APLIKASI KAS PK', w / 2, h - 90);

    openModal('modal-nota');
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function openCustomPicker(title, options, currentVal, onSelect) {
    el('picker-modal-title').textContent = title;
    const list = el('picker-modal-list');
    list.innerHTML = '';
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `picker-option ${String(opt.value) === String(currentVal) ? 'active' : ''}`;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        closeAllModals();
        onSelect(opt.value);
      });
      list.appendChild(btn);
    });
    openModal('modal-picker');
  }

  function openCustomDatePicker(currentIso, onSelect) {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(currentIso) ? currentIso : todayIso();
    let [dpYear, dpMonth] = base.split('-').map((n) => parseInt(n, 10));
    dpMonth -= 1;

    const renderDp = () => {
      el('dp-month-label').textContent = `${MONTHS_ID[dpMonth]} ${dpYear}`;
      const grid = el('dp-days-grid');
      grid.innerHTML = '';
      const firstDay = new Date(dpYear, dpMonth, 1).getDay();
      const daysInMonth = new Date(dpYear, dpMonth + 1, 0).getDate();

      for (let i = 0; i < firstDay; i++) {
        const empty = document.createElement('div');
        empty.className = 'dp-day empty';
        grid.appendChild(empty);
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${dpYear}-${String(dpMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dp-day ${iso === base ? 'selected' : ''}`;
        btn.textContent = d;
        btn.addEventListener('click', () => {
          closeAllModals();
          onSelect(iso);
        });
        grid.appendChild(btn);
      }
    };

    el('dp-prev-month').onclick = () => {
      dpMonth--;
      if (dpMonth < 0) { dpMonth = 11; dpYear--; }
      renderDp();
    };
    el('dp-next-month').onclick = () => {
      dpMonth++;
      if (dpMonth > 11) { dpMonth = 0; dpYear++; }
      renderDp();
    };
    el('dp-today-btn').onclick = () => {
      closeAllModals();
      onSelect(todayIso());
    };
    renderDp();
    openModal('modal-datepicker');
  }

  function buildNotaNarasi(tx) {
    const months = extractIuranMonths(tx);
    const periodeLabel = formatPeriodeLabel(months);
    const jumlahBulan = months.length || 1;
    const adminName = (state.adminUser && state.adminUser.nama) ? state.adminUser.nama : 'Admin Kas PK';

    return [
      '*TANDA TERIMA KAS PK*',
      '*Bidang Pencegahan dan Kesiapsiagaan — BPBD Kab. OKU Timur*',
      '',
      `* No. Nota: *${tx.id}*`,
      `* Nama Anggota: *${tx.nama}*`,
      `* Periode Iuran: *${periodeLabel} (${jumlahBulan} bulan)*`,
      `* Nominal: *${formatRp(tx.nominal)}*`,
      `* Tanggal: *${formatDateId(tx.tanggal)}*`,
      `* Penerima: *${adminName}*`,
      '',
      'Terima kasih atas partisipasinya. Data pembayaran telah tercatat di aplikasi *Kas PK*.'
    ].join('\n');
  }

  function shareNotaWa() {
    const tx = state.currentNotaTx;
    if (!tx) return;
    const narasiVersi1 = buildNotaNarasi(tx);

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(narasiVersi1).catch(() => {});
    }
    showToast('Narasi disalin — tinggal tempel di pesan WA');

    const filename = `nota-kpk-${tx.id}.png`;
    el('nota-canvas').toBlob(async (blob) => {
      if (!blob) {
        window.open(`https://wa.me/?text=${encodeURIComponent(narasiVersi1)}`, '_blank');
        return;
      }
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'Tanda Terima Kas PK',
            text: narasiVersi1
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      downloadBlob(blob, filename);
      window.open(`https://wa.me/?text=${encodeURIComponent(narasiVersi1)}`, '_blank');
    }, 'image/png');
  }

  function shareNotaWaText() {
    const tx = state.currentNotaTx;
    if (!tx) return;
    const narasiVersi1 = buildNotaNarasi(tx);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(narasiVersi1).catch(() => {});
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(narasiVersi1)}`, '_blank');
  }

  function openKasRutinForMemberMonth(memberName, year, ym) {
    if (state.role !== 'admin') {
      showToast('Login Admin diperlukan');
      openPinModal();
      return;
    }
    state.sheet.editingId = null;
    state.sheet.mode = 'satuan';
    state.sheet.flowJenis = 'Kas Rutin';
    state.sheet.jenis = 'Pemasukan';
    state.sheet.kategori = 'Kas Rutin';
    state.sheet.tanggal = todayIso();
    state.sheet.selectedAnggota = memberName;
    state.sheet.iuranYear = year;
    state.sheet.selectedMonths = [ym];
    state.sheet.fotoBase64 = '';
    state.sheet.fotoUrl = '';

    el('tx-tanggal-label').textContent = formatDateId(state.sheet.tanggal);
    el('tx-nama').value = memberName;
    el('tx-lokasi').value = '';
    el('tx-catatan').value = '';
    el('foto-preview-box').classList.add('hidden');

    setSheetMode('satuan');
    setSheetJenis('Kas Rutin', false);
    showSheetStep(2);
    el('input-sheet-backdrop').classList.remove('hidden');
  }

  function openInputSheet() {
    if (state.role !== 'admin') {
      showToast('Login Admin diperlukan untuk mencatat transaksi');
      openPinModal();
      return;
    }
    state.sheet.editingId = null;
    state.sheet.nominalStr = '0';
    state.sheet.fotoBase64 = '';
    state.sheet.fotoUrl = '';
    state.sheet.tanggal = todayIso();
    state.sheet.selectedMonths = [`${state.activeYear}-${String(state.activeMonth + 1).padStart(2, '0')}`];
    state.sheet.iuranYear = state.activeYear;
    const activeMembers = state.anggota.filter((a) => String(a.status).toLowerCase() === 'aktif');
    state.sheet.selectedAnggota = activeMembers[0] ? activeMembers[0].nama : '';

    el('tx-tanggal-label').textContent = formatDateId(state.sheet.tanggal);
    el('tx-nama').value = '';
    el('tx-lokasi').value = '';
    el('tx-catatan').value = '';
    el('foto-preview-box').classList.add('hidden');

    setSheetMode(state.sheet.mode);
    setSheetJenis('Pemasukan', false);
    updateNumpadDisplay();
    showSheetStep(1);
    el('input-sheet-backdrop').classList.remove('hidden');
  }

  function openInputSheetForEdit(tx) {
    state.sheet.editingId = tx.id;
    state.sheet.mode = 'satuan';
    const isKasRutin = tx.jenis === 'Pemasukan' && tx.kategori === 'Kas Rutin';
    state.sheet.flowJenis = isKasRutin ? 'Kas Rutin' : tx.jenis;
    state.sheet.jenis = tx.jenis;
    state.sheet.nominalStr = String(Math.round(Number(tx.nominal) || 0));
    state.sheet.kategori = tx.kategori;
    state.sheet.tanggal = String(tx.tanggal || todayIso()).slice(0, 10);
    state.sheet.selectedAnggota = tx.nama || '';
    state.sheet.fotoBase64 = '';
    state.sheet.fotoUrl = tx.foto_url || '';
    state.sheet.selectedMonths = extractIuranMonths(tx);

    el('tx-tanggal-label').textContent = formatDateId(state.sheet.tanggal);
    el('tx-nama').value = tx.nama || '';
    el('tx-lokasi').value = tx.lokasi || '';
    el('tx-catatan').value = String(tx.catatan || '').replace(/Iuran:\s*[0-9,\-\s]+\|?/i, '').trim();

    if (tx.foto_url) {
      el('foto-preview-img').src = tx.foto_url;
      el('foto-preview-box').classList.remove('hidden');
    } else {
      el('foto-preview-box').classList.add('hidden');
    }

    setSheetMode('satuan');
    setSheetJenis(state.sheet.flowJenis, false);
    updateNumpadDisplay();
    showSheetStep(2);
    el('input-sheet-backdrop').classList.remove('hidden');
  }

  function closeInputSheet() {
    el('input-sheet-backdrop').classList.add('hidden');
  }

  function showSheetStep(step) {
    el('sheet-step-1').classList.toggle('active', step === 1);
    el('sheet-step-2').classList.toggle('active', step === 2);
    el('sheet-step-batch-review').classList.toggle('active', step === 3);

    if (step === 2) {
      renderStep2();
    } else if (step === 3) {
      renderBatchReview();
    }
  }

  function setSheetMode(mode) {
    state.sheet.mode = mode;
    document.querySelectorAll('[data-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    const isBatch = mode === 'batch';
    el('batch-pill-bar').classList.toggle('hidden', !isBatch);
    el('batch-count-label').textContent = `Keranjang: ${state.sheet.batchCart.length} item`;
    el('step2-footer-satuan').classList.toggle('hidden', isBatch);
    el('step2-footer-batch').classList.toggle('hidden', !isBatch);
  }

  function setSheetJenis(flowJenis, autoAdvance = true) {
    state.sheet.flowJenis = flowJenis;
    document.querySelectorAll('[data-jenis]').forEach((b) => {
      b.classList.toggle('active', b.dataset.jenis === flowJenis);
    });

    if (flowJenis === 'Kas Rutin') {
      state.sheet.jenis = 'Pemasukan';
      state.sheet.kategori = 'Kas Rutin';
      if (autoAdvance) {
        showSheetStep(2);
      }
      return;
    }

    state.sheet.jenis = flowJenis;
    const cats = state.kategori.filter((k) => k.jenis === flowJenis && !(flowJenis === 'Pemasukan' && k.nama === 'Kas Rutin'));
    if (!cats.some((c) => c.nama === state.sheet.kategori)) {
      state.sheet.kategori = cats[0] ? cats[0].nama : 'Lainnya';
    }
  }

  function updateNumpadDisplay() {
    const val = parseInt(state.sheet.nominalStr, 10) || 0;
    el('numpad-value').textContent = val.toLocaleString('id-ID');
  }

  function handleNumpadKey(key) {
    let s = state.sheet.nominalStr;
    if (key === 'clear') {
      s = '0';
    } else if (key === 'back') {
      s = s.length > 1 ? s.slice(0, -1) : '0';
    } else if (key === '000') {
      if (s !== '0' && s.length < 10) s += '000';
    } else {
      if (s === '0') s = key;
      else if (s.length < 11) s += key;
    }
    state.sheet.nominalStr = s;
    updateNumpadDisplay();
  }

  function renderStep2() {
    const isKasRutin = state.sheet.flowJenis === 'Kas Rutin';
    const nominal = parseInt(state.sheet.nominalStr, 10) || 0;
    el('step2-nominal-preview').textContent = formatRp(nominal);
    el('step2-jenis-badge').textContent = isKasRutin ? 'Kas Rutin' : state.sheet.jenis;
    el('btn-step2-back').textContent = isKasRutin ? '← Jenis' : '← Nominal';
    el('tx-tanggal-label').textContent = formatDateId(state.sheet.tanggal);

    const carousel = el('kategori-carousel');
    carousel.innerHTML = '';

    if (isKasRutin) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'kat-chip active locked';
      chip.textContent = 'Kas Rutin';
      carousel.appendChild(chip);
    } else {
      const cats = state.kategori.filter((k) => k.jenis === state.sheet.jenis && !(state.sheet.jenis === 'Pemasukan' && k.nama === 'Kas Rutin'));
      cats.forEach((c) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `kat-chip ${state.sheet.kategori === c.nama ? 'active' : ''}`;
        chip.textContent = c.nama;
        chip.addEventListener('click', () => {
          state.sheet.kategori = c.nama;
          renderStep2();
        });
        carousel.appendChild(chip);
      });
    }

    const isExpense = state.sheet.jenis === 'Pengeluaran';
    el('kas-rutin-panel').classList.toggle('hidden', !isKasRutin);
    el('tx-nama-group').classList.toggle('hidden', isKasRutin);
    el('tx-lokasi-group').classList.toggle('hidden', !isExpense);
    el('tx-foto-group').classList.toggle('hidden', !isExpense);
    el('btn-edit-delete-tx').classList.toggle('hidden', !state.sheet.editingId);

    if (isKasRutin) {
      renderKasRutinPanel();
    }
  }

  function renderKasRutinPanel() {
    const activeMembers = state.anggota.filter((a) => String(a.status).toLowerCase() === 'aktif');
    if (!state.sheet.selectedAnggota || !activeMembers.some((a) => a.nama === state.sheet.selectedAnggota)) {
      state.sheet.selectedAnggota = activeMembers[0] ? activeMembers[0].nama : '';
    }
    el('tx-anggota-label').textContent = state.sheet.selectedAnggota || 'Pilih Anggota';
    el('tx-iuran-year-label').textContent = state.sheet.iuranYear;

    const selectedMember = state.sheet.selectedAnggota;
    const paidMonths = new Set();
    state.transaksi.forEach((tx) => {
      if (tx.id !== state.sheet.editingId && tx.jenis === 'Pemasukan' && tx.kategori === 'Kas Rutin' && tx.nama === selectedMember) {
        extractIuranMonths(tx).forEach((ym) => paidMonths.add(ym));
      }
    });

    const grid = el('multi-month-grid');
    grid.innerHTML = '';
    for (let m = 0; m < 12; m++) {
      const ym = `${state.sheet.iuranYear}-${String(m + 1).padStart(2, '0')}`;
      const isSelected = state.sheet.selectedMonths.includes(ym);
      const isPaid = paidMonths.has(ym);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mm-btn ${isSelected ? 'selected' : ''} ${isPaid ? 'already-paid' : ''}`;
      btn.textContent = MONTHS_SHORT[m];
      btn.addEventListener('click', () => {
        if (isSelected) {
          state.sheet.selectedMonths = state.sheet.selectedMonths.filter((x) => x !== ym);
        } else {
          state.sheet.selectedMonths.push(ym);
        }
        recalcKasRutinNominal();
        renderKasRutinPanel();
      });
      grid.appendChild(btn);
    }

    recalcKasRutinNominal();
  }

  function recalcKasRutinNominal() {
    const count = state.sheet.selectedMonths.length;
    const iuran = Number(state.pengaturan.iuran_rutin) || 20000;
    const total = count * iuran;
    if (count > 0) {
      state.sheet.nominalStr = String(total);
      el('step2-nominal-preview').textContent = formatRp(total);
      updateNumpadDisplay();
    }
    el('multi-month-calc').textContent = `${count} bulan dipilih × ${formatRp(iuran)} = ${formatRp(total)}`;
  }

  function compressImage(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxW = 1024;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function buildTxPayloadFromStep2() {
    const isKasRutin = state.sheet.flowJenis === 'Kas Rutin';
    const nominal = parseInt(state.sheet.nominalStr, 10) || 0;
    if (nominal <= 0) {
      showToast('Nominal harus lebih dari 0');
      return null;
    }

    const nama = isKasRutin ? state.sheet.selectedAnggota : el('tx-nama').value.trim();
    if (!nama) {
      showToast('Nama item / anggota wajib diisi');
      return null;
    }

    let catatan = el('tx-catatan').value.trim();
    if (isKasRutin && state.sheet.selectedMonths.length > 0) {
      const tag = `Iuran: ${[...state.sheet.selectedMonths].sort().join(', ')}`;
      catatan = catatan ? `${tag} | ${catatan}` : tag;
    }

    const isExpense = state.sheet.jenis === 'Pengeluaran';
    return {
      id: state.sheet.editingId || `TRX${Date.now()}`,
      tanggal: state.sheet.tanggal || todayIso(),
      jenis: state.sheet.jenis,
      peran: state.role,
      kategori: state.sheet.kategori,
      nama,
      nominal,
      lokasi: isExpense ? el('tx-lokasi').value.trim() : '',
      catatan,
      foto_url: isExpense ? (state.sheet.fotoUrl || '') : '',
      foto_base64: isExpense ? (state.sheet.fotoBase64 || '') : '',
      created_at: new Date().toISOString()
    };
  }

  async function saveSingleTx() {
    const tx = buildTxPayloadFromStep2();
    if (!tx) return;

    const isEdit = Boolean(state.sheet.editingId);
    if (isEdit) {
      const idx = state.transaksi.findIndex((t) => t.id === tx.id);
      if (idx !== -1) state.transaksi[idx] = tx;
    } else {
      state.transaksi.unshift(tx);
    }

    saveLocalState();
    closeInputSheet();
    renderAll();
    showToast(isEdit ? 'Transaksi diperbarui' : 'Transaksi disimpan');

    if (tx.jenis === 'Pemasukan' && tx.kategori === 'Kas Rutin') {
      openNotaModal(tx);
    }

    if (CONFIG.GAS_WEB_APP_URL) {
      try {
        const res = await apiPost({ action: isEdit ? 'updateTransaksi' : 'addTransaksi', data: tx });
        if (res && res.foto_url) {
          tx.foto_url = res.foto_url;
          delete tx.foto_base64;
          saveLocalState();
          renderAll();
        }
      } catch (err) {
        console.error('saveSingleTx error:', err);
        showToast('Tersimpan lokal, gagal kirim ke server');
      }
    }
  }

  function addCurrentToBatch() {
    const tx = buildTxPayloadFromStep2();
    if (!tx) return;
    tx.id = `TRX${Date.now()}${state.sheet.batchCart.length}`;
    state.sheet.batchCart.push(tx);
    state.sheet.nominalStr = '0';
    state.sheet.fotoBase64 = '';
    state.sheet.fotoUrl = '';
    el('tx-nama').value = '';
    el('tx-lokasi').value = '';
    el('tx-catatan').value = '';
    el('foto-preview-box').classList.add('hidden');
    updateNumpadDisplay();
    setSheetMode('batch');
    showSheetStep(1);
    showToast(`Ditambahkan ke keranjang (${state.sheet.batchCart.length} item)`);
  }

  function renderBatchReview() {
    const list = el('batch-cart-list');
    list.innerHTML = '';
    let total = 0;
    if (!state.sheet.batchCart.length) {
      list.innerHTML = '<div class="empty-state">Keranjang batch kosong.</div>';
    } else {
      state.sheet.batchCart.forEach((tx, idx) => {
        total += Number(tx.nominal) || 0;
        const row = document.createElement('div');
        row.className = 'manage-row';
        row.innerHTML = `
          <div class="manage-row-info">
            <div class="manage-row-title">${escapeHtml(tx.nama)} (${escapeHtml(tx.kategori)})</div>
            <div class="manage-row-sub">${formatRp(tx.nominal)} · ${formatDateId(tx.tanggal)}</div>
          </div>
          <button type="button" class="neu-btn-sm">Hapus</button>
        `;
        row.querySelector('button').onclick = () => {
          state.sheet.batchCart.splice(idx, 1);
          renderBatchReview();
          setSheetMode('batch');
        };
        list.appendChild(row);
      });
    }
    el('batch-total-preview').textContent = formatRp(total);
  }

  async function commitBatch() {
    if (!state.sheet.batchCart.length) {
      showToast('Keranjang masih kosong');
      return;
    }
    const items = [...state.sheet.batchCart];
    state.transaksi = [...items.reverse(), ...state.transaksi];
    state.sheet.batchCart = [];
    saveLocalState();
    closeInputSheet();
    renderAll();
    showToast(`${items.length} transaksi batch disimpan`);

    const lastKasRutin = items.find((t) => t.jenis === 'Pemasukan' && t.kategori === 'Kas Rutin');
    if (lastKasRutin) openNotaModal(lastKasRutin);

    if (CONFIG.GAS_WEB_APP_URL) {
      try {
        await apiPost({ action: 'addBatchTransaksi', data: items });
      } catch (err) {
        console.error('commitBatch error:', err);
        showToast('Batch tersimpan lokal, gagal sinkron ke server');
      }
    }
  }

  async function deleteTransaksi(id) {
    if (!confirm('Hapus transaksi ini?')) return;
    state.transaksi = state.transaksi.filter((t) => t.id !== id);
    saveLocalState();
    closeAllModals();
    renderAll();
    showToast('Transaksi dihapus');
    if (CONFIG.GAS_WEB_APP_URL) {
      try {
        await apiPost({ action: 'deleteTransaksi', id });
      } catch (err) {
        console.error('deleteTransaksi error:', err);
        showToast('Gagal hapus di server');
      }
    }
  }

  function openAnggotaModal(existing = null) {
    let selectedStatus = existing ? existing.status : 'Aktif';
    el('entity-modal-title').textContent = existing ? 'Edit Anggota' : 'Tambah Anggota';
    el('entity-modal-body').innerHTML = `
      <div class="form-group">
        <label for="ent-ang-nama">Nama Anggota</label>
        <input type="text" id="ent-ang-nama" class="neu-input" value="${escapeHtml(existing ? existing.nama : '')}">
      </div>
      <div class="form-group">
        <label for="ent-ang-jabatan">Jabatan</label>
        <input type="text" id="ent-ang-jabatan" class="neu-input" value="${escapeHtml(existing ? existing.jabatan : 'Anggota PK')}">
      </div>
      <div class="form-group">
        <label>Status</label>
        <div class="seg-control" id="ent-ang-status-seg">
          <button type="button" class="seg-btn ${selectedStatus === 'Aktif' ? 'active' : ''}" data-val="Aktif">Aktif</button>
          <button type="button" class="seg-btn ${selectedStatus === 'Nonaktif' ? 'active' : ''}" data-val="Nonaktif">Nonaktif</button>
        </div>
      </div>
    `;
    el('ent-ang-status-seg').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        selectedStatus = b.dataset.val;
        el('ent-ang-status-seg').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
      });
    });
    el('btn-entity-save').onclick = async () => {
      const nama = el('ent-ang-nama').value.trim();
      if (!nama) return showToast('Nama wajib diisi');
      const item = {
        id: existing ? existing.id : `ANG${Date.now()}`,
        nama,
        jabatan: el('ent-ang-jabatan').value.trim() || 'Anggota PK',
        status: selectedStatus,
        created_at: existing ? existing.created_at : new Date().toISOString()
      };
      if (existing) {
        const idx = state.anggota.findIndex((a) => a.id === item.id);
        if (idx !== -1) state.anggota[idx] = item;
      } else {
        state.anggota.push(item);
      }
      saveLocalState();
      closeAllModals();
      renderAll();
      showToast(existing ? 'Anggota diperbarui' : 'Anggota ditambahkan');
      if (CONFIG.GAS_WEB_APP_URL) {
        apiPost({ action: existing ? 'updateAnggota' : 'addAnggota', data: item }).catch(() => {});
      }
    };
    openModal('modal-form-entity');
  }

  async function deleteAnggota(id) {
    if (!confirm('Hapus anggota ini?')) return;
    state.anggota = state.anggota.filter((a) => a.id !== id);
    saveLocalState();
    renderAll();
    showToast('Anggota dihapus');
    if (CONFIG.GAS_WEB_APP_URL) {
      apiPost({ action: 'deleteAnggota', id }).catch(() => {});
    }
  }

  function openKategoriModal() {
    let selectedJenis = 'Pemasukan';
    el('entity-modal-title').textContent = 'Tambah Kategori';
    el('entity-modal-body').innerHTML = `
      <div class="form-group">
        <label>Jenis</label>
        <div class="seg-control" id="ent-kat-jenis-seg">
          <button type="button" class="seg-btn active" data-val="Pemasukan">Pemasukan</button>
          <button type="button" class="seg-btn" data-val="Pengeluaran">Pengeluaran</button>
        </div>
      </div>
      <div class="form-group">
        <label for="ent-kat-nama">Nama Kategori</label>
        <input type="text" id="ent-kat-nama" class="neu-input" placeholder="Contoh: Perjalanan Dinas">
      </div>
    `;
    el('ent-kat-jenis-seg').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        selectedJenis = b.dataset.val;
        el('ent-kat-jenis-seg').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
      });
    });
    el('btn-entity-save').onclick = async () => {
      const nama = el('ent-kat-nama').value.trim();
      if (!nama) return showToast('Nama kategori wajib diisi');
      const item = {
        id: `KAT${Date.now()}`,
        jenis: selectedJenis,
        nama,
        ikon: 'tag'
      };
      state.kategori.push(item);
      saveLocalState();
      closeAllModals();
      renderAll();
      showToast('Kategori ditambahkan');
      if (CONFIG.GAS_WEB_APP_URL) {
        apiPost({ action: 'addKategori', data: item }).catch(() => {});
      }
    };
    openModal('modal-form-entity');
  }

  async function deleteKategori(id) {
    if (!confirm('Hapus kategori ini?')) return;
    state.kategori = state.kategori.filter((k) => k.id !== id);
    saveLocalState();
    renderAll();
    showToast('Kategori dihapus');
    if (CONFIG.GAS_WEB_APP_URL) {
      apiPost({ action: 'deleteKategori', id }).catch(() => {});
    }
  }

  let laporanPeriode = 'bulan';

  function getLaporanInfoText() {
    if (laporanPeriode === 'bulan') {
      return `Periode: ${MONTHS_ID[state.activeMonth]} ${state.activeYear}`;
    }
    if (laporanPeriode === 'tahun') {
      return `Periode: Tahun ${state.rekapIuranYear}`;
    }
    return 'Periode: Semua Data';
  }

  function getLaporanTxs() {
    const mKey = getActiveMonthKey();
    const yStr = String(state.rekapIuranYear);
    return [...state.transaksi]
      .filter((tx) => {
        const tgl = String(tx.tanggal || '');
        if (laporanPeriode === 'bulan') return tgl.slice(0, 7) === mKey;
        if (laporanPeriode === 'tahun') return tgl.slice(0, 4) === yStr;
        return true;
      })
      .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
  }

  function openLaporanSheet() {
    if (state.role !== 'admin') return;
    el('laporan-periode-info').textContent = getLaporanInfoText();
    el('laporan-sheet-backdrop').classList.remove('hidden');
  }

  function closeLaporanSheet() {
    el('laporan-sheet-backdrop').classList.add('hidden');
  }

  function exportLaporanCsv() {
    const txs = getLaporanTxs();
    const headers = ['Tanggal', 'ID', 'Jenis', 'Kategori', 'Nama', 'Nominal', 'Lokasi', 'Catatan'];
    const lines = [headers.join(';')];
    txs.forEach((tx) => {
      const vals = [
        String(tx.tanggal || '').slice(0, 10),
        tx.id || '',
        tx.jenis || '',
        tx.kategori || '',
        tx.nama || '',
        Math.round(Number(tx.nominal) || 0),
        tx.lokasi || '',
        tx.catatan || ''
      ].map((v) => `"${String(v).replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`);
      lines.push(vals.join(';'));
    });
    const suffix = laporanPeriode === 'bulan' ? getActiveMonthKey() : (laporanPeriode === 'tahun' ? state.rekapIuranYear : 'Semua');
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `Laporan_Kas_PK_${suffix}.csv`);
    closeLaporanSheet();
    showToast('File Excel (.csv) diunduh');
  }

  function printLaporanPdf() {
    const txs = getLaporanTxs();
    let totalIn = 0;
    let totalOut = 0;
    txs.forEach((tx) => {
      const nom = Number(tx.nominal) || 0;
      if (tx.jenis === 'Pemasukan') totalIn += nom;
      else totalOut += nom;
    });
    const saldoAkhir = totalIn - totalOut;

    const txRows = txs.length
      ? txs.map((tx) => `
        <tr>
          <td>${formatDateId(tx.tanggal)}</td>
          <td>${escapeHtml(tx.id)}</td>
          <td>${escapeHtml(tx.jenis)}</td>
          <td>${escapeHtml(tx.kategori)}</td>
          <td>${escapeHtml(tx.nama)}</td>
          <td class="pr-num">${formatRp(tx.nominal)}</td>
          <td>${escapeHtml(tx.catatan || '-')}</td>
        </tr>
      `).join('')
      : '<tr><td colspan="7" style="text-align:center;">Tidak ada transaksi pada periode ini.</td></tr>';

    const monYear = laporanPeriode === 'bulan' ? state.activeYear : Number(state.rekapIuranYear);
    const activeMembers = state.anggota.filter((a) => String(a.status).toLowerCase() === 'aktif');
    const monRows = activeMembers.map((member) => {
      const paidSet = new Set();
      state.transaksi.forEach((tx) => {
        if (
          tx.jenis === 'Pemasukan' &&
          tx.kategori === 'Kas Rutin' &&
          String(tx.nama || '').trim().toLowerCase() === String(member.nama).trim().toLowerCase()
        ) {
          parsePeriodeKasRutin(tx).forEach((p) => {
            if (p.tahun === monYear) paidSet.add(p.bulan);
          });
        }
      });
      let cells = '';
      for (let m = 1; m <= 12; m++) {
        cells += `<td style="text-align:center;">${paidSet.has(m) ? '✓' : '-'}</td>`;
      }
      return `
        <tr>
          <td>${escapeHtml(member.nama)}</td>
          ${cells}
          <td class="pr-num">${paidSet.size}/12</td>
        </tr>
      `;
    }).join('');

    const monthHeaders = MONTHS_SHORT.map((m) => `<th style="text-align:center;">${m}</th>`).join('');
    el('print-report').innerHTML = `
      <div class="pr-header">
        <svg viewBox="0 0 64 64" width="42" height="42" fill="none">
          <rect x="2" y="2" width="60" height="60" rx="16" fill="#EFF1F5" stroke="#0F172A" stroke-width="2"/>
          <path d="M16 20V44M26 20L17 32L26.5 44" stroke="#0F172A" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M31 20V44M31 20H37.5C41 20 43.5 22.5 43.5 26C43.5 29.5 41 32 37.5 32H31" stroke="#10B981" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M47 20V44M55 20L47.5 32L55.5 44" stroke="#0F172A" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div>
          <div class="pr-title">Laporan Keuangan — Kas PK</div>
          <div class="pr-sub">Bidang Pencegahan dan Kesiapsiagaan — BPBD Kab. OKU Timur</div>
          <div class="pr-sub">${escapeHtml(getLaporanInfoText())}</div>
        </div>
      </div>

      <div class="pr-summary">
        <div class="pr-sum-box">
          <div class="pr-sum-label">Total Pemasukan</div>
          <div class="pr-sum-val">${formatRp(totalIn)}</div>
        </div>
        <div class="pr-sum-box">
          <div class="pr-sum-label">Total Pengeluaran</div>
          <div class="pr-sum-val">${formatRp(totalOut)}</div>
        </div>
        <div class="pr-sum-box">
          <div class="pr-sum-label">Saldo Akhir</div>
          <div class="pr-sum-val">${formatRp(saldoAkhir)}</div>
        </div>
      </div>

      <div class="pr-section-title">Rincian Transaksi</div>
      <table class="pr-table">
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>ID</th>
            <th>Jenis</th>
            <th>Kategori</th>
            <th>Nama</th>
            <th class="pr-num">Nominal</th>
            <th>Catatan</th>
          </tr>
        </thead>
        <tbody>${txRows}</tbody>
      </table>

      <div class="pr-section-title">Rekap Monitoring Iuran Anggota (${monYear})</div>
      <table class="pr-table">
        <thead>
          <tr>
            <th>Nama Anggota</th>
            ${monthHeaders}
            <th class="pr-num">Total</th>
          </tr>
        </thead>
        <tbody>${monRows}</tbody>
      </table>
    `;

    closeLaporanSheet();
    setTimeout(() => window.print(), 180);
  }

  function exportCsv() {
    const headers = ['id', 'tanggal', 'jenis', 'peran', 'kategori', 'nama', 'nominal', 'lokasi', 'catatan', 'foto_url', 'created_at'];
    const lines = [headers.join(';')];
    state.transaksi.forEach((tx) => {
      const row = headers.map((h) => {
        const val = String(tx[h] ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ');
        return `"${val}"`;
      });
      lines.push(row.join(';'));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `Kas_PK_${todayIso()}.csv`);
  }

  function backupJson() {
    const data = {
      exported_at: new Date().toISOString(),
      transaksi: state.transaksi,
      kategori: state.kategori,
      anggota: state.anggota,
      pengaturan: state.pengaturan
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `Backup_Kas_PK_${todayIso()}.json`);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function setupEvents() {
    window.addEventListener('scroll', () => {
      el('sticky-header').classList.toggle('shrunk', window.scrollY > 18);
    }, { passive: true });

    const tiltCard = el('tilt-card');
    tiltCard.addEventListener('pointermove', (e) => {
      const rect = tiltCard.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      tiltCard.style.transform = `rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
    });
    tiltCard.addEventListener('pointerleave', () => {
      tiltCard.style.transform = 'rotateX(0deg) rotateY(0deg)';
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    el('nav-add-btn').addEventListener('click', openInputSheet);
    el('btn-see-all-history').addEventListener('click', () => switchTab('riwayat'));
    el('btn-month-picker').addEventListener('click', openMonthPicker);
    el('btn-rekap-month').addEventListener('click', openMonthPicker);
    el('btn-sync-now').addEventListener('click', () => autoFetchFromGas(true));
    el('role-pill-btn').addEventListener('click', openTop3Modal);

    el('riwayat-search').addEventListener('input', renderRiwayat);
    el('btn-riwayat-jenis').addEventListener('click', () => {
      openCustomPicker('Filter Jenis', [
        { value: '', label: 'Semua Jenis' },
        { value: 'Pemasukan', label: 'Pemasukan' },
        { value: 'Pengeluaran', label: 'Pengeluaran' }
      ], state.riwayatFilterJenis, (val) => {
        state.riwayatFilterJenis = val;
        renderRiwayat();
      });
    });

    el('btn-riwayat-tahun').addEventListener('click', () => {
      const yearSet = new Set([String(nowDate.getFullYear())]);
      state.transaksi.forEach((tx) => {
        const y = String(tx.tanggal || '').slice(0, 4);
        if (/^\d{4}$/.test(y)) yearSet.add(y);
      });
      const options = [{ value: '', label: 'Semua Tahun' }];
      Array.from(yearSet).sort().reverse().forEach((y) => {
        options.push({ value: y, label: y });
      });
      openCustomPicker('Filter Tahun', options, state.riwayatFilterTahun, (val) => {
        state.riwayatFilterTahun = val;
        if (val) {
          const validMonths = new Set();
          state.transaksi.forEach((tx) => {
            const tgl = String(tx.tanggal || '');
            if (tgl.slice(0, 4) === val && /^\d{4}-\d{2}/.test(tgl)) {
              validMonths.add(tgl.slice(5, 7));
            }
          });
          if (state.riwayatFilterBulan && !validMonths.has(state.riwayatFilterBulan)) {
            state.riwayatFilterBulan = '';
          }
        }
        renderRiwayat();
      });
    });

    el('btn-riwayat-bulan').addEventListener('click', () => {
      const monthSet = new Set();
      state.transaksi.forEach((tx) => {
        const tgl = String(tx.tanggal || '');
        if (/^\d{4}-\d{2}/.test(tgl)) {
          if (!state.riwayatFilterTahun || tgl.slice(0, 4) === state.riwayatFilterTahun) {
            monthSet.add(tgl.slice(5, 7));
          }
        }
      });
      const options = [{ value: '', label: 'Semua Bulan' }];
      if (state.riwayatFilterTahun) {
        MONTHS_ID.forEach((mName, idx) => {
          const mm = String(idx + 1).padStart(2, '0');
          if (monthSet.size === 0 || monthSet.has(mm)) {
            options.push({ value: mm, label: `${mName} ${state.riwayatFilterTahun}` });
          }
        });
      } else {
        Array.from(monthSet).sort().forEach((mm) => {
          const mIdx = parseInt(mm, 10) - 1;
          options.push({ value: mm, label: MONTHS_ID[mIdx] || mm });
        });
      }
      openCustomPicker('Filter Bulan', options, state.riwayatFilterBulan, (val) => {
        state.riwayatFilterBulan = val;
        renderRiwayat();
      });
    });

    el('btn-rekap-iuran-year').addEventListener('click', () => {
      const curY = nowDate.getFullYear();
      const options = [curY - 1, curY, curY + 1].map((y) => ({ value: y, label: String(y) }));
      openCustomPicker('Pilih Tahun Iuran', options, state.rekapIuranYear, (val) => {
        state.rekapIuranYear = parseInt(val, 10);
        renderRekap();
      });
    });

    el('btn-copy-wa-rekap').addEventListener('click', () => {
      const mKey = getActiveMonthKey();
      const txs = state.transaksi.filter((t) => String(t.tanggal || '').slice(0, 7) === mKey);
      let mIn = 0;
      let mOut = 0;
      txs.forEach((t) => {
        if (t.jenis === 'Pemasukan') mIn += Number(t.nominal) || 0;
        else mOut += Number(t.nominal) || 0;
      });
      const text = [
        `*REKAP KAS PK — ${MONTHS_ID[state.activeMonth].toUpperCase()} ${state.activeYear}*`,
        'Bidang Pencegahan & Kesiapsiagaan — BPBD Kab. OKU Timur',
        '',
        `• Pemasukan: ${formatRp(mIn)}`,
        `• Pengeluaran: ${formatRp(mOut)}`,
        `• Selisih: ${formatRp(mIn - mOut)}`
      ].join('\n');
      navigator.clipboard.writeText(text).then(() => showToast('Ringkasan disalin ke clipboard'));
    });

    el('btn-admin-login').addEventListener('click', openPinModal);
    el('btn-admin-logout').addEventListener('click', () => {
      state.role = 'peserta';
      state.adminUser = null;
      saveLocalState();
      renderAll();
      showToast('Keluar dari mode Admin');
    });

    el('btn-toggle-theme').addEventListener('click', () => {
      state.darkMode = !state.darkMode;
      saveLocalState();
      applyThemeAndRole();
    });

    el('pin-pad').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.pin;
        if (val === 'clear') state.pinBuffer = '';
        else if (val === 'back') state.pinBuffer = state.pinBuffer.slice(0, -1);
        else if (state.pinBuffer.length < 4) state.pinBuffer += val;
        updatePinDots();
        if (state.pinBuffer.length === 4) verifyAdminPin(state.pinBuffer);
      });
    });

    document.querySelectorAll('.modal-close-btn').forEach((btn) => {
      btn.addEventListener('click', closeAllModals);
    });
    el('modal-backdrop').addEventListener('click', (e) => {
      if (e.target === el('modal-backdrop')) closeAllModals();
    });

    el('input-sheet-backdrop').addEventListener('click', (e) => {
      if (e.target === el('input-sheet-backdrop')) closeInputSheet();
    });

    document.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => setSheetMode(b.dataset.mode));
    });
    document.querySelectorAll('[data-jenis]').forEach((b) => {
      b.addEventListener('click', () => setSheetJenis(b.dataset.jenis));
    });

    el('numpad-grid').querySelectorAll('[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => handleNumpadKey(btn.dataset.key));
    });
    el('btn-step1-next').addEventListener('click', () => showSheetStep(2));
    el('btn-step2-back').addEventListener('click', () => showSheetStep(1));

    const sheetEl = el('input-sheet');
    let touchStartY = 0;
    sheetEl.addEventListener('touchstart', (e) => {
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    sheetEl.addEventListener('touchend', (e) => {
      const dy = e.changedTouches[0].clientY - touchStartY;
      const step1Active = el('sheet-step-1').classList.contains('active');
      if (step1Active && dy < -55) {
        showSheetStep(2);
      } else if (dy > 90 && el('sheet-step-1').classList.contains('active')) {
        closeInputSheet();
      }
    }, { passive: true });

    el('btn-tx-tanggal').addEventListener('click', () => {
      openCustomDatePicker(state.sheet.tanggal, (iso) => {
        state.sheet.tanggal = iso;
        el('tx-tanggal-label').textContent = formatDateId(iso);
      });
    });

    el('btn-tx-anggota').addEventListener('click', () => {
      const activeMembers = state.anggota.filter((a) => String(a.status).toLowerCase() === 'aktif');
      const options = activeMembers.map((a) => ({ value: a.nama, label: a.nama }));
      openCustomPicker('Pilih Anggota', options, state.sheet.selectedAnggota, (val) => {
        state.sheet.selectedAnggota = val;
        renderKasRutinPanel();
      });
    });

    el('btn-tx-iuran-year').addEventListener('click', () => {
      const curY = nowDate.getFullYear();
      const options = [curY - 1, curY, curY + 1].map((y) => ({ value: y, label: String(y) }));
      openCustomPicker('Tahun Periode Iuran', options, state.sheet.iuranYear, (val) => {
        state.sheet.iuranYear = parseInt(val, 10);
        renderKasRutinPanel();
      });
    });

    el('btn-foto-kamera').addEventListener('click', () => el('input-foto-kamera').click());
    el('btn-foto-galeri').addEventListener('click', () => el('input-foto-galeri').click());
    const handlePhotoChange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      state.sheet.fotoBase64 = await compressImage(file);
      el('foto-preview-img').src = state.sheet.fotoBase64;
      el('foto-preview-box').classList.remove('hidden');
    };
    el('input-foto-kamera').addEventListener('change', handlePhotoChange);
    el('input-foto-galeri').addEventListener('change', handlePhotoChange);
    el('btn-remove-foto').addEventListener('click', () => {
      state.sheet.fotoBase64 = '';
      state.sheet.fotoUrl = '';
      el('foto-preview-box').classList.add('hidden');
    });

    el('btn-save-tx').addEventListener('click', saveSingleTx);
    el('btn-batch-add-more').addEventListener('click', addCurrentToBatch);
    el('btn-batch-save-all').addEventListener('click', () => {
      addCurrentToBatch();
      commitBatch();
    });
    el('btn-view-batch').addEventListener('click', () => showSheetStep(3));
    el('btn-batch-review-back').addEventListener('click', () => showSheetStep(1));
    el('btn-batch-clear').addEventListener('click', () => {
      state.sheet.batchCart = [];
      renderBatchReview();
      setSheetMode('batch');
    });
    el('btn-batch-commit').addEventListener('click', commitBatch);

    el('btn-nota-download').addEventListener('click', () => {
      el('nota-canvas').toBlob((blob) => {
        if (blob) downloadBlob(blob, `Nota_KasPK_${state.currentNotaTx.id}.png`);
      }, 'image/png');
    });
    el('btn-nota-wa').addEventListener('click', shareNotaWa);
    el('btn-nota-wa-text').addEventListener('click', shareNotaWaText);

    el('btn-edit-delete-tx').addEventListener('click', () => {
      if (!state.sheet.editingId) return;
      const targetId = state.sheet.editingId;
      closeInputSheet();
      deleteTransaksi(targetId);
    });

    el('btn-open-laporan').addEventListener('click', openLaporanSheet);
    el('btn-close-laporan').addEventListener('click', closeLaporanSheet);
    el('laporan-sheet-backdrop').addEventListener('click', (e) => {
      if (e.target === el('laporan-sheet-backdrop')) closeLaporanSheet();
    });
    el('laporan-periode-seg').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        laporanPeriode = btn.dataset.periode;
        el('laporan-periode-seg').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
        el('laporan-periode-info').textContent = getLaporanInfoText();
      });
    });
    el('btn-laporan-pdf').addEventListener('click', printLaporanPdf);
    el('btn-laporan-csv').addEventListener('click', exportLaporanCsv);

    el('btn-add-anggota').addEventListener('click', () => openAnggotaModal(null));
    el('btn-add-kategori').addEventListener('click', openKategoriModal);
    el('btn-save-settings').addEventListener('click', async () => {
      const iuran = Number(el('set-iuran-rutin').value) || 20000;
      const target = Number(el('set-target-bulanan').value) || 500000;
      state.pengaturan.iuran_rutin = iuran;
      state.pengaturan.target_bulanan = target;
      saveLocalState();
      renderAll();
      showToast('Pengaturan disimpan');
      if (CONFIG.GAS_WEB_APP_URL) {
        apiPost({
          action: 'updatePengaturan',
          data: { iuran_rutin: iuran, target_bulanan: target }
        }).catch(() => {});
      }
    });

    el('btn-export-csv').addEventListener('click', exportCsv);
    el('btn-backup-json').addEventListener('click', backupJson);
    el('btn-restore-json').addEventListener('click', () => el('restore-json-input').click());
    el('restore-json-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (Array.isArray(parsed.transaksi)) state.transaksi = parsed.transaksi;
          if (Array.isArray(parsed.kategori)) state.kategori = parsed.kategori;
          if (Array.isArray(parsed.anggota)) state.anggota = parsed.anggota;
          if (parsed.pengaturan) state.pengaturan = { ...state.pengaturan, ...parsed.pengaturan };
          saveLocalState();
          renderAll();
          showToast('Restore JSON berhasil');
        } catch (err) {
          showToast('File JSON tidak valid');
        }
      };
      reader.readAsText(file);
    });
  }

  function registerSw() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  loadLocalState();
  setupEvents();
  renderAll();
  registerSw();
  autoFetchFromGas(false);
})();
