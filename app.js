(() => {
  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const now = new Date();
  let state = loadState();
  let selectedYear = now.getFullYear();
  let selectedMonth = now.getMonth();
  let mpPickerYear = selectedYear;
  let activeDetailTxId = null;
  let editingCatId = null;

  let sheetState = {
    mode: 'satuan',
    jenis: 'Pengeluaran',
    nominalStr: '0',
    kategori: '',
    editingTxId: null,
    notaBase64: '',
    notaMime: '',
    notaName: '',
    notaUrl: '',
    batchCart: []
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
          categories: Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : structuredClone(APP_CONFIG.DEFAULT_CATEGORIES),
          settings: Object.assign({}, APP_CONFIG.DEFAULT_SETTINGS, parsed.settings || {})
        };
      }
    } catch (e) {
    }
    return {
      transactions: [],
      categories: structuredClone(APP_CONFIG.DEFAULT_CATEGORIES),
      settings: structuredClone(APP_CONFIG.DEFAULT_SETTINGS)
    };
  }

  function saveState() {
    localStorage.setItem(APP_CONFIG.STORAGE_KEY, JSON.stringify(state));
  }

  function getGasUrl() {
    return (APP_CONFIG.GAS_WEB_APP_URL || '').trim();
  }

  function formatRp(num) {
    const val = Math.round(Number(num) || 0);
    const prefix = val < 0 ? '-Rp ' : 'Rp ';
    return prefix + Math.abs(val).toLocaleString('id-ID');
  }

  function formatMonthLabel(year, month) {
    return MONTHS_ID[month] + ' ' + year;
  }

  function getMonthKey(year, month) {
    return year + '-' + String(month + 1).padStart(2, '0');
  }

  function getTodayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function generateId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2400);
  }

  function applyThemeAndIdentity() {
    const theme = state.settings.tema === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.getElementById('metaThemeColor').setAttribute('content', theme === 'dark' ? '#1E222A' : '#EFF1F5');

    const themeSwitch = document.getElementById('btnToggleTheme');
    const themeText = document.getElementById('themeStatusText');
    themeSwitch.setAttribute('aria-checked', theme === 'dark' ? 'true' : 'false');
    themeText.textContent = theme === 'dark' ? 'Mode Gelap (Dark Slate)' : 'Mode Terang (Soft Light)';

    const pengisi = state.settings.pengisi_aktif === 'Bunda' ? 'Bunda' : 'Ayah';
    const rootStyle = document.documentElement.style;
    if (pengisi === 'Bunda') {
      rootStyle.setProperty('--accent', 'var(--bunda)');
      rootStyle.setProperty('--accent-dark', 'var(--bunda-dark)');
    } else {
      rootStyle.setProperty('--accent', 'var(--ayah)');
      rootStyle.setProperty('--accent-dark', 'var(--ayah-dark)');
    }

    const headerPill = document.getElementById('headerUserPill');
    headerPill.classList.toggle('user-pill--ayah', pengisi === 'Ayah');
    headerPill.classList.toggle('user-pill--bunda', pengisi === 'Bunda');
    document.getElementById('headerUserLabel').textContent = pengisi;

    document.getElementById('btnSetAyah').classList.toggle('active', pengisi === 'Ayah');
    document.getElementById('btnSetBunda').classList.toggle('active', pengisi === 'Bunda');
  }

  function getMonthTransactions() {
    const key = getMonthKey(selectedYear, selectedMonth);
    return state.transactions
      .filter((tx) => String(tx.tanggal || '').startsWith(key))
      .sort((a, b) => {
        const d = String(b.tanggal).localeCompare(String(a.tanggal));
        if (d !== 0) return d;
        return String(b.created_at || '').localeCompare(String(a.created_at || ''));
      });
  }

  function renderMonthLabels() {
    const label = formatMonthLabel(selectedYear, selectedMonth);
    document.getElementById('homeMonthTrigger').textContent = label;
    document.getElementById('riwayatMonthTrigger').textContent = label;
    document.getElementById('rekapMonthTrigger').textContent = label;
  }

  function renderTxItemHtml(tx) {
    const isIncome = tx.jenis === 'Pemasukan';
    const isBunda = tx.pengisi === 'Bunda';
    const avatarClass = isBunda ? 'tx-avatar--bunda' : 'tx-avatar--ayah';
    const avatarLetter = isBunda ? 'B' : 'A';
    const amountClass = isIncome ? 'tx-amount--income' : 'tx-amount--expense';
    const sign = isIncome ? '+' : '-';
    const title = tx.item || tx.kategori || 'Transaksi';
    const subParts = [tx.kategori, tx.toko, tx.tanggal].filter(Boolean);
    const notaTag = tx.nota_url ? '<span class="tx-nota-tag">Nota</span>' : '';

    return `
      <div class="tx-item" data-tx-id="${escapeHtml(tx.id)}">
        <div class="tx-left">
          <div class="tx-avatar ${avatarClass}">${avatarLetter}</div>
          <div class="tx-meta">
            <div class="tx-title">${escapeHtml(title)}</div>
            <div class="tx-sub">${escapeHtml(subParts.join(' • '))}</div>
          </div>
        </div>
        <div class="tx-right">
          <div class="tx-amount ${amountClass}">${sign}${formatRp(tx.nominal)}</div>
          <div class="tx-badges">${notaTag}</div>
        </div>
      </div>
    `;
  }

  function renderHome() {
    const txs = getMonthTransactions();
    let totalExp = 0;
    let totalInc = 0;
    txs.forEach((t) => {
      if (t.jenis === 'Pemasukan') totalInc += Number(t.nominal) || 0;
      else totalExp += Number(t.nominal) || 0;
    });

    const budget = Number(state.settings.budget_total) || 0;
    const pct = budget > 0 ? Math.min(100, Math.round((totalExp / budget) * 100)) : 0;

    document.getElementById('homeTotalExpense').textContent = formatRp(totalExp);
    document.getElementById('headerCollapsedSummary').textContent = 'Keluar: ' + formatRp(totalExp);
    document.getElementById('homeBudgetPercent').textContent = pct + '%';
    document.getElementById('homeBudgetBar').style.width = pct + '%';
    document.getElementById('homeBudgetUsedText').textContent = 'Terpakai ' + formatRp(totalExp);
    document.getElementById('homeBudgetLimitText').textContent = 'Budget ' + formatRp(budget);
    document.getElementById('homeTotalIncome').textContent = formatRp(totalInc);
    document.getElementById('homeNetBalance').textContent = formatRp(totalInc - totalExp);

    const recent = txs.slice(0, 6);
    const listEl = document.getElementById('homeRecentList');
    if (recent.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Belum ada transaksi di bulan ini.</div>';
    } else {
      listEl.innerHTML = recent.map(renderTxItemHtml).join('');
    }
  }

  let riwayatType = 'Semua';
  let riwayatUser = 'Semua';

  function renderRiwayat() {
    const query = (document.getElementById('riwayatSearchInput').value || '').trim().toLowerCase();
    const txs = getMonthTransactions().filter((tx) => {
      if (riwayatType !== 'Semua' && tx.jenis !== riwayatType) return false;
      if (riwayatUser !== 'Semua' && tx.pengisi !== riwayatUser) return false;
      if (query) {
        const hay = [tx.item, tx.toko, tx.catatan, tx.kategori].join(' ').toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    document.getElementById('riwayatCountLabel').textContent = txs.length + ' transaksi';
    const listEl = document.getElementById('riwayatList');
    if (txs.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Tidak ada transaksi yang cocok.</div>';
    } else {
      listEl.innerHTML = txs.map(renderTxItemHtml).join('');
    }
  }

  function renderRekap() {
    const txs = getMonthTransactions();
    let totalInc = 0;
    let totalExp = 0;
    let ayahExp = 0;
    let bundaExp = 0;
    const catTotals = {};

    txs.forEach((tx) => {
      const amt = Number(tx.nominal) || 0;
      if (tx.jenis === 'Pemasukan') {
        totalInc += amt;
      } else {
        totalExp += amt;
        if (tx.pengisi === 'Bunda') bundaExp += amt;
        else ayahExp += amt;

        const catName = tx.kategori || 'Lainnya';
        catTotals[catName] = (catTotals[catName] || 0) + amt;
      }
    });

    document.getElementById('rekapIncome').textContent = formatRp(totalInc);
    document.getElementById('rekapExpense').textContent = formatRp(totalExp);
    document.getElementById('rekapBalance').textContent = formatRp(totalInc - totalExp);

    const ayahPct = totalExp > 0 ? Math.round((ayahExp / totalExp) * 100) : 50;
    const bundaPct = totalExp > 0 ? 100 - ayahPct : 50;
    document.getElementById('rekapAyahBar').style.width = ayahPct + '%';
    document.getElementById('rekapBundaBar').style.width = bundaPct + '%';
    document.getElementById('rekapAyahAmount').textContent = formatRp(ayahExp) + ' (' + (totalExp > 0 ? ayahPct : 0) + '%)';
    document.getElementById('rekapBundaAmount').textContent = formatRp(bundaExp) + ' (' + (totalExp > 0 ? bundaPct : 0) + '%)';

    const catEntries = Object.keys(catTotals)
      .map((name) => ({ name, total: catTotals[name] }))
      .sort((a, b) => b.total - a.total);

    const catListEl = document.getElementById('rekapCategoryList');
    if (catEntries.length === 0) {
      catListEl.innerHTML = '<div class="empty-state">Belum ada pengeluaran di bulan ini.</div>';
      return;
    }

    catListEl.innerHTML = catEntries.map((entry) => {
      const catObj = state.categories.find((c) => c.nama === entry.name);
      const budget = catObj ? Number(catObj.budget_bulanan) || 0 : 0;
      const pct = budget > 0
        ? Math.min(100, Math.round((entry.total / budget) * 100))
        : (totalExp > 0 ? Math.round((entry.total / totalExp) * 100) : 0);
      const subRight = budget > 0 ? 'Budget: ' + formatRp(budget) : pct + '% dari total';

      return `
        <div class="cat-break-item" data-cat-name="${escapeHtml(entry.name)}">
          <div class="cat-break-top">
            <span>${escapeHtml(entry.name)}</span>
            <span>${formatRp(entry.total)}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width: ${pct}%;"></div>
          </div>
          <div class="cat-break-sub">
            <span>Ketuk untuk lihat transaksi</span>
            <span>${subRight}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderAkun() {
    document.getElementById('inputTotalBudget').value = Number(state.settings.budget_total) || 0;

    const listEl = document.getElementById('akunCategoryList');
    listEl.innerHTML = state.categories.map((cat) => `
      <div class="akun-cat-row" data-cat-id="${escapeHtml(cat.id)}">
        <div class="akun-cat-info">
          <div class="akun-cat-name">${escapeHtml(cat.nama)}</div>
          <div class="akun-cat-meta">${escapeHtml(cat.jenis)} &bull; Budget: ${formatRp(cat.budget_bulanan)}</div>
        </div>
        <div class="akun-cat-actions">
          <button type="button" class="neu-chip btn-edit-cat" data-cat-id="${escapeHtml(cat.id)}">Edit</button>
          <button type="button" class="neu-chip btn-del-cat" data-cat-id="${escapeHtml(cat.id)}">Hapus</button>
        </div>
      </div>
    `).join('');
  }

  function renderAll() {
    applyThemeAndIdentity();
    renderMonthLabels();
    renderHome();
    renderRiwayat();
    renderRekap();
    renderAkun();
  }

  function switchTab(targetId) {
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === targetId);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.target === targetId);
    });
    const activePanel = document.getElementById(targetId);
    if (activePanel) {
      document.getElementById('headerActiveTabName').textContent = activePanel.dataset.tab || 'Home';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function shiftMonth(delta) {
    selectedMonth += delta;
    if (selectedMonth < 0) {
      selectedMonth = 11;
      selectedYear -= 1;
    } else if (selectedMonth > 11) {
      selectedMonth = 0;
      selectedYear += 1;
    }
    renderAll();
  }

  function openModal(modalId) {
    document.getElementById('modalOverlay').classList.add('open');
    document.querySelectorAll('.neu-modal').forEach((m) => m.classList.add('hidden'));
    document.getElementById(modalId).classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modalOverlay').classList.remove('open');
    document.querySelectorAll('.neu-modal').forEach((m) => m.classList.add('hidden'));
  }

  function renderMonthPickerModal() {
    document.getElementById('mpYearLabel').textContent = mpPickerYear;
    const grid = document.getElementById('mpMonthGrid');
    grid.innerHTML = MONTHS_ID.map((name, idx) => {
      const isActive = mpPickerYear === selectedYear && idx === selectedMonth;
      return `<button type="button" class="month-grid-btn ${isActive ? 'active' : ''}" data-month="${idx}">${name.slice(0, 3)}</button>`;
    }).join('');
  }

  function openContributionModal() {
    const pengisi = state.settings.pengisi_aktif === 'Bunda' ? 'Bunda' : 'Ayah';
    const isBunda = pengisi === 'Bunda';
    const topExpenses = getMonthTransactions()
      .filter((tx) => tx.jenis === 'Pengeluaran' && (tx.pengisi || 'Ayah') === pengisi)
      .sort((a, b) => (Number(b.nominal) || 0) - (Number(a.nominal) || 0))
      .slice(0, 3);

    const pill = document.getElementById('contribUserPill');
    pill.textContent = pengisi;
    pill.classList.toggle('user-pill--ayah', !isBunda);
    pill.classList.toggle('user-pill--bunda', isBunda);

    document.getElementById('contribMonthSubtitle').textContent = formatMonthLabel(selectedYear, selectedMonth);

    const listEl = document.getElementById('contribTopList');
    if (topExpenses.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Belum ada pengeluaran ' + escapeHtml(pengisi) + ' di bulan ini.</div>';
    } else {
      const rankCls = isBunda ? 'top-expense-rank--bunda' : 'top-expense-rank--ayah';
      const amtCls = isBunda ? 'top-expense-amount--bunda' : 'top-expense-amount--ayah';
      listEl.innerHTML = topExpenses.map((tx, idx) => {
        const label = tx.item || tx.kategori || 'Pengeluaran';
        return `
          <div class="top-expense-item">
            <div class="top-expense-left">
              <div class="top-expense-rank ${rankCls}">${idx + 1}</div>
              <div class="top-expense-info">
                <div class="top-expense-name">${escapeHtml(label)}</div>
                <div class="top-expense-date">${escapeHtml(tx.kategori || '')} &bull; ${escapeHtml(tx.tanggal || '')}</div>
              </div>
            </div>
            <div class="top-expense-amount ${amtCls}">${formatRp(tx.nominal)}</div>
          </div>
        `;
      }).join('');
    }
    openModal('modalContribution');
  }

  function openTxDetailModal(txId) {
    const tx = state.transactions.find((t) => t.id === txId);
    if (!tx) return;
    activeDetailTxId = tx.id;

    const pill = document.getElementById('detailUserPill');
    pill.textContent = tx.pengisi || 'Ayah';
    pill.classList.toggle('user-pill--ayah', tx.pengisi !== 'Bunda');
    pill.classList.toggle('user-pill--bunda', tx.pengisi === 'Bunda');

    const imgSrc = tx.nota_url || '';
    const notaHtml = imgSrc
      ? `<img src="${escapeHtml(imgSrc)}" alt="Foto Nota" class="detail-nota-img">`
      : '';

    document.getElementById('detailBody').innerHTML = `
      <div class="detail-row"><span class="detail-label">Nominal</span><span class="detail-val">${formatRp(tx.nominal)}</span></div>
      <div class="detail-row"><span class="detail-label">Jenis</span><span class="detail-val">${escapeHtml(tx.jenis)}</span></div>
      <div class="detail-row"><span class="detail-label">Kategori</span><span class="detail-val">${escapeHtml(tx.kategori)}</span></div>
      <div class="detail-row"><span class="detail-label">Item</span><span class="detail-val">${escapeHtml(tx.item || '-')}</span></div>
      <div class="detail-row"><span class="detail-label">Tanggal</span><span class="detail-val">${escapeHtml(tx.tanggal)}</span></div>
      <div class="detail-row"><span class="detail-label">Toko / Sumber</span><span class="detail-val">${escapeHtml(tx.toko || '-')}</span></div>
      <div class="detail-row"><span class="detail-label">Catatan</span><span class="detail-val">${escapeHtml(tx.catatan || '-')}</span></div>
      ${notaHtml}
    `;
    openModal('modalTxDetail');
  }

  function openCategoryTxModal(catName) {
    const txs = getMonthTransactions().filter((t) => t.jenis === 'Pengeluaran' && (t.kategori || 'Lainnya') === catName);
    document.getElementById('modalCatTxTitle').textContent = catName;
    document.getElementById('modalCatTxSub').textContent = txs.length + ' transaksi di bulan ini';
    const listEl = document.getElementById('modalCatTxList');
    if (txs.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Tidak ada transaksi.</div>';
    } else {
      listEl.innerHTML = txs.map(renderTxItemHtml).join('');
    }
    openModal('modalCatTx');
  }

  function openBottomSheet(txToEdit) {
    if (txToEdit) {
      sheetState = {
        mode: 'satuan',
        jenis: txToEdit.jenis || 'Pengeluaran',
        nominalStr: String(Math.round(Number(txToEdit.nominal) || 0)),
        kategori: txToEdit.kategori || '',
        editingTxId: txToEdit.id,
        notaBase64: '',
        notaMime: '',
        notaName: '',
        notaUrl: txToEdit.nota_url || '',
        batchCart: []
      };
      document.getElementById('inputTxDate').value = txToEdit.tanggal || getTodayIso();
      document.getElementById('inputTxItem').value = txToEdit.item || '';
      document.getElementById('inputTxToko').value = txToEdit.toko || '';
      document.getElementById('inputTxCatatan').value = txToEdit.catatan || '';
    } else {
      sheetState = {
        mode: 'satuan',
        jenis: 'Pengeluaran',
        nominalStr: '0',
        kategori: '',
        editingTxId: null,
        notaBase64: '',
        notaMime: '',
        notaName: '',
        notaUrl: '',
        batchCart: []
      };
      document.getElementById('inputTxDate').value = getTodayIso();
      document.getElementById('inputTxItem').value = '';
      document.getElementById('inputTxToko').value = '';
      document.getElementById('inputTxCatatan').value = '';
    }

    updateSheetUI();
    goToSheetStep(1);
    document.getElementById('sheetBackdrop').classList.add('open');
    document.getElementById('txBottomSheet').classList.add('open');
  }

  function closeBottomSheet() {
    document.getElementById('sheetBackdrop').classList.remove('open');
    document.getElementById('txBottomSheet').classList.remove('open');
  }

  function goToSheetStep(stepNum) {
    const step1 = document.getElementById('sheetStep1');
    const step2 = document.getElementById('sheetStep2');
    if (stepNum === 2) {
      const val = Number(sheetState.nominalStr) || 0;
      if (val <= 0 && sheetState.batchCart.length === 0) {
        const box = document.getElementById('sheetNominalBox');
        box.classList.remove('shake');
        void box.offsetWidth;
        box.classList.add('shake');
        showToast('Masukkan nominal terlebih dahulu');
        return;
      }
      renderCategoryCarousel();
      updateBatchUI();
      document.getElementById('step2NominalPreview').textContent = formatRp(val);
      step1.classList.remove('sheet-step--active');
      step2.classList.add('sheet-step--active');
      document.getElementById('sheetStep2Body').scrollTop = 0;
    } else {
      step2.classList.remove('sheet-step--active');
      step1.classList.add('sheet-step--active');
    }
  }

  function updateSheetUI() {
    document.querySelectorAll('#sheetModeToggle .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === sheetState.mode);
    });
    document.querySelectorAll('#sheetJenisToggle .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.jenis === sheetState.jenis);
    });

    const val = Number(sheetState.nominalStr) || 0;
    document.getElementById('sheetNominalText').textContent = formatRp(val);
    document.getElementById('step2NominalPreview').textContent = formatRp(val);

    const badge = document.getElementById('sheetBatchBadge');
    if (sheetState.mode === 'batch') {
      badge.classList.remove('hidden');
      badge.textContent = 'Keranjang: ' + sheetState.batchCart.length + ' item';
    } else {
      badge.classList.add('hidden');
    }

    const previewWrap = document.getElementById('notaPreviewWrap');
    const previewImg = document.getElementById('notaPreviewImg');
    const imgSrc = sheetState.notaBase64 || sheetState.notaUrl;
    if (imgSrc) {
      previewImg.src = imgSrc;
      previewWrap.classList.remove('hidden');
    } else {
      previewImg.src = '';
      previewWrap.classList.add('hidden');
    }

    updateBatchUI();
  }

  function renderCategoryCarousel() {
    const cats = state.categories.filter((c) => c.jenis === sheetState.jenis);
    if (cats.length > 0 && !cats.some((c) => c.nama === sheetState.kategori)) {
      sheetState.kategori = cats[0].nama;
    }
    const carousel = document.getElementById('categoryCarousel');
    carousel.innerHTML = cats.map((cat) => `
      <button type="button" class="cat-carousel-item ${cat.nama === sheetState.kategori ? 'active' : ''}" data-cat="${escapeHtml(cat.nama)}">
        ${escapeHtml(cat.nama)}
      </button>
    `).join('');
  }

  function updateBatchUI() {
    const wrap = document.getElementById('batchActionsWrap');
    const saveBtn = document.getElementById('btnSaveTransaction');
    if (sheetState.mode === 'batch') {
      wrap.classList.remove('hidden');
      saveBtn.textContent = sheetState.batchCart.length > 0
        ? 'Simpan Semua (' + sheetState.batchCart.length + ' Item)'
        : 'Simpan Transaksi';
      const cartEl = document.getElementById('batchCartList');
      cartEl.innerHTML = sheetState.batchCart.map((item, idx) => `
        <div class="batch-cart-item">
          <span>${escapeHtml(item.item || item.kategori)} &bull; ${escapeHtml(item.kategori)} &bull; ${formatRp(item.nominal)}</span>
          <button type="button" class="batch-cart-remove" data-cart-idx="${idx}">&#10005;</button>
        </div>
      `).join('');
    } else {
      wrap.classList.add('hidden');
      saveBtn.textContent = sheetState.editingTxId ? 'Perbarui Transaksi' : 'Simpan Transaksi';
    }
  }

  function handleNumpadKey(key) {
    let s = sheetState.nominalStr;
    if (key === 'clear') {
      s = '0';
    } else if (key === 'back') {
      s = s.length > 1 ? s.slice(0, -1) : '0';
    } else if (key === '000') {
      s = s === '0' ? '0' : s + '000';
    } else {
      s = s === '0' ? key : s + key;
    }
    if (s.length > 12) s = s.slice(0, 12);
    sheetState.nominalStr = s;
    updateSheetUI();
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1080;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          resolve(dataUrl);
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleNotaFile(file) {
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      sheetState.notaBase64 = compressed;
      sheetState.notaMime = 'image/jpeg';
      sheetState.notaName = 'nota_' + Date.now() + '.jpg';
      updateSheetUI();
      showToast('Foto nota siap diunggah');
    } catch (e) {
      showToast('Gagal memproses foto');
    }
  }

  async function postToGas(payload) {
    const url = getGasUrl();
    if (!url) return null;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      return json;
    } catch (e) {
      return null;
    }
  }

  async function autoFetchFromGas() {
    const url = getGasUrl();
    if (!url) return;
    try {
      const res = await fetch(url + '?action=getAllData');
      const json = await res.json();
      if (json && json.ok && json.data) {
        if (Array.isArray(json.data.transaksi) && json.data.transaksi.length > 0) {
          state.transactions = json.data.transaksi;
        }
        if (Array.isArray(json.data.kategori) && json.data.kategori.length > 0) {
          state.categories = json.data.kategori;
        }
        saveState();
        renderAll();
      }
    } catch (e) {
    }
  }

  async function saveTransactionFlow() {
    const tanggal = document.getElementById('inputTxDate').value || getTodayIso();
    const itemInput = document.getElementById('inputTxItem').value.trim();
    const toko = document.getElementById('inputTxToko').value.trim();
    const catatan = document.getElementById('inputTxCatatan').value.trim();
    const pengisi = state.settings.pengisi_aktif || 'Ayah';
    const currentNominal = Number(sheetState.nominalStr) || 0;

    if (sheetState.mode === 'batch') {
      if (currentNominal > 0 && itemInput) {
        sheetState.batchCart.push({
          id: generateId('tx'),
          tanggal,
          jenis: sheetState.jenis,
          kategori: sheetState.kategori || 'Lainnya',
          item: itemInput,
          nominal: currentNominal,
          pengisi
        });
      }
      if (sheetState.batchCart.length === 0) {
        showToast('Tambahkan minimal 1 item ke keranjang');
        return;
      }
      const batchId = generateId('batch');
      const nowIso = new Date().toISOString();
      const newItems = sheetState.batchCart.map((c) => ({
        id: c.id,
        tanggal,
        jenis: c.jenis,
        kategori: c.kategori,
        item: c.item,
        nominal: c.nominal,
        toko,
        catatan,
        pengisi,
        id_batch: batchId,
        nota_url: sheetState.notaBase64 || sheetState.notaUrl || '',
        created_at: nowIso
      }));

      state.transactions = newItems.concat(state.transactions);
      saveState();
      renderAll();
      closeBottomSheet();
      showToast(newItems.length + ' item berhasil disimpan');

      if (getGasUrl()) {
        const res = await postToGas({
          action: 'addTransactions',
          items: newItems.map((it) => Object.assign({}, it, { nota_url: '' })),
          notaBase64: sheetState.notaBase64,
          notaMime: sheetState.notaMime,
          notaName: sheetState.notaName
        });
        if (res && res.ok && res.nota_url) {
          state.transactions.forEach((t) => {
            if (t.id_batch === batchId) t.nota_url = res.nota_url;
          });
          saveState();
          renderAll();
        }
      }
      return;
    }

    if (currentNominal <= 0) {
      showToast('Nominal harus lebih dari 0');
      return;
    }

    if (sheetState.editingTxId) {
      const idx = state.transactions.findIndex((t) => t.id === sheetState.editingTxId);
      if (idx !== -1) {
        const updated = Object.assign({}, state.transactions[idx], {
          tanggal,
          jenis: sheetState.jenis,
          kategori: sheetState.kategori || 'Lainnya',
          item: itemInput,
          nominal: currentNominal,
          toko,
          catatan,
          nota_url: sheetState.notaBase64 || sheetState.notaUrl || ''
        });
        state.transactions[idx] = updated;
        saveState();
        renderAll();
        closeBottomSheet();
        showToast('Transaksi diperbarui');

        if (getGasUrl()) {
          const res = await postToGas({
            action: 'updateTransaction',
            transaction: updated,
            notaBase64: sheetState.notaBase64,
            notaMime: sheetState.notaMime,
            notaName: sheetState.notaName
          });
          if (res && res.ok && res.nota_url) {
            state.transactions[idx].nota_url = res.nota_url;
            saveState();
            renderAll();
          }
        }
      }
      return;
    }

    const newTx = {
      id: generateId('tx'),
      tanggal,
      jenis: sheetState.jenis,
      kategori: sheetState.kategori || 'Lainnya',
      item: itemInput,
      nominal: currentNominal,
      toko,
      catatan,
      pengisi,
      id_batch: '',
      nota_url: sheetState.notaBase64 || '',
      created_at: new Date().toISOString()
    };

    state.transactions.unshift(newTx);
    saveState();
    renderAll();
    closeBottomSheet();
    showToast('Transaksi disimpan');

    if (getGasUrl()) {
      const res = await postToGas({
        action: 'addTransactions',
        items: [Object.assign({}, newTx, { nota_url: '' })],
        notaBase64: sheetState.notaBase64,
        notaMime: sheetState.notaMime,
        notaName: sheetState.notaName
      });
      if (res && res.ok && res.nota_url) {
        const target = state.transactions.find((t) => t.id === newTx.id);
        if (target) {
          target.nota_url = res.nota_url;
          saveState();
          renderAll();
        }
      }
    }
  }

  function setupTiltCard() {
    const card = document.getElementById('tiltCard');
    const handleMove = (clientX, clientY) => {
      const rect = card.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width - 0.5;
      const y = (clientY - rect.top) / rect.height - 0.5;
      const rotX = (-y * 10).toFixed(2);
      const rotY = (x * 10).toFixed(2);
      card.style.transform = `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    };
    const reset = () => {
      card.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
    };

    card.addEventListener('pointermove', (e) => handleMove(e.clientX, e.clientY));
    card.addEventListener('pointerleave', reset);
    card.addEventListener('touchend', reset);
  }

  function setupGestures() {
    const step1 = document.getElementById('sheetStep1');
    let startY1 = 0;
    step1.addEventListener('touchstart', (e) => {
      startY1 = e.touches[0].clientY;
    }, { passive: true });

    step1.addEventListener('touchend', (e) => {
      const endY = e.changedTouches[0].clientY;
      const deltaY = endY - startY1;
      if (deltaY < -50) {
        goToSheetStep(2);
      } else if (deltaY > 65) {
        closeBottomSheet();
      }
    }, { passive: true });

    const step2 = document.getElementById('sheetStep2');
    const step2Body = document.getElementById('sheetStep2Body');
    let startY2 = 0;
    step2.addEventListener('touchstart', (e) => {
      startY2 = e.touches[0].clientY;
    }, { passive: true });

    step2.addEventListener('touchend', (e) => {
      const endY = e.changedTouches[0].clientY;
      const deltaY = endY - startY2;
      if (deltaY > 70 && step2Body.scrollTop <= 2) {
        goToSheetStep(1);
      }
    }, { passive: true });
  }

  function copyWhatsAppSummary() {
    const txs = getMonthTransactions();
    let inc = 0;
    let exp = 0;
    let ayah = 0;
    let bunda = 0;
    const cats = {};

    txs.forEach((t) => {
      const amt = Number(t.nominal) || 0;
      if (t.jenis === 'Pemasukan') {
        inc += amt;
      } else {
        exp += amt;
        if (t.pengisi === 'Bunda') bunda += amt;
        else ayah += amt;
        const c = t.kategori || 'Lainnya';
        cats[c] = (cats[c] || 0) + amt;
      }
    });

    const lines = [
      '*Rekap Kas Kita - ' + formatMonthLabel(selectedYear, selectedMonth) + '*',
      '',
      'Pemasukan: ' + formatRp(inc),
      'Pengeluaran: ' + formatRp(exp),
      'Sisa Saldo: ' + formatRp(inc - exp),
      '',
      '*Porsi Pengeluaran:*',
      '- Ayah: ' + formatRp(ayah),
      '- Bunda: ' + formatRp(bunda),
      '',
      '*Per Kategori:*'
    ];

    Object.keys(cats).sort((a, b) => cats[b] - cats[a]).forEach((c) => {
      lines.push('- ' + c + ': ' + formatRp(cats[c]));
    });

    const text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast('Ringkasan disalin untuk WhatsApp'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Ringkasan disalin untuk WhatsApp');
    }
  }

  function exportCsv() {
    const headers = ['id', 'tanggal', 'jenis', 'kategori', 'item', 'nominal', 'toko', 'catatan', 'pengisi', 'id_batch', 'nota_url', 'created_at'];
    const rows = state.transactions.map((t) => headers.map((h) => {
      const val = String(t[h] !== undefined ? t[h] : '').replace(/"/g, '""').replace(/\r?\n/g, ' ');
      return '"' + val + '"';
    }).join(';'));

    const csvContent = '\uFEFF' + headers.join(';') + '\n' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kas-kita-' + getTodayIso() + '.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('File CSV berhasil diunduh');
  }

  function backupJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kas-kita-backup-' + getTodayIso() + '.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON berhasil diunduh');
  }

  function updateStickyHeader() {
    const header = document.getElementById('stickyHeader');
    const scrollPos = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    header.classList.toggle('scrolled', scrollPos > 25);
  }

  function bindEvents() {
    window.addEventListener('scroll', updateStickyHeader, { passive: true });
    document.addEventListener('scroll', updateStickyHeader, { passive: true });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.target));
    });

    document.getElementById('btnSeeAllHistory').addEventListener('click', () => switchTab('tab-riwayat'));
    document.getElementById('btnOpenAddSheet').addEventListener('click', () => openBottomSheet(null));
    document.getElementById('sheetBackdrop').addEventListener('click', closeBottomSheet);

    document.getElementById('headerUserPill').addEventListener('click', openContributionModal);

    document.querySelectorAll('.month-prev-btn').forEach((b) => b.addEventListener('click', () => shiftMonth(-1)));
    document.querySelectorAll('.month-next-btn').forEach((b) => b.addEventListener('click', () => shiftMonth(1)));
    document.querySelectorAll('.month-label-btn').forEach((b) => {
      b.addEventListener('click', () => {
        mpPickerYear = selectedYear;
        renderMonthPickerModal();
        openModal('modalMonthPicker');
      });
    });

    document.getElementById('mpYearPrev').addEventListener('click', () => {
      mpPickerYear -= 1;
      renderMonthPickerModal();
    });
    document.getElementById('mpYearNext').addEventListener('click', () => {
      mpPickerYear += 1;
      renderMonthPickerModal();
    });
    document.getElementById('mpMonthGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('.month-grid-btn');
      if (!btn) return;
      selectedYear = mpPickerYear;
      selectedMonth = Number(btn.dataset.month);
      closeModal();
      renderAll();
    });

    document.querySelectorAll('.modal-close-btn').forEach((btn) => {
      btn.addEventListener('click', closeModal);
    });
    document.getElementById('modalOverlay').addEventListener('click', (e) => {
      if (e.target.id === 'modalOverlay') closeModal();
    });

    document.getElementById('riwayatSearchInput').addEventListener('input', renderRiwayat);
    document.getElementById('riwayatTypeFilter').addEventListener('click', (e) => {
      const chip = e.target.closest('.neu-chip');
      if (!chip) return;
      riwayatType = chip.dataset.type;
      document.querySelectorAll('#riwayatTypeFilter .neu-chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderRiwayat();
    });
    document.getElementById('riwayatUserFilter').addEventListener('click', (e) => {
      const chip = e.target.closest('.neu-chip');
      if (!chip) return;
      riwayatUser = chip.dataset.user;
      document.querySelectorAll('#riwayatUserFilter .neu-chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderRiwayat();
    });

    document.addEventListener('click', (e) => {
      const txEl = e.target.closest('.tx-item');
      if (txEl && txEl.dataset.txId) {
        openTxDetailModal(txEl.dataset.txId);
        return;
      }
      const catEl = e.target.closest('.cat-break-item');
      if (catEl && catEl.dataset.catName) {
        openCategoryTxModal(catEl.dataset.catName);
      }
    });

    document.getElementById('btnEditTxFromDetail').addEventListener('click', () => {
      const tx = state.transactions.find((t) => t.id === activeDetailTxId);
      closeModal();
      if (tx) openBottomSheet(tx);
    });

    document.getElementById('btnDeleteTxFromDetail').addEventListener('click', async () => {
      const id = activeDetailTxId;
      if (!id) return;
      state.transactions = state.transactions.filter((t) => t.id !== id);
      saveState();
      closeModal();
      renderAll();
      showToast('Transaksi dihapus');
      if (getGasUrl()) {
        await postToGas({ action: 'deleteTransaction', id });
      }
    });

    document.getElementById('btnCopyWa').addEventListener('click', copyWhatsAppSummary);

    document.getElementById('btnSetAyah').addEventListener('click', () => {
      state.settings.pengisi_aktif = 'Ayah';
      saveState();
      applyThemeAndIdentity();
      showToast('Pengisi aktif: Ayah');
    });

    document.getElementById('btnSetBunda').addEventListener('click', () => {
      state.settings.pengisi_aktif = 'Bunda';
      saveState();
      applyThemeAndIdentity();
      showToast('Pengisi aktif: Bunda');
    });

    document.getElementById('btnToggleTheme').addEventListener('click', () => {
      state.settings.tema = state.settings.tema === 'dark' ? 'light' : 'dark';
      saveState();
      applyThemeAndIdentity();
    });

    document.getElementById('btnSaveTotalBudget').addEventListener('click', () => {
      state.settings.budget_total = Number(document.getElementById('inputTotalBudget').value) || 0;
      saveState();
      renderHome();
      showToast('Budget bulanan disimpan');
    });

    document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
    document.getElementById('btnBackupJson').addEventListener('click', backupJson);

    document.getElementById('inputRestoreJson').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (Array.isArray(parsed.transactions)) state.transactions = parsed.transactions;
          if (Array.isArray(parsed.categories)) state.categories = parsed.categories;
          if (parsed.settings) state.settings = Object.assign({}, state.settings, parsed.settings);
          saveState();
          renderAll();
          showToast('Data berhasil dipulihkan');
        } catch (err) {
          showToast('File JSON tidak valid');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btnAddCategory').addEventListener('click', () => {
      editingCatId = null;
      document.getElementById('catFormTitle').textContent = 'Tambah Kategori';
      document.getElementById('catFormName').value = '';
      document.getElementById('catFormType').value = 'Pengeluaran';
      document.getElementById('catFormBudget').value = '0';
      openModal('modalCategoryForm');
    });

    document.getElementById('akunCategoryList').addEventListener('click', async (e) => {
      const editBtn = e.target.closest('.btn-edit-cat');
      if (editBtn) {
        const cat = state.categories.find((c) => c.id === editBtn.dataset.catId);
        if (!cat) return;
        editingCatId = cat.id;
        document.getElementById('catFormTitle').textContent = 'Edit Kategori';
        document.getElementById('catFormName').value = cat.nama;
        document.getElementById('catFormType').value = cat.jenis;
        document.getElementById('catFormBudget').value = cat.budget_bulanan || 0;
        openModal('modalCategoryForm');
        return;
      }
      const delBtn = e.target.closest('.btn-del-cat');
      if (delBtn) {
        const id = delBtn.dataset.catId;
        state.categories = state.categories.filter((c) => c.id !== id);
        saveState();
        renderAkun();
        showToast('Kategori dihapus');
        if (getGasUrl()) {
          await postToGas({ action: 'deleteCategory', id });
        }
      }
    });

    document.getElementById('btnSaveCatForm').addEventListener('click', async () => {
      const nama = document.getElementById('catFormName').value.trim();
      const jenis = document.getElementById('catFormType').value;
      const budget_bulanan = Number(document.getElementById('catFormBudget').value) || 0;
      if (!nama) {
        showToast('Nama kategori wajib diisi');
        return;
      }
      let savedCat;
      if (editingCatId) {
        const idx = state.categories.findIndex((c) => c.id === editingCatId);
        if (idx !== -1) {
          state.categories[idx] = Object.assign({}, state.categories[idx], { nama, jenis, budget_bulanan });
          savedCat = state.categories[idx];
        }
      } else {
        savedCat = { id: generateId('cat'), nama, jenis, ikon: 'tag', budget_bulanan };
        state.categories.push(savedCat);
      }
      saveState();
      closeModal();
      renderAll();
      showToast('Kategori disimpan');
      if (getGasUrl() && savedCat) {
        await postToGas({ action: 'saveCategory', category: savedCat });
      }
    });

    document.getElementById('sheetModeToggle').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      sheetState.mode = btn.dataset.mode;
      updateSheetUI();
    });

    document.getElementById('sheetJenisToggle').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      sheetState.jenis = btn.dataset.jenis;
      sheetState.kategori = '';
      updateSheetUI();
    });

    document.querySelectorAll('.quick-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = Number(sheetState.nominalStr) || 0;
        const addVal = Number(btn.dataset.add) || 0;
        sheetState.nominalStr = String(current + addVal);
        updateSheetUI();
      });
    });

    document.querySelectorAll('.numpad-key[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => handleNumpadKey(btn.dataset.key));
    });

    document.getElementById('btnStep1Next').addEventListener('click', () => goToSheetStep(2));
    document.getElementById('btnBackToStep1').addEventListener('click', () => goToSheetStep(1));

    document.getElementById('categoryCarousel').addEventListener('click', (e) => {
      const item = e.target.closest('.cat-carousel-item');
      if (!item) return;
      sheetState.kategori = item.dataset.cat;
      renderCategoryCarousel();
    });

    document.getElementById('btnAddToCart').addEventListener('click', () => {
      const val = Number(sheetState.nominalStr) || 0;
      if (val <= 0) {
        showToast('Nominal item harus lebih dari 0');
        return;
      }
      const itemName = document.getElementById('inputTxItem').value.trim() || sheetState.kategori || 'Item';
      sheetState.batchCart.push({
        id: generateId('tx'),
        tanggal: document.getElementById('inputTxDate').value || getTodayIso(),
        jenis: sheetState.jenis,
        kategori: sheetState.kategori || 'Lainnya',
        item: itemName,
        nominal: val,
        pengisi: state.settings.pengisi_aktif || 'Ayah'
      });
      sheetState.nominalStr = '0';
      document.getElementById('inputTxItem').value = '';
      updateSheetUI();
      showToast('Ditambahkan ke keranjang');
    });

    document.getElementById('batchCartList').addEventListener('click', (e) => {
      const rmBtn = e.target.closest('.batch-cart-remove');
      if (!rmBtn) return;
      const idx = Number(rmBtn.dataset.cartIdx);
      sheetState.batchCart.splice(idx, 1);
      updateSheetUI();
    });

    document.getElementById('btnAddAnotherItem').addEventListener('click', () => {
      goToSheetStep(1);
    });

    document.getElementById('inputNotaCamera').addEventListener('change', (e) => {
      handleNotaFile(e.target.files[0]);
      e.target.value = '';
    });

    document.getElementById('inputNotaGallery').addEventListener('change', (e) => {
      handleNotaFile(e.target.files[0]);
      e.target.value = '';
    });

    document.getElementById('btnRemoveNota').addEventListener('click', () => {
      sheetState.notaBase64 = '';
      sheetState.notaMime = '';
      sheetState.notaName = '';
      sheetState.notaUrl = '';
      updateSheetUI();
    });

    document.getElementById('btnSaveTransaction').addEventListener('click', saveTransactionFlow);
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  bindEvents();
  setupTiltCard();
  setupGestures();
  renderAll();
  registerServiceWorker();
  autoFetchFromGas();
})();
