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
  let editingWalletId = null;
  let reconcileWalletId = null;
  let editingDebtId = null;
  let payingDebtId = null;
  let editingSavingId = null;
  let editingRecurringId = null;
  let selectedRekapCategory = null;
  let pinInput = '';
  let regSelectedRole = 'Ayah';
  let isUnlocked = false;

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
          wallets: Array.isArray(parsed.wallets) && parsed.wallets.length > 0
            ? parsed.wallets
            : structuredClone(APP_CONFIG.DEFAULT_WALLETS),
          debts: Array.isArray(parsed.debts) ? parsed.debts : [],
          recurring: Array.isArray(parsed.recurring) ? parsed.recurring : [],
          savings: Array.isArray(parsed.savings) ? parsed.savings : [],
          members: Array.isArray(parsed.members) ? parsed.members : [],
          settings: Object.assign({}, APP_CONFIG.DEFAULT_SETTINGS, parsed.settings || {})
        };
      }
    } catch (e) {
    }
    return {
      transactions: [],
      categories: structuredClone(APP_CONFIG.DEFAULT_CATEGORIES),
      wallets: structuredClone(APP_CONFIG.DEFAULT_WALLETS),
      debts: [],
      recurring: [],
      savings: [],
      members: [],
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

  function formatDisplayRp(num, sign) {
    if (state.settings.hide_nominal) {
      return 'Rp •••••••';
    }
    return (sign || '') + formatRp(num);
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

  function getWalletName(walletId) {
    const w = state.wallets.find((item) => item.id === walletId);
    return w ? w.nama_akun : '';
  }

  function getDefaultWalletId(owner) {
    const def = state.wallets.find((w) => w.pemilik === owner && w.is_default);
    if (def) return def.id;
    const sameOwner = state.wallets.find((w) => w.pemilik === owner);
    if (sameOwner) return sameOwner.id;
    return state.wallets.length > 0 ? state.wallets[0].id : '';
  }

  function recalculateWalletBalances() {
    const walletMap = {};
    state.wallets.forEach((w) => {
      w.saldo_terakhir = Number(w.saldo_awal) || 0;
      walletMap[w.id] = w;
    });

    state.transactions.forEach((tx) => {
      const amt = Number(tx.nominal) || 0;
      if (tx.jenis === 'Pemasukan') {
        if (tx.akun_id && walletMap[tx.akun_id]) walletMap[tx.akun_id].saldo_terakhir += amt;
      } else if (tx.jenis === 'Pengeluaran') {
        if (tx.akun_id && walletMap[tx.akun_id]) walletMap[tx.akun_id].saldo_terakhir -= amt;
      } else if (tx.jenis === 'Transfer') {
        if (tx.akun_id && walletMap[tx.akun_id]) walletMap[tx.akun_id].saldo_terakhir -= amt;
        if (tx.akun_tujuan_id && walletMap[tx.akun_tujuan_id]) walletMap[tx.akun_tujuan_id].saldo_terakhir += amt;
      } else if (tx.jenis === 'Bayar Hutang') {
        if (tx.akun_id && walletMap[tx.akun_id]) walletMap[tx.akun_id].saldo_terakhir -= amt;
      } else if (tx.jenis === 'Terima Piutang') {
        if (tx.akun_id && walletMap[tx.akun_id]) walletMap[tx.akun_id].saldo_terakhir += amt;
      } else if (tx.jenis === 'Rekonsiliasi') {
        if (tx.akun_id && walletMap[tx.akun_id]) {
          if (tx.kategori === 'Pengurangan') walletMap[tx.akun_id].saldo_terakhir -= amt;
          else walletMap[tx.akun_id].saldo_terakhir += amt;
        }
      }
    });
  }

  function computeFinancialMetrics() {
    let totalWallets = 0;
    let ayahSavings = 0;
    let bundaSavings = 0;

    state.wallets.forEach((w) => {
      const bal = Number(w.saldo_terakhir) || 0;
      totalWallets += bal;
      if (w.pemilik === 'Ayah') ayahSavings += bal;
      else if (w.pemilik === 'Bunda') bundaSavings += bal;
    });

    let totalPiutang = 0;
    let totalHutang = 0;
    state.debts.forEach((d) => {
      if (d.status === 'Lunas') return;
      if (d.jenis === 'Piutang') totalPiutang += Number(d.sisa_nominal) || 0;
      else totalHutang += Number(d.sisa_nominal) || 0;
    });

    const netWorth = (totalWallets + totalPiutang) - totalHutang;
    let totalAllocatedSavings = 0;
    state.savings.forEach((s) => {
      totalAllocatedSavings += Number(s.terkumpul_nominal) || 0;
    });

    return {
      totalWallets,
      ayahSavings,
      bundaSavings,
      totalPiutang,
      totalHutang,
      netWorth,
      totalAllocatedSavings,
      freeSavings: totalWallets - totalAllocatedSavings
    };
  }

  function populateWalletSelect(selectEl, selectedId) {
    if (!selectEl) return;
    if (state.wallets.length === 0) {
      selectEl.innerHTML = '<option value="">Belum ada rekening</option>';
      return;
    }
    selectEl.innerHTML = state.wallets.map((w) => `
      <option value="${escapeHtml(w.id)}">${escapeHtml(w.nama_akun)} (${escapeHtml(w.pemilik)})</option>
    `).join('');
    if (selectedId && state.wallets.some((w) => w.id === selectedId)) {
      selectEl.value = selectedId;
    }
  }

  function applyThemeAndIdentity() {
    const theme = state.settings.tema === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.getElementById('metaThemeColor').setAttribute('content', theme === 'dark' ? '#0F172A' : '#F4F6F9');

    const themeSwitch = document.getElementById('btnToggleTheme');
    const themeText = document.getElementById('themeStatusText');
    themeSwitch.setAttribute('aria-checked', theme === 'dark' ? 'true' : 'false');
    themeText.textContent = theme === 'dark' ? 'Mode Gelap (Dark Slate)' : 'Mode Terang (Clean Solid)';

    const isHidden = Boolean(state.settings.hide_nominal);
    document.getElementById('btnTogglePrivacy').setAttribute('aria-pressed', isHidden ? 'true' : 'false');
    document.getElementById('iconEyeOpen').classList.toggle('hidden', isHidden);
    document.getElementById('iconEyeClosed').classList.toggle('hidden', !isHidden);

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
    document.getElementById('headerUserLabel').textContent = state.settings.active_member_name || pengisi;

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

  function getPendingRecurringForMonth(year, month) {
    const key = getMonthKey(year, month);
    const recordedRefs = new Set(
      state.transactions
        .filter((tx) => String(tx.tanggal || '').startsWith(key) && tx.ref_id)
        .map((tx) => tx.ref_id)
    );
    return state.recurring.filter((r) => r.aktif !== false && !recordedRefs.has(r.id));
  }

  function renderMonthLabels() {
    const label = formatMonthLabel(selectedYear, selectedMonth);
    document.getElementById('homeMonthTrigger').textContent = label;
    document.getElementById('riwayatMonthTrigger').textContent = label;
    document.getElementById('rekapMonthTrigger').textContent = label;
  }

  function renderTxItemHtml(tx) {
    const isBunda = tx.pengisi === 'Bunda';
    let avatarClass = isBunda ? 'tx-avatar--bunda' : 'tx-avatar--ayah';
    let avatarLetter = isBunda ? 'B' : 'A';
    let amountClass = 'tx-amount--expense';
    let sign = '-';

    if (tx.jenis === 'Pemasukan' || tx.jenis === 'Terima Piutang') {
      amountClass = 'tx-amount--income';
      sign = '+';
    } else if (tx.jenis === 'Transfer') {
      avatarClass = 'tx-avatar--transfer';
      avatarLetter = '⇄';
      amountClass = 'tx-amount--transfer';
      sign = '';
    } else if (tx.jenis === 'Rekonsiliasi') {
      avatarClass = 'tx-avatar--transfer';
      avatarLetter = '≈';
      if (tx.kategori === 'Penambahan') {
        amountClass = 'tx-amount--income';
        sign = '+';
      } else {
        amountClass = 'tx-amount--expense';
        sign = '-';
      }
    }

    const title = tx.item || tx.kategori || 'Transaksi';
    const walletText = tx.jenis === 'Transfer'
      ? (tx.nama_akun || getWalletName(tx.akun_id)) + ' → ' + (tx.nama_akun_tujuan || getWalletName(tx.akun_tujuan_id))
      : (tx.nama_akun || getWalletName(tx.akun_id));
    const subParts = [tx.kategori, walletText, tx.toko, tx.tanggal].filter(Boolean);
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
          <div class="tx-amount ${amountClass}">${formatDisplayRp(tx.nominal, sign)}</div>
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
      else if (t.jenis === 'Pengeluaran') totalExp += Number(t.nominal) || 0;
    });

    const budget = Number(state.settings.budget_total) || 0;
    const pct = budget > 0 ? Math.min(100, Math.round((totalExp / budget) * 100)) : 0;

    document.getElementById('homeTotalExpense').textContent = formatDisplayRp(totalExp);
    document.getElementById('headerCollapsedSummary').textContent = 'Keluar: ' + formatDisplayRp(totalExp);
    document.getElementById('homeBudgetPercent').textContent = pct + '%';
    document.getElementById('homeBudgetBar').style.width = pct + '%';
    document.getElementById('homeBudgetUsedText').textContent = 'Terpakai ' + formatDisplayRp(totalExp);
    document.getElementById('homeBudgetLimitText').textContent = 'Budget ' + formatDisplayRp(budget);
    document.getElementById('homeTotalIncome').textContent = formatDisplayRp(totalInc);
    document.getElementById('homeNetBalance').textContent = formatDisplayRp(totalInc - totalExp);

    const metrics = computeFinancialMetrics();
    document.getElementById('homeTotalSavings').textContent = formatDisplayRp(metrics.totalWallets);
    document.getElementById('homeNetWorth').textContent = formatDisplayRp(metrics.netWorth);
    document.getElementById('homeAyahSavings').textContent = formatDisplayRp(metrics.ayahSavings);
    document.getElementById('homeBundaSavings').textContent = formatDisplayRp(metrics.bundaSavings);

    const debtStrip = document.getElementById('homeDebtQuickSummary');
    if (metrics.totalHutang > 0 || metrics.totalPiutang > 0) {
      debtStrip.classList.remove('hidden');
      debtStrip.textContent = 'Piutang: ' + formatDisplayRp(metrics.totalPiutang) + '  •  Hutang: ' + formatDisplayRp(metrics.totalHutang);
    } else {
      debtStrip.classList.add('hidden');
    }

    const walletCarousel = document.getElementById('homeWalletCarousel');
    if (state.wallets.length === 0) {
      walletCarousel.innerHTML = '<div class="empty-state" style="width:100%;">Belum ada rekening.</div>';
    } else {
      walletCarousel.innerHTML = state.wallets.map((w) => {
        const badgeCls = w.pemilik === 'Ayah' ? 'wallet-owner-badge--ayah' : (w.pemilik === 'Bunda' ? 'wallet-owner-badge--bunda' : '');
        return `
          <div class="wallet-card">
            <div class="wallet-card-top">
              <span class="wallet-owner-badge ${badgeCls}">${escapeHtml(w.pemilik)}</span>
              <span class="wallet-type-label">${escapeHtml(w.jenis_akun)}</span>
            </div>
            <div class="wallet-name">${escapeHtml(w.nama_akun)}</div>
            <div class="wallet-balance">${formatDisplayRp(w.saldo_terakhir)}</div>
          </div>
        `;
      }).join('');
    }

    const pendingRec = getPendingRecurringForMonth(selectedYear, selectedMonth);
    const recSection = document.getElementById('homeRecurringSection');
    const recList = document.getElementById('homeRecurringList');
    if (pendingRec.length > 0) {
      recSection.classList.remove('hidden');
      document.getElementById('homeRecurringCount').textContent = pendingRec.length + ' belum dicatat';
      recList.innerHTML = pendingRec.map((r) => `
        <label class="recurring-check-item">
          <div class="recurring-check-left">
            <input type="checkbox" class="home-rec-checkbox" value="${escapeHtml(r.id)}" checked>
            <div>
              <div class="recurring-check-title">${escapeHtml(r.nama)}</div>
              <div class="recurring-check-sub">Tgl ${r.tanggal_jatuh_tempo} &bull; ${escapeHtml(r.kategori)} &bull; ${escapeHtml(r.pengisi)}</div>
            </div>
          </div>
          <span class="recurring-check-amount ${r.jenis === 'Pemasukan' ? 'stat-value--income' : 'stat-value--expense'}">${formatDisplayRp(r.nominal)}</span>
        </label>
      `).join('');
    } else {
      recSection.classList.add('hidden');
      recList.innerHTML = '';
    }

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
      if (riwayatType === 'Lainnya') {
        if (tx.jenis !== 'Bayar Hutang' && tx.jenis !== 'Terima Piutang' && tx.jenis !== 'Rekonsiliasi') return false;
      } else if (riwayatType !== 'Semua' && tx.jenis !== riwayatType) {
        return false;
      }
      if (riwayatUser !== 'Semua' && tx.pengisi !== riwayatUser) return false;
      if (query) {
        const hay = [tx.item, tx.toko, tx.catatan, tx.kategori, tx.nama_akun, tx.nama_akun_tujuan].join(' ').toLowerCase();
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
      } else if (tx.jenis === 'Pengeluaran') {
        totalExp += amt;
        if (tx.pengisi === 'Bunda') bundaExp += amt;
        else ayahExp += amt;

        const catName = tx.kategori || 'Lainnya';
        catTotals[catName] = (catTotals[catName] || 0) + amt;
      }
    });

    document.getElementById('rekapIncome').textContent = formatDisplayRp(totalInc);
    document.getElementById('rekapExpense').textContent = formatDisplayRp(totalExp);
    document.getElementById('rekapBalance').textContent = formatDisplayRp(totalInc - totalExp);

    const metrics = computeFinancialMetrics();
    document.getElementById('rekapNetWorth').textContent = formatDisplayRp(metrics.netWorth);
    document.getElementById('rekapTotalWallet').textContent = formatDisplayRp(metrics.totalWallets);
    document.getElementById('rekapDebtNet').textContent = formatDisplayRp(metrics.totalPiutang - metrics.totalHutang);

    const ayahPct = totalExp > 0 ? Math.round((ayahExp / totalExp) * 100) : 50;
    const bundaPct = totalExp > 0 ? 100 - ayahPct : 50;
    document.getElementById('rekapAyahBar').style.width = ayahPct + '%';
    document.getElementById('rekapBundaBar').style.width = bundaPct + '%';
    document.getElementById('rekapAyahAmount').textContent = formatDisplayRp(ayahExp) + ' (' + (totalExp > 0 ? ayahPct : 0) + '%)';
    document.getElementById('rekapBundaAmount').textContent = formatDisplayRp(bundaExp) + ' (' + (totalExp > 0 ? bundaPct : 0) + '%)';

    document.getElementById('rekapFreeSavingsInfo').textContent = 'Dana bebas belum dialokasikan: ' + formatDisplayRp(metrics.freeSavings);
    const savingsEl = document.getElementById('rekapSavingsList');
    if (state.savings.length === 0) {
      savingsEl.innerHTML = '<div class="empty-state">Belum ada pos tabungan (misal: Dana Darurat).</div>';
    } else {
      savingsEl.innerHTML = state.savings.map((s) => {
        const target = Number(s.target_nominal) || 0;
        const curr = Number(s.terkumpul_nominal) || 0;
        const pct = target > 0 ? Math.min(100, Math.round((curr / target) * 100)) : 0;
        return `
          <div class="saving-item">
            <div class="saving-top">
              <span class="saving-name">${escapeHtml(s.nama_pos)}</span>
              <span class="budget-pct-badge">${pct}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%;"></div>
            </div>
            <div class="saving-meta">
              <span>Terkumpul: ${formatDisplayRp(curr)}</span>
              <span>Target: ${formatDisplayRp(target)}</span>
            </div>
            <div class="saving-actions">
              <button type="button" class="neu-chip btn-topup-saving" data-saving-id="${escapeHtml(s.id)}">+100rb</button>
              <button type="button" class="neu-chip btn-edit-saving" data-saving-id="${escapeHtml(s.id)}">Edit</button>
              <button type="button" class="neu-chip btn-del-saving" data-saving-id="${escapeHtml(s.id)}">Hapus</button>
            </div>
          </div>
        `;
      }).join('');
    }

    const debtEl = document.getElementById('rekapDebtList');
    if (state.debts.length === 0) {
      debtEl.innerHTML = '<div class="empty-state">Tidak ada catatan hutang atau piutang.</div>';
    } else {
      debtEl.innerHTML = state.debts.map((d) => {
        const isLunas = d.status === 'Lunas' || Number(d.sisa_nominal) <= 0;
        const badgeCls = isLunas ? 'debt-badge--lunas' : (d.jenis === 'Piutang' ? 'debt-badge--piutang' : 'debt-badge--hutang');
        const payLabel = d.jenis === 'Piutang' ? 'Terima Pelunasan' : 'Bayar Cicilan';
        return `
          <div class="debt-item">
            <div class="debt-top">
              <span class="debt-name">${escapeHtml(d.nama_pihak)}</span>
              <span class="debt-badge ${badgeCls}">${escapeHtml(d.jenis)} &bull; ${isLunas ? 'Lunas' : 'Berjalan'}</span>
            </div>
            <div class="debt-meta">
              <span>Sisa: ${formatDisplayRp(d.sisa_nominal)} / ${formatDisplayRp(d.total_nominal)}</span>
              <span>${d.jatuh_tempo ? 'Tempo: ' + escapeHtml(d.jatuh_tempo) : escapeHtml(d.pengisi)}</span>
            </div>
            <div class="debt-actions">
              ${!isLunas ? `<button type="button" class="neu-chip btn-pay-debt" data-debt-id="${escapeHtml(d.id)}">${payLabel}</button>` : ''}
              <button type="button" class="neu-chip btn-edit-debt" data-debt-id="${escapeHtml(d.id)}">Edit</button>
              <button type="button" class="neu-chip btn-del-debt" data-debt-id="${escapeHtml(d.id)}">Hapus</button>
            </div>
          </div>
        `;
      }).join('');
    }

    const expenseCats = state.categories.filter((c) => c.jenis === 'Pengeluaran');
    const catEntryMap = new Map();
    expenseCats.forEach((c) => {
      catEntryMap.set(c.nama, {
        name: c.nama,
        spent: catTotals[c.nama] || 0,
        budget: Number(c.budget_bulanan) || 0
      });
    });
    Object.keys(catTotals).forEach((name) => {
      if (!catEntryMap.has(name)) {
        catEntryMap.set(name, {
          name,
          spent: catTotals[name] || 0,
          budget: 0
        });
      }
    });

    const catEntries = Array.from(catEntryMap.values());
    const catListEl = document.getElementById('rekapCategoryList');
    const catDetailEl = document.getElementById('rekapCategoryDetail');

    if (catEntries.length === 0) {
      catListEl.innerHTML = '<div class="empty-state">Belum ada kategori anggaran pengeluaran.</div>';
      catDetailEl.classList.add('hidden');
      catDetailEl.innerHTML = '';
      return;
    }

    catListEl.innerHTML = catEntries.map((entry) => {
      const pct = entry.budget > 0
        ? Math.round((entry.spent / entry.budget) * 100)
        : (entry.spent > 0 ? 100 : 0);
      const barWidth = Math.min(100, pct);
      const status = pct >= 100 ? 'red' : (pct >= 75 ? 'orange' : 'green');
      const isActive = selectedRekapCategory === entry.name;

      return `
        <div class="cat-break-item ${isActive ? 'active' : ''}" data-cat-name="${escapeHtml(entry.name)}">
          <div class="cat-break-top">
            <span>${escapeHtml(entry.name)}</span>
            <span class="cat-pct-badge cat-pct-badge--${status}">${pct}%</span>
          </div>
          <div class="cat-bar-track">
            <div class="cat-bar-fill cat-bar-fill--${status}" style="width: ${barWidth}%;"></div>
          </div>
        </div>
      `;
    }).join('');

    const selectedEntry = selectedRekapCategory ? catEntryMap.get(selectedRekapCategory) : null;
    if (selectedEntry) {
      const sisa = selectedEntry.budget - selectedEntry.spent;
      catDetailEl.classList.remove('hidden');
      catDetailEl.innerHTML = `
        <div class="rekap-cat-detail-head">
          <span class="rekap-cat-detail-title">${escapeHtml(selectedEntry.name)}</span>
          <button type="button" class="neu-chip" data-open-cat-tx="${escapeHtml(selectedEntry.name)}">Lihat Transaksi</button>
        </div>
        <div class="rekap-cat-detail-grid">
          <div class="rekap-cat-metric">
            <span class="rekap-cat-metric-label">Terpakai</span>
            <span class="rekap-cat-metric-val">${formatDisplayRp(selectedEntry.spent)}</span>
          </div>
          <div class="rekap-cat-metric">
            <span class="rekap-cat-metric-label">Rencana</span>
            <span class="rekap-cat-metric-val">${formatDisplayRp(selectedEntry.budget)}</span>
          </div>
          <div class="rekap-cat-metric">
            <span class="rekap-cat-metric-label">Sisa</span>
            <span class="rekap-cat-metric-val ${sisa < 0 ? 'rekap-cat-metric-val--danger' : ''}">${formatDisplayRp(sisa)}</span>
          </div>
        </div>
      `;
    } else {
      catDetailEl.classList.add('hidden');
      catDetailEl.innerHTML = '';
    }
  }

  function renderAkun() {
    document.getElementById('inputTotalBudget').value = Number(state.settings.budget_total) || 0;

    const walletListEl = document.getElementById('akunWalletList');
    if (state.wallets.length === 0) {
      walletListEl.innerHTML = '<div class="empty-state">Belum ada rekening.</div>';
    } else {
      walletListEl.innerHTML = state.wallets.map((w) => `
        <div class="akun-cat-row" data-wallet-id="${escapeHtml(w.id)}">
          <div class="akun-cat-info">
            <div class="akun-cat-name">${escapeHtml(w.nama_akun)} ${w.is_default ? '★' : ''}</div>
            <div class="akun-cat-meta">${escapeHtml(w.pemilik)} &bull; ${escapeHtml(w.jenis_akun)} &bull; ${formatDisplayRp(w.saldo_terakhir)}</div>
          </div>
          <div class="akun-cat-actions">
            <button type="button" class="neu-chip btn-reconcile-wallet" data-wallet-id="${escapeHtml(w.id)}">Sesuaikan</button>
            <button type="button" class="neu-chip btn-edit-wallet" data-wallet-id="${escapeHtml(w.id)}">Edit</button>
            <button type="button" class="neu-chip btn-del-wallet" data-wallet-id="${escapeHtml(w.id)}">Hapus</button>
          </div>
        </div>
      `).join('');
    }

    const recListEl = document.getElementById('akunRecurringList');
    if (state.recurring.length === 0) {
      recListEl.innerHTML = '<div class="empty-state">Belum ada transaksi rutin.</div>';
    } else {
      recListEl.innerHTML = state.recurring.map((r) => `
        <div class="akun-cat-row" data-rec-id="${escapeHtml(r.id)}">
          <div class="akun-cat-info">
            <div class="akun-cat-name">${escapeHtml(r.nama)} ${r.aktif === false ? '(Nonaktif)' : ''}</div>
            <div class="akun-cat-meta">${escapeHtml(r.jenis)} &bull; ${formatDisplayRp(r.nominal)} &bull; Tgl ${r.tanggal_jatuh_tempo}</div>
          </div>
          <div class="akun-cat-actions">
            <button type="button" class="neu-chip btn-toggle-rec" data-rec-id="${escapeHtml(r.id)}">${r.aktif === false ? 'Aktifkan' : 'Pause'}</button>
            <button type="button" class="neu-chip btn-edit-rec" data-rec-id="${escapeHtml(r.id)}">Edit</button>
            <button type="button" class="neu-chip btn-del-rec" data-rec-id="${escapeHtml(r.id)}">Hapus</button>
          </div>
        </div>
      `).join('');
    }

    const listEl = document.getElementById('akunCategoryList');
    listEl.innerHTML = state.categories.map((cat) => `
      <div class="akun-cat-row" data-cat-id="${escapeHtml(cat.id)}">
        <div class="akun-cat-info">
          <div class="akun-cat-name">${escapeHtml(cat.nama)}</div>
          <div class="akun-cat-meta">${escapeHtml(cat.jenis)} &bull; Budget: ${formatDisplayRp(cat.budget_bulanan)}</div>
        </div>
        <div class="akun-cat-actions">
          <button type="button" class="neu-chip btn-edit-cat" data-cat-id="${escapeHtml(cat.id)}">Edit</button>
          <button type="button" class="neu-chip btn-del-cat" data-cat-id="${escapeHtml(cat.id)}">Hapus</button>
        </div>
      </div>
    `).join('');
  }

  function renderAll() {
    recalculateWalletBalances();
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
            <div class="top-expense-amount ${amtCls}">${formatDisplayRp(tx.nominal)}</div>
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

    const walletLabel = tx.jenis === 'Transfer'
      ? (tx.nama_akun || getWalletName(tx.akun_id) || '-') + ' → ' + (tx.nama_akun_tujuan || getWalletName(tx.akun_tujuan_id) || '-')
      : (tx.nama_akun || getWalletName(tx.akun_id) || '-');

    const canEdit = tx.jenis === 'Pengeluaran' || tx.jenis === 'Pemasukan' || tx.jenis === 'Transfer';
    document.getElementById('btnEditTxFromDetail').classList.toggle('hidden', !canEdit);

    document.getElementById('detailBody').innerHTML = `
      <div class="detail-row"><span class="detail-label">Nominal</span><span class="detail-val">${formatDisplayRp(tx.nominal)}</span></div>
      <div class="detail-row"><span class="detail-label">Jenis</span><span class="detail-val">${escapeHtml(tx.jenis)}</span></div>
      <div class="detail-row"><span class="detail-label">Rekening</span><span class="detail-val">${escapeHtml(walletLabel)}</span></div>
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
    const activeOwner = state.settings.pengisi_aktif || 'Ayah';
    const defaultWalletId = getDefaultWalletId(activeOwner);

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
      populateWalletSelect(document.getElementById('selectTxWallet'), txToEdit.akun_id || defaultWalletId);
      populateWalletSelect(document.getElementById('selectTransferFrom'), txToEdit.akun_id || defaultWalletId);
      populateWalletSelect(document.getElementById('selectTransferTo'), txToEdit.akun_tujuan_id || (state.wallets[1] ? state.wallets[1].id : defaultWalletId));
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
      populateWalletSelect(document.getElementById('selectTxWallet'), defaultWalletId);
      populateWalletSelect(document.getElementById('selectTransferFrom'), defaultWalletId);
      const secondWallet = state.wallets.find((w) => w.id !== defaultWalletId);
      populateWalletSelect(document.getElementById('selectTransferTo'), secondWallet ? secondWallet.id : defaultWalletId);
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
      const isTransfer = sheetState.jenis === 'Transfer';
      document.getElementById('txWalletGroup').classList.toggle('hidden', isTransfer);
      document.getElementById('txCategoryGroup').classList.toggle('hidden', isTransfer);
      document.getElementById('txNotaGroup').classList.toggle('hidden', isTransfer);
      document.getElementById('txTokoGroup').classList.toggle('hidden', isTransfer);
      document.getElementById('txTransferGroup').classList.toggle('hidden', !isTransfer);

      if (!isTransfer) {
        renderCategoryCarousel();
      }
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
    if (sheetState.jenis === 'Transfer') {
      sheetState.mode = 'satuan';
    }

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
    if (sheetState.mode === 'batch' && sheetState.jenis !== 'Transfer') {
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
      saveBtn.textContent = sheetState.editingTxId ? 'Perbarui Transaksi' : (sheetState.jenis === 'Transfer' ? 'Simpan Transfer' : 'Simpan Transaksi');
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
        if (Array.isArray(json.data.dompet) && json.data.dompet.length > 0) {
          state.wallets = json.data.dompet;
        }
        if (Array.isArray(json.data.hutang_piutang)) {
          state.debts = json.data.hutang_piutang;
        }
        if (Array.isArray(json.data.berulang)) {
          state.recurring = json.data.berulang;
        }
        if (Array.isArray(json.data.tabungan)) {
          state.savings = json.data.tabungan;
        }
        if (Array.isArray(json.data.anggota)) {
          state.members = json.data.anggota;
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

    if (sheetState.jenis === 'Transfer') {
      if (currentNominal <= 0) {
        showToast('Nominal transfer harus lebih dari 0');
        return;
      }
      const fromId = document.getElementById('selectTransferFrom').value;
      const toId = document.getElementById('selectTransferTo').value;
      if (!fromId || !toId || fromId === toId) {
        showToast('Pilih rekening asal dan tujuan yang berbeda');
        return;
      }
      const fromName = getWalletName(fromId);
      const toName = getWalletName(toId);
      const transferTx = {
        id: sheetState.editingTxId || generateId('tx'),
        tanggal,
        jenis: 'Transfer',
        kategori: 'Transfer',
        item: itemInput || ('Transfer ke ' + toName),
        nominal: currentNominal,
        toko: '',
        catatan,
        pengisi,
        id_batch: '',
        nota_url: '',
        created_at: new Date().toISOString(),
        akun_id: fromId,
        nama_akun: fromName,
        akun_tujuan_id: toId,
        nama_akun_tujuan: toName,
        ref_id: ''
      };

      if (sheetState.editingTxId) {
        const idx = state.transactions.findIndex((t) => t.id === sheetState.editingTxId);
        if (idx !== -1) state.transactions[idx] = transferTx;
      } else {
        state.transactions.unshift(transferTx);
      }

      saveState();
      renderAll();
      closeBottomSheet();
      showToast('Transfer antar rekening disimpan');

      if (getGasUrl()) {
        await postToGas({
          action: sheetState.editingTxId ? 'updateTransaction' : 'addTransactions',
          transaction: transferTx,
          items: [transferTx]
        });
      }
      return;
    }

    const akunId = document.getElementById('selectTxWallet').value;
    const namaAkun = getWalletName(akunId);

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
        created_at: nowIso,
        akun_id: akunId,
        nama_akun: namaAkun,
        akun_tujuan_id: '',
        nama_akun_tujuan: '',
        ref_id: ''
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
          akun_id: akunId,
          nama_akun: namaAkun,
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
      created_at: new Date().toISOString(),
      akun_id: akunId,
      nama_akun: namaAkun,
      akun_tujuan_id: '',
      nama_akun_tujuan: '',
      ref_id: ''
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

  async function recordSelectedRecurring(checkboxSelector) {
    const checkedIds = Array.from(document.querySelectorAll(checkboxSelector + ':checked')).map((el) => el.value);
    if (checkedIds.length === 0) {
      showToast('Pilih minimal 1 transaksi rutin');
      return;
    }

    const monthPrefix = getMonthKey(selectedYear, selectedMonth);
    const maxDayInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const nowIso = new Date().toISOString();
    const newTxs = [];

    checkedIds.forEach((recId) => {
      const r = state.recurring.find((item) => item.id === recId);
      if (!r) return;
      const dayNum = Math.min(maxDayInMonth, Math.max(1, Number(r.tanggal_jatuh_tempo) || 1));
      const tgl = monthPrefix + '-' + String(dayNum).padStart(2, '0');
      const akunId = r.akun_id || getDefaultWalletId(r.pengisi || 'Ayah');
      newTxs.push({
        id: generateId('tx'),
        tanggal: tgl,
        jenis: r.jenis || 'Pengeluaran',
        kategori: r.kategori || 'Lainnya',
        item: r.nama,
        nominal: Number(r.nominal) || 0,
        toko: 'Rutin Bulanan',
        catatan: r.catatan || '',
        pengisi: r.pengisi || 'Ayah',
        id_batch: '',
        nota_url: '',
        created_at: nowIso,
        akun_id: akunId,
        nama_akun: getWalletName(akunId),
        akun_tujuan_id: '',
        nama_akun_tujuan: '',
        ref_id: r.id
      });
    });

    if (newTxs.length > 0) {
      state.transactions = newTxs.concat(state.transactions);
      saveState();
      closeModal();
      renderAll();
      showToast(newTxs.length + ' transaksi rutin dicatat');
      if (getGasUrl()) {
        await postToGas({ action: 'addTransactions', items: newTxs });
      }
    }
  }

  function openQuickRecurringModal() {
    const pending = getPendingRecurringForMonth(selectedYear, selectedMonth);
    document.getElementById('recQuickSubtitle').textContent = 'Bulan ' + formatMonthLabel(selectedYear, selectedMonth);
    const listEl = document.getElementById('recQuickList');
    if (pending.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Semua transaksi rutin bulan ini sudah dicatat.</div>';
    } else {
      listEl.innerHTML = pending.map((r) => `
        <label class="recurring-check-item">
          <div class="recurring-check-left">
            <input type="checkbox" class="modal-rec-checkbox" value="${escapeHtml(r.id)}" checked>
            <div>
              <div class="recurring-check-title">${escapeHtml(r.nama)}</div>
              <div class="recurring-check-sub">Tgl ${r.tanggal_jatuh_tempo} &bull; ${escapeHtml(r.kategori)} &bull; ${escapeHtml(r.pengisi)}</div>
            </div>
          </div>
          <span class="recurring-check-amount">${formatDisplayRp(r.nominal)}</span>
        </label>
      `).join('');
    }
    openModal('modalRecurringQuick');
  }

  function setupTiltCard() {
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
      } else if (t.jenis === 'Pengeluaran') {
        exp += amt;
        if (t.pengisi === 'Bunda') bunda += amt;
        else ayah += amt;
        const c = t.kategori || 'Lainnya';
        cats[c] = (cats[c] || 0) + amt;
      }
    });

    const metrics = computeFinancialMetrics();
    const lines = [
      '*Rekap Kas Kita - ' + formatMonthLabel(selectedYear, selectedMonth) + '*',
      '',
      'Pemasukan: ' + formatRp(inc),
      'Pengeluaran: ' + formatRp(exp),
      'Cash Flow: ' + formatRp(inc - exp),
      'Kekayaan Bersih: ' + formatRp(metrics.netWorth),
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
    const headers = ['id', 'tanggal', 'jenis', 'kategori', 'item', 'nominal', 'toko', 'catatan', 'pengisi', 'id_batch', 'nota_url', 'created_at', 'akun_id', 'nama_akun', 'akun_tujuan_id', 'nama_akun_tujuan', 'ref_id'];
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

  function populateRecurringCategories(jenis, selectedCat) {
    const sel = document.getElementById('recFormCat');
    const cats = state.categories.filter((c) => c.jenis === jenis);
    sel.innerHTML = cats.map((c) => `<option value="${escapeHtml(c.nama)}">${escapeHtml(c.nama)}</option>`).join('');
    if (selectedCat && cats.some((c) => c.nama === selectedCat)) {
      sel.value = selectedCat;
    }
  }

  function bindEvents() {
    document.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('input, textarea, select, .allow-select')) {
        e.preventDefault();
      }
    });

    window.addEventListener('scroll', updateStickyHeader, { passive: true });
    document.addEventListener('scroll', updateStickyHeader, { passive: true });

    document.getElementById('btnTogglePrivacy').addEventListener('click', () => {
      state.settings.hide_nominal = !state.settings.hide_nominal;
      saveState();
      renderAll();
      showToast(state.settings.hide_nominal ? 'Mode privasi aktif' : 'Nominal ditampilkan');
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.target));
    });

    document.getElementById('btnSeeAllHistory').addEventListener('click', () => switchTab('tab-riwayat'));
    document.getElementById('btnGoToWallets').addEventListener('click', () => switchTab('tab-akun'));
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
      const openCatTxBtn = e.target.closest('[data-open-cat-tx]');
      if (openCatTxBtn && openCatTxBtn.dataset.openCatTx) {
        openCategoryTxModal(openCatTxBtn.dataset.openCatTx);
        return;
      }
      const catEl = e.target.closest('.cat-break-item');
      if (catEl && catEl.dataset.catName) {
        const name = catEl.dataset.catName;
        selectedRekapCategory = selectedRekapCategory === name ? null : name;
        renderRekap();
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
          if (Array.isArray(parsed.wallets)) state.wallets = parsed.wallets;
          if (Array.isArray(parsed.debts)) state.debts = parsed.debts;
          if (Array.isArray(parsed.recurring)) state.recurring = parsed.recurring;
          if (Array.isArray(parsed.savings)) state.savings = parsed.savings;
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

    document.getElementById('btnAddWallet').addEventListener('click', () => {
      editingWalletId = null;
      document.getElementById('walletFormTitle').textContent = 'Tambah Rekening / Dompet';
      document.getElementById('walletFormName').value = '';
      document.getElementById('walletFormOwner').value = state.settings.pengisi_aktif || 'Ayah';
      document.getElementById('walletFormType').value = 'Bank';
      document.getElementById('walletFormInitial').value = '0';
      document.getElementById('walletFormDefault').checked = false;
      openModal('modalWalletForm');
    });

    document.getElementById('akunWalletList').addEventListener('click', async (e) => {
      const recBtn = e.target.closest('.btn-reconcile-wallet');
      if (recBtn) {
        const w = state.wallets.find((item) => item.id === recBtn.dataset.walletId);
        if (!w) return;
        reconcileWalletId = w.id;
        document.getElementById('reconcileWalletName').textContent = w.nama_akun + ' (' + w.pemilik + ')';
        document.getElementById('reconcileCurrentSaldo').textContent = formatDisplayRp(w.saldo_terakhir);
        document.getElementById('reconcileActualInput').value = Math.round(Number(w.saldo_terakhir) || 0);
        document.getElementById('reconcileDiffPreview').textContent = 'Selisih: Rp 0';
        openModal('modalReconcile');
        return;
      }
      const editBtn = e.target.closest('.btn-edit-wallet');
      if (editBtn) {
        const w = state.wallets.find((item) => item.id === editBtn.dataset.walletId);
        if (!w) return;
        editingWalletId = w.id;
        document.getElementById('walletFormTitle').textContent = 'Edit Rekening / Dompet';
        document.getElementById('walletFormName').value = w.nama_akun;
        document.getElementById('walletFormOwner').value = w.pemilik;
        document.getElementById('walletFormType').value = w.jenis_akun;
        document.getElementById('walletFormInitial').value = w.saldo_awal || 0;
        document.getElementById('walletFormDefault').checked = Boolean(w.is_default);
        openModal('modalWalletForm');
        return;
      }
      const delBtn = e.target.closest('.btn-del-wallet');
      if (delBtn) {
        if (state.wallets.length <= 1) {
          showToast('Minimal harus ada 1 rekening');
          return;
        }
        const id = delBtn.dataset.walletId;
        state.wallets = state.wallets.filter((w) => w.id !== id);
        saveState();
        renderAll();
        showToast('Rekening dihapus');
        if (getGasUrl()) {
          await postToGas({ action: 'deleteWallet', id });
        }
      }
    });

    document.getElementById('btnSaveWalletForm').addEventListener('click', async () => {
      const nama_akun = document.getElementById('walletFormName').value.trim();
      const pemilik = document.getElementById('walletFormOwner').value;
      const jenis_akun = document.getElementById('walletFormType').value;
      const saldo_awal = Number(document.getElementById('walletFormInitial').value) || 0;
      const is_default = document.getElementById('walletFormDefault').checked;

      if (!nama_akun) {
        showToast('Nama rekening wajib diisi');
        return;
      }

      if (is_default) {
        state.wallets.forEach((w) => {
          if (w.pemilik === pemilik) w.is_default = false;
        });
      }

      let savedWallet;
      if (editingWalletId) {
        const idx = state.wallets.findIndex((w) => w.id === editingWalletId);
        if (idx !== -1) {
          state.wallets[idx] = Object.assign({}, state.wallets[idx], {
            nama_akun, pemilik, jenis_akun, saldo_awal, is_default
          });
          savedWallet = state.wallets[idx];
        }
      } else {
        savedWallet = {
          id: generateId('dom'),
          nama_akun,
          pemilik,
          jenis_akun,
          saldo_awal,
          saldo_terakhir: saldo_awal,
          is_default,
          created_at: new Date().toISOString()
        };
        state.wallets.push(savedWallet);
      }

      recalculateWalletBalances();
      saveState();
      closeModal();
      renderAll();
      showToast('Rekening disimpan');
      if (getGasUrl() && savedWallet) {
        await postToGas({ action: 'saveWallet', wallet: savedWallet });
      }
    });

    document.getElementById('reconcileActualInput').addEventListener('input', () => {
      const w = state.wallets.find((item) => item.id === reconcileWalletId);
      if (!w) return;
      const actual = Number(document.getElementById('reconcileActualInput').value) || 0;
      const diff = actual - (Number(w.saldo_terakhir) || 0);
      document.getElementById('reconcileDiffPreview').textContent = 'Selisih: ' + (diff > 0 ? '+' : '') + formatRp(diff);
    });

    document.getElementById('btnSaveReconcile').addEventListener('click', async () => {
      const w = state.wallets.find((item) => item.id === reconcileWalletId);
      if (!w) return;
      const actual = Number(document.getElementById('reconcileActualInput').value) || 0;
      const diff = actual - (Number(w.saldo_terakhir) || 0);
      if (diff === 0) {
        closeModal();
        showToast('Saldo sudah sesuai');
        return;
      }

      const rekonTx = {
        id: generateId('tx'),
        tanggal: getTodayIso(),
        jenis: 'Rekonsiliasi',
        kategori: diff > 0 ? 'Penambahan' : 'Pengurangan',
        item: 'Rekonsiliasi ' + w.nama_akun,
        nominal: Math.abs(diff),
        toko: '',
        catatan: 'Penyesuaian saldo otomatis',
        pengisi: state.settings.pengisi_aktif || 'Ayah',
        id_batch: '',
        nota_url: '',
        created_at: new Date().toISOString(),
        akun_id: w.id,
        nama_akun: w.nama_akun,
        akun_tujuan_id: '',
        nama_akun_tujuan: '',
        ref_id: w.id
      };

      state.transactions.unshift(rekonTx);
      recalculateWalletBalances();
      saveState();
      closeModal();
      renderAll();
      showToast('Saldo rekening disesuaikan');
      if (getGasUrl()) {
        await postToGas({ action: 'addTransactions', items: [rekonTx] });
        await postToGas({ action: 'saveWallet', wallet: w });
      }
    });

    document.getElementById('btnAddDebt').addEventListener('click', () => {
      editingDebtId = null;
      document.getElementById('debtFormTitle').textContent = 'Catat Hutang / Piutang';
      document.getElementById('debtFormType').value = 'Hutang';
      document.getElementById('debtFormOwner').value = state.settings.pengisi_aktif || 'Ayah';
      document.getElementById('debtFormParty').value = '';
      document.getElementById('debtFormTotal').value = '';
      document.getElementById('debtFormDue').value = '';
      document.getElementById('debtFormNote').value = '';
      populateWalletSelect(document.getElementById('debtFormWallet'), getDefaultWalletId(state.settings.pengisi_aktif || 'Ayah'));
      openModal('modalDebtForm');
    });

    document.getElementById('rekapDebtList').addEventListener('click', async (e) => {
      const payBtn = e.target.closest('.btn-pay-debt');
      if (payBtn) {
        const d = state.debts.find((item) => item.id === payBtn.dataset.debtId);
        if (!d) return;
        payingDebtId = d.id;
        document.getElementById('debtPayTitle').textContent = d.jenis === 'Piutang' ? 'Terima Pelunasan' : 'Bayar Cicilan';
        document.getElementById('debtPaySubtitle').textContent = d.nama_pihak + ' • Sisa: ' + formatDisplayRp(d.sisa_nominal);
        document.getElementById('debtPayAmount').value = Math.round(Number(d.sisa_nominal) || 0);
        document.getElementById('debtPayDate').value = getTodayIso();
        populateWalletSelect(document.getElementById('debtPayWallet'), d.akun_id || getDefaultWalletId(d.pengisi || 'Ayah'));
        openModal('modalDebtPayment');
        return;
      }
      const editBtn = e.target.closest('.btn-edit-debt');
      if (editBtn) {
        const d = state.debts.find((item) => item.id === editBtn.dataset.debtId);
        if (!d) return;
        editingDebtId = d.id;
        document.getElementById('debtFormTitle').textContent = 'Edit Hutang / Piutang';
        document.getElementById('debtFormType').value = d.jenis;
        document.getElementById('debtFormOwner').value = d.pengisi;
        document.getElementById('debtFormParty').value = d.nama_pihak;
        document.getElementById('debtFormTotal').value = d.total_nominal;
        document.getElementById('debtFormDue').value = d.jatuh_tempo || '';
        document.getElementById('debtFormNote').value = d.keterangan || '';
        populateWalletSelect(document.getElementById('debtFormWallet'), d.akun_id);
        openModal('modalDebtForm');
        return;
      }
      const delBtn = e.target.closest('.btn-del-debt');
      if (delBtn) {
        const id = delBtn.dataset.debtId;
        state.debts = state.debts.filter((d) => d.id !== id);
        saveState();
        renderAll();
        showToast('Catatan hutang/piutang dihapus');
        if (getGasUrl()) {
          await postToGas({ action: 'deleteDebt', id });
        }
      }
    });

    document.getElementById('btnSaveDebtForm').addEventListener('click', async () => {
      const jenis = document.getElementById('debtFormType').value;
      const pengisi = document.getElementById('debtFormOwner').value;
      const nama_pihak = document.getElementById('debtFormParty').value.trim();
      const total_nominal = Number(document.getElementById('debtFormTotal').value) || 0;
      const jatuh_tempo = document.getElementById('debtFormDue').value;
      const akun_id = document.getElementById('debtFormWallet').value;
      const keterangan = document.getElementById('debtFormNote').value.trim();

      if (!nama_pihak || total_nominal <= 0) {
        showToast('Nama pihak dan nominal wajib diisi');
        return;
      }

      let savedDebt;
      if (editingDebtId) {
        const idx = state.debts.findIndex((d) => d.id === editingDebtId);
        if (idx !== -1) {
          const prev = state.debts[idx];
          const paid = Math.max(0, (Number(prev.total_nominal) || 0) - (Number(prev.sisa_nominal) || 0));
          const newSisa = Math.max(0, total_nominal - paid);
          state.debts[idx] = Object.assign({}, prev, {
            jenis, pengisi, nama_pihak, total_nominal, sisa_nominal: newSisa,
            jatuh_tempo, akun_id, keterangan,
            status: newSisa <= 0 ? 'Lunas' : 'Berjalan'
          });
          savedDebt = state.debts[idx];
        }
      } else {
        savedDebt = {
          id: generateId('hp'),
          jenis,
          nama_pihak,
          keterangan,
          total_nominal,
          sisa_nominal: total_nominal,
          jatuh_tempo,
          akun_id,
          status: 'Berjalan',
          pengisi,
          created_at: new Date().toISOString()
        };
        state.debts.unshift(savedDebt);
      }

      saveState();
      closeModal();
      renderAll();
      showToast('Catatan disimpan');
      if (getGasUrl() && savedDebt) {
        await postToGas({ action: 'saveDebt', debt: savedDebt });
      }
    });

    document.getElementById('btnConfirmDebtPayment').addEventListener('click', async () => {
      const d = state.debts.find((item) => item.id === payingDebtId);
      if (!d) return;
      const payAmt = Number(document.getElementById('debtPayAmount').value) || 0;
      const akunId = document.getElementById('debtPayWallet').value;
      const tanggal = document.getElementById('debtPayDate').value || getTodayIso();

      if (payAmt <= 0) {
        showToast('Nominal harus lebih dari 0');
        return;
      }

      const actualPay = Math.min(payAmt, Number(d.sisa_nominal) || payAmt);
      d.sisa_nominal = Math.max(0, (Number(d.sisa_nominal) || 0) - actualPay);
      if (d.sisa_nominal === 0) d.status = 'Lunas';

      const payTx = {
        id: generateId('tx'),
        tanggal,
        jenis: d.jenis === 'Piutang' ? 'Terima Piutang' : 'Bayar Hutang',
        kategori: d.jenis,
        item: (d.jenis === 'Piutang' ? 'Terima Piutang: ' : 'Bayar Hutang: ') + d.nama_pihak,
        nominal: actualPay,
        toko: d.nama_pihak,
        catatan: d.keterangan || '',
        pengisi: state.settings.pengisi_aktif || 'Ayah',
        id_batch: '',
        nota_url: '',
        created_at: new Date().toISOString(),
        akun_id: akunId,
        nama_akun: getWalletName(akunId),
        akun_tujuan_id: '',
        nama_akun_tujuan: '',
        ref_id: d.id
      };

      state.transactions.unshift(payTx);
      saveState();
      closeModal();
      renderAll();
      showToast(d.status === 'Lunas' ? 'Hutang/Piutang Lunas!' : 'Pembayaran dicatat');
      if (getGasUrl()) {
        await postToGas({ action: 'addTransactions', items: [payTx] });
        await postToGas({ action: 'saveDebt', debt: d });
      }
    });

    document.getElementById('btnAddSaving').addEventListener('click', () => {
      editingSavingId = null;
      document.getElementById('savingFormTitle').textContent = 'Tambah Pos Tabungan';
      document.getElementById('savingFormName').value = '';
      document.getElementById('savingFormTarget').value = '';
      document.getElementById('savingFormCurrent').value = '0';
      document.getElementById('savingFormDate').value = '';
      document.getElementById('savingFormNote').value = '';
      openModal('modalSavingForm');
    });

    document.getElementById('rekapSavingsList').addEventListener('click', async (e) => {
      const topupBtn = e.target.closest('.btn-topup-saving');
      if (topupBtn) {
        const s = state.savings.find((item) => item.id === topupBtn.dataset.savingId);
        if (!s) return;
        s.terkumpul_nominal = (Number(s.terkumpul_nominal) || 0) + 100000;
        saveState();
        renderRekap();
        showToast('Alokasi +Rp 100.000 ke ' + s.nama_pos);
        if (getGasUrl()) {
          await postToGas({ action: 'saveSaving', saving: s });
        }
        return;
      }
      const editBtn = e.target.closest('.btn-edit-saving');
      if (editBtn) {
        const s = state.savings.find((item) => item.id === editBtn.dataset.savingId);
        if (!s) return;
        editingSavingId = s.id;
        document.getElementById('savingFormTitle').textContent = 'Edit Pos Tabungan';
        document.getElementById('savingFormName').value = s.nama_pos;
        document.getElementById('savingFormTarget').value = s.target_nominal;
        document.getElementById('savingFormCurrent').value = s.terkumpul_nominal;
        document.getElementById('savingFormDate').value = s.tanggal_target || '';
        document.getElementById('savingFormNote').value = s.catatan || '';
        openModal('modalSavingForm');
        return;
      }
      const delBtn = e.target.closest('.btn-del-saving');
      if (delBtn) {
        const id = delBtn.dataset.savingId;
        state.savings = state.savings.filter((s) => s.id !== id);
        saveState();
        renderRekap();
        showToast('Pos tabungan dihapus');
        if (getGasUrl()) {
          await postToGas({ action: 'deleteSaving', id });
        }
      }
    });

    document.getElementById('btnSaveSavingForm').addEventListener('click', async () => {
      const nama_pos = document.getElementById('savingFormName').value.trim();
      const target_nominal = Number(document.getElementById('savingFormTarget').value) || 0;
      const terkumpul_nominal = Number(document.getElementById('savingFormCurrent').value) || 0;
      const tanggal_target = document.getElementById('savingFormDate').value;
      const catatan = document.getElementById('savingFormNote').value.trim();

      if (!nama_pos || target_nominal <= 0) {
        showToast('Nama pos dan target nominal wajib diisi');
        return;
      }

      let savedSaving;
      if (editingSavingId) {
        const idx = state.savings.findIndex((s) => s.id === editingSavingId);
        if (idx !== -1) {
          state.savings[idx] = Object.assign({}, state.savings[idx], {
            nama_pos, target_nominal, terkumpul_nominal, tanggal_target, catatan
          });
          savedSaving = state.savings[idx];
        }
      } else {
        savedSaving = {
          id: generateId('tab'),
          nama_pos,
          target_nominal,
          terkumpul_nominal,
          tanggal_target,
          catatan,
          created_at: new Date().toISOString()
        };
        state.savings.push(savedSaving);
      }

      saveState();
      closeModal();
      renderRekap();
      showToast('Pos tabungan disimpan');
      if (getGasUrl() && savedSaving) {
        await postToGas({ action: 'saveSaving', saving: savedSaving });
      }
    });

    document.getElementById('btnAddRecurring').addEventListener('click', () => {
      editingRecurringId = null;
      document.getElementById('recurringFormTitle').textContent = 'Tambah Transaksi Rutin';
      document.getElementById('recFormName').value = '';
      document.getElementById('recFormType').value = 'Pengeluaran';
      document.getElementById('recFormAmount').value = '';
      document.getElementById('recFormDay').value = '1';
      document.getElementById('recFormOwner').value = state.settings.pengisi_aktif || 'Ayah';
      document.getElementById('recFormNote').value = '';
      populateRecurringCategories('Pengeluaran', '');
      populateWalletSelect(document.getElementById('recFormWallet'), getDefaultWalletId(state.settings.pengisi_aktif || 'Ayah'));
      openModal('modalRecurringForm');
    });

    document.getElementById('recFormType').addEventListener('change', (e) => {
      populateRecurringCategories(e.target.value, '');
    });

    document.getElementById('akunRecurringList').addEventListener('click', async (e) => {
      const toggleBtn = e.target.closest('.btn-toggle-rec');
      if (toggleBtn) {
        const r = state.recurring.find((item) => item.id === toggleBtn.dataset.recId);
        if (!r) return;
        r.aktif = r.aktif === false;
        saveState();
        renderAll();
        showToast(r.aktif ? 'Transaksi rutin diaktifkan' : 'Transaksi rutin dijeda');
        if (getGasUrl()) {
          await postToGas({ action: 'saveRecurring', recurring: r });
        }
        return;
      }
      const editBtn = e.target.closest('.btn-edit-rec');
      if (editBtn) {
        const r = state.recurring.find((item) => item.id === editBtn.dataset.recId);
        if (!r) return;
        editingRecurringId = r.id;
        document.getElementById('recurringFormTitle').textContent = 'Edit Transaksi Rutin';
        document.getElementById('recFormName').value = r.nama;
        document.getElementById('recFormType').value = r.jenis;
        populateRecurringCategories(r.jenis, r.kategori);
        document.getElementById('recFormAmount').value = r.nominal;
        document.getElementById('recFormDay').value = r.tanggal_jatuh_tempo;
        document.getElementById('recFormOwner').value = r.pengisi;
        document.getElementById('recFormNote').value = r.catatan || '';
        populateWalletSelect(document.getElementById('recFormWallet'), r.akun_id);
        openModal('modalRecurringForm');
        return;
      }
      const delBtn = e.target.closest('.btn-del-rec');
      if (delBtn) {
        const id = delBtn.dataset.recId;
        state.recurring = state.recurring.filter((r) => r.id !== id);
        saveState();
        renderAll();
        showToast('Transaksi rutin dihapus');
        if (getGasUrl()) {
          await postToGas({ action: 'deleteRecurring', id });
        }
      }
    });

    document.getElementById('btnSaveRecurringForm').addEventListener('click', async () => {
      const nama = document.getElementById('recFormName').value.trim();
      const jenis = document.getElementById('recFormType').value;
      const kategori = document.getElementById('recFormCat').value || 'Lainnya';
      const nominal = Number(document.getElementById('recFormAmount').value) || 0;
      const tanggal_jatuh_tempo = Math.min(28, Math.max(1, Number(document.getElementById('recFormDay').value) || 1));
      const akun_id = document.getElementById('recFormWallet').value;
      const pengisi = document.getElementById('recFormOwner').value;
      const catatan = document.getElementById('recFormNote').value.trim();

      if (!nama || nominal <= 0) {
        showToast('Nama dan nominal wajib diisi');
        return;
      }

      let savedRec;
      if (editingRecurringId) {
        const idx = state.recurring.findIndex((r) => r.id === editingRecurringId);
        if (idx !== -1) {
          state.recurring[idx] = Object.assign({}, state.recurring[idx], {
            nama, jenis, kategori, nominal, tanggal_jatuh_tempo, akun_id, pengisi, catatan
          });
          savedRec = state.recurring[idx];
        }
      } else {
        savedRec = {
          id: generateId('rec'),
          nama,
          jenis,
          kategori,
          nominal,
          akun_id,
          pengisi,
          tanggal_jatuh_tempo,
          aktif: true,
          catatan
        };
        state.recurring.push(savedRec);
      }

      saveState();
      closeModal();
      renderAll();
      showToast('Transaksi rutin disimpan');
      if (getGasUrl() && savedRec) {
        await postToGas({ action: 'saveRecurring', recurring: savedRec });
      }
    });

    document.getElementById('btnRecordRecurringHome').addEventListener('click', () => {
      recordSelectedRecurring('.home-rec-checkbox');
    });
    document.getElementById('btnRecordRecurringModal').addEventListener('click', () => {
      recordSelectedRecurring('.modal-rec-checkbox');
    });
    document.getElementById('btnOpenRecurringQuick').addEventListener('click', () => {
      closeBottomSheet();
      openQuickRecurringModal();
    });

    document.getElementById('sheetModeToggle').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      if (sheetState.jenis === 'Transfer' && btn.dataset.mode === 'batch') {
        showToast('Mode Batch tidak tersedia untuk Transfer');
        return;
      }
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

  function showPinView(viewId) {
    ['pinPadView', 'pinRegisterView', 'pinGeneratedView'].forEach((id) => {
      document.getElementById(id).classList.toggle('hidden', id !== viewId);
    });
  }

  function updatePinDots() {
    const dots = document.querySelectorAll('#pinDots .pin-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('filled', idx < pinInput.length);
    });
  }

  function generateUniquePin() {
    const used = new Set(state.members.map((m) => String(m.pin).padStart(4, '0')));
    for (let i = 0; i < 1000; i++) {
      const candidate = String(Math.floor(1000 + Math.random() * 9000));
      if (!used.has(candidate)) return candidate;
    }
    for (let n = 0; n < 10000; n++) {
      const candidate = String(n).padStart(4, '0');
      if (!used.has(candidate)) return candidate;
    }
    return '0000';
  }

  function unlockWithMember(member) {
    isUnlocked = true;
    state.settings.pengisi_aktif = member.role === 'Bunda' ? 'Bunda' : 'Ayah';
    state.settings.active_member_name = member.nama || state.settings.pengisi_aktif;
    saveState();
    document.getElementById('pinLockScreen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    renderAll();
    showToast('Masuk sebagai ' + state.settings.active_member_name + ' (' + state.settings.pengisi_aktif + ')');
  }

  function handlePinKey(key) {
    if (isUnlocked) return;
    const errEl = document.getElementById('pinErrorMsg');
    errEl.textContent = '';

    if (key === 'clear') {
      pinInput = '';
      updatePinDots();
      return;
    }
    if (key === 'back') {
      pinInput = pinInput.slice(0, -1);
      updatePinDots();
      return;
    }
    if (pinInput.length >= 4) return;

    pinInput += String(key);
    updatePinDots();

    if (pinInput.length === 4) {
      const match = state.members.find((m) => String(m.pin).padStart(4, '0') === pinInput);
      if (match) {
        unlockWithMember(match);
      } else {
        const dotsEl = document.getElementById('pinDots');
        dotsEl.classList.remove('shake');
        void dotsEl.offsetWidth;
        dotsEl.classList.add('shake');
        errEl.textContent = state.members.length === 0
          ? 'Belum ada anggota. Silakan daftar terlebih dahulu.'
          : 'PIN salah atau tidak terdaftar';
        setTimeout(() => {
          pinInput = '';
          updatePinDots();
        }, 420);
      }
    }
  }

  function bindPinEvents() {
    document.querySelectorAll('.pin-key[data-pin-key]').forEach((btn) => {
      btn.addEventListener('click', () => handlePinKey(btn.dataset.pinKey));
    });

    document.getElementById('btnShowRegister').addEventListener('click', () => {
      document.getElementById('regMemberName').value = '';
      document.getElementById('regErrorMsg').textContent = '';
      showPinView('pinRegisterView');
    });

    document.getElementById('btnBackToPin').addEventListener('click', () => {
      pinInput = '';
      updatePinDots();
      document.getElementById('pinErrorMsg').textContent = '';
      showPinView('pinPadView');
    });

    document.getElementById('regRoleGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      regSelectedRole = btn.dataset.regRole === 'Bunda' ? 'Bunda' : 'Ayah';
      document.querySelectorAll('#regRoleGroup .seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });

    document.getElementById('btnSubmitRegister').addEventListener('click', async () => {
      const nama = document.getElementById('regMemberName').value.trim();
      const errEl = document.getElementById('regErrorMsg');
      if (!nama) {
        errEl.textContent = 'Nama anggota wajib diisi';
        return;
      }
      errEl.textContent = '';
      const pin = generateUniquePin();
      const newMember = {
        id: generateId('usr'),
        nama,
        role: regSelectedRole,
        pin,
        created_at: new Date().toISOString()
      };
      state.members.push(newMember);
      saveState();

      document.getElementById('genMemberLabel').textContent = nama + ' (' + regSelectedRole + ')';
      document.getElementById('generatedPinCode').textContent = pin;
      showPinView('pinGeneratedView');

      if (getGasUrl()) {
        await postToGas({ action: 'saveMember', member: newMember });
      }
    });

    document.getElementById('btnDoneGeneratedPin').addEventListener('click', () => {
      pinInput = '';
      updatePinDots();
      document.getElementById('pinErrorMsg').textContent = '';
      showPinView('pinPadView');
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  bindPinEvents();
  bindEvents();
  setupTiltCard();
  setupGestures();
  renderAll();
  registerServiceWorker();
  autoFetchFromGas();
})();
