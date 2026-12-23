/* ==========================================================================
   QA Pulse — Active Philosophy (Thailand) Co., Ltd.
   Bilingual Controller (TH/EN), Dual-Portal (Admin & User), Cost & Time Down
   ========================================================================== */
(function () {
  'use strict';

  var Data = window.QAData;
  var Store = window.QAStore;
  var Charts = window.QACharts;
  var I18n = window.QAI18n;

  var PORTAL_MODE = (document.body && document.body.getAttribute('data-portal')) || 'admin';

  var ui = {
    view: 'dashboard',
    statusFilter: 'ALL',
    customerFilter: 'ALL',
    toolLifeFilter: 'ALL',
    categoryFilter: 'ALL',
    searchQuery: '',
    sortBy: 'date_desc',
    auditSearch: '',
    auditAction: 'ALL',
    trashSearch: '',
    trashTypeFilter: 'ALL',
    drawerRecordId: null,
    drawerVisitId: null,
    modalImages: [],
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth(),
    visitsSearch: '',
    visitsStatusFilter: 'ALL',
    meetingsCustomerFilter: 'ALL',
    meetingsStatusFilter: 'ALL',
    meetingsSearch: '',
    meetingsNoteLang: (window.QAI18n && window.QAI18n.getLang() === 'ja') ? 'ja' : 'th',
    mtgActiveTargetLang: 'en',
    fuActiveTargetLang: 'en',
    modalMeetingProducts: []
  };

  function $(id) {
    return document.getElementById(id);
  }

  function t(key) {
    return I18n ? I18n.t(key) : key;
  }

  function isEn() {
    return I18n && I18n.getLang() === 'en';
  }

  function isJa() {
    return I18n && I18n.getLang() === 'ja';
  }

  function escHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateTime(iso) {
    if (!iso) return '-';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return escHtml(iso);
    return d.toLocaleString(isEn() ? 'en-US' : 'th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function formatNum(n, decimals) {
    var num = Number(n || 0);
    if (typeof decimals === 'number') {
      return num.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    }
    return num.toLocaleString();
  }

  function showToast(msg, type) {
    var container = $('toast-container');
    var toast = document.createElement('div');
    toast.className = 'toast toast-' + (type || 'info');
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3200);
  }

  function statusBadge(status) {
    var meta = Data.STATUS_META[status] || Data.STATUS_META['Pending'];
    return '<span class="badge ' + meta.css + '"><span class="badge-dot"></span>' + escHtml(meta.short) + '</span>';
  }

  function priorityBadge(priority) {
    var meta = Data.PRIORITY_META[priority] || Data.PRIORITY_META['Medium'];
    return '<span class="badge ' + meta.css + '">' + escHtml(priority) + '</span>';
  }

  function roleBadge(role) {
    var css = role === 'Admin' ? 'role-admin' : (role === 'Viewer' ? 'role-viewer' : 'role-user');
    return '<span class="badge ' + css + '">' + escHtml(role) + '</span>';
  }

  function toolLifeBadge(rec) {
    var tl = Store.getToolLifeAssessment(rec);
    var cls = tl.state === 'achieved'
      ? 'tl-achieved'
      : (tl.state === 'not_achieved' ? 'tl-not-achieved' : (tl.state === 'testing' ? 'tl-testing' : 'tl-none'));
    var prefix = tl.state === 'achieved' ? '✓ ' : (tl.state === 'not_achieved' ? '✕ ' : '');
    return '<span class="badge ' + cls + '">' + prefix + escHtml(tl.label) + '</span>';
  }

  function canEditCurrentUser() {
    var user = Store.getCurrentUser();
    if (!user) return false;
    return user.role === 'Admin' || user.role === 'User' || user.role === 'Staff';
  }

  /* ---------- Language & Static Translations ---------- */
  function applyLanguage() {
    var lang = I18n.getLang();
    document.documentElement.lang = lang;

    document.querySelectorAll('.lang-btn[data-set-lang]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-set-lang') === lang);
    });

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });

    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
    });

    populateFilterDropdownTexts();
    if (Store.getCurrentUser()) {
      updateTopbarHeaders();
      renderCurrentView();
    }
  }

  function populateFilterDropdownTexts() {
    var tlSel = $('records-toollife-filter');
    if (tlSel) {
      var prevTl = tlSel.value || ui.toolLifeFilter;
      tlSel.innerHTML =
        '<option value="ALL">' + escHtml(t('allToolLife')) + '</option>' +
        '<option value="achieved">' + escHtml(t('tlAchievedOpt')) + '</option>' +
        '<option value="not_achieved">' + escHtml(t('tlNotAchievedOpt')) + '</option>' +
        '<option value="testing">' + escHtml(t('tlTestingOpt')) + '</option>';
      tlSel.value = prevTl;
    }

    var sortSel = $('records-sort');
    if (sortSel) {
      var prevSort = sortSel.value || ui.sortBy;
      sortSel.innerHTML =
        '<option value="date_desc">' + escHtml(t('sortDateDesc')) + '</option>' +
        '<option value="tl_pct_desc">' + escHtml(t('sortTlDesc')) + '</option>' +
        '<option value="cost_pct_desc">' + escHtml(t('sortCostDesc')) + '</option>' +
        '<option value="score_desc">' + escHtml(t('sortScoreDesc')) + '</option>';
      sortSel.value = prevSort;
    }

    var catFilter = $('records-category-filter');
    if (catFilter) {
      var prevCat = catFilter.value || ui.categoryFilter;
      catFilter.innerHTML = '<option value="ALL">' + escHtml(t('allToolTypes')) + '</option>' +
        Data.CATEGORIES.map(function (c) {
          return '<option value="' + escHtml(c) + '">' + escHtml(c) + '</option>';
        }).join('');
      catFilter.value = prevCat;
    }
  }

  function populateSelectOptions() {
    populateFilterDropdownTexts();
    var recCat = $('rec-category');
    var recType = $('rec-test-type');
    if (recCat) {
      recCat.innerHTML = Data.CATEGORIES.map(function (c) {
        return '<option value="' + escHtml(c) + '">' + escHtml(c) + '</option>';
      }).join('');
    }
    if (recType) {
      recType.innerHTML = Data.TEST_TYPES.map(function (tp) {
        return '<option value="' + escHtml(tp) + '">' + escHtml(tp) + '</option>';
      }).join('');
    }
  }

  function refreshCustomerLists() {
    var customers = Store.getCustomers();
    var filterSel = $('records-customer-filter');
    if (filterSel) {
      filterSel.innerHTML = '<option value="ALL">' + escHtml(t('allCustomers')) + ' (' + customers.length + ')</option>' +
        customers.map(function (c) {
          return '<option value="' + escHtml(c) + '">' + escHtml(c) + '</option>';
        }).join('');
      filterSel.value = customers.indexOf(ui.customerFilter) !== -1 ? ui.customerFilter : 'ALL';
    }

    var datalist = $('customer-datalist');
    if (datalist) {
      datalist.innerHTML = customers.map(function (c) {
        return '<option value="' + escHtml(c) + '"></option>';
      }).join('');
    }

    var mtgCustSel = $('meetings-customer-filter');
    if (mtgCustSel) {
      mtgCustSel.innerHTML = '<option value="ALL">' + escHtml(t('allCustomers')) + ' (' + customers.length + ')</option>' +
        customers.map(function (c) {
          return '<option value="' + escHtml(c) + '">' + escHtml(c) + '</option>';
        }).join('');
      mtgCustSel.value = customers.indexOf(ui.meetingsCustomerFilter) !== -1 ? ui.meetingsCustomerFilter : 'ALL';
    }
  }

  /* ---------- Image Resize & Lightbox ---------- */
  function resizeAndReadImage(file, callback) {
    var reader = new FileReader();
    reader.onload = function () {
      var rawUrl = String(reader.result || '');
      if (file.type === 'image/svg+xml' || typeof Image === 'undefined') {
        callback({ name: file.name, caption: file.name, dataUrl: rawUrl });
        return;
      }
      var img = new Image();
      img.onload = function () {
        try {
          var maxDim = 960;
          var w = img.width;
          var h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          var compressed = canvas.toDataURL('image/jpeg', 0.78);
          callback({ name: file.name, caption: file.name, dataUrl: compressed });
        } catch (err) {
          callback({ name: file.name, caption: file.name, dataUrl: rawUrl });
        }
      };
      img.onerror = function () {
        callback({ name: file.name, caption: file.name, dataUrl: rawUrl });
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  }

  function openLightbox(dataUrl, caption) {
    $('lightbox-img').src = dataUrl;
    $('lightbox-meta').textContent = caption || 'Inspection Image';
    $('lightbox-modal').classList.remove('hidden');
  }

  function closeLightbox() {
    $('lightbox-modal').classList.add('hidden');
    $('lightbox-img').src = '';
  }

  /* ---------- Auth & Shell ---------- */
  function updateCloudStatusChip() {
    var chip = $('cloud-status-chip');
    var txt = $('cloud-status-text');
    if (!chip || !txt || typeof Store.getCloudStatus !== 'function') return;
    var st = Store.getCloudStatus();
    var en = isEn();
    if (st === 'connected') {
      chip.style.background = '#ecfdf5';
      chip.style.borderColor = '#a7f3d0';
      chip.style.color = '#047857';
      txt.textContent = en ? 'Supabase Cloud Connected (Live Sync)' : 'เชื่อมต่อ Supabase Cloud แล้ว (ซิงก์ออนไลน์)';
    } else if (st === 'setup_needed') {
      chip.style.background = '#fffbeb';
      chip.style.borderColor = '#fde68a';
      chip.style.color = '#b45309';
      txt.textContent = en ? 'Run SQL in Supabase to enable sync' : 'รอรัน SQL บน Supabase (ใช้ในเครื่องชั่วคราว)';
    } else if (st === 'syncing') {
      chip.style.background = '#e0f2fe';
      chip.style.borderColor = '#7dd3fc';
      chip.style.color = '#0369a1';
      txt.textContent = en ? 'Syncing with Cloud...' : 'กำลังเชื่อมต่อ Supabase...';
    } else {
      chip.style.background = '#f5f5f5';
      chip.style.borderColor = '#d4d4d4';
      chip.style.color = '#525252';
      txt.textContent = en ? 'Offline Mode (Local Cache)' : 'โหมดออฟไลน์ (บันทึกในเครื่อง)';
    }
  }

  function syncAuthView() {
    updateCloudStatusChip();
    var user = Store.getCurrentUser();
    if (!user) {
      $('login-screen').classList.remove('hidden');
      $('app-shell').classList.add('hidden');
      $('login-error').classList.add('hidden');
      return;
    }

    if (PORTAL_MODE === 'admin' && user.role !== 'Admin') {
      Store.logout();
      $('login-screen').classList.remove('hidden');
      $('app-shell').classList.add('hidden');
      $('login-error').innerHTML = escHtml(t('adminOnlyError')) + ' <a href="./user.html" style="color:inherit;text-decoration:underline;font-weight:700;">User Portal →</a>';
      $('login-error').classList.remove('hidden');
      return;
    }

    $('login-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');

    var isAdmin = user.role === 'Admin';
    var canEdit = user.role === 'Admin' || user.role === 'User' || user.role === 'Staff';

    refreshSidebarUserChip();

    $('new-record-btn').classList.toggle('hidden', !canEdit);
    if ($('new-meeting-btn')) {
      $('new-meeting-btn').classList.toggle('hidden', !canEdit);
    }

    if (PORTAL_MODE === 'admin') {
      $('nav-users-btn').classList.toggle('hidden', !isAdmin);
      if ($('nav-trash-btn')) $('nav-trash-btn').classList.toggle('hidden', !isAdmin);
      $('import-json-label').classList.toggle('hidden', !isAdmin);
      $('reset-demo-btn').classList.toggle('hidden', !isAdmin);
      if ($('clear-data-btn')) $('clear-data-btn').classList.toggle('hidden', !isAdmin);
      if (!isAdmin && (ui.view === 'users' || ui.view === 'trash')) ui.view = 'dashboard';
    } else {
      if (ui.view !== 'dashboard' && ui.view !== 'records' && ui.view !== 'meetings') {
        ui.view = 'dashboard';
      }
    }
    if (ui.view === 'calendar') ui.view = 'dashboard';

    switchView(ui.view);
    if (typeof Store.syncFromCloud === 'function') {
      Store.syncFromCloud().then(function (ok) {
        updateCloudStatusChip();
        if (ok && Store.getCurrentUser()) {
          renderCurrentView();
        }
      });
    }
  }

  function updateTopbarHeaders() {
    var titleKey = 'pageDashboardTitle';
    var subKey = PORTAL_MODE === 'user' ? 'userPortalSub' : 'pageDashboardSub';
    if (ui.view === 'records') {
      titleKey = 'pageRecordsTitle';
      subKey = 'pageRecordsSub';
    } else if (ui.view === 'meetings') {
      titleKey = 'pageMeetingsTitle';
      subKey = 'pageMeetingsSub';
    } else if (ui.view === 'audit') {
      titleKey = 'pageAuditTitle';
      subKey = 'pageAuditSub';
    } else if (ui.view === 'trash') {
      titleKey = 'pageTrashTitle';
      subKey = 'pageTrashSub';
    } else if (ui.view === 'users') {
      titleKey = 'pageUsersTitle';
      subKey = 'pageUsersSub';
    }
    $('page-title').textContent = t(titleKey);
    $('page-subtitle').textContent = t(subKey);
  }

  function refreshSidebarUserChip() {
    var user = Store.getCurrentUser();
    if (!user) return;
    $('sidebar-avatar').textContent = (user.name || user.username).charAt(0).toUpperCase();
    $('sidebar-user-name').textContent = user.name;
    $('sidebar-user-role').textContent = user.role + ' · ' + (user.department || 'QA');
  }

  function switchView(viewName) {
    var user = Store.getCurrentUser();
    if (!user) return;
    if ((viewName === 'users' || viewName === 'trash') && (user.role !== 'Admin' || PORTAL_MODE === 'user')) {
      showToast(isEn() ? 'Admin access required' : 'เฉพาะ Admin เท่านั้นที่เข้าถึงหน้านี้ได้', 'error');
      return;
    }

    ui.view = viewName;
    document.querySelectorAll('.nav-item[data-view]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === viewName);
    });
    document.querySelectorAll('.view-section').forEach(function (sec) {
      sec.classList.add('hidden');
    });
    var activeSection = $('view-' + viewName);
    if (activeSection) activeSection.classList.remove('hidden');

    updateTopbarHeaders();
    $('sidebar').classList.remove('open');
    if (viewName === 'users' && typeof Store.syncUsersAsync === 'function') {
      Store.syncUsersAsync().then(function () {
        refreshSidebarUserChip();
        if (ui.view === 'users') renderUsersView();
      });
    }
    renderCurrentView();
  }

  function renderCurrentView() {
    var records = Store.getRecords();
    var meetings = (typeof Store.getMeetings === 'function') ? Store.getMeetings() : [];
    var currentUser = Store.getCurrentUser();
    $('nav-records-count').textContent = records.length;
    if ($('nav-meetings-count')) $('nav-meetings-count').textContent = meetings.length;
    if ($('nav-trash-count') && currentUser && currentUser.role === 'Admin' && typeof Store.getTrash === 'function') {
      $('nav-trash-count').textContent = Store.getTrash().length;
    }
    refreshCustomerLists();

    if (ui.view === 'dashboard') renderDashboard(records);
    else if (ui.view === 'records') renderRecordsView(records);
    else if (ui.view === 'meetings') renderMeetingsView(meetings);
    else if (ui.view === 'audit') renderAuditView();
    else if (ui.view === 'trash') renderTrashView();
    else if (ui.view === 'users') renderUsersView();

    if (ui.drawerRecordId) {
      renderDrawerContent(ui.drawerRecordId);
    } else if (ui.drawerVisitId) {
      renderVisitDrawerContent(ui.drawerVisitId);
    }
  }

  function renderVisitSummaryHtml(visitStats) {
    if (!visitStats) return '';
    var en = isEn();
    var ja = isJa();
    var timesUnit = ja ? ' 回' : (en ? ' visits' : ' ครั้ง');
    var custUnit = ja ? ' 社' : (en ? ' customers' : ' บริษัท');

    var pillsHtml =
      '<div class="visit-stat-row">' +
        '<div class="visit-stat-pill">' +
          '<span>📅 ' + (ja ? '今月 (' : (en ? 'This Month (' : 'เดือนนี้ (')) + escHtml(visitStats.thisMonthKey) + ')</span>' +
          '<strong>' + formatNum(visitStats.thisMonthCount) + timesUnit + '</strong>' +
        '</div>' +
        '<div class="visit-stat-pill">' +
          '<span>📆 ' + (ja ? '年間累計 (' : (en ? 'This Year (' : 'รวมทั้งปี (')) + escHtml(visitStats.thisYearKey) + ')</span>' +
          '<strong>' + formatNum(visitStats.thisYearCount) + timesUnit + '</strong>' +
        '</div>' +
        '<div class="visit-stat-pill">' +
          '<span>🏢 ' + (ja ? '今月の訪問顧客数' : (en ? 'Customers Visited' : 'ลูกค้าที่เข้าพบเดือนนี้')) + '</span>' +
          '<strong>' + formatNum(visitStats.thisMonthCustomerCount) + custUnit + '</strong>' +
        '</div>' +
      '</div>';

    var chipsHtml = '';
    if (visitStats.thisMonthCustomers && visitStats.thisMonthCustomers.length) {
      chipsHtml =
        '<div class="visit-cust-chips">' +
          '<span style="font-size:12px;font-weight:700;color:#404040;margin-right:2px;">' +
            (ja ? '今月の訪問先:' : (en ? 'Visited this month:' : 'รายชื่อลูกค้าเดือนนี้:')) +
          '</span>' +
          visitStats.thisMonthCustomers.map(function (c) {
            return '<button type="button" class="visit-cust-chip" data-filter-mtg-company="' + escHtml(c.customer) + '">🏢 ' + escHtml(c.customer) + ' <b>(' + c.count + ')</b></button>';
          }).join('') +
        '</div>';
    } else {
      chipsHtml = '<div style="font-size:12px;color:#737373;">' + (ja ? '今月の訪問記録はまだありません' : (en ? 'No customer visits recorded this month yet.' : 'ยังไม่มีบันทึกการเข้าพบลูกค้าในเดือนนี้')) + '</div>';
    }

    return pillsHtml + chipsHtml;
  }

  /* ---------- View: Dashboard ---------- */
  function renderDashboard(records) {
    var analytics = Store.getAnalytics(records);
    var failedAndRetest = analytics.counts['Fail'] + analytics.counts['Re-test'];
    var activePending = analytics.counts['In Progress'] + analytics.counts['Pending'];
    var en = isEn();

    $('kpi-grid').innerHTML =
      '<div class="kpi-card">' +
        '<div class="kpi-label"><span>' + escHtml(t('kpiTotal')) + '</span><span>🛠</span></div>' +
        '<div class="kpi-value">' + analytics.total + '</div>' +
        '<div class="kpi-foot">' + escHtml(t('kpiAvgScore')) + ' <b>' + analytics.avgScore + '/100</b></div>' +
      '</div>' +
      '<div class="kpi-card">' +
        '<div class="kpi-label"><span>' + escHtml(t('kpiAchieved')) + '</span><span style="color:#047857;">🎯</span></div>' +
        '<div class="kpi-value" style="color:#047857;">' + analytics.toolLife.achievementRate + '%</div>' +
        '<div class="kpi-foot">' + escHtml(t('kpiAchievedFoot')) + ' <b>' + analytics.toolLife.achieved + '/' + analytics.toolLife.evaluatedTotal + '</b> ' + escHtml(t('kpiCases')) + ' (' + escHtml(t('kpiAvgTarget')) + ' ' + analytics.toolLife.avgVsTargetPct + '%)</div>' +
      '</div>' +
      '<div class="kpi-card">' +
        '<div class="kpi-label"><span>' + escHtml(t('kpiCostDown')) + '</span><span style="color:#047857;">💰</span></div>' +
        '<div class="kpi-value" style="color:' + (analytics.costStats.avgCostDownPct >= 0 ? '#047857' : '#be123c') + ';">' + (analytics.costStats.avgCostDownPct >= 0 ? '-' : '+') + Math.abs(analytics.costStats.avgCostDownPct) + '%</div>' +
        '<div class="kpi-foot">' + escHtml(t('kpiCostDownFoot')) + ' <b>-' + analytics.costStats.avgTimeDownPct + '%</b> · ฿' + formatNum(analytics.costStats.totalMonthlySavings) + (en ? '/mo' : '/เดือน') + '</div>' +
      '</div>' +
      '<div class="kpi-card">' +
        '<div class="kpi-label"><span>' + escHtml(t('kpiActive')) + '</span><span style="color:#b45309;">◷</span></div>' +
        '<div class="kpi-value" style="color:#0369a1;">' + (activePending + failedAndRetest) + '</div>' +
        '<div class="kpi-foot"><span style="color:#be123c;">Fail/Re-test <b>' + failedAndRetest + '</b></span> · ' + (en ? 'Active ' : 'กำลังทำ/รอ ') + '<b style="color:#b45309;">' + activePending + '</b></div>' +
      '</div>';

    if (typeof Store.getVisitAnalytics === 'function') {
      var visitStats = Store.getVisitAnalytics();
      if ($('dashboard-visits-summary')) {
        $('dashboard-visits-summary').innerHTML = renderVisitSummaryHtml(visitStats);
      }
      if ($('chart-dashboard-visits') && typeof Charts.renderMonthlyVisitsChart === 'function') {
        Charts.renderMonthlyVisitsChart($('chart-dashboard-visits'), visitStats);
      }
    }

    Charts.renderStatusDonut($('chart-donut'), analytics, function (selectedStatus) {
      ui.statusFilter = selectedStatus;
      switchView('records');
    });
    Charts.renderToolLifeComparison($('chart-toollife'), analytics, function (recId) {
      openDrawer(recId);
    });
    Charts.renderCategoryChart($('chart-category'), analytics);
    Charts.renderDefectSummary($('chart-defects'), analytics);
    Charts.renderTimelineChart($('chart-timeline'), analytics);

    var urgent = records.filter(function (r) {
      var tl = Store.getToolLifeAssessment(r);
      return r.status === 'Fail' || r.status === 'Re-test' || tl.state === 'not_achieved' || (r.priority === 'High' && r.status !== 'Pass');
    }).slice(0, 5);

    if (!urgent.length) {
      $('dashboard-priority-table').innerHTML = '<div class="empty-state">' + escHtml(t('emptyUrgent')) + '</div>';
      return;
    }

    $('dashboard-priority-table').innerHTML =
      '<table><thead><tr>' +
      '<th>' + escHtml(t('colCode')) + '</th>' +
      '<th>' + escHtml(t('colCustomerTool')) + '</th>' +
      '<th>' + escHtml(t('colToolLife')) + '</th>' +
      '<th>' + escHtml(t('colCostTime')) + '</th>' +
      '<th>' + escHtml(t('colStatusDate')) + '</th>' +
      '<th></th>' +
      '</tr></thead><tbody>' +
      urgent.map(function (r) {
        var ct = Store.getCostTimeAssessment(r);
        var costHtml = ct.hasPriceData
          ? '<span class="cost-pill ' + (ct.costDownPct >= 0 ? 'cost-save' : 'cost-warn') + '">' + (ct.costDownPct >= 0 ? '-' : '+') + Math.abs(ct.costDownPct) + '% ฿</span>'
          : '<span style="color:#94a3b8;">-</span>';
        return (
          '<tr>' +
            '<td class="mono"><b>' + escHtml(r.id) + '</b></td>' +
            '<td class="product-cell"><strong>' + escHtml(r.customer) + '</strong><span>' + escHtml(r.productName) + ' · ' + escHtml(r.workpieceMaterial || '-') + '</span></td>' +
            '<td>' +
              '<div><b>' + formatNum(r.achievedToolLife) + '</b> / ' + formatNum(r.customerToolLife) + ' ' + escHtml(r.toolLifeUnit || 'holes') + '</div>' +
              '<div style="margin-top:3px;">' + toolLifeBadge(r) + '</div>' +
            '</td>' +
            '<td>' + costHtml + '</td>' +
            '<td>' + statusBadge(r.status) + '<div style="font-size:11.5px;color:#627d98;margin-top:3px;">' + escHtml(r.testedAt) + '</div></td>' +
            '<td><button type="button" class="btn btn-secondary btn-sm" data-open-drawer="' + escHtml(r.id) + '">' + escHtml(t('openBtn')) + '</button></td>' +
          '</tr>'
        );
      }).join('') +
      '</tbody></table>';
  }

  /* ---------- View: QA Records ---------- */
  function getFilteredRecords(records) {
    var q = ui.searchQuery.trim().toLowerCase();
    var filtered = records.filter(function (r) {
      if (ui.statusFilter !== 'ALL' && r.status !== ui.statusFilter) return false;
      if (ui.customerFilter !== 'ALL' && r.customer !== ui.customerFilter) return false;
      if (ui.categoryFilter !== 'ALL' && r.category !== ui.categoryFilter) return false;
      if (ui.toolLifeFilter !== 'ALL') {
        var tl = Store.getToolLifeAssessment(r);
        if (tl.state !== ui.toolLifeFilter) return false;
      }
      if (q) {
        var hay = [
          r.id, r.customer, r.productName, r.sku, r.category, r.testType,
          r.workpieceMaterial, r.cuttingCondition, r.tester, r.defectReason
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (ui.sortBy === 'score_desc') return (b.score || 0) - (a.score || 0);
      if (ui.sortBy === 'tl_pct_desc') {
        return Store.getToolLifeAssessment(b).pct - Store.getToolLifeAssessment(a).pct;
      }
      if (ui.sortBy === 'cost_pct_desc') {
        return Store.getCostTimeAssessment(b).costDownPct - Store.getCostTimeAssessment(a).costDownPct;
      }
      return String(b.testedAt).localeCompare(String(a.testedAt)) || String(b.updatedAt).localeCompare(String(a.updatedAt));
    });
    return filtered;
  }

  function renderRecordsView(records) {
    var counts = { ALL: records.length, 'Pass': 0, 'Fail': 0, 'In Progress': 0, 'Re-test': 0, 'Pending': 0 };
    records.forEach(function (r) {
      if (counts[r.status] !== undefined) counts[r.status]++;
    });

    var pillOrder = [
      { key: 'ALL', label: t('allStatus') },
      { key: 'Pass', label: 'Pass' },
      { key: 'Fail', label: 'Fail' },
      { key: 'In Progress', label: 'In Progress' },
      { key: 'Re-test', label: 'Re-test' },
      { key: 'Pending', label: 'Pending' }
    ];

    $('status-filter-pills').innerHTML = pillOrder.map(function (p) {
      var active = ui.statusFilter === p.key ? 'active' : '';
      return '<button type="button" class="filter-pill ' + active + '" data-filter-status="' + escHtml(p.key) + '">' +
        escHtml(p.label) + ' (' + counts[p.key] + ')</button>';
    }).join('');

    $('records-category-filter').value = ui.categoryFilter;
    $('records-toollife-filter').value = ui.toolLifeFilter;
    $('records-sort').value = ui.sortBy;

    var user = Store.getCurrentUser();
    var isAdmin = user && user.role === 'Admin';
    var canEdit = canEditCurrentUser();
    var filtered = getFilteredRecords(records);

    if (!filtered.length) {
      $('records-tbody').innerHTML = '<tr><td colspan="8"><div class="empty-state">' + escHtml(t('emptyRecords')) + '</div></td></tr>';
      return;
    }

    var statuses = ['Pending', 'In Progress', 'Pass', 'Fail', 'Re-test'];
    var en = isEn();

    $('records-tbody').innerHTML = filtered.map(function (r) {
      var ct = Store.getCostTimeAssessment(r);
      var costSummaryHtml = '';
      if (ct.hasPriceData) {
        var saveCls = ct.costDownPct >= 0 ? 'cost-save' : 'cost-warn';
        var sign = ct.costDownPct >= 0 ? '-' : '+';
        costSummaryHtml += '<div><span class="cost-pill ' + saveCls + '">Cost ' + sign + Math.abs(ct.costDownPct) + '%</span></div>';
        costSummaryHtml += '<div style="font-size:11.5px;color:#334e68;margin-top:2px;">' + (ct.moneySavedPerLife >= 0 ? (en ? 'Save ' : (isJa() ? '削減 ' : 'ประหยัด ')) : '+') + '฿' + formatNum(Math.abs(ct.moneySavedPerLife)) + '/pc</div>';
        if (ct.moneySavedPerMonth !== 0) {
          costSummaryHtml += '<div style="font-size:11.5px;color:' + (ct.moneySavedPerMonth >= 0 ? '#047857' : '#be123c') + ';margin-top:1px;"><b>' + (ct.moneySavedPerMonth >= 0 ? (en ? 'Save ' : (isJa() ? '月間 ' : 'ประหยัด ')) : '+') + '฿' + formatNum(Math.abs(ct.moneySavedPerMonth)) + (en ? '/mo' : (isJa() ? '/月' : '/ด.')) + '</b></div>';
        }
      } else {
        costSummaryHtml += '<div style="font-size:11.5px;color:#94a3b8;">' + (en ? 'No price set' : 'ยังไม่ระบุราคา') + '</div>';
      }

      if (ct.hasTimeData) {
        var tSign = ct.timeDownPct >= 0 ? '-' : '+';
        costSummaryHtml += '<div style="margin-top:3px;"><span class="cost-pill time-save">Time ' + tSign + Math.abs(ct.timeDownPct) + '%</span></div>';
      }

      var statusControlHtml = canEdit
        ? '<select class="quick-status-select" data-quick-status="' + escHtml(r.id) + '" aria-label="Status">' +
            statuses.map(function (st) {
              return '<option value="' + escHtml(st) + '"' + (r.status === st ? ' selected' : '') + '>' + escHtml(st) + '</option>';
            }).join('') +
          '</select>'
        : statusBadge(r.status);

      var editBtns = canEdit
        ? '<button type="button" class="btn btn-soft btn-sm" data-open-cost="' + escHtml(r.id) + '" title="' + escHtml(t('calcCostBtn')) + '">💰</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-edit-record="' + escHtml(r.id) + '">' + escHtml(t('editBtn')) + '</button>'
        : '';

      var deleteBtn = canEdit
        ? '<button type="button" class="btn btn-ghost btn-sm" style="color:#404040;" data-delete-record="' + escHtml(r.id) + '">' + escHtml(t('deleteBtn')) + '</button>'
        : '';

      var imgCount = (r.images || []).length;
      var photoBadge = imgCount > 0
        ? '<button type="button" class="btn btn-secondary btn-sm" data-open-drawer="' + escHtml(r.id) + '">📷 ' + imgCount + '</button>'
        : '<span style="color:#94a3b8;font-size:12px;">-</span>';

      return (
        '<tr>' +
          '<td class="mono"><b>' + escHtml(r.id) + '</b></td>' +
          '<td class="product-cell">' +
            '<strong>' + escHtml(r.customer) + '</strong>' +
            '<span>' + escHtml(r.productName) + ' · <span class="mono">' + escHtml(r.sku) + '</span></span>' +
            (r.defectReason ? '<div style="font-size:11.5px;color:#be123c;margin-top:2px;">⚠ ' + escHtml(r.defectReason) + '</div>' : '') +
          '</td>' +
          '<td>' +
            '<div style="font-size:12px;font-weight:600;color:#0c2340;">' + escHtml(r.workpieceMaterial || '-') + '</div>' +
            '<div class="condition-pill" style="margin-top:3px;">' + escHtml(r.cuttingCondition || '-') + '</div>' +
          '</td>' +
          '<td>' +
            '<div style="font-size:12.5px;">' + (en ? 'Base: ' : 'เดิม: ') + '<b>' + formatNum(r.customerToolLife) + '</b> → ' + (en ? 'Got: ' : 'ได้: ') + '<b>' + formatNum(r.achievedToolLife) + '</b> ' + escHtml(r.toolLifeUnit || 'holes') + '</div>' +
            '<div style="margin-top:4px;">' + toolLifeBadge(r) + '</div>' +
          '</td>' +
          '<td>' + costSummaryHtml + '</td>' +
          '<td>' + photoBadge + '</td>' +
          '<td>' +
            statusControlHtml +
            '<div style="font-size:11.5px;color:#627d98;margin-top:4px;">📅 ' + escHtml(r.testedAt) + ' · ' + escHtml(r.tester) + '</div>' +
          '</td>' +
          '<td>' +
            '<div class="row-actions">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-open-drawer="' + escHtml(r.id) + '">' + escHtml(t('openBtn')) + '</button>' +
              '<button type="button" class="btn btn-soft btn-sm" data-open-report="' + escHtml(r.id) + '" title="' + (en ? 'Print Customer Report' : 'พิมพ์เอกสารให้ลูกค้า') + '">🖨</button>' +
              editBtns +
              deleteBtn +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  /* ---------- View: Calendar & Customer Visit Database ---------- */
  function visitStatusBadge(status) {
    var meta = Data.VISIT_STATUS_META[status] || Data.VISIT_STATUS_META['Scheduled'];
    return '<span class="badge ' + meta.css + '"><span class="badge-dot"></span>' + escHtml(status) + '</span>';
  }

  function renderCalendarView(visits, records) {
    var grid = $('calendar-grid');
    if (!grid) return;
    var en = isEn();
    var canEdit = canEditCurrentUser();
    var user = Store.getCurrentUser();
    var isAdmin = user && user.role === 'Admin';

    // Update status filter options cleanly
    var stSel = $('visits-status-filter');
    if (stSel) {
      var prevVSt = stSel.value || ui.visitsStatusFilter;
      stSel.innerHTML =
        '<option value="ALL">' + escHtml(t('calAllStatuses')) + '</option>' +
        '<option value="Scheduled">Scheduled</option>' +
        '<option value="Completed">Completed</option>' +
        '<option value="Follow-up">Follow-up</option>' +
        '<option value="Cancelled">Cancelled</option>';
      stSel.value = prevVSt;
    }

    var year = ui.calYear;
    var month = ui.calMonth;
    var monthLabel = new Date(year, month, 1).toLocaleDateString(en ? 'en-US' : 'th-TH', {
      year: 'numeric',
      month: 'long'
    });
    if ($('cal-month-label')) $('cal-month-label').textContent = monthLabel;

    var weekdays = en
      ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      : ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

    var visitByDate = {};
    visits.forEach(function (v) {
      if (!visitByDate[v.visitDate]) visitByDate[v.visitDate] = [];
      visitByDate[v.visitDate].push(v);
    });
    Object.keys(visitByDate).forEach(function (d) {
      visitByDate[d].sort(function (a, b) {
        return String(a.visitTime).localeCompare(String(b.visitTime));
      });
    });

    var firstDay = new Date(year, month, 1).getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var prevMonthDays = new Date(year, month, 0).getDate();
    var todayStr = new Date().toISOString().slice(0, 10);

    var cellsHtml = weekdays.map(function (wd) {
      return '<div class="cal-weekday">' + escHtml(wd) + '</div>';
    }).join('');

    var totalSlots = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    for (var slot = 0; slot < totalSlots; slot++) {
      var cellDateStr = '';
      var dayNum = 0;
      var otherMonth = false;

      if (slot < firstDay) {
        otherMonth = true;
        dayNum = prevMonthDays - firstDay + slot + 1;
        var pm = month === 0 ? 11 : month - 1;
        var py = month === 0 ? year - 1 : year;
        cellDateStr = py + '-' + String(pm + 1).padStart(2, '0') + '-' + String(dayNum).padStart(2, '0');
      } else if (slot >= firstDay + daysInMonth) {
        otherMonth = true;
        dayNum = slot - (firstDay + daysInMonth) + 1;
        var nm = month === 11 ? 0 : month + 1;
        var ny = month === 11 ? year + 1 : year;
        cellDateStr = ny + '-' + String(nm + 1).padStart(2, '0') + '-' + String(dayNum).padStart(2, '0');
      } else {
        dayNum = slot - firstDay + 1;
        cellDateStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(dayNum).padStart(2, '0');
      }

      var isToday = cellDateStr === todayStr;
      var cls = 'cal-cell' + (otherMonth ? ' cal-other-month' : '') + (isToday ? ' cal-today' : '');
      var dayVisits = visitByDate[cellDateStr] || [];
      var chips = dayVisits.map(function (v) {
        var chipCls = 'cal-chip-' + String(v.status || 'Scheduled').toLowerCase().replace(/[^a-z-]/g, '-');
        return '<button type="button" class="cal-event-chip ' + chipCls + '" data-open-visit="' + escHtml(v.id) + '" title="' + escHtml(v.visitTime + ' ' + v.customerCompany + ' (' + v.contactName + ')') + '">' +
          escHtml(v.visitTime + ' ' + v.customerCompany) +
        '</button>';
      }).join('');

      var addBtn = canEdit
        ? '<button type="button" class="cal-add-day-btn" data-add-visit-date="' + escHtml(cellDateStr) + '" title="' + escHtml(t('calNewVisit')) + '">+</button>'
        : '';

      cellsHtml +=
        '<div class="' + cls + '">' +
          '<div class="cal-day-head"><span>' + dayNum + '</span>' + addBtn + '</div>' +
          chips +
        '</div>';
    }
    grid.innerHTML = cellsHtml;

    // Customer Visit Database Table
    var q = ui.visitsSearch.trim().toLowerCase();
    var filteredVisits = visits.filter(function (v) {
      if (ui.visitsStatusFilter !== 'ALL' && v.status !== ui.visitsStatusFilter) return false;
      if (q) {
        var hay = [
          v.id, v.customerCompany, v.contactName, v.contactPosition,
          v.customerBusiness, v.interestedIn, v.assignedTo, v.visitNotes
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) {
      return String(b.visitDate + ' ' + b.visitTime).localeCompare(String(a.visitDate + ' ' + a.visitTime));
    });

    var tbody = $('visits-tbody');
    if (!tbody) return;
    if (!filteredVisits.length) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state">' + escHtml(t('calEmptyVisits')) + '</div></td></tr>';
      return;
    }

    tbody.innerHTML = filteredVisits.map(function (v) {
      var editBtn = canEdit
        ? '<button type="button" class="btn btn-ghost btn-sm" data-edit-visit="' + escHtml(v.id) + '">' + escHtml(t('editBtn')) + '</button>'
        : '';
      var delBtn = canEdit
        ? '<button type="button" class="btn btn-ghost btn-sm" style="color:#be123c;" data-delete-visit="' + escHtml(v.id) + '">' + escHtml(t('deleteBtn')) + '</button>'
        : '';
      var linkedHtml = v.linkedTrialId
        ? '<div style="margin-top:4px;"><button type="button" class="btn btn-soft btn-sm mono" style="padding:2px 6px;font-size:11px;" data-open-drawer="' + escHtml(v.linkedTrialId) + '">🔗 ' + escHtml(v.linkedTrialId) + '</button></div>'
        : '';

      return (
        '<tr>' +
          '<td class="mono"><b>' + escHtml(v.visitDate) + '</b><div>' + escHtml(v.visitTime) + '</div></td>' +
          '<td class="product-cell">' +
            '<strong>' + escHtml(v.customerCompany) + '</strong>' +
            '<span>' + escHtml(v.contactName) + (v.contactPosition ? ' · <b>' + escHtml(v.contactPosition) + '</b>' : '') + '</span>' +
            (v.contactPhone ? '<div style="font-size:11.5px;color:#627d98;">☎ ' + escHtml(v.contactPhone) + '</div>' : '') +
          '</td>' +
          '<td><div style="font-size:12.5px;max-width:250px;">' + escHtml(v.customerBusiness || '-') + '</div></td>' +
          '<td><div style="font-size:12.5px;max-width:250px;">' + escHtml(v.interestedIn || '-') + '</div>' + linkedHtml + '</td>' +
          '<td>' + visitStatusBadge(v.status) + '<div style="font-size:11.5px;color:#627d98;margin-top:4px;">' + escHtml(v.assignedTo || '-') + '</div></td>' +
          '<td><div class="row-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-open-visit="' + escHtml(v.id) + '">' + escHtml(t('openBtn')) + '</button>' +
            editBtn + delBtn +
          '</div></td>' +
        '</tr>'
      );
    }).join('');
  }

  function openVisitModal(visitId, presetDate) {
    if (!canEditCurrentUser()) {
      showToast(isEn() ? 'View-only account cannot modify visits' : 'บัญชีผู้ใช้งานทั่วไปไม่สามารถเพิ่ม/แก้ไขนัดหมายได้', 'error');
      return;
    }
    var modal = $('visit-modal');
    var form = $('visit-form');
    if (!modal || !form) return;
    form.reset();

    // Populate linked QA trials dropdown
    var trialSel = $('vst-linked-trial');
    if (trialSel) {
      var trials = Store.getRecords();
      trialSel.innerHTML = '<option value="">' + (isEn() ? '-- None --' : '-- ไม่ระบุ --') + '</option>' +
        trials.map(function (r) {
          return '<option value="' + escHtml(r.id) + '">' + escHtml(r.id + ' · ' + r.customer + ' (' + r.productName + ')') + '</option>';
        }).join('');
    }

    if (visitId) {
      var v = Store.getVisitById(visitId);
      if (!v) return;
      $('visit-modal-title').textContent = t('calVisitModalEdit') + ' ' + v.id;
      $('vst-id').value = v.id;
      $('vst-date').value = v.visitDate || '';
      $('vst-time').value = v.visitTime || '10:00';
      $('vst-company').value = v.customerCompany || '';
      $('vst-status').value = v.status || 'Scheduled';
      $('vst-contact-name').value = v.contactName || '';
      $('vst-contact-pos').value = v.contactPosition || '';
      $('vst-contact-phone').value = v.contactPhone || '';
      $('vst-assigned').value = v.assignedTo || '';
      $('vst-business').value = v.customerBusiness || '';
      $('vst-interested').value = v.interestedIn || '';
      if (trialSel) trialSel.value = v.linkedTrialId || '';
      $('vst-notes').value = v.visitNotes || '';
      if ($('vst-delete-btn')) $('vst-delete-btn').classList.remove('hidden');
    } else {
      var user = Store.getCurrentUser();
      $('visit-modal-title').textContent = t('calVisitModalNew');
      $('vst-id').value = '';
      $('vst-date').value = presetDate || new Date().toISOString().slice(0, 10);
      $('vst-time').value = '10:00';
      $('vst-status').value = 'Scheduled';
      $('vst-assigned').value = user ? user.name : '';
      if ($('vst-delete-btn')) $('vst-delete-btn').classList.add('hidden');
    }
    modal.classList.remove('hidden');
  }

  function openVisitDrawer(visitId) {
    var v = Store.getVisitById(visitId);
    if (!v) return;
    ui.drawerRecordId = null;
    ui.drawerVisitId = visitId;
    renderVisitDrawerContent(visitId);
    $('detail-drawer').classList.remove('hidden');
  }

  function renderVisitDrawerContent(visitId) {
    var v = Store.getVisitById(visitId);
    if (!v) {
      closeDrawer();
      return;
    }
    var en = isEn();
    var canEdit = canEditCurrentUser();

    $('drawer-title').textContent = v.customerCompany;
    $('drawer-subtitle').textContent = v.id + ' · ' + v.visitDate + ' ' + v.visitTime;

    var editBtn = canEdit
      ? '<div style="display:flex;gap:6px;">' +
          '<button type="button" class="btn btn-secondary btn-sm" id="drawer-edit-btn-visit" data-edit-visit="' + escHtml(v.id) + '">' + escHtml(t('editBtn')) + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" style="color:#be123c;" data-delete-visit="' + escHtml(v.id) + '">🗑 ' + escHtml(t('deleteBtn')) + '</button>' +
        '</div>'
      : '';

    var linkedBtn = v.linkedTrialId && Store.getRecordById(v.linkedTrialId)
      ? '<button type="button" class="btn btn-soft btn-sm mono" data-open-drawer="' + escHtml(v.linkedTrialId) + '">🔗 ' + escHtml(v.linkedTrialId) + '</button>'
      : '<span style="color:#627d98;">-</span>';

    $('drawer-content').innerHTML =
      '<div class="drawer-section">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;">' +
          visitStatusBadge(v.status) +
          editBtn +
        '</div>' +
        '<div class="spec-grid">' +
          '<div class="spec-item"><span>' + (en ? 'Visit Date & Time' : 'วัน-เวลานัดหมาย') + '</span><strong>' + escHtml(v.visitDate + ' · ' + v.visitTime) + '</strong></div>' +
          '<div class="spec-item"><span>' + (en ? 'Assigned To' : 'ผู้รับผิดชอบเข้าพบ') + '</span><strong>' + escHtml(v.assignedTo || '-') + '</strong></div>' +
          '<div class="spec-item"><span>' + (en ? 'Contact Name' : 'ชื่อผู้ติดต่อ') + '</span><strong>' + escHtml(v.contactName) + '</strong></div>' +
          '<div class="spec-item"><span>' + (en ? 'Position / Title' : 'ชื่อตำแหน่ง') + '</span><strong>' + escHtml(v.contactPosition || '-') + '</strong></div>' +
          '<div class="spec-item"><span>' + (en ? 'Phone / Contact' : 'เบอร์โทร / ติดต่อ') + '</span><strong>' + escHtml(v.contactPhone || '-') + '</strong></div>' +
          '<div class="spec-item"><span>' + (en ? 'Linked QA Trial' : 'ผลทดสอบ QA ที่เชื่อมโยง') + '</span><div>' + linkedBtn + '</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="drawer-section">' +
        '<h4>' + (en ? 'What Customer Manufactures / Does' : 'ลูกค้าทำอะไร / ลักษณะธุรกิจ') + '</h4>' +
        '<div class="note-card" style="margin-bottom:0;">' + escHtml(v.customerBusiness || '-') + '</div>' +
      '</div>' +
      '<div class="drawer-section">' +
        '<h4>' + (en ? 'Customer Interests & Needs' : 'ลูกค้าสนใจอะไร / ความต้องการ') + '</h4>' +
        '<div class="cost-box" style="font-size:13px;">' + escHtml(v.interestedIn || '-') + '</div>' +
      '</div>' +
      '<div class="drawer-section" style="border-bottom:none;">' +
        '<h4>' + (en ? 'Visit Notes & Next Steps' : 'บันทึกผลการเข้าพบ / แผนติดตาม') + '</h4>' +
        '<div class="note-text">' + escHtml(v.visitNotes || (en ? 'No notes recorded' : 'ยังไม่มีบันทึกเพิ่มเติม')) + '</div>' +
      '</div>';

    var editVisitBtn = $('drawer-edit-visit-btn');
    if (editVisitBtn) {
      editVisitBtn.addEventListener('click', function () {
        openVisitModal(v.id);
      });
    }
  }

  /* ---------- 3-Language Translator (TH <-> EN <-> JP) & Meeting Notes View ---------- */
  var TRI_GLOSSARY = [
    { th: 'ลูกค้าสนใจสินค้าใหม่', en: 'Customer is interested in new products', ja: '顧客は新製品に興味を示している' },
    { th: 'ลูกค้าสนใจ', en: 'Customer is interested in', ja: '顧客が興味を持っている製品' },
    { th: 'ขอใบเสนอราคา', en: 'Request quotation', ja: '見積書を依頼' },
    { th: 'ส่งใบเสนอราคา', en: 'Send quotation', ja: '見積書を送付する' },
    { th: 'ใบเสนอราคา', en: 'Quotation', ja: '見積書' },
    { th: 'นัดส่งตัวอย่าง', en: 'Schedule sample delivery', ja: 'サンプル送付の予定' },
    { th: 'ส่งตัวอย่าง', en: 'Send sample', ja: 'サンプル送付' },
    { th: 'ตัวอย่าง', en: 'Sample', ja: 'サンプル' },
    { th: 'นัดทดสอบ', en: 'Schedule machine trial', ja: 'テスト実施予定' },
    { th: 'ทดสอบหน้าเครื่อง', en: 'On-machine trial test', ja: '実機テスト' },
    { th: 'ทดสอบ', en: 'Test / Trial', ja: 'テスト' },
    { th: 'ลดต้นทุน', en: 'Cost reduction (Cost Down)', ja: 'コストダウン' },
    { th: 'ประหยัดต้นทุน', en: 'Cost saving', ja: 'コスト削減' },
    { th: 'ราคาเดิม', en: 'Previous price', ja: '従来単価' },
    { th: 'ดอกสว่านคาร์ไบด์', en: 'Solid Carbide Drill', ja: '超硬ドリル' },
    { th: 'ดอกสว่าน', en: 'Drill', ja: 'ドリル' },
    { th: 'เอนด์มิล', en: 'End Mill', ja: 'エンドミル' },
    { th: 'เม็ดมีดกลึง', en: 'Turning Insert', ja: '旋削インサート' },
    { th: 'เม็ดมีดกัด', en: 'Milling Insert', ja: 'フライスインサート' },
    { th: 'เม็ดมีด', en: 'Insert', ja: 'インサート' },
    { th: 'ต๊าปเกลียว', en: 'Thread Tap', ja: 'タップ' },
    { th: 'รีมเมอร์', en: 'Reamer', ja: 'リーマ' },
    { th: 'เหล็กหล่อ', en: 'Cast Iron', ja: '鋳鉄' },
    { th: 'สแตนเลส', en: 'Stainless Steel', ja: 'ステンレス鋼' },
    { th: 'อลูมิเนียม', en: 'Aluminum', ja: 'アルミ材' },
    { th: 'บิ่น', en: 'Chipping', ja: 'チッピング' },
    { th: 'สึกหรอเร็ว', en: 'Rapid wear', ja: '摩耗が早い' },
    { th: 'สัปดาห์หน้า', en: 'Next week', ja: '来週' },
    { th: 'เดือนหน้า', en: 'Next month', ja: '来月' },
    { th: 'ด่วน', en: 'Urgent', ja: '至急' },
    { th: 'ติดตามผล', en: 'Follow up', ja: 'フォローアップ' },
    { th: 'ลูกค้า', en: 'Customer', ja: '顧客' }
  ];

  function detectTextLang(text) {
    var s = String(text || '');
    if (/[\u0E00-\u0E7F]/.test(s)) return 'th';
    if (/[\u3040-\u30FF\u4E00-\u9FAF]/.test(s)) return 'ja';
    return 'en';
  }

  function offlineGlossaryTranslate(text, srcLang, dstLang) {
    var src = String(text || '').trim();
    if (!src || srcLang === dstLang) return src;
    var out = src;
    TRI_GLOSSARY.forEach(function (row) {
      var fromVal = row[srcLang];
      var toVal = row[dstLang];
      if (fromVal && toVal) {
        out = out.split(fromVal).join(toVal);
      }
    });
    return out;
  }

  function translateTextPair(text, srcLang, dstLang) {
    var src = String(text || '').trim();
    if (!src) return Promise.resolve({ text: '', mode: 'empty' });
    if (srcLang === dstLang) return Promise.resolve({ text: src, mode: 'same' });
    if (typeof window.fetch !== 'function') {
      return Promise.resolve({ text: offlineGlossaryTranslate(src, srcLang, dstLang), mode: 'glossary' });
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 6000) : null;
    var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + encodeURIComponent(srcLang) + '&tl=' + encodeURIComponent(dstLang) + '&dt=t&q=' + encodeURIComponent(src);

    return window.fetch(url, controller ? { signal: controller.signal } : {})
      .then(function (res) {
        if (timer) clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        if (Array.isArray(json) && Array.isArray(json[0])) {
          var translated = json[0].map(function (seg) { return seg && seg[0] ? seg[0] : ''; }).join('');
          if (translated && translated.trim()) {
            return { text: translated.trim(), mode: 'online' };
          }
        }
        throw new Error('EMPTY_RESULT');
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        var myMemoryUrl = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(src.slice(0, 480)) + '&langpair=' + encodeURIComponent(srcLang + '|' + dstLang);
        return window.fetch(myMemoryUrl)
          .then(function (r2) { return r2.ok ? r2.json() : null; })
          .then(function (j2) {
            var txt2 = j2 && j2.responseData && j2.responseData.translatedText;
            if (txt2 && txt2.trim()) {
              return { text: txt2.trim(), mode: 'online' };
            }
            return { text: offlineGlossaryTranslate(src, srcLang, dstLang), mode: 'glossary' };
          })
          .catch(function () {
            return { text: offlineGlossaryTranslate(src, srcLang, dstLang), mode: 'glossary' };
          });
      });
  }

  function getTransBackingIds(prefix, lang) {
    if (lang === 'th') {
      return { notes: prefix + '-notes-th-alt', action: prefix + '-action-th-alt', label: '🇹🇭 ไทย (Thai)' };
    }
    if (lang === 'ja') {
      return { notes: prefix + '-notes-ja', action: prefix + '-action-ja', label: '🇯🇵 日本語 (Japanese)' };
    }
    return { notes: prefix + '-notes-en', action: prefix + '-action-en', label: '🇬🇧 English (อังกฤษ)' };
  }

  function flushFocusedTranslationBox(prefix, lang) {
    var curLang = lang || (prefix === 'mtg' ? ui.mtgActiveTargetLang : ui.fuActiveTargetLang) || 'en';
    var ids = getTransBackingIds(prefix, curLang);
    var vNotes = $(prefix + '-trans-notes');
    var vAct = $(prefix + '-trans-action');
    if (vNotes && $(ids.notes)) $(ids.notes).value = vNotes.value;
    if (vAct && $(ids.action)) $(ids.action).value = vAct.value;
  }

  function updateSavedLangsHint(prefix) {
    var hintEl = $(prefix + '-saved-langs-hint');
    if (!hintEl) return;
    var ready = [];
    var thN = ($(prefix + '-notes-th-alt') && $(prefix + '-notes-th-alt').value.trim()) ||
      (detectTextLang($(prefix + '-notes-th') ? $(prefix + '-notes-th').value : '') === 'th' && $(prefix + '-notes-th').value.trim());
    var enN = ($(prefix + '-notes-en') && $(prefix + '-notes-en').value.trim()) ||
      (detectTextLang($(prefix + '-notes-th') ? $(prefix + '-notes-th').value : '') === 'en' && $(prefix + '-notes-th').value.trim());
    var jaN = ($(prefix + '-notes-ja') && $(prefix + '-notes-ja').value.trim()) ||
      (detectTextLang($(prefix + '-notes-th') ? $(prefix + '-notes-th').value : '') === 'ja' && $(prefix + '-notes-th').value.trim());
    if (thN) ready.push('✓ TH');
    if (enN) ready.push('✓ EN');
    if (jaN) ready.push('✓ JP');
    hintEl.textContent = ready.length
      ? ((isEn() ? 'Languages filled: ' : (isJa() ? '保存済みの言語: ' : 'ภาษาที่มีข้อมูล: ')) + ready.join(' · '))
      : '';
  }

  function renderFocusedTranslationFields(prefix, lang) {
    var target = lang || ($(prefix + '-target-lang') ? $(prefix + '-target-lang').value : 'en') || 'en';
    if (prefix === 'mtg') ui.mtgActiveTargetLang = target;
    else ui.fuActiveTargetLang = target;
    if ($(prefix + '-target-lang')) $(prefix + '-target-lang').value = target;

    var ids = getTransBackingIds(prefix, target);
    var nLbl = $(prefix + '-trans-notes-label');
    var aLbl = $(prefix + '-trans-action-label');
    if (nLbl) nLbl.textContent = 'Note (' + ids.label + ')';
    if (aLbl) aLbl.textContent = 'Next Action (' + ids.label + ')';
    if ($(prefix + '-trans-notes') && $(ids.notes)) {
      $(prefix + '-trans-notes').value = $(ids.notes).value || '';
    }
    if ($(prefix + '-trans-action') && $(ids.action)) {
      $(prefix + '-trans-action').value = $(ids.action).value || '';
    }
    updateSavedLangsHint(prefix);
  }

  function chooseInitialTargetLang(primaryText, curLang) {
    var src = primaryText && primaryText.trim() ? detectTextLang(primaryText) : 'th';
    if (curLang && curLang !== src) return curLang;
    if (src === 'th') return 'en';
    if (src === 'en') return 'ja';
    return 'th';
  }

  function updateDetectedLangBadge(textareaId, badgeId) {
    var el = $(textareaId);
    var badge = $(badgeId);
    if (!el || !badge) return;
    var val = el.value.trim();
    if (!val) {
      badge.textContent = 'Auto-Detect (TH / EN / JP)';
      return;
    }
    var lang = detectTextLang(val);
    var label = lang === 'th' ? '🇹🇭 ตรวจพบ: ไทย (TH)' : (lang === 'ja' ? '🇯🇵 ตรวจพบ: 日本語 (JP)' : '🇬🇧 ตรวจพบ: English (EN)');
    if (isEn()) {
      label = lang === 'th' ? '🇹🇭 Detected: Thai' : (lang === 'ja' ? '🇯🇵 Detected: Japanese' : '🇬🇧 Detected: English');
    } else if (isJa()) {
      label = lang === 'th' ? '🇹🇭 検出: タイ語' : (lang === 'ja' ? '🇯🇵 検出: 日本語' : '🇬🇧 検出: 英語');
    }
    badge.textContent = label;
  }

  function translateForTarget(primaryText, altThText, enText, jaText, targetLang) {
    var p = String(primaryText || '').trim();
    var altTh = String(altThText || '').trim();
    var en = String(enText || '').trim();
    var ja = String(jaText || '').trim();
    var baseText = p || altTh || en || ja;
    if (!baseText) return Promise.resolve({ th: '', en: '', ja: '', mode: 'empty' });
    var srcLang = p ? detectTextLang(p) : (altTh ? 'th' : (en ? 'en' : 'ja'));
    var modeTarget = targetLang || 'all';
    var wantTh = modeTarget === 'all' || modeTarget === 'th';
    var wantEn = modeTarget === 'all' || modeTarget === 'en';
    var wantJa = modeTarget === 'all' || modeTarget === 'ja';

    return Promise.all([
      srcLang === 'th'
        ? Promise.resolve({ text: baseText, mode: 'same' })
        : (wantTh ? translateTextPair(baseText, srcLang, 'th') : Promise.resolve({ text: altTh, mode: 'skip' })),
      srcLang === 'en'
        ? Promise.resolve({ text: baseText, mode: 'same' })
        : (wantEn ? translateTextPair(baseText, srcLang, 'en') : Promise.resolve({ text: en, mode: 'skip' })),
      srcLang === 'ja'
        ? Promise.resolve({ text: baseText, mode: 'same' })
        : (wantJa ? translateTextPair(baseText, srcLang, 'ja') : Promise.resolve({ text: ja, mode: 'skip' }))
    ]).then(function (res) {
      var usedGlossary = res.some(function (r) { return r.mode === 'glossary'; });
      return {
        srcLang: srcLang,
        th: (wantTh || srcLang === 'th') ? (res[0].text || altTh) : altTh,
        en: (wantEn || srcLang === 'en') ? (res[1].text || en) : en,
        ja: (wantJa || srcLang === 'ja') ? (res[2].text || ja) : ja,
        mode: usedGlossary ? 'glossary' : 'online'
      };
    });
  }

  function translateIntoThreeLanguages(thText, enText, jaText) {
    var th = String(thText || '').trim();
    var en = String(enText || '').trim();
    var ja = String(jaText || '').trim();
    var baseText = th || en || ja;
    if (!baseText) return Promise.resolve({ th: '', en: '', ja: '', mode: 'empty' });
    var srcLang = th ? 'th' : (en ? 'en' : 'ja');
    if (srcLang === 'th' && detectTextLang(th) !== 'th') {
      srcLang = detectTextLang(th);
    }

    return Promise.all([
      srcLang === 'th' ? Promise.resolve({ text: th || baseText, mode: 'same' }) : translateTextPair(baseText, srcLang, 'th'),
      srcLang === 'en' ? Promise.resolve({ text: en || baseText, mode: 'same' }) : translateTextPair(baseText, srcLang, 'en'),
      srcLang === 'ja' ? Promise.resolve({ text: ja || baseText, mode: 'same' }) : translateTextPair(baseText, srcLang, 'ja')
    ]).then(function (res) {
      var usedGlossary = res.some(function (r) { return r.mode === 'glossary'; });
      return {
        th: th || res[0].text,
        en: res[1].text || en,
        ja: res[2].text || ja,
        mode: usedGlossary ? 'glossary' : 'online'
      };
    });
  }

  function meetingStatusBadge(status) {
    var meta = (Data.MEETING_STATUS_META && Data.MEETING_STATUS_META[status]) || { css: 'status-in-progress' };
    return '<span class="badge ' + meta.css + '"><span class="badge-dot"></span>' + escHtml(status) + '</span>';
  }

  function renderNoteLanguageBlock(thText, enText, jaText, actTh, actEn, actJa, langMode) {
    var mode = langMode || ui.meetingsNoteLang || 'th';
    if (mode === 'all') {
      return (
        '<div class="mtg-tri-grid">' +
          '<div class="mtg-note-block"><b>🇹🇭 ไทย:</b>\n' + escHtml(thText || '-') +
            (actTh ? '\n\n<b>▶ Next:</b> ' + escHtml(actTh) : '') + '</div>' +
          '<div class="mtg-note-block is-en"><b>🇬🇧 EN:</b>\n' + escHtml(enText || '-') +
            (actEn ? '\n\n<b>▶ Next:</b> ' + escHtml(actEn) : '') + '</div>' +
          '<div class="mtg-note-block is-ja"><b>🇯🇵 JP:</b>\n' + escHtml(jaText || '-') +
            (actJa ? '\n\n<b>▶ 次回:</b> ' + escHtml(actJa) : '') + '</div>' +
        '</div>'
      );
    }
    if (mode === 'ja') {
      return jaText
        ? '<div class="mtg-note-block is-ja"><b>🇯🇵 日本語メモ:</b>\n' + escHtml(jaText) +
            (actJa ? '\n\n<b>▶ 次のアクション:</b> ' + escHtml(actJa) : '') + '</div>'
        : '<div class="mtg-note-block is-ja" style="color:#64748b;"><i>ยังไม่มีคำแปลญี่ปุ่น — กดปุ่ม "🌐 แปล 3 ภาษา" ด้านล่างได้เลย</i>\n\n' + escHtml(thText || enText || '-') + '</div>';
    }
    if (mode === 'en') {
      return enText
        ? '<div class="mtg-note-block is-en"><b>🇬🇧 English Notes:</b>\n' + escHtml(enText) +
            (actEn ? '\n\n<b>▶ Next Action:</b> ' + escHtml(actEn) : '') + '</div>'
        : '<div class="mtg-note-block is-en" style="color:#64748b;"><i>No English translation yet — click "🌐 Translate 3 Languages" below.</i>\n\n' + escHtml(thText || jaText || '-') + '</div>';
    }
    return '<div class="mtg-note-block">' + escHtml(thText || enText || jaText || '-') +
      (actTh ? '\n\n<b>▶ ติดตามต่อ: </b>' + escHtml(actTh) : '') + '</div>';
  }

  function renderMeetingsView(meetings) {
    var listEl = $('meetings-list');
    if (!listEl) return;
    var canEdit = canEditCurrentUser();

    if (typeof Store.getVisitAnalytics === 'function') {
      var visitStats = Store.getVisitAnalytics();
      if ($('meetings-visits-summary')) {
        $('meetings-visits-summary').innerHTML = renderVisitSummaryHtml(visitStats);
      }
      if ($('chart-meetings-visits') && typeof Charts.renderMonthlyVisitsChart === 'function') {
        Charts.renderMonthlyVisitsChart($('chart-meetings-visits'), visitStats);
      }
    }

    var stSel = $('meetings-status-filter');
    if (stSel) {
      var prevMSt = stSel.value || ui.meetingsStatusFilter;
      stSel.innerHTML =
        '<option value="ALL">' + escHtml(t('mtgAllStatuses')) + '</option>' +
        '<option value="Open">Open</option>' +
        '<option value="Quoted">Quoted</option>' +
        '<option value="Trial">Trial</option>' +
        '<option value="Closed">Closed</option>';
      stSel.value = prevMSt;
    }

    document.querySelectorAll('[data-mtg-lang]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-mtg-lang') === ui.meetingsNoteLang);
    });

    var q = ui.meetingsSearch.trim().toLowerCase();
    var filtered = (meetings || []).filter(function (m) {
      if (ui.meetingsCustomerFilter !== 'ALL' && m.customerCompany !== ui.meetingsCustomerFilter) return false;
      if (ui.meetingsStatusFilter !== 'ALL' && m.status !== ui.meetingsStatusFilter) return false;
      if (q) {
        var prodStr = (m.interestedProducts || []).map(function (p) {
          return [p.name, p.category, p.note].join(' ');
        }).join(' ');
        var fuStr = (m.followUps || []).map(function (f) {
          return [f.date, f.attendees, f.notesTh, f.notesEn, f.notesJa, f.actionTh, f.actionEn, f.actionJa].join(' ');
        }).join(' ');
        var hay = [
          m.id, m.customerCompany, m.attendees, m.meetingTopic, m.meetingTopicEn, m.meetingTopicJa,
          prodStr, fuStr, m.notesTh, m.notesEn, m.notesJa, m.nextActionTh, m.nextActionEn, m.nextActionJa, m.owner
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) {
      return String(b.meetingDate + ' ' + b.meetingTime).localeCompare(String(a.meetingDate + ' ' + a.meetingTime));
    });

    // Customer Interest Summary Strip
    var sumEl = $('meetings-customer-summary');
    if (sumEl) {
      var prodMap = {};
      filtered.forEach(function (m) {
        (m.interestedProducts || []).forEach(function (p) {
          var key = p.name;
          if (!prodMap[key]) prodMap[key] = { name: p.name, category: p.category, count: 0 };
          prodMap[key].count++;
        });
      });
      var uniqueProds = Object.keys(prodMap).map(function (k) { return prodMap[k]; });
      if (filtered.length > 0 && (ui.meetingsCustomerFilter !== 'ALL' || uniqueProds.length > 0)) {
        var custLabel = ui.meetingsCustomerFilter !== 'ALL'
          ? ('🏢 <b>' + escHtml(ui.meetingsCustomerFilter) + '</b> · ' + filtered.length + (isJa() ? '件の商談' : (isEn() ? ' projects' : ' โปรเจกต์/ประชุม')))
          : ('📊 ' + (isJa() ? '関心製品サマリー' : (isEn() ? 'Interested Products Summary' : 'สรุปสินค้าที่ลูกค้าสนใจทั้งหมด')) + ' (' + filtered.length + (isJa() ? '件' : (isEn() ? ' items' : ' รายการ')) + ')');
        var resetCustBtn = ui.meetingsCustomerFilter !== 'ALL'
          ? ' <button type="button" class="btn btn-ghost btn-sm" id="mtg-clear-cust-btn" style="padding:2px 8px;">✕ ' + (isJa() ? '全顧客を表示' : (isEn() ? 'Show All Customers' : 'ดูทุกลูกค้า')) + '</button>'
          : '';
        sumEl.innerHTML =
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;">' +
            '<div>' + custLabel + resetCustBtn + '</div>' +
            '<div style="color:#627d98;font-size:11.5px;">' + (isJa() ? '製品クリックで検索絞り込み' : (isEn() ? 'Click any product to filter' : 'คลิกชื่อสินค้าเพื่อกรองดูประวัติ')) + '</div>' +
          '</div>' +
          (uniqueProds.length
            ? '<div class="mtg-prod-list">' + uniqueProds.map(function (p) {
                return '<button type="button" class="mtg-prod-chip" style="cursor:pointer;" data-mtg-filter-prod="' + escHtml(p.name) + '">📦 ' + escHtml(p.name) + (p.count > 1 ? ' <small>×' + p.count + '</small>' : '') + '</button>';
              }).join('') + '</div>'
            : '');
        sumEl.classList.remove('hidden');
      } else {
        sumEl.classList.add('hidden');
      }
    }

    if (!filtered.length) {
      listEl.innerHTML = '<div class="card" style="grid-column:1 / -1;"><div class="empty-state">' + escHtml(t('mtgEmpty')) + '</div></div>';
      return;
    }

    listEl.innerHTML = filtered.map(function (m) {
      var prodsHtml = (m.interestedProducts && m.interestedProducts.length)
        ? '<div class="mtg-prod-list">' + m.interestedProducts.map(function (p, pIdx) {
            var quickTrialBtn = canEdit
              ? ' <button type="button" class="mtg-prod-trial-btn" data-send-trial-mtg="' + escHtml(m.id) + '" data-send-trial-prod="' + pIdx + '" title="' + escHtml(t('btnSendToTrial')) + '">🛠 Test</button>'
              : '';
            return '<span class="mtg-prod-chip">📦 ' + escHtml(p.name) +
              (p.category ? ' <small>[' + escHtml(p.category) + ']</small>' : '') +
              (p.note ? ' <small>· ' + escHtml(p.note) + '</small>' : '') +
              quickTrialBtn +
            '</span>';
          }).join('') + '</div>'
        : '<div style="font-size:12px;color:#94a3b8;">-</div>';

      var topicText = ui.meetingsNoteLang === 'ja'
        ? (m.meetingTopicJa || m.meetingTopic || '-')
        : (ui.meetingsNoteLang === 'en'
          ? (m.meetingTopicEn || m.meetingTopic || '-')
          : (ui.meetingsNoteLang === 'all'
            ? [m.meetingTopic, m.meetingTopicEn, m.meetingTopicJa].filter(Boolean).join(' / ') || '-'
            : (m.meetingTopic || '-')));

      var noteBodyHtml = renderNoteLanguageBlock(
        m.notesTh, m.notesEn, m.notesJa,
        m.nextActionTh, m.nextActionEn, m.nextActionJa,
        ui.meetingsNoteLang
      );

      var followUps = Array.isArray(m.followUps) ? m.followUps : [];
      var followUpsHtml = followUps.length
        ? '<div>' +
            '<div style="font-size:11.5px;font-weight:700;color:#111111;margin-bottom:4px;">📅 Follow-up Timeline (' + followUps.length + ')</div>' +
            '<div class="mtg-fu-timeline">' +
              followUps.map(function (f) {
                var delFuBtn = canEdit
                  ? '<button type="button" class="btn btn-ghost btn-sm" style="padding:1px 6px;color:#404040;" data-delete-followup="' + escHtml(m.id) + '" data-fu-id="' + escHtml(f.id) + '" title="ลบ Follow-up">×</button>'
                  : '';
                return (
                  '<div class="mtg-fu-item">' +
                    '<div class="mtg-fu-head">' +
                      '<span>📅 ' + escHtml(f.date) + (f.time ? ' ' + escHtml(f.time) : '') + (f.attendees ? ' · 👤 ' + escHtml(f.attendees) : '') + '</span>' +
                      delFuBtn +
                    '</div>' +
                    renderNoteLanguageBlock(f.notesTh, f.notesEn, f.notesJa, f.actionTh, f.actionEn, f.actionJa, ui.meetingsNoteLang) +
                  '</div>'
                );
              }).join('') +
            '</div>' +
          '</div>'
        : '';

      var addFuBtn = canEdit
        ? '<button type="button" class="btn btn-soft btn-sm" data-add-followup="' + escHtml(m.id) + '">' + escHtml(t('btnAddFollowup')) + '</button>'
        : '';

      var sendTrialBtn = canEdit
        ? '<button type="button" class="btn btn-soft btn-sm" data-send-trial-mtg="' + escHtml(m.id) + '">' + escHtml(t('btnSendToTrial')) + '</button>'
        : '';

      var translateBtn = canEdit
        ? '<button type="button" class="btn btn-soft btn-sm" data-translate-meeting="' + escHtml(m.id) + '">' +
            ((m.notesJa && m.notesEn) ? '🌐 อัปเดต 3 ภาษา' : '🌐 แปล 3 ภาษา') +
          '</button>'
        : '';

      var editDelHtml = canEdit
        ? '<button type="button" class="btn btn-ghost btn-sm" data-edit-meeting="' + escHtml(m.id) + '">' + escHtml(t('editBtn')) + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" style="color:#404040;" data-delete-meeting="' + escHtml(m.id) + '">' + escHtml(t('deleteBtn')) + '</button>'
        : '';

      var trialIdList = [];
      if (Array.isArray(m.linkedTrialIds) && m.linkedTrialIds.length) {
        trialIdList = m.linkedTrialIds;
      } else if (m.linkedTrialId) {
        trialIdList = [m.linkedTrialId];
      }
      var linkedTrialsHtml = trialIdList.filter(function (tid) { return Store.getRecordById(tid); }).map(function (tid) {
        return '<button type="button" class="btn btn-soft btn-sm mono" style="padding:2px 7px;font-size:11px;" data-open-drawer="' + escHtml(tid) + '">🔗 ' + escHtml(tid) + '</button>';
      }).join(' ');

      return (
        '<article class="meeting-card">' +
          '<div class="meeting-card-head">' +
            '<div>' +
              '<button type="button" class="meeting-company-btn" data-filter-mtg-company="' + escHtml(m.customerCompany) + '" title="กรองดูเฉพาะลูกค้ารายนี้">' +
                escHtml(m.customerCompany) +
              '</button>' +
              '<div style="font-size:12px;color:#627d98;margin-top:2px;">' +
                '<span class="mono">' + escHtml(m.id) + '</span> · 📅 ' + escHtml(m.meetingDate) + ' ' + escHtml(m.meetingTime || '') +
                (m.attendees ? ' · 👤 ' + escHtml(m.attendees) : '') +
              '</div>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
              meetingStatusBadge(m.status) +
            '</div>' +
          '</div>' +
          '<div style="font-size:13.5px;font-weight:700;color:#0c2340;">' + escHtml(topicText) + '</div>' +
          '<div>' +
            '<div style="font-size:11.5px;font-weight:700;color:#486581;margin-bottom:5px;">' +
              (isJa() ? '関心製品・検討商品:' : (isEn() ? 'Interested Products:' : 'สินค้าที่ลูกค้าสนใจในการประชุมนี้:')) +
            '</div>' +
            prodsHtml +
          '</div>' +
          noteBodyHtml +
          followUpsHtml +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:8px;border-top:1px solid #f1f5f9;">' +
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:#627d98;">' +
              '<span>✍️ ' + escHtml(m.owner || '-') + '</span>' +
              linkedTrialsHtml +
            '</div>' +
            '<div class="row-actions" style="flex-wrap:wrap;">' +
              addFuBtn +
              sendTrialBtn +
              translateBtn +
              editDelHtml +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderModalMeetingProducts() {
    var wrap = $('mtg-prod-tags');
    if (!wrap) return;
    if (!ui.modalMeetingProducts.length) {
      wrap.innerHTML = '<div style="font-size:12px;color:#627d98;">ยังไม่ได้เพิ่มสินค้าที่สนใจ (พิมพ์ชื่อสินค้าด้านบนแล้วกด "+ เพิ่มสินค้า")</div>';
      return;
    }
    wrap.innerHTML = ui.modalMeetingProducts.map(function (p, idx) {
      return (
        '<span class="mtg-prod-tag">' +
          '<span>📦 ' + escHtml(p.name) +
          (p.category ? ' <small style="color:#525252;font-weight:500;">[' + escHtml(p.category) + ']</small>' : '') +
          (p.note ? ' <small style="color:#111111;">· ' + escHtml(p.note) + '</small>' : '') +
          '</span>' +
          '<button type="button" data-remove-mtg-prod="' + idx + '" title="ลบออก">×</button>' +
        '</span>'
      );
    }).join('');
  }

  function addProductTagFromModalInputs() {
    var nameEl = $('mtg-prod-name');
    var catEl = $('mtg-prod-cat');
    var noteEl = $('mtg-prod-note');
    if (!nameEl) return;
    var name = nameEl.value.trim();
    if (!name) {
      showToast(isEn() ? 'Please enter a product name/model' : 'กรุณาพิมพ์ชื่อสินค้า / รุ่นที่ลูกค้าสนใจก่อนกดเพิ่ม', 'info');
      nameEl.focus();
      return;
    }
    ui.modalMeetingProducts.push({
      name: name,
      category: catEl ? catEl.value : '',
      note: noteEl ? noteEl.value.trim() : ''
    });
    nameEl.value = '';
    if (noteEl) noteEl.value = '';
    nameEl.focus();
    renderModalMeetingProducts();
  }

  function openMeetingModal(meetingId) {
    if (!canEditCurrentUser()) {
      showToast(isEn() ? 'View-only account cannot modify meeting notes' : 'บัญชีผู้ใช้งานทั่วไปไม่สามารถเพิ่ม/แก้ไขบันทึกการประชุมได้', 'error');
      return;
    }
    var modal = $('meeting-modal');
    var form = $('meeting-form');
    if (!modal || !form) return;
    form.reset();

    var catSel = $('mtg-prod-cat');
    if (catSel) {
      catSel.innerHTML = Data.CATEGORIES.map(function (c) {
        return '<option value="' + escHtml(c) + '">' + escHtml(c) + '</option>';
      }).join('');
    }
    var quickWrap = $('mtg-quick-cats');
    if (quickWrap) {
      quickWrap.innerHTML = Data.CATEGORIES.map(function (c) {
        return '<button type="button" class="mtg-quick-cat-btn" data-mtg-quick-cat="' + escHtml(c) + '">+ ' + escHtml(c) + '</button>';
      }).join('');
    }

    var trialSel = $('mtg-linked-trial');
    if (trialSel) {
      var trials = Store.getRecords();
      trialSel.innerHTML = '<option value="">' + (isEn() ? '-- None --' : '-- ไม่ระบุ --') + '</option>' +
        trials.map(function (r) {
          return '<option value="' + escHtml(r.id) + '">' + escHtml(r.id + ' · ' + r.customer + ' (' + r.productName + ')') + '</option>';
        }).join('');
    }

    if (meetingId && typeof Store.getMeetingById === 'function') {
      var m = Store.getMeetingById(meetingId);
      if (!m) return;
      $('meeting-modal-title').textContent = t('mtgModalEdit') + ' ' + m.id;
      $('mtg-id').value = m.id;
      $('mtg-date').value = m.meetingDate || '';
      $('mtg-time').value = m.meetingTime || '10:00';
      $('mtg-status').value = m.status || 'Open';
      $('mtg-company').value = m.customerCompany || '';
      $('mtg-attendees').value = m.attendees || '';
      $('mtg-topic').value = m.meetingTopic || '';
      if ($('mtg-topic-en')) $('mtg-topic-en').value = m.meetingTopicEn || '';
      $('mtg-topic-ja').value = m.meetingTopicJa || '';
      $('mtg-owner').value = m.owner || '';
      $('mtg-notes-th').value = m.notesTh || m.notesJa || m.notesEn || '';
      if ($('mtg-notes-th-alt')) $('mtg-notes-th-alt').value = m.notesTh || '';
      if ($('mtg-notes-en')) $('mtg-notes-en').value = m.notesEn || '';
      $('mtg-notes-ja').value = m.notesJa || '';
      $('mtg-action-th').value = m.nextActionTh || m.nextActionJa || m.nextActionEn || '';
      if ($('mtg-action-th-alt')) $('mtg-action-th-alt').value = m.nextActionTh || '';
      if ($('mtg-action-en')) $('mtg-action-en').value = m.nextActionEn || '';
      $('mtg-action-ja').value = m.nextActionJa || '';
      if (trialSel) trialSel.value = m.linkedTrialId || '';
      ui.modalMeetingProducts = (m.interestedProducts || []).slice();
      if ($('mtg-delete-btn')) $('mtg-delete-btn').classList.remove('hidden');
      if ($('mtg-modal-send-trial-btn')) $('mtg-modal-send-trial-btn').classList.remove('hidden');
    } else {
      var user = Store.getCurrentUser();
      $('meeting-modal-title').textContent = t('mtgModalNew');
      $('mtg-id').value = '';
      $('mtg-date').value = new Date().toISOString().slice(0, 10);
      $('mtg-time').value = '10:00';
      $('mtg-status').value = 'Open';
      if (ui.meetingsCustomerFilter !== 'ALL') {
        $('mtg-company').value = ui.meetingsCustomerFilter;
      }
      $('mtg-owner').value = user ? user.name : '';
      if ($('mtg-topic-en')) $('mtg-topic-en').value = '';
      if ($('mtg-topic-ja')) $('mtg-topic-ja').value = '';
      if ($('mtg-notes-th-alt')) $('mtg-notes-th-alt').value = '';
      if ($('mtg-notes-en')) $('mtg-notes-en').value = '';
      if ($('mtg-notes-ja')) $('mtg-notes-ja').value = '';
      if ($('mtg-action-th-alt')) $('mtg-action-th-alt').value = '';
      if ($('mtg-action-en')) $('mtg-action-en').value = '';
      if ($('mtg-action-ja')) $('mtg-action-ja').value = '';
      ui.modalMeetingProducts = [];
      if ($('mtg-delete-btn')) $('mtg-delete-btn').classList.add('hidden');
      if ($('mtg-modal-send-trial-btn')) $('mtg-modal-send-trial-btn').classList.add('hidden');
    }

    $('mtg-notes-th').setAttribute('data-orig-val', $('mtg-notes-th').value.trim());
    $('mtg-action-th').setAttribute('data-orig-val', $('mtg-action-th').value.trim());
    updateDetectedLangBadge('mtg-notes-th', 'mtg-detected-lang-badge');
    renderFocusedTranslationFields('mtg', chooseInitialTargetLang($('mtg-notes-th').value, $('mtg-target-lang') ? $('mtg-target-lang').value : 'en'));
    renderModalMeetingProducts();
    modal.classList.remove('hidden');
  }

  function openFollowupModal(meetingId) {
    if (!canEditCurrentUser()) {
      showToast(isEn() ? 'View-only account cannot add follow-ups' : 'บัญชีผู้ใช้งานทั่วไปไม่สามารถเพิ่มบันทึกติดตามได้', 'error');
      return;
    }
    var m = typeof Store.getMeetingById === 'function' ? Store.getMeetingById(meetingId) : null;
    if (!m) return;
    var modal = $('followup-modal');
    var form = $('followup-form');
    if (!modal || !form) return;
    form.reset();
    $('fu-meeting-id').value = m.id;
    $('fu-meeting-summary').textContent = m.id + ' · ' + m.customerCompany + (m.meetingTopic ? ' (' + m.meetingTopic + ')' : '');
    $('fu-date').value = new Date().toISOString().slice(0, 10);
    $('fu-time').value = '10:00';
    $('fu-status').value = m.status || 'Open';
    $('fu-attendees').value = m.attendees || '';
    if ($('fu-notes-th-alt')) $('fu-notes-th-alt').value = '';
    if ($('fu-notes-en')) $('fu-notes-en').value = '';
    if ($('fu-notes-ja')) $('fu-notes-ja').value = '';
    if ($('fu-action-th-alt')) $('fu-action-th-alt').value = '';
    if ($('fu-action-en')) $('fu-action-en').value = '';
    if ($('fu-action-ja')) $('fu-action-ja').value = '';
    updateDetectedLangBadge('fu-notes-th', 'fu-detected-lang-badge');
    renderFocusedTranslationFields('fu', 'en');
    modal.classList.remove('hidden');
  }

  function openRecordModalFromMeeting(meetingId, prodIdx) {
    if (!canEditCurrentUser()) {
      showToast(isEn() ? 'View-only account cannot create trials' : 'บัญชีผู้ใช้งานทั่วไปไม่สามารถสร้างรายการทดสอบได้', 'error');
      return;
    }
    var m = typeof Store.getMeetingById === 'function' ? Store.getMeetingById(meetingId) : null;
    if (!m) return;
    openRecordModal(null);

    var prods = m.interestedProducts || [];
    var idx = (typeof prodIdx === 'number' && !isNaN(prodIdx) && prods[prodIdx]) ? prodIdx : 0;
    var chosen = prods[idx] || null;

    if ($('rec-linked-meeting-id')) $('rec-linked-meeting-id').value = m.id;
    $('rec-customer').value = m.customerCompany || '';
    $('rec-date').value = new Date().toISOString().slice(0, 10);
    $('rec-product').value = chosen ? chosen.name : (m.meetingTopic || '');
    if (chosen && chosen.category && Data.CATEGORIES.indexOf(chosen.category) !== -1) {
      $('rec-category').value = chosen.category;
    }
    $('rec-cutting-condition').value = (chosen && chosen.note) ? chosen.note : '';
    $('rec-cust-toollife').value = 0;
    $('rec-ach-toollife').value = 0;
    $('rec-status').value = 'Pending';
    $('rec-priority').value = 'High';
    var noteSummary = [
      'จาก Meeting ' + m.id + ' (' + m.meetingDate + ')',
      m.meetingTopic || '',
      m.notesTh || m.notesEn || ''
    ].filter(Boolean).join(' · ');
    $('rec-initial-note').value = noteSummary.slice(0, 220);

    updateModalToolLifeAndCostPreview();
    showToast(isEn()
      ? 'Pre-filled trial from Meeting! Add condition & save.'
      : 'ดึงข้อมูลจาก Meeting มาให้แล้วครับ ใส่ Condition เพิ่มเติมแล้วกดบันทึกได้เลย', 'info');
  }

  /* ---------- View: Audit Log ---------- */
  var ACTION_META = {
    CREATE_RECORD: { icon: '+', bg: '#f5f5f5', color: '#111111' },
    UPDATE_RECORD: { icon: '✎', bg: '#f5f5f5', color: '#262626' },
    UPDATE_COST_TIME: { icon: '฿', bg: '#111111', color: '#ffffff' },
    CREATE_VISIT: { icon: '📅', bg: '#f5f5f5', color: '#111111' },
    UPDATE_VISIT: { icon: '📅', bg: '#fafafa', color: '#404040' },
    DELETE_VISIT: { icon: '✕', bg: '#fafafa', color: '#525252' },
    EXPORT_VISITS_CSV: { icon: '↓', bg: '#f5f5f5', color: '#262626' },
    CREATE_MEETING: { icon: '📝', bg: '#f5f5f5', color: '#111111' },
    UPDATE_MEETING: { icon: '📝', bg: '#fafafa', color: '#404040' },
    DELETE_MEETING: { icon: '✕', bg: '#fafafa', color: '#525252' },
    EXPORT_MEETINGS_CSV: { icon: '↓', bg: '#f5f5f5', color: '#262626' },
    STATUS_CHANGE: { icon: '⇄', bg: '#fafafa', color: '#262626' },
    ADD_NOTE: { icon: '💬', bg: '#f5f5f5', color: '#111111' },
    ADD_IMAGE: { icon: '📷', bg: '#f5f5f5', color: '#111111' },
    REMOVE_IMAGE: { icon: '🗑', bg: '#fafafa', color: '#525252' },
    DELETE_RECORD: { icon: '✕', bg: '#fafafa', color: '#525252' },
    CREATE_USER: { icon: '👤', bg: '#f5f5f5', color: '#111111' },
    UPDATE_USER: { icon: '⚙', bg: '#fafafa', color: '#404040' },
    DELETE_USER: { icon: '🗑', bg: '#fafafa', color: '#525252' },
    LOGIN: { icon: '→', bg: '#f5f5f5', color: '#111111' },
    LOGOUT: { icon: '←', bg: '#fafafa', color: '#525252' },
    EXPORT_CSV: { icon: '↓', bg: '#f5f5f5', color: '#262626' },
    EXPORT_JSON: { icon: '↓', bg: '#f5f5f5', color: '#262626' },
    IMPORT_JSON: { icon: '↑', bg: '#f5f5f5', color: '#111111' },
    RESTORE_DATA: { icon: '♻', bg: '#111111', color: '#ffffff' },
    PURGE_DATA: { icon: '✕', bg: '#fafafa', color: '#737373' },
    RESET_DATA: { icon: '↺', bg: '#fafafa', color: '#525252' }
  };

  function renderAuditView() {
    var auditListEl = $('audit-list');
    if (!auditListEl) return;
    var logs = Store.getAuditLogs();
    var q = ui.auditSearch.trim().toLowerCase();
    var filtered = logs.filter(function (l) {
      if (ui.auditAction !== 'ALL' && l.action !== ui.auditAction) return false;
      if (q) {
        var hay = [l.actorName, l.action, l.targetId, l.summary].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (!filtered.length) {
      auditListEl.innerHTML = '<div class="empty-state">' + (isEn() ? 'No audit entries match filter' : 'ไม่พบบันทึกประวัติที่ตรงกับตัวกรอง') + '</div>';
      return;
    }

    auditListEl.innerHTML = filtered.map(function (l) {
      var m = ACTION_META[l.action] || { icon: '•', bg: '#e0f2fe', color: '#0369a1' };
      var isQaTarget = String(l.targetId).indexOf('QA-') === 0 && Store.getRecordById(l.targetId);
      var targetTag = isQaTarget
        ? '<button type="button" class="btn btn-ghost btn-sm mono" style="padding:2px 7px;" data-open-drawer="' + escHtml(l.targetId) + '">' + escHtml(l.targetId) + '</button>'
        : '<span class="mono" style="color:#627d98;">' + escHtml(l.targetId) + '</span>';

      return (
        '<div class="audit-item">' +
          '<div class="audit-icon" style="background:' + m.bg + ';color:' + m.color + ';">' + m.icon + '</div>' +
          '<div class="audit-body">' +
            '<div class="audit-top">' +
              '<strong>' + escHtml(l.actorName) + '</strong>' +
              roleBadge(l.actorRole) +
              '<span class="badge" style="background:#f1f5f9;color:#334155;">' + escHtml(l.action) + '</span>' +
              targetTag +
            '</div>' +
            '<div class="audit-detail">' + escHtml(l.summary) + '</div>' +
          '</div>' +
          '<div class="audit-time">' + formatDateTime(l.timestamp) + '</div>' +
        '</div>'
      );
    }).join('');
  }

  /* ---------- View: Safety Recovery Trash (Admin) ---------- */
  function renderTrashView() {
    var tbody = $('trash-tbody');
    if (!tbody || typeof Store.getTrash !== 'function') return;
    var items = Store.getTrash();
    var q = ui.trashSearch.trim().toLowerCase();
    var filtered = items.filter(function (it) {
      if (ui.trashTypeFilter !== 'ALL' && it.trashType !== ui.trashTypeFilter) return false;
      if (q) {
        var hay = [it.id, it.parentId, it.customer, it.title, it.summary, it.deletedBy, it.deletedByRole].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state">' + escHtml(t('trashEmpty')) + '</div></td></tr>';
      return;
    }

    var typeLabelMap = {
      record: '🛠 Drill / Tool Trial',
      meeting: '📝 Meeting Note',
      followup: '📅 Follow-up Date',
      visit: '🗓 Visit'
    };

    tbody.innerHTML = filtered.map(function (it) {
      var typeLbl = typeLabelMap[it.trashType] || it.trashType;
      return (
        '<tr>' +
          '<td><span class="badge status-pending">' + escHtml(typeLbl) + '</span></td>' +
          '<td class="product-cell">' +
            '<strong><span class="mono">' + escHtml(it.id) + '</span> · ' + escHtml(it.customer) + '</strong>' +
            '<span>' + escHtml(it.title || '-') + '</span>' +
            (it.summary ? '<div style="font-size:11.5px;color:#525252;margin-top:2px;">' + escHtml(it.summary) + '</div>' : '') +
          '</td>' +
          '<td><div><b>' + escHtml(it.deletedBy) + '</b></div><div>' + roleBadge(it.deletedByRole) + '</div></td>' +
          '<td class="mono" style="font-size:12px;">' + escHtml(formatDateTime(it.deletedAt)) + '</td>' +
          '<td>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-primary btn-sm" data-restore-trash="' + escHtml(it.trashType) + '" data-trash-id="' + escHtml(it.id) + '" data-trash-parent="' + escHtml(it.parentId || '') + '">' + escHtml(t('btnRestore')) + '</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" style="color:#525252;" data-purge-trash="' + escHtml(it.trashType) + '" data-trash-id="' + escHtml(it.id) + '" data-trash-parent="' + escHtml(it.parentId || '') + '">' + escHtml(t('btnPurge')) + '</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  /* ---------- View: User Management (Admin) ---------- */
  function renderUsersView() {
    var tbody = $('users-tbody');
    if (!tbody) return;
    var currentUser = Store.getCurrentUser();
    var users = Store.getUsers();
    var roles = ['Viewer', 'User', 'Admin'];

    tbody.innerHTML = users.map(function (u) {
      var isSelf = currentUser && currentUser.id === u.id;
      var statusBadgeHtml = u.active
        ? '<span class="badge status-pass">' + (isEn() ? 'Active' : 'ใช้งานอยู่') + '</span>'
        : '<span class="badge status-fail">' + (isEn() ? 'Disabled' : 'ระงับใช้งาน') + '</span>';

      var editUserBtn = '<button type="button" class="btn btn-secondary btn-sm" data-edit-user="' + escHtml(u.id) + '">✏️ ' + (isEn() ? 'Edit' : 'แก้ไข') + '</button>';
      var pwdBtn = '<button type="button" class="btn btn-secondary btn-sm" data-reset-password="' + escHtml(u.id) + '" data-reset-uname="' + escHtml(u.username) + '">🔑 ' + (isEn() ? 'Password' : 'เปลี่ยนรหัส') + '</button>';
      var delUserBtn = '<button type="button" class="btn btn-ghost btn-sm" style="color:#be123c;" data-delete-user="' + escHtml(u.id) + '" data-del-uname="' + escHtml(u.username) + '">🗑 ' + escHtml(t('deleteBtn')) + '</button>';
      var normalizedRole = u.role === 'Staff' ? 'User' : u.role;

      var roleSelect = isSelf
        ? '<span style="font-size:12px;color:#627d98;margin-right:6px;">' + (isEn() ? 'Current Admin' : 'บัญชีปัจจุบัน') + '</span> ' + editUserBtn + ' ' + pwdBtn
        : '<select class="quick-status-select" data-user-role-select="' + escHtml(u.id) + '">' +
            roles.map(function (rl) {
              return '<option value="' + rl + '"' + (normalizedRole === rl ? ' selected' : '') + '>' + rl + '</option>';
            }).join('') +
          '</select> ' +
          editUserBtn + ' ' +
          '<button type="button" class="btn btn-ghost btn-sm" data-toggle-active="' + escHtml(u.id) + '" data-next-active="' + (!u.active) + '">' + (u.active ? (isEn() ? 'Disable' : 'ระงับ') : (isEn() ? 'Enable' : 'เปิดใช้')) + '</button> ' +
          pwdBtn + ' ' + delUserBtn;

      return (
        '<tr>' +
          '<td class="mono">' + escHtml(u.id) + '</td>' +
          '<td><strong>' + escHtml(u.name) + '</strong></td>' +
          '<td class="mono">' + escHtml(u.username) + '</td>' +
          '<td>' + escHtml(u.department) + '</td>' +
          '<td>' + roleBadge(u.role) + '</td>' +
          '<td>' + statusBadgeHtml + '</td>' +
          '<td>' + formatDateTime(u.lastLogin) + '</td>' +
          '<td>' + roleSelect + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  /* ---------- Cost & Time Down HTML Builder + Save Cost Explanation ---------- */
  function buildSaveCostExplanation(rec, ct) {
    if (!ct || !ct.hasPriceData) return '';
    var custPrice = Number(rec.customerToolPrice || 0);
    var ourPrice = Number(rec.ourToolPrice || 0);
    var custLife = Number(rec.customerToolLife || 0);
    var ourLife = Number(rec.achievedToolLife || 0);
    var unit = rec.toolLifeUnit || 'holes';
    var priceDiff = ourPrice - custPrice;
    var volLabel = '';

    if (ct.monthlyVolume > 0) {
      if (ct.monthlyVolumeMode === 'new_tools') {
        volLabel = isJa()
          ? (formatNum(ct.monthlyVolume) + '本/月 · ' + formatNum(ct.effectiveMonthlyUnits) + ' ' + unit)
          : (isEn()
            ? (formatNum(ct.monthlyVolume) + ' pcs/mo · ' + formatNum(ct.effectiveMonthlyUnits) + ' ' + unit)
            : (formatNum(ct.monthlyVolume) + ' ชิ้น/เดือน · ' + formatNum(ct.effectiveMonthlyUnits) + ' ' + unit));
      } else if (ct.monthlyVolumeMode === 'old_tools') {
        volLabel = isJa()
          ? ('従来' + formatNum(ct.monthlyVolume) + '本/月相当 · ' + formatNum(ct.effectiveMonthlyUnits) + ' ' + unit)
          : (isEn()
            ? ('baseline ' + formatNum(ct.monthlyVolume) + ' pcs/mo · ' + formatNum(ct.effectiveMonthlyUnits) + ' ' + unit)
            : ('จากเดิม ' + formatNum(ct.monthlyVolume) + ' ชิ้น/เดือน · ' + formatNum(ct.effectiveMonthlyUnits) + ' ' + unit));
      } else {
        volLabel = isJa()
          ? (formatNum(ct.effectiveMonthlyUnits) + ' ' + unit + '/月 (約' + ct.effectiveToolPcsPerMonth + '本)')
          : (isEn()
            ? (formatNum(ct.effectiveMonthlyUnits) + ' ' + unit + '/mo (~' + ct.effectiveToolPcsPerMonth + ' pcs)')
            : (formatNum(ct.effectiveMonthlyUnits) + ' ' + unit + '/เดือน (~' + ct.effectiveToolPcsPerMonth + ' ชิ้น)'));
      }
    }

    var warn = ct.costDownPct < 0;
    var text = '';
    if (isJa()) {
      if (!warn) {
        var reasonJa = priceDiff > 0
          ? ('単価は+' + formatNum(priceDiff) + 'バーツ高いものの、工具寿命が' + (ct.lifeDiffPct >= 0 ? '+' : '') + ct.lifeDiffPct + '%延びたため（' + formatNum(custLife) + ' → ' + formatNum(ourLife) + ' ' + unit + '）、')
          : ('工具単価の低減と寿命向上（' + formatNum(custLife) + ' → ' + formatNum(ourLife) + ' ' + unit + '）により、');
        text = '💡 <b>Save Cost 根拠:</b> ' + reasonJa +
          '1' + unit + 'あたりの加工コストが ฿' + ct.custCostPerUnit.toFixed(2) + ' → <b>฿' + ct.ourCostPerUnit.toFixed(2) + '</b>（<b>-' + ct.costDownPct + '%</b>）に低減。' +
          '1本あたり <b>฿' + formatNum(ct.moneySavedPerLife) + '</b> 削減' +
          (ct.monthlyVolume > 0 ? '、月間 <b>฿' + formatNum(ct.moneySavedPerMonth) + '</b> 削減（' + volLabel + '）' : '。');
      } else {
        text = '⚠ <b>コスト試算:</b> 加工単価が ฿' + ct.custCostPerUnit.toFixed(2) + ' → ฿' + ct.ourCostPerUnit.toFixed(2) + '/' + unit + '（+' + Math.abs(ct.costDownPct) + '%）となります。条件最適化または単価見直しをご検討ください。';
      }
    } else if (isEn()) {
      if (!warn) {
        var reasonEn = priceDiff > 0
          ? ('Although tool price is +฿' + formatNum(priceDiff) + '/pc higher, tool life increased by +' + ct.lifeDiffPct + '% (' + formatNum(custLife) + ' → ' + formatNum(ourLife) + ' ' + unit + '), reducing ')
          : ('Lower tool price and longer tool life (' + formatNum(custLife) + ' → ' + formatNum(ourLife) + ' ' + unit + ') reduce ');
        text = '💡 <b>Save Cost Summary:</b> ' + reasonEn +
          'cost per ' + unit + ' from ฿' + ct.custCostPerUnit.toFixed(2) + ' to <b>฿' + ct.ourCostPerUnit.toFixed(2) + ' (-' + ct.costDownPct + '%)</b>. ' +
          'Saves <b>฿' + formatNum(ct.moneySavedPerLife) + ' per pc</b>' +
          (ct.monthlyVolume > 0 ? ' and <b>฿' + formatNum(ct.moneySavedPerMonth) + '/month</b> (' + volLabel + ').' : '.');
      } else {
        text = '⚠ <b>Cost Impact:</b> Cost per ' + unit + ' increases from ฿' + ct.custCostPerUnit.toFixed(2) + ' to ฿' + ct.ourCostPerUnit.toFixed(2) + ' (+' + Math.abs(ct.costDownPct) + '%). Review cutting parameters or pricing.';
      }
    } else {
      if (!warn) {
        var reasonTh = priceDiff > 0
          ? ('แม้ว่าราคาทูลสูงกว่าเดิม (+฿' + formatNum(priceDiff) + '/ชิ้น) แต่อายุการใช้งานเพิ่มขึ้น +' + ct.lifeDiffPct + '% (' + formatNum(custLife) + ' → ' + formatNum(ourLife) + ' ' + unit + ') ทำให้')
          : ('ราคาทูลคุ้มค่าขึ้นและ Tool Life ยาวขึ้น (' + formatNum(custLife) + ' → ' + formatNum(ourLife) + ' ' + unit + ') ทำให้');
        text = '💡 <b>สรุปการ Save Cost (สำหรับบันทึกลูกค้า):</b> ' + reasonTh +
          'ต้นทุนต่อ ' + escHtml(unit) + ' ลดลงจาก ฿' + ct.custCostPerUnit.toFixed(2) + ' เหลือ <b>฿' + ct.ourCostPerUnit.toFixed(2) + ' (Save Cost -' + ct.costDownPct + '%)</b> ' +
          'ประหยัดได้ <b>฿' + formatNum(ct.moneySavedPerLife) + ' / ชิ้นทูล (1 Tool Life)</b>' +
          (ct.monthlyVolume > 0 ? ' และประหยัดรวม <b>฿' + formatNum(ct.moneySavedPerMonth) + ' / เดือน</b> (คำนวณจาก ' + escHtml(volLabel) + ')' : '');
      } else {
        text = '⚠ <b>สรุปต้นทุน:</b> ต้นทุนต่อ ' + escHtml(unit) + ' เพิ่มขึ้นจาก ฿' + ct.custCostPerUnit.toFixed(2) + ' เป็น ฿' + ct.ourCostPerUnit.toFixed(2) + ' (+' + Math.abs(ct.costDownPct) + '%) แนะนำปรับ Cutting Condition หรือราคา';
      }
    }
    return '<div class="save-cost-explain' + (warn ? ' is-warn' : '') + '">' + text + '</div>';
  }

  function buildCostSummaryHtml(rec) {
    var ct = Store.getCostTimeAssessment(rec);
    var en = isEn();
    var ja = isJa();
    var lines = [];

    if (ct.hasPriceData) {
      var saveCls = ct.costDownPct >= 0 ? 'cost-save' : 'cost-warn';
      var sign = ct.costDownPct >= 0 ? '-' : '+';
      var unit = rec.toolLifeUnit || 'holes';
      var monthlyDetail = '';
      if (ct.monthlyVolume > 0) {
        if (ct.monthlyVolumeMode === 'new_tools') {
          monthlyDetail = ' (' + formatNum(ct.monthlyVolume) + ' pcs/mo · ' + formatNum(ct.effectiveMonthlyUnits) + ' ' + escHtml(unit) + ')';
        } else if (ct.monthlyVolumeMode === 'old_tools') {
          monthlyDetail = ' (' + (ja ? '従来' : (en ? 'old ' : 'เดิม ')) + formatNum(ct.monthlyVolume) + ' pcs/mo · ' + formatNum(ct.effectiveMonthlyUnits) + ' ' + escHtml(unit) + ')';
        } else {
          monthlyDetail = ' (' + formatNum(ct.effectiveMonthlyUnits) + ' ' + escHtml(unit) + '/mo)';
        }
      }

      lines.push(
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">' +
          '<span>' + escHtml(t('costPerUnitLabel')) + ': <b>฿' + ct.custCostPerUnit.toFixed(2) + ' → ฿' + ct.ourCostPerUnit.toFixed(2) + '</b> / ' + escHtml(unit) + '</span>' +
          '<span class="cost-pill ' + saveCls + '">Cost Down ' + sign + Math.abs(ct.costDownPct) + '%</span>' +
        '</div>' +
        '<div style="font-size:12.5px;color:#334e68;margin-bottom:4px;">' +
          escHtml(t('moneySavedLabel')) + ': ' +
          '<b>฿' + formatNum(ct.moneySavedPerLife) + '</b> ' + (ja ? '/ 本 (1寿命)' : (en ? 'per pc (1 tool life)' : '/ ชิ้นทูล (1 Tool Life)')) +
          (ct.monthlyVolume > 0
            ? ' · <b style="color:' + (ct.moneySavedPerMonth >= 0 ? '#047857' : '#be123c') + ';">฿' + formatNum(ct.moneySavedPerMonth) + (ja ? '/月' : (en ? '/month' : '/เดือน')) + '</b><span style="color:#525252;font-size:11.5px;">' + monthlyDetail + '</span>'
            : '') +
        '</div>' +
        buildSaveCostExplanation(rec, ct)
      );
    } else {
      lines.push('<div style="font-size:12.5px;color:#525252;">' + (ja ? '従来単価・当社単価・工具寿命を入力するとコスト削減額を自動計算します。' : (en ? 'Enter Customer Price & Our Price + Tool Life to calculate Cost Down.' : 'กรอกราคา Tool เดิมลูกค้าและราคาของเราพร้อม Tool Life เพื่อคำนวณ Cost Down')) + '</div>');
    }

    if (ct.hasTimeData) {
      var tSign = ct.timeDownPct >= 0 ? '-' : '+';
      lines.push(
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
          '<span>Cycle Time: <b>' + rec.customerCycleTimeSec + 's → ' + rec.ourCycleTimeSec + 's</b></span>' +
          '<span class="cost-pill time-save">Time Down ' + tSign + Math.abs(ct.timeDownPct) + '%</span>' +
        '</div>' +
        '<div style="font-size:12.5px;color:#262626;margin-top:4px;">' +
          escHtml(t('timeSavedLabel')) + ': ' +
          '<b>' + ct.timeSavedPerUnitSec + 's</b>/unit · ' +
          '<b>' + ct.timeSavedPerLifeMin + ' ' + (ja ? '分' : (en ? 'min' : 'นาที')) + '</b> ' + (ja ? '/本' : (en ? 'per pc' : '/ชิ้นทูล')) +
          (ct.monthlyVolume > 0 ? ' · <b style="color:#0369a1;">' + formatNum(ct.timeSavedPerMonthMin) + (ja ? ' 分/月' : (en ? ' min/mo' : ' นาที/เดือน')) + '</b>' : '') +
        '</div>'
      );
    }

    return lines.join('');
  }

  /* ---------- Modals & Drawer ---------- */
  function updateModalToolLifeAndCostPreview() {
    var fakeRec = {
      customerToolLife: $('rec-cust-toollife').value,
      achievedToolLife: $('rec-ach-toollife').value,
      toolLifeUnit: $('rec-tl-unit').value,
      customerToolPrice: $('rec-cust-price').value,
      ourToolPrice: $('rec-our-price').value,
      customerCycleTimeSec: $('rec-cust-cycle').value,
      ourCycleTimeSec: $('rec-our-cycle').value,
      monthlyVolume: $('rec-monthly-vol').value,
      monthlyVolumeMode: $('rec-monthly-vol-mode') ? $('rec-monthly-vol-mode').value : 'new_tools',
      status: $('rec-status').value
    };
    var tl = Store.getToolLifeAssessment(fakeRec);
    var box = $('rec-tl-preview-badge');
    var diffStr = '';
    if (Number(fakeRec.customerToolLife || 0) > 0) {
      var sign = tl.diff >= 0 ? '+' : '';
      diffStr = ' (' + sign + tl.diff + ' ' + tl.unit + ')';
    }
    box.innerHTML = toolLifeBadge(fakeRec) + '<span style="margin-left:6px;color:#334e68;font-weight:500;">' + escHtml(diffStr) + '</span>';
    $('rec-cost-preview').innerHTML = buildCostSummaryHtml(fakeRec);
  }

  function renderModalPhotosPreview() {
    var wrap = $('rec-photos-preview');
    if (!ui.modalImages.length) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML = ui.modalImages.map(function (img, idx) {
      return (
        '<div class="photo-card">' +
          '<img class="photo-thumb" src="' + escHtml(img.dataUrl) + '" alt="' + escHtml(img.name) + '" data-lightbox-src="' + escHtml(img.dataUrl) + '" data-lightbox-cap="' + escHtml(img.caption || img.name) + '" />' +
          '<button type="button" class="photo-remove-btn" data-remove-modal-photo="' + idx + '" title="Remove">✕</button>' +
          '<div class="photo-caption">' + escHtml(img.caption || img.name) + '</div>' +
        '</div>'
      );
    }).join('');
  }

  function openRecordModal(recordId) {
    if (!canEditCurrentUser()) {
      showToast(isEn() ? 'View-only account cannot edit records' : 'บัญชีผู้ใช้งานทั่วไปไม่สามารถแก้ไขข้อมูลได้', 'error');
      return;
    }
    var modal = $('record-modal');
    var form = $('record-form');
    form.reset();

    if (recordId) {
      var rec = Store.getRecordById(recordId);
      if (!rec) return;
      $('record-modal-title').textContent = t('modalEditTitle') + ' ' + rec.id;
      if ($('rec-linked-meeting-id')) $('rec-linked-meeting-id').value = rec.linkedMeetingId || '';
      $('rec-id').value = rec.id;
      $('rec-customer').value = rec.customer || '';
      $('rec-date').value = rec.testedAt || '';
      $('rec-product').value = rec.productName || '';
      $('rec-sku').value = rec.sku || '';
      $('rec-category').value = rec.category;
      $('rec-test-type').value = rec.testType;
      $('rec-material').value = rec.workpieceMaterial || '';
      $('rec-tester').value = rec.tester || '';
      $('rec-cutting-condition').value = rec.cuttingCondition || '';
      $('rec-cust-toollife').value = rec.customerToolLife || 0;
      $('rec-ach-toollife').value = rec.achievedToolLife || 0;
      $('rec-tl-unit').value = rec.toolLifeUnit || 'holes';
      $('rec-cust-price').value = rec.customerToolPrice || '';
      $('rec-our-price').value = rec.ourToolPrice || '';
      $('rec-cust-cycle').value = rec.customerCycleTimeSec || '';
      $('rec-our-cycle').value = rec.ourCycleTimeSec || '';
      $('rec-monthly-vol').value = rec.monthlyVolume || '';
      if ($('rec-monthly-vol-mode')) {
        $('rec-monthly-vol-mode').value = rec.monthlyVolumeMode || ((Number(rec.monthlyVolume || 0) > 0 && Number(rec.monthlyVolume || 0) <= 50) ? 'new_tools' : 'work_units');
      }
      $('rec-status').value = rec.status;
      $('rec-priority').value = rec.priority;
      $('rec-score').value = rec.score;
      $('rec-defect').value = rec.defectReason || '';
      $('rec-checklist-text').value = (rec.checklist || []).map(function (c) { return c.label; }).join('\n');
      $('rec-initial-note-group').classList.add('hidden');
      ui.modalImages = (rec.images || []).slice();
      if ($('rec-delete-btn')) $('rec-delete-btn').classList.remove('hidden');
    } else {
      var user = Store.getCurrentUser();
      $('record-modal-title').textContent = t('modalNewTitle');
      $('rec-id').value = '';
      if ($('rec-linked-meeting-id')) $('rec-linked-meeting-id').value = '';
      $('rec-date').value = new Date().toISOString().slice(0, 10);
      $('rec-tester').value = user ? user.name : '';
      $('rec-status').value = 'In Progress';
      $('rec-priority').value = 'Medium';
      $('rec-score').value = 80;
      $('rec-tl-unit').value = 'holes';
      if ($('rec-monthly-vol-mode')) $('rec-monthly-vol-mode').value = 'new_tools';
      $('rec-checklist-text').value = 'ตรวจสอบขนาดรูเจาะและผิวงานตามสเปกลูกค้า\nวัดค่าการสึกหรอ Flank Wear (VB < 0.30 mm)\nตรวจสอบการคายเศษและการสะท้าน (Chatter)';
      $('rec-initial-note-group').classList.remove('hidden');
      ui.modalImages = [];
      if ($('rec-delete-btn')) $('rec-delete-btn').classList.add('hidden');
    }

    updateModalToolLifeAndCostPreview();
    renderModalPhotosPreview();
    modal.classList.remove('hidden');
  }

  function openCostModal(recordId) {
    if (!canEditCurrentUser()) {
      showToast(isEn() ? 'View-only account cannot edit pricing' : 'บัญชีผู้ใช้งานทั่วไปไม่สามารถแก้ไขข้อมูลราคาได้', 'error');
      return;
    }
    var rec = Store.getRecordById(recordId);
    if (!rec) return;
    $('cost-rec-id').value = rec.id;
    $('cost-rec-summary').textContent = rec.id + ' · ' + rec.customer + ' (' + rec.productName + ' · ' + formatNum(rec.achievedToolLife) + '/' + formatNum(rec.customerToolLife) + ' ' + (rec.toolLifeUnit || 'holes') + ')';
    $('cost-cust-price').value = rec.customerToolPrice || '';
    $('cost-our-price').value = rec.ourToolPrice || '';
    $('cost-cust-cycle').value = rec.customerCycleTimeSec || '';
    $('cost-our-cycle').value = rec.ourCycleTimeSec || '';
    $('cost-monthly-vol').value = rec.monthlyVolume || '';
    if ($('cost-monthly-vol-mode')) {
      $('cost-monthly-vol-mode').value = rec.monthlyVolumeMode || ((Number(rec.monthlyVolume || 0) > 0 && Number(rec.monthlyVolume || 0) <= 50) ? 'new_tools' : 'work_units');
    }
    updateCostModalLiveResult(rec);
    $('cost-modal').classList.remove('hidden');
  }

  function updateCostModalLiveResult(baseRec) {
    var rec = baseRec || Store.getRecordById($('cost-rec-id').value);
    if (!rec) return;
    var previewRec = {
      customerToolLife: rec.customerToolLife,
      achievedToolLife: rec.achievedToolLife,
      toolLifeUnit: rec.toolLifeUnit,
      customerToolPrice: $('cost-cust-price').value,
      ourToolPrice: $('cost-our-price').value,
      customerCycleTimeSec: $('cost-cust-cycle').value,
      ourCycleTimeSec: $('cost-our-cycle').value,
      monthlyVolume: $('cost-monthly-vol').value,
      monthlyVolumeMode: $('cost-monthly-vol-mode') ? $('cost-monthly-vol-mode').value : 'new_tools'
    };
    $('cost-live-result').innerHTML = buildCostSummaryHtml(previewRec);
  }

  function openUserModal(userId) {
    if (!$('user-form') || !$('user-modal')) return;
    $('user-form').reset();
    var currentUser = Store.getCurrentUser();
    var target = null;
    if (userId) {
      var list = Store.getUsers();
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === userId) {
          target = list[i];
          break;
        }
      }
    }
    if (target) {
      if ($('usr-edit-id')) $('usr-edit-id').value = target.id;
      if ($('user-modal-title')) $('user-modal-title').textContent = (isEn() ? 'Edit User: ' : 'แก้ไขข้อมูลผู้ใช้งาน: ') + target.username;
      if ($('user-submit-btn')) $('user-submit-btn').textContent = isEn() ? 'Save Changes' : 'บันทึกการแก้ไข';
      $('usr-name').value = target.name || '';
      $('usr-username').value = target.username || '';
      $('usr-role').value = target.role === 'Staff' ? 'User' : target.role;
      $('usr-role').disabled = Boolean(currentUser && currentUser.id === target.id);
      $('usr-dept').value = target.department || '';
      $('usr-pass').value = '';
      $('usr-pass').required = false;
      $('usr-pass').placeholder = isEn() ? 'Leave blank to keep unchanged' : 'เว้นว่างไว้หากไม่เปลี่ยนรหัสผ่าน';
      if ($('usr-pass-label')) $('usr-pass-label').textContent = isEn() ? 'New Password (optional, min 4 chars)' : 'รหัสผ่านใหม่ (ไม่บังคับ, อย่างน้อย 4 ตัว)';
    } else {
      if ($('usr-edit-id')) $('usr-edit-id').value = '';
      if ($('user-modal-title')) $('user-modal-title').textContent = t('newUser');
      if ($('user-submit-btn')) $('user-submit-btn').textContent = isEn() ? 'Create Account' : 'สร้างบัญชี';
      $('usr-role').disabled = false;
      $('usr-pass').required = true;
      $('usr-pass').placeholder = '';
      if ($('usr-pass-label')) $('usr-pass-label').textContent = isEn() ? 'Initial Password (min 4 chars) *' : 'รหัสผ่านเริ่มต้น (อย่างน้อย 4 ตัว) *';
    }
    $('user-modal').classList.remove('hidden');
  }

  function closeModal(id) {
    var el = $(id);
    if (el) el.classList.add('hidden');
  }

  function openDrawer(recordId) {
    var rec = Store.getRecordById(recordId);
    if (!rec) return;
    ui.drawerVisitId = null;
    ui.drawerRecordId = recordId;
    renderDrawerContent(recordId);
    $('detail-drawer').classList.remove('hidden');
  }

  function closeDrawer() {
    ui.drawerRecordId = null;
    ui.drawerVisitId = null;
    $('detail-drawer').classList.add('hidden');
  }

  function renderDrawerContent(recordId) {
    var rec = Store.getRecordById(recordId);
    if (!rec) {
      closeDrawer();
      return;
    }

    var canEdit = canEditCurrentUser();
    var en = isEn();
    var tl = Store.getToolLifeAssessment(rec);
    var sign = tl.diff >= 0 ? '+' : '';
    var diffLabel = Number(rec.customerToolLife || 0) > 0
      ? sign + formatNum(tl.diff) + ' ' + tl.unit
      : '-';

    $('drawer-title').textContent = rec.productName;
    $('drawer-subtitle').textContent = rec.id + ' · ' + rec.customer + ' · ' + rec.sku;

    var photos = rec.images || [];
    var photosHtml = photos.length
      ? '<div class="photo-grid">' + photos.map(function (img) {
          var removeBtn = canEdit
            ? '<button type="button" class="photo-remove-btn" data-drawer-del-photo="' + escHtml(img.id) + '" title="Delete">✕</button>'
            : '';
          return (
            '<div class="photo-card">' +
              '<img class="photo-thumb" src="' + escHtml(img.dataUrl) + '" alt="' + escHtml(img.name) + '" data-lightbox-src="' + escHtml(img.dataUrl) + '" data-lightbox-cap="' + escHtml(img.caption || img.name) + '" />' +
              removeBtn +
              '<div class="photo-caption">' + escHtml(img.caption || img.name) + '</div>' +
            '</div>'
          );
        }).join('') + '</div>'
      : '<div style="color:#627d98;font-size:13px;">' + (en ? 'No inspection photos attached yet' : 'ยังไม่มีรูปภาพประกอบ') + '</div>';

    var checklistHtml = (rec.checklist && rec.checklist.length)
      ? rec.checklist.map(function (c) {
          return (
            '<div class="checklist-item">' +
              '<label>' +
                '<input type="checkbox" data-toggle-check="' + escHtml(c.id) + '"' + (c.done ? ' checked' : '') + (canEdit ? '' : ' disabled') + ' />' +
                '<span style="' + (c.done ? 'text-decoration:line-through;color:#627d98;' : '') + '">' + escHtml(c.label) + '</span>' +
              '</label>' +
              '<span style="font-size:11.5px;font-weight:600;color:' + (c.done ? '#111111' : '#737373') + ';">' + (c.done ? (en ? 'Pass' : 'ผ่าน') : (en ? 'Pending' : 'รอตรวจ')) + '</span>' +
            '</div>'
          );
        }).join('')
      : '<div style="color:#627d98;font-size:13px;">-</div>';

    var notesHtml = (rec.notes && rec.notes.length)
      ? rec.notes.slice().reverse().map(function (n) {
          return (
            '<div class="note-card">' +
              '<div class="note-meta">' +
                '<div><strong>' + escHtml(n.author) + '</strong> ' + roleBadge(n.role) + '</div>' +
                '<span style="color:#627d98;">' + formatDateTime(n.createdAt) + '</span>' +
              '</div>' +
              '<div class="note-text">' + escHtml(n.text) + '</div>' +
            '</div>'
          );
        }).join('')
      : '<div style="color:#627d98;font-size:13px;margin-bottom:10px;">' + (en ? 'No team notes yet' : 'ยังไม่มีหมายเหตุทีมงาน') + '</div>';

    var itemLogs = Store.getAuditLogs(rec.id).slice(0, 6);
    var logsHtml = itemLogs.length
      ? itemLogs.map(function (l) {
          return '<div style="font-size:12px;padding:6px 0;border-bottom:1px solid #dbeafe;">' +
            '<div><b>' + escHtml(l.actorName) + '</b> · <span style="color:#627d98;">' + formatDateTime(l.timestamp) + '</span></div>' +
            '<div style="color:#334e68;">' + escHtml(l.summary) + '</div>' +
          '</div>';
        }).join('')
      : '<div style="color:#627d98;font-size:12.5px;">-</div>';

    var statuses = ['Pending', 'In Progress', 'Pass', 'Fail', 'Re-test'];
    var headerControls =
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-soft btn-sm" data-open-report="' + escHtml(rec.id) + '">🖨 ' + (en ? 'Print Report' : 'พิมพ์เอกสารให้ลูกค้า') + '</button>' +
        (canEdit
          ? '<select id="drawer-status-select" class="quick-status-select">' +
              statuses.map(function (st) {
                return '<option value="' + escHtml(st) + '"' + (rec.status === st ? ' selected' : '') + '>' + escHtml(st) + '</option>';
              }).join('') +
            '</select>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="drawer-edit-btn">' + escHtml(t('editBtn')) + '</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" style="color:#404040;" data-delete-record="' + escHtml(rec.id) + '">🗑 ' + escHtml(t('deleteBtn')) + '</button>'
          : '') +
      '</div>';

    var costActionBtn = canEdit
      ? '<button type="button" class="btn btn-soft btn-sm" data-open-cost="' + escHtml(rec.id) + '">💰 ' + escHtml(t('calcCostBtn')) + '</button>'
      : '';

    var addPhotoBtn = canEdit
      ? '<label class="btn btn-secondary btn-sm" style="cursor:pointer;">' + escHtml(t('addPhotoBtn')) + '<input id="drawer-add-photo-input" type="file" accept="image/*" multiple class="hidden" /></label>'
      : '';

    var noteFormHtml = canEdit
      ? '<form id="drawer-note-form" style="display:flex;gap:8px;">' +
          '<input id="drawer-note-input" class="form-control" type="text" placeholder="' + escHtml(t('notePh')) + '" required />' +
          '<button type="submit" class="btn btn-primary btn-sm">' + escHtml(t('sendBtn')) + '</button>' +
        '</form>'
      : '';

    $('drawer-content').innerHTML =
      '<div class="drawer-section">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap;">' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
            statusBadge(rec.status) + toolLifeBadge(rec) + priorityBadge(rec.priority) +
          '</div>' +
          headerControls +
        '</div>' +
        '<div class="spec-grid">' +
          '<div class="spec-item"><span>' + escHtml(t('customerLabel')) + '</span><strong>' + escHtml(rec.customer) + '</strong></div>' +
          '<div class="spec-item"><span>' + escHtml(t('testDateLabel')) + '</span><strong>' + escHtml(rec.testedAt) + '</strong></div>' +
          '<div class="spec-item"><span>' + escHtml(t('toolTypeLabel')) + '</span><strong>' + escHtml(rec.category) + ' · ' + escHtml(rec.testType) + '</strong></div>' +
          '<div class="spec-item"><span>' + escHtml(t('materialLabel')) + '</span><strong>' + escHtml(rec.workpieceMaterial || '-') + '</strong></div>' +
          '<div class="spec-item"><span>' + escHtml(t('custTlLabel')) + '</span><strong>' + formatNum(rec.customerToolLife) + ' ' + escHtml(tl.unit) + '</strong></div>' +
          '<div class="spec-item"><span>' + escHtml(t('achTlLabel')) + '</span><strong>' + formatNum(rec.achievedToolLife) + ' ' + escHtml(tl.unit) + ' (' + escHtml(diffLabel) + ')</strong></div>' +
          '<div class="spec-item"><span>' + escHtml(t('testerLabel')) + '</span><strong>' + escHtml(rec.tester) + '</strong></div>' +
          '<div class="spec-item"><span>' + escHtml(t('scoreLabel')) + '</span><strong>' + rec.score + ' / 100</strong></div>' +
        '</div>' +
        '<div style="margin-top:12px;">' +
          '<div style="font-size:11.5px;color:#627d98;margin-bottom:4px;">' + escHtml(t('conditionLabel')) + '</div>' +
          '<div class="condition-pill" style="max-width:100%;display:block;">' + escHtml(rec.cuttingCondition || '-') + '</div>' +
        '</div>' +
        (rec.defectReason
          ? '<div class="form-error" style="margin-top:12px;margin-bottom:0;"><b>' + escHtml(t('wearLabel')) + ':</b> ' + escHtml(rec.defectReason) + '</div>'
          : '') +
      '</div>' +
      '<div class="drawer-section">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">' +
          '<h4 style="margin:0;">' + escHtml(t('costSectionTitle')) + '</h4>' +
          costActionBtn +
        '</div>' +
        '<div class="cost-box">' +
          (rec.customerToolPrice || rec.ourToolPrice
            ? '<div style="font-size:12px;color:#334e68;margin-bottom:6px;">' +
                escHtml(t('custPriceLabel')) + ': <b>฿' + formatNum(rec.customerToolPrice) + '</b> · ' +
                escHtml(t('ourPriceLabel')) + ': <b>฿' + formatNum(rec.ourToolPrice) + '</b>' +
              '</div>'
            : '') +
          buildCostSummaryHtml(rec) +
        '</div>' +
      '</div>' +
      '<div class="drawer-section">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">' +
          '<h4 style="margin:0;">' + escHtml(t('photosTitle')) + ' (' + photos.length + ')</h4>' +
          addPhotoBtn +
        '</div>' +
        photosHtml +
      '</div>' +
      '<div class="drawer-section">' +
        '<h4>' + escHtml(t('checklistTitle')) + '</h4>' +
        '<div class="checklist-list">' + checklistHtml + '</div>' +
      '</div>' +
      '<div class="drawer-section">' +
        '<h4>' + escHtml(t('notesTitle')) + '</h4>' +
        '<div class="notes-list">' + notesHtml + '</div>' +
        noteFormHtml +
      '</div>' +
      '<div class="drawer-section" style="border-bottom:none;">' +
        '<h4>' + escHtml(t('historyTitle')) + '</h4>' +
        logsHtml +
      '</div>';

    if (canEdit) {
      var stSel = $('drawer-status-select');
      if (stSel) {
        stSel.addEventListener('change', function (e) {
          try {
            Store.updateStatus(rec.id, e.target.value);
            showToast('Updated status → ' + e.target.value, 'success');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }

      var editBtn = $('drawer-edit-btn');
      if (editBtn) {
        editBtn.addEventListener('click', function () {
          openRecordModal(rec.id);
        });
      }

      var addPhotoInp = $('drawer-add-photo-input');
      if (addPhotoInp) {
        addPhotoInp.addEventListener('change', function (e) {
          var files = Array.prototype.slice.call(e.target.files || []);
          files.forEach(function (f) {
            resizeAndReadImage(f, function (imgObj) {
              try {
                Store.addImage(rec.id, imgObj);
                showToast('Added photo: ' + imgObj.name, 'success');
                renderCurrentView();
              } catch (err) {
                showToast(err.message, 'error');
              }
            });
          });
        });
      }

      $('drawer-content').querySelectorAll('[data-drawer-del-photo]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          try {
            Store.removeImage(rec.id, btn.getAttribute('data-drawer-del-photo'));
            showToast('Removed photo', 'info');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      $('drawer-content').querySelectorAll('[data-toggle-check]').forEach(function (chk) {
        chk.addEventListener('change', function () {
          try {
            Store.toggleChecklistItem(rec.id, chk.getAttribute('data-toggle-check'));
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      });

      var noteForm = $('drawer-note-form');
      if (noteForm) {
        noteForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var input = $('drawer-note-input');
          try {
            Store.addNote(rec.id, input.value);
            input.value = '';
            showToast('Note saved', 'success');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    }
  }

  function openReportModal(recordId) {
    var rec = Store.getRecordById(recordId);
    if (!rec) return;
    var sheet = $('print-report-sheet');
    var modal = $('report-modal');
    if (!sheet || !modal) return;

    var en = isEn();
    var tl = Store.getToolLifeAssessment(rec);
    var ct = Store.getCostTimeAssessment(rec);
    var sign = tl.diff >= 0 ? '+' : '';
    var diffText = Number(rec.customerToolLife || 0) > 0
      ? sign + formatNum(tl.diff) + ' ' + tl.unit
      : '-';

    var maxLife = Math.max(Number(rec.customerToolLife || 0), Number(rec.achievedToolLife || 0), 1);
    var baseW = Math.round((Number(rec.customerToolLife || 0) / maxLife) * 100);
    var achW = Math.round((Number(rec.achievedToolLife || 0) / maxLife) * 100);
    var achColor = tl.state === 'achieved' ? '#10b981' : (tl.state === 'not_achieved' ? '#f43f5e' : '#f59e0b');

    var costSectionHtml = '';
    if (ct.hasPriceData || ct.hasTimeData) {
      costSectionHtml =
        '<div class="report-section">' +
          '<div class="report-section-title">' + (en ? 'Cost Down & Time Savings Summary' : 'สรุปผลการลดต้นทุน (Cost Down) และประหยัดเวลา (Time Down)') + '</div>' +
          '<div class="report-highlight-grid">' +
            (ct.hasPriceData
              ? '<div class="report-stat-box">' +
                  '<span>' + (en ? 'Cost per Unit (Old → New)' : 'ต้นทุนต่อหน่วย (เดิม → ใหม่)') + '</span>' +
                  '<strong style="font-size:15px;">฿' + ct.custCostPerUnit.toFixed(2) + ' → ฿' + ct.ourCostPerUnit.toFixed(2) + ' / ' + escHtml(tl.unit) + '</strong>' +
                  '<div style="font-size:12px;color:#525252;margin-top:3px;">' + (en ? 'Tool Price: ฿' : 'ราคาทูล: ฿') + formatNum(rec.customerToolPrice) + ' → ฿' + formatNum(rec.ourToolPrice) + '</div>' +
                '</div>' +
                '<div class="report-stat-box" style="background:' + (ct.costDownPct >= 0 ? '#ecfdf5;border-color:#a7f3d0;' : '#fff1f2;border-color:#fecdd3;') + '">' +
                  '<span>' + (isJa() ? 'コストダウン (%)' : (en ? 'Cost Down (%)' : 'ลดต้นทุนได้ (%)')) + '</span>' +
                  '<strong style="color:' + (ct.costDownPct >= 0 ? '#047857' : '#be123c') + ';">' + (ct.costDownPct >= 0 ? '-' : '+') + Math.abs(ct.costDownPct) + '%</strong>' +
                  '<div style="font-size:12px;color:' + (ct.costDownPct >= 0 ? '#047857' : '#be123c') + ';margin-top:3px;">' +
                    (isJa() ? '削減 ฿' : (en ? 'Save ฿' : 'ประหยัด ฿')) + formatNum(ct.moneySavedPerLife) + '/pc' +
                    (ct.monthlyVolume > 0 ? ' · ฿' + formatNum(ct.moneySavedPerMonth) + (isJa() ? '/月' : (en ? '/mo' : '/เดือน')) : '') +
                  '</div>' +
                '</div>'
              : '') +
            (ct.hasTimeData
              ? '<div class="report-stat-box" style="background:#f0f9ff;border-color:#7dd3fc;">' +
                  '<span>' + (en ? 'Cycle Time Saved (%)' : 'ประหยัดเวลาผลิตได้ (%)') + '</span>' +
                  '<strong style="color:#0369a1;">' + (ct.timeDownPct >= 0 ? '-' : '+') + Math.abs(ct.timeDownPct) + '%</strong>' +
                  '<div style="font-size:12px;color:#0369a1;margin-top:3px;">' +
                    rec.customerCycleTimeSec + 's → ' + rec.ourCycleTimeSec + 's (' +
                    (ct.monthlyVolume > 0 ? formatNum(ct.timeSavedPerMonthMin) + (en ? ' min/mo' : ' นาที/เดือน') : ct.timeSavedPerLifeMin + (en ? ' min/pc' : ' นาที/ชิ้น')) + ')' +
                  '</div>' +
                '</div>'
              : '') +
          '</div>' +
          (ct.hasPriceData ? buildSaveCostExplanation(rec, ct) : '') +
        '</div>';
    }

    var photos = (rec.images || []).slice(0, 4);
    var photosHtml = photos.length
      ? '<div class="report-section">' +
          '<div class="report-section-title">' + (en ? 'Tool & Wear Inspection Photos' : 'ภาพถ่ายผลการทดสอบและสภาพคมตัด') + '</div>' +
          '<div class="report-photo-grid">' +
            photos.map(function (img) {
              return '<div class="report-photo-card"><img src="' + escHtml(img.dataUrl) + '" alt="' + escHtml(img.name) + '" /><div>' + escHtml(img.caption || img.name) + '</div></div>';
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    var notesHtml = (rec.notes && rec.notes.length)
      ? rec.notes.map(function (n) {
          return '<div style="margin-bottom:5px;font-size:12.5px;">• <b>' + escHtml(n.author) + ':</b> ' + escHtml(n.text) + '</div>';
        }).join('')
      : '<div style="font-size:12.5px;color:#627d98;">-</div>';

    var checklistHtml = (rec.checklist && rec.checklist.length)
      ? rec.checklist.map(function (c) {
          return '<div style="font-size:12.5px;margin-bottom:4px;">' + (c.done ? '☑ ' : '☐ ') + escHtml(c.label) + '</div>';
        }).join('')
      : '';

    $('report-modal-title').textContent = (en ? 'Customer Test Report — ' : 'เอกสารสรุปผลทดสอบสำหรับลูกค้า — ') + rec.id;

    sheet.innerHTML =
      '<div class="report-header">' +
        '<div>' +
          '<h2 class="report-company">Active Philosophy (Thailand) Co., Ltd.</h2>' +
          '<div class="report-title">' + (en ? 'Cutting Tool Performance & Cost Down Test Report' : 'รายงานสรุปผลการทดสอบ Cutting Tool & การลดต้นทุน (Cost Down Report)') + '</div>' +
          '<div style="font-size:12px;color:#627d98;margin-top:3px;">Document ID: <b class="mono">' + escHtml(rec.id) + '</b> · ' + (en ? 'Test Date: ' : 'วันที่ทดสอบ: ') + '<b>' + escHtml(rec.testedAt) + '</b></div>' +
        '</div>' +
        '<div style="text-align:right;">' +
          statusBadge(rec.status) +
          '<div style="margin-top:6px;">' + toolLifeBadge(rec) + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="report-section">' +
        '<div class="report-section-title">' + (en ? 'Customer & Tool Specification' : 'ข้อมูลลูกค้าและเครื่องมือตัดที่ทดสอบ') + '</div>' +
        '<div class="report-kv-grid">' +
          '<div class="report-kv-item"><span>' + escHtml(t('customerLabel')) + '</span><strong>' + escHtml(rec.customer) + '</strong></div>' +
          '<div class="report-kv-item"><span>' + escHtml(t('materialLabel')) + '</span><strong>' + escHtml(rec.workpieceMaterial || '-') + '</strong></div>' +
          '<div class="report-kv-item"><span>' + (en ? 'Tool Model / Name' : 'รุ่นสินค้า / Drill') + '</span><strong>' + escHtml(rec.productName) + '</strong></div>' +
          '<div class="report-kv-item"><span>SKU / Lot No.</span><strong class="mono">' + escHtml(rec.sku) + '</strong></div>' +
          '<div class="report-kv-item"><span>' + escHtml(t('toolTypeLabel')) + '</span><strong>' + escHtml(rec.category) + ' · ' + escHtml(rec.testType) + '</strong></div>' +
          '<div class="report-kv-item"><span>' + escHtml(t('testerLabel')) + '</span><strong>' + escHtml(rec.tester) + '</strong></div>' +
        '</div>' +
        '<div style="margin-top:10px;padding:8px 10px;background:#f8fafc;border:1px solid #dbeafe;border-radius:6px;font-size:12.5px;">' +
          '<b>Cutting Condition:</b> ' + escHtml(rec.cuttingCondition || '-') +
        '</div>' +
      '</div>' +

      '<div class="report-section">' +
        '<div class="report-section-title">' + (en ? 'Tool Life Achievement Benchmark' : 'ผลการเปรียบเทียบ Tool Life เทียบเป้าหมายลูกค้า') + '</div>' +
        '<div class="report-highlight-grid">' +
          '<div class="report-stat-box">' +
            '<span>' + (en ? 'Customer Baseline Tool Life' : 'Tool Life เดิมของลูกค้า') + '</span>' +
            '<strong>' + formatNum(rec.customerToolLife) + ' <small style="font-size:13px;">' + escHtml(tl.unit) + '</small></strong>' +
          '</div>' +
          '<div class="report-stat-box">' +
            '<span>' + (en ? 'Achieved Tool Life (Our Tool)' : 'Tool Life ที่ทดสอบได้จริง') + '</span>' +
            '<strong style="color:' + achColor + ';">' + formatNum(rec.achievedToolLife) + ' <small style="font-size:13px;">' + escHtml(tl.unit) + '</small></strong>' +
          '</div>' +
          '<div class="report-stat-box">' +
            '<span>' + (en ? 'Result vs Customer Target' : 'ผลเทียบเป้าหมายลูกค้า') + '</span>' +
            '<strong style="color:' + achColor + ';">' + tl.pct + '%</strong>' +
            '<div style="font-size:12px;color:#486581;">' + escHtml(diffText) + '</div>' +
          '</div>' +
        '</div>' +
        '<div style="margin-top:10px;">' +
          '<div class="tl-bar-line" style="margin-bottom:4px;"><span class="tl-bar-label">' + (en ? 'Baseline' : 'เดิมลูกค้า') + '</span><div class="tl-bar-track"><div class="tl-bar-fill" style="width:' + baseW + '%;background:#94a3b8;"></div></div><span class="tl-bar-num">' + formatNum(rec.customerToolLife) + ' ' + escHtml(tl.unit) + '</span></div>' +
          '<div class="tl-bar-line"><span class="tl-bar-label">' + (en ? 'Our Tool' : 'ของเรา') + '</span><div class="tl-bar-track"><div class="tl-bar-fill" style="width:' + achW + '%;background:' + achColor + ';"></div></div><span class="tl-bar-num"><b>' + formatNum(rec.achievedToolLife) + ' ' + escHtml(tl.unit) + '</b></span></div>' +
        '</div>' +
      '</div>' +

      costSectionHtml +
      photosHtml +

      '<div class="report-section">' +
        '<div class="report-section-title">' + (en ? 'Inspection Checklist & Engineering Remarks' : 'รายการตรวจเช็กและความเห็นวิศวกร') + '</div>' +
        checklistHtml +
        '<div style="margin-top:8px;">' + notesHtml + '</div>' +
        (rec.defectReason ? '<div style="margin-top:6px;font-size:12.5px;color:#be123c;"><b>' + (en ? 'Observed Wear / Issue: ' : 'ข้อสังเกต / การสึกหรอ: ') + '</b>' + escHtml(rec.defectReason) + '</div>' : '') +
      '</div>' +

      '<div class="report-sign-grid">' +
        '<div class="report-sign-box">' +
          '<div class="report-sign-line"></div>' +
          '<div><b>' + escHtml(rec.tester) + '</b></div>' +
          '<div>Active Philosophy (Thailand) Co., Ltd.</div>' +
        '</div>' +
        '<div class="report-sign-box">' +
          '<div class="report-sign-line"></div>' +
          '<div><b>' + (en ? 'Customer Acknowledgment' : 'ลงชื่อรับทราบ (ลูกค้า)') + '</b></div>' +
          '<div>' + escHtml(rec.customer) + '</div>' +
        '</div>' +
      '</div>';

    modal.classList.remove('hidden');
  }

  function triggerDownload(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ---------- Event Binding ---------- */
  function bindEvents() {
    document.querySelectorAll('.lang-btn[data-set-lang]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextLang = btn.getAttribute('data-set-lang');
        I18n.setLang(nextLang);
        if (nextLang === 'ja') ui.meetingsNoteLang = 'ja';
        else if (nextLang === 'en') ui.meetingsNoteLang = 'en';
        else if (nextLang === 'th') ui.meetingsNoteLang = 'th';
        applyLanguage();
      });
    });

    document.querySelectorAll('[data-mtg-lang]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.meetingsNoteLang = btn.getAttribute('data-mtg-lang') || 'th';
        if (typeof Store.getMeetings === 'function') {
          renderMeetingsView(Store.getMeetings());
        }
      });
    });

    $('login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var submitBtn = $('login-form').querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      var loginPromise = (typeof Store.loginAsync === 'function')
        ? Store.loginAsync($('login-username').value, $('login-password').value)
        : Promise.resolve(Store.login($('login-username').value, $('login-password').value));

      loginPromise.then(function (res) {
        if (submitBtn) submitBtn.disabled = false;
        if (!res.ok) {
          var errBox = $('login-error');
          errBox.textContent = res.error;
          errBox.classList.remove('hidden');
          return;
        }
        if (PORTAL_MODE === 'admin' && res.user && res.user.role !== 'Admin') {
          Store.logout();
          var adminErrBox = $('login-error');
          adminErrBox.innerHTML = escHtml(t('adminOnlyError')) + ' <a href="./user.html" style="color:inherit;text-decoration:underline;font-weight:700;">User Portal →</a>';
          adminErrBox.classList.remove('hidden');
          return;
        }
        $('login-form').reset();
        showToast((isEn() ? 'Welcome, ' : 'ยินดีต้อนรับ, ') + res.user.name, 'success');
        syncAuthView();
      }).catch(function (err) {
        if (submitBtn) submitBtn.disabled = false;
        var errBox = $('login-error');
        errBox.textContent = err.message || 'Login failed';
        errBox.classList.remove('hidden');
      });
    });

    if ($('sync-cloud-btn')) {
      $('sync-cloud-btn').addEventListener('click', function () {
        if (typeof Store.syncFromCloud !== 'function') return;
        $('sync-cloud-btn').disabled = true;
        Store.syncFromCloud().then(function (ok) {
          $('sync-cloud-btn').disabled = false;
          updateCloudStatusChip();
          if (ok) {
            renderCurrentView();
            showToast(isEn() ? 'Synced with Supabase Cloud' : 'ซิงก์ข้อมูลล่าสุดจาก Supabase เรียบร้อย', 'success');
          } else if (Store.getCloudStatus() === 'setup_needed') {
            showToast(isEn() ? 'Please run supabase_schema.sql in Supabase SQL Editor first' : 'กรุณารันไฟล์ SQL ใน Supabase SQL Editor ก่อนซิงก์ครับ', 'info');
          } else {
            showToast(isEn() ? 'Cannot reach cloud right now (offline)' : 'ไม่สามารถเชื่อมต่อ Cloud ได้ในขณะนี้', 'error');
          }
        });
      });
    }

    $('logout-btn').addEventListener('click', function () {
      closeDrawer();
      Store.logout();
      syncAuthView();
      showToast(isEn() ? 'Signed out' : 'ออกจากระบบเรียบร้อยแล้ว', 'info');
    });

    $('mobile-menu-btn').addEventListener('click', function () {
      $('sidebar').classList.toggle('open');
    });

    document.querySelectorAll('.nav-item[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.getAttribute('data-view'));
      });
    });

    $('go-all-records-btn').addEventListener('click', function () {
      ui.statusFilter = 'ALL';
      switchView('records');
    });

    if ($('go-meetings-btn')) {
      $('go-meetings-btn').addEventListener('click', function () {
        switchView('meetings');
      });
    }

    $('new-record-btn').addEventListener('click', function () {
      openRecordModal(null);
    });

    if ($('new-user-btn')) {
      $('new-user-btn').addEventListener('click', function () {
        openUserModal(null);
      });
    }

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });

    $('close-drawer-btn').addEventListener('click', closeDrawer);
    $('detail-drawer').addEventListener('click', function (e) {
      if (e.target === $('detail-drawer')) closeDrawer();
    });

    $('close-lightbox-btn').addEventListener('click', closeLightbox);
    $('lightbox-modal').addEventListener('click', function (e) {
      if (e.target === $('lightbox-modal')) closeLightbox();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeLightbox();
        closeModal('record-modal');
        closeModal('cost-modal');
        closeModal('visit-modal');
        closeModal('meeting-modal');
        closeModal('followup-modal');
        closeModal('report-modal');
        closeModal('user-modal');
        closeDrawer();
      }
    });

    if ($('trigger-print-btn')) {
      $('trigger-print-btn').addEventListener('click', function () {
        window.print();
      });
    }

    if ($('cal-prev-btn')) {
      $('cal-prev-btn').addEventListener('click', function () {});
    }

    [
      'rec-cust-toollife', 'rec-ach-toollife', 'rec-tl-unit', 'rec-status',
      'rec-cust-price', 'rec-our-price', 'rec-cust-cycle', 'rec-our-cycle', 'rec-monthly-vol', 'rec-monthly-vol-mode'
    ].forEach(function (id) {
      var el = $(id);
      if (el) {
        el.addEventListener('input', updateModalToolLifeAndCostPreview);
        el.addEventListener('change', updateModalToolLifeAndCostPreview);
      }
    });

    ['cost-cust-price', 'cost-our-price', 'cost-cust-cycle', 'cost-our-cycle', 'cost-monthly-vol', 'cost-monthly-vol-mode'].forEach(function (id) {
      var el = $(id);
      if (el) {
        el.addEventListener('input', function () { updateCostModalLiveResult(null); });
        el.addEventListener('change', function () { updateCostModalLiveResult(null); });
      }
    });

    if ($('cost-form')) {
      $('cost-form').addEventListener('submit', function (e) {
        e.preventDefault();
        try {
          Store.updateCostTime($('cost-rec-id').value, {
            customerToolPrice: $('cost-cust-price').value,
            ourToolPrice: $('cost-our-price').value,
            customerCycleTimeSec: $('cost-cust-cycle').value,
            ourCycleTimeSec: $('cost-our-cycle').value,
            monthlyVolume: $('cost-monthly-vol').value,
            monthlyVolumeMode: $('cost-monthly-vol-mode') ? $('cost-monthly-vol-mode').value : 'new_tools'
          });
          closeModal('cost-modal');
          showToast(isEn() ? 'Cost & Time Down saved' : 'บันทึกการคำนวณ Cost & Time Down แล้ว', 'success');
          renderCurrentView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    $('rec-images-input').addEventListener('change', function (e) {
      var files = Array.prototype.slice.call(e.target.files || []);
      files.forEach(function (f) {
        resizeAndReadImage(f, function (imgObj) {
          ui.modalImages.push({
            id: 'IMG-' + Date.now().toString(36).toUpperCase() + '-' + ui.modalImages.length,
            name: imgObj.name,
            caption: imgObj.caption,
            dataUrl: imgObj.dataUrl,
            uploadedAt: new Date().toISOString()
          });
          renderModalPhotosPreview();
        });
      });
      e.target.value = '';
    });

    $('rec-photos-preview').addEventListener('click', function (e) {
      var rm = e.target.closest('[data-remove-modal-photo]');
      if (rm) {
        var idx = parseInt(rm.getAttribute('data-remove-modal-photo'), 10);
        if (!isNaN(idx)) {
          ui.modalImages.splice(idx, 1);
          renderModalPhotosPreview();
        }
      }
    });

    $('record-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var id = $('rec-id').value;
      var lines = $('rec-checklist-text').value
        .split('\n')
        .map(function (s) { return s.trim(); })
        .filter(Boolean);

      var existing = id ? Store.getRecordById(id) : null;
      var checklist = lines.map(function (label, idx) {
        var oldItem = existing && existing.checklist && existing.checklist.find(function (c) { return c.label === label; });
        return {
          id: oldItem ? oldItem.id : ('c' + (idx + 1) + '_' + Date.now().toString(36)),
          label: label,
          done: oldItem ? oldItem.done : false
        };
      });

      var payload = {
        customer: $('rec-customer').value,
        productName: $('rec-product').value,
        sku: $('rec-sku').value,
        category: $('rec-category').value,
        testType: $('rec-test-type').value,
        workpieceMaterial: $('rec-material').value,
        cuttingCondition: $('rec-cutting-condition').value,
        customerToolLife: $('rec-cust-toollife').value,
        achievedToolLife: $('rec-ach-toollife').value,
        toolLifeUnit: $('rec-tl-unit').value,
        customerToolPrice: $('rec-cust-price').value,
        ourToolPrice: $('rec-our-price').value,
        customerCycleTimeSec: $('rec-cust-cycle').value,
        ourCycleTimeSec: $('rec-our-cycle').value,
        monthlyVolume: $('rec-monthly-vol').value,
        monthlyVolumeMode: $('rec-monthly-vol-mode') ? $('rec-monthly-vol-mode').value : 'new_tools',
        status: $('rec-status').value,
        priority: $('rec-priority').value,
        score: $('rec-score').value,
        testedAt: $('rec-date').value,
        tester: $('rec-tester').value,
        defectReason: $('rec-defect').value,
        images: ui.modalImages,
        checklist: checklist,
        initialNote: $('rec-initial-note').value,
        linkedMeetingId: $('rec-linked-meeting-id') ? $('rec-linked-meeting-id').value : ''
      };

      try {
        if (id) {
          Store.updateRecord(id, payload);
          showToast((isEn() ? 'Updated ' : 'อัปเดตรายการ ') + id, 'success');
        } else {
          var created = Store.createRecord(payload);
          showToast(
            payload.linkedMeetingId
              ? ('สร้างรายการทดสอบ ' + created.id + ' และเชื่อมโยงกับ ' + payload.linkedMeetingId + ' แล้ว')
              : ((isEn() ? 'Created ' : 'บันทึกผลทดสอบ ') + created.id),
            'success'
          );
        }
        closeModal('record-modal');
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    if ($('rec-delete-btn')) {
      $('rec-delete-btn').addEventListener('click', function () {
        var id = $('rec-id').value;
        if (!id) return;
        if (window.confirm((isEn() ? 'Confirm delete ' : 'ยืนยันการลบรายการทดสอบ ') + id + '?')) {
          try {
            Store.deleteRecord(id);
            closeModal('record-modal');
            if (ui.drawerRecordId === id) closeDrawer();
            showToast((isEn() ? 'Deleted ' : 'ลบรายการ ') + id, 'info');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    }

    if ($('vst-delete-btn')) {
      $('vst-delete-btn').addEventListener('click', function () {
        var vid = $('vst-id').value;
        if (!vid) return;
        if (window.confirm((isEn() ? 'Delete visit ' : 'ยืนยันลบนัดหมาย ') + vid + '?')) {
          try {
            Store.deleteVisit(vid);
            closeModal('visit-modal');
            if (ui.drawerVisitId === vid) closeDrawer();
            showToast((isEn() ? 'Deleted visit ' : 'ลบนัดหมาย ') + vid, 'info');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    }

    /* Meeting Notes Events */
    if ($('new-meeting-btn')) {
      $('new-meeting-btn').addEventListener('click', function () {
        openMeetingModal(null);
      });
    }
    if ($('meetings-customer-filter')) {
      $('meetings-customer-filter').addEventListener('change', function (e) {
        ui.meetingsCustomerFilter = e.target.value;
        renderMeetingsView(Store.getMeetings());
      });
    }
    if ($('meetings-status-filter')) {
      $('meetings-status-filter').addEventListener('change', function (e) {
        ui.meetingsStatusFilter = e.target.value;
        renderMeetingsView(Store.getMeetings());
      });
    }
    if ($('meetings-search')) {
      $('meetings-search').addEventListener('input', function (e) {
        ui.meetingsSearch = e.target.value;
        renderMeetingsView(Store.getMeetings());
      });
    }
    if ($('export-meetings-csv-btn')) {
      $('export-meetings-csv-btn').addEventListener('click', function () {
        try {
          var csv = Store.exportMeetingsCsv();
          triggerDownload('active-philosophy-meeting-notes-' + new Date().toISOString().slice(0, 10) + '.csv', csv, 'text/csv;charset=utf-8;');
          showToast(isEn() ? 'Meeting Notes CSV exported' : 'ส่งออกบันทึกการประชุม CSV เรียบร้อย', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
    if ($('mtg-add-prod-btn')) {
      $('mtg-add-prod-btn').addEventListener('click', addProductTagFromModalInputs);
    }
    ['mtg-prod-name', 'mtg-prod-note'].forEach(function (inpId) {
      var el = $(inpId);
      if (el) {
        el.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            addProductTagFromModalInputs();
          }
        });
      }
    });
    if ($('mtg-notes-th')) {
      $('mtg-notes-th').addEventListener('input', function () {
        updateDetectedLangBadge('mtg-notes-th', 'mtg-detected-lang-badge');
        updateSavedLangsHint('mtg');
      });
    }
    if ($('fu-notes-th')) {
      $('fu-notes-th').addEventListener('input', function () {
        updateDetectedLangBadge('fu-notes-th', 'fu-detected-lang-badge');
        updateSavedLangsHint('fu');
      });
    }
    ['mtg', 'fu'].forEach(function (prefix) {
      var sel = $(prefix + '-target-lang');
      if (sel) {
        sel.addEventListener('change', function () {
          flushFocusedTranslationBox(prefix);
          renderFocusedTranslationFields(prefix, sel.value);
        });
      }
      [prefix + '-trans-notes', prefix + '-trans-action'].forEach(function (fid) {
        var el = $(fid);
        if (el) {
          el.addEventListener('input', function () {
            flushFocusedTranslationBox(prefix);
            updateSavedLangsHint(prefix);
          });
        }
      });
    });
    if ($('mtg-auto-translate-btn')) {
      $('mtg-auto-translate-btn').addEventListener('click', function () {
        var btn = $('mtg-auto-translate-btn');
        var targetLang = ($('mtg-target-lang') ? $('mtg-target-lang').value : 'en') || 'en';
        flushFocusedTranslationBox('mtg', targetLang);

        var topicMain = $('mtg-topic').value.trim();
        var topicEn = $('mtg-topic-en') ? $('mtg-topic-en').value.trim() : '';
        var topicJa = $('mtg-topic-ja').value.trim();
        var notesMain = $('mtg-notes-th').value.trim();
        var notesAltTh = $('mtg-notes-th-alt') ? $('mtg-notes-th-alt').value.trim() : '';
        var notesEn = $('mtg-notes-en') ? $('mtg-notes-en').value.trim() : '';
        var notesJa = $('mtg-notes-ja').value.trim();
        var actionMain = $('mtg-action-th').value.trim();
        var actionAltTh = $('mtg-action-th-alt') ? $('mtg-action-th-alt').value.trim() : '';
        var actionEn = $('mtg-action-en') ? $('mtg-action-en').value.trim() : '';
        var actionJa = $('mtg-action-ja').value.trim();

        if (!notesMain && !notesAltTh && !notesEn && !notesJa && !actionMain && !actionAltTh && !actionEn && !actionJa && !topicMain) {
          showToast('กรุณากรอก Note หรือ Next Action ก่อนกดแปลครับ', 'info');
          return;
        }
        btn.disabled = true;
        btn.textContent = '⏳ กำลังแปล...';
        Promise.all([
          translateForTarget(topicMain, detectTextLang(topicMain) === 'th' ? topicMain : '', topicEn, topicJa, targetLang),
          translateForTarget(notesMain, notesAltTh, notesEn, notesJa, targetLang),
          translateForTarget(actionMain, actionAltTh, actionEn, actionJa, targetLang)
        ]).then(function (results) {
          btn.disabled = false;
          btn.textContent = t('btnTranslateSelected');
          if ($('mtg-topic-en') && results[0].en) $('mtg-topic-en').value = results[0].en;
          if ($('mtg-topic-ja') && results[0].ja) $('mtg-topic-ja').value = results[0].ja;

          if ($('mtg-notes-th-alt') && results[1].th) $('mtg-notes-th-alt').value = results[1].th;
          if ($('mtg-notes-en') && results[1].en) $('mtg-notes-en').value = results[1].en;
          if ($('mtg-notes-ja') && results[1].ja) $('mtg-notes-ja').value = results[1].ja;

          if ($('mtg-action-th-alt') && results[2].th) $('mtg-action-th-alt').value = results[2].th;
          if ($('mtg-action-en') && results[2].en) $('mtg-action-en').value = results[2].en;
          if ($('mtg-action-ja') && results[2].ja) $('mtg-action-ja').value = results[2].ja;

          renderFocusedTranslationFields('mtg', targetLang);

          var usedGlossary = results.some(function (r) { return r.mode === 'glossary'; });
          showToast(
            usedGlossary
              ? 'แปลเบื้องต้นด้วยพจนานุกรมออฟไลน์ (ตรวจแก้เพิ่มเติมได้)'
              : 'แปลเป็น ' + targetLang.toUpperCase() + ' เรียบร้อยครับ',
            'success'
          );
        });
      });
    }
    if ($('mtg-translate-all-btn')) {
      $('mtg-translate-all-btn').addEventListener('click', function () {
        if (!canEditCurrentUser()) {
          ui.meetingsNoteLang = 'all';
          renderMeetingsView(Store.getMeetings());
          showToast('สลับมุมมองเป็น 3 ภาษา (TH/EN/JP) แล้วครับ', 'info');
          return;
        }
        var btn = $('mtg-translate-all-btn');
        var list = Store.getMeetings().filter(function (m) {
          return (!m.notesJa || !m.notesEn || !m.notesTh) || (m.meetingTopic && (!m.meetingTopicJa || !m.meetingTopicEn));
        });
        if (!list.length) {
          ui.meetingsNoteLang = 'all';
          renderMeetingsView(Store.getMeetings());
          showToast('ทุกโน้ตมีคำแปล 3 ภาษาครบแล้ว · แสดงแบบ 3 ภาษา', 'success');
          return;
        }
        btn.disabled = true;
        Promise.all(list.map(function (m) {
          return Promise.all([
            translateIntoThreeLanguages(m.meetingTopic, m.meetingTopicEn, m.meetingTopicJa),
            translateIntoThreeLanguages(m.notesTh, m.notesEn, m.notesJa),
            translateIntoThreeLanguages(m.nextActionTh, m.nextActionEn, m.nextActionJa)
          ]).then(function (res) {
            Store.updateMeeting(m.id, {
              meetingTopic: m.meetingTopic || res[0].th,
              meetingTopicEn: m.meetingTopicEn || res[0].en,
              meetingTopicJa: m.meetingTopicJa || res[0].ja,
              notesTh: m.notesTh || res[1].th,
              notesEn: m.notesEn || res[1].en,
              notesJa: m.notesJa || res[1].ja,
              nextActionTh: m.nextActionTh || res[2].th,
              nextActionEn: m.nextActionEn || res[2].en,
              nextActionJa: m.nextActionJa || res[2].ja
            });
          });
        })).then(function () {
          btn.disabled = false;
          ui.meetingsNoteLang = 'all';
          renderMeetingsView(Store.getMeetings());
          showToast('แปล 3 ภาษา (TH/EN/JP) ครบ ' + list.length + ' รายการแล้วครับ', 'success');
        }).catch(function (err) {
          btn.disabled = false;
          showToast(err.message, 'error');
        });
      });
    }
    if ($('meeting-form')) {
      $('meeting-form').addEventListener('submit', function (e) {
        e.preventDefault();
        if ($('mtg-prod-name') && $('mtg-prod-name').value.trim()) {
          addProductTagFromModalInputs();
        }
        flushFocusedTranslationBox('mtg');

        var mainNotes = $('mtg-notes-th').value.trim();
        var altTh = $('mtg-notes-th-alt') ? $('mtg-notes-th-alt').value.trim() : '';
        var nEn = $('mtg-notes-en') ? $('mtg-notes-en').value.trim() : '';
        var nJa = $('mtg-notes-ja').value.trim();
        if (!mainNotes && !altTh && !nEn && !nJa) {
          showToast('กรุณากรอกบันทึกการประชุมอย่างน้อย 1 ภาษา (TH, EN หรือ JP)', 'error');
          return;
        }
        var origMain = $('mtg-notes-th').getAttribute('data-orig-val') || '';
        var mainChanged = mainNotes !== origMain;
        var mainLang = mainNotes ? detectTextLang(mainNotes) : 'th';
        var nTh = mainLang === 'th' ? (mainNotes || altTh) : altTh;
        if (mainLang === 'en' && mainNotes && (mainChanged || !nEn)) nEn = mainNotes;
        if (mainLang === 'ja' && mainNotes && (mainChanged || !nJa)) nJa = mainNotes;

        var mainTopic = $('mtg-topic').value.trim();
        var topicEn = $('mtg-topic-en') ? $('mtg-topic-en').value.trim() : '';
        var topicJa = $('mtg-topic-ja').value.trim();
        var topicLang = mainTopic ? detectTextLang(mainTopic) : 'th';
        if (topicLang === 'en' && mainTopic && !topicEn) topicEn = mainTopic;
        if (topicLang === 'ja' && mainTopic && !topicJa) topicJa = mainTopic;

        var mainAction = $('mtg-action-th').value.trim();
        var actOrig = $('mtg-action-th').getAttribute('data-orig-val') || '';
        var actChanged = mainAction !== actOrig;
        var actAltTh = $('mtg-action-th-alt') ? $('mtg-action-th-alt').value.trim() : '';
        var actEn = $('mtg-action-en') ? $('mtg-action-en').value.trim() : '';
        var actJa = $('mtg-action-ja').value.trim();
        var actLang = mainAction ? detectTextLang(mainAction) : 'th';
        var actTh = actLang === 'th' ? (mainAction || actAltTh) : actAltTh;
        if (actLang === 'en' && mainAction && (actChanged || !actEn)) actEn = mainAction;
        if (actLang === 'ja' && mainAction && (actChanged || !actJa)) actJa = mainAction;

        var id = $('mtg-id').value;
        var payload = {
          meetingDate: $('mtg-date').value,
          meetingTime: $('mtg-time').value,
          status: $('mtg-status').value,
          customerCompany: $('mtg-company').value,
          attendees: $('mtg-attendees').value,
          meetingTopic: mainTopic,
          meetingTopicEn: topicEn,
          meetingTopicJa: topicJa,
          owner: $('mtg-owner').value,
          interestedProducts: ui.modalMeetingProducts,
          notesTh: nTh,
          notesEn: nEn,
          notesJa: nJa,
          nextActionTh: actTh,
          nextActionEn: actEn,
          nextActionJa: actJa,
          linkedTrialId: $('mtg-linked-trial') ? $('mtg-linked-trial').value : ''
        };
        try {
          if (id) {
            Store.updateMeeting(id, payload);
            showToast((isEn() ? 'Updated meeting ' : 'อัปเดตบันทึกการประชุม ') + id, 'success');
          } else {
            var created = Store.createMeeting(payload);
            showToast((isEn() ? 'Saved meeting ' : 'บันทึกการประชุม ') + created.id, 'success');
          }
          closeModal('meeting-modal');
          renderCurrentView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
    if ($('mtg-modal-send-trial-btn')) {
      $('mtg-modal-send-trial-btn').addEventListener('click', function () {
        var mid = $('mtg-id').value;
        if (!mid) return;
        closeModal('meeting-modal');
        openRecordModalFromMeeting(mid, 0);
      });
    }
    if ($('fu-auto-translate-btn')) {
      $('fu-auto-translate-btn').addEventListener('click', function () {
        var btn = $('fu-auto-translate-btn');
        var targetLang = ($('fu-target-lang') ? $('fu-target-lang').value : 'en') || 'en';
        flushFocusedTranslationBox('fu', targetLang);

        var nMain = $('fu-notes-th').value.trim();
        var nAltTh = $('fu-notes-th-alt') ? $('fu-notes-th-alt').value.trim() : '';
        var nEn = $('fu-notes-en').value.trim();
        var nJa = $('fu-notes-ja').value.trim();
        var aMain = $('fu-action-th').value.trim();
        var aAltTh = $('fu-action-th-alt') ? $('fu-action-th-alt').value.trim() : '';
        var aEn = $('fu-action-en').value.trim();
        var aJa = $('fu-action-ja').value.trim();
        if (!nMain && !nAltTh && !nEn && !nJa && !aMain && !aAltTh && !aEn && !aJa) {
          showToast('กรุณากรอกรายละเอียด Follow-up อย่างน้อย 1 ภาษาครับ', 'info');
          return;
        }
        btn.disabled = true;
        btn.textContent = '⏳ กำลังแปล...';
        Promise.all([
          translateForTarget(nMain, nAltTh, nEn, nJa, targetLang),
          translateForTarget(aMain, aAltTh, aEn, aJa, targetLang)
        ]).then(function (res) {
          btn.disabled = false;
          btn.textContent = t('btnTranslateSelected');
          if ($('fu-notes-th-alt') && res[0].th) $('fu-notes-th-alt').value = res[0].th;
          if (res[0].en) $('fu-notes-en').value = res[0].en;
          if (res[0].ja) $('fu-notes-ja').value = res[0].ja;
          if ($('fu-action-th-alt') && res[1].th) $('fu-action-th-alt').value = res[1].th;
          if (res[1].en) $('fu-action-en').value = res[1].en;
          if (res[1].ja) $('fu-action-ja').value = res[1].ja;
          renderFocusedTranslationFields('fu', targetLang);
          showToast('แปล Follow-up เป็น ' + targetLang.toUpperCase() + ' เรียบร้อยครับ', 'success');
        });
      });
    }
    if ($('followup-form')) {
      $('followup-form').addEventListener('submit', function (e) {
        e.preventDefault();
        flushFocusedTranslationBox('fu');
        var mid = $('fu-meeting-id').value;
        var fuMain = $('fu-notes-th').value.trim();
        var fuAltTh = $('fu-notes-th-alt') ? $('fu-notes-th-alt').value.trim() : '';
        var fuEn = $('fu-notes-en').value.trim();
        var fuJa = $('fu-notes-ja').value.trim();
        var fuLang = fuMain ? detectTextLang(fuMain) : 'th';
        var fuTh = fuLang === 'th' ? (fuMain || fuAltTh) : fuAltTh;
        if (fuLang === 'en' && fuMain && !fuEn) fuEn = fuMain;
        if (fuLang === 'ja' && fuMain && !fuJa) fuJa = fuMain;

        var actMain = $('fu-action-th').value.trim();
        var actAltTh = $('fu-action-th-alt') ? $('fu-action-th-alt').value.trim() : '';
        var actEn = $('fu-action-en').value.trim();
        var actJa = $('fu-action-ja').value.trim();
        var actLang = actMain ? detectTextLang(actMain) : 'th';
        var actTh = actLang === 'th' ? (actMain || actAltTh) : actAltTh;
        if (actLang === 'en' && actMain && !actEn) actEn = actMain;
        if (actLang === 'ja' && actMain && !actJa) actJa = actMain;

        try {
          Store.addMeetingFollowUp(mid, {
            date: $('fu-date').value,
            time: $('fu-time').value,
            status: $('fu-status').value,
            attendees: $('fu-attendees').value,
            notesTh: fuTh,
            notesEn: fuEn,
            notesJa: fuJa,
            actionTh: actTh,
            actionEn: actEn,
            actionJa: actJa
          });
          closeModal('followup-modal');
          showToast('เพิ่มวัน Follow-up ในโปรเจกต์เรียบร้อยครับ', 'success');
          renderCurrentView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
    if ($('mtg-delete-btn')) {
      $('mtg-delete-btn').addEventListener('click', function () {
        var mid = $('mtg-id').value;
        if (!mid) return;
        if (window.confirm((isEn() ? 'Delete meeting note ' : 'ยืนยันลบบันทึกการประชุม ') + mid + '?')) {
          try {
            Store.deleteMeeting(mid);
            closeModal('meeting-modal');
            showToast((isEn() ? 'Deleted meeting ' : 'ลบบันทึกการประชุม ') + mid, 'info');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    }

    if ($('user-form')) {
      $('user-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var editId = $('usr-edit-id') ? $('usr-edit-id').value.trim() : '';
        if (editId) {
          var newPass = $('usr-pass').value;
          if (newPass && newPass.length < 4) {
            showToast(isEn() ? 'Password must be at least 4 characters' : 'รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร', 'error');
            return;
          }
          var updUserFn = (typeof Store.updateUserAsync === 'function') ? Store.updateUserAsync : function (id, p) { return Promise.resolve(Store.updateUser(id, p)); };
          Promise.resolve().then(function () {
            var patch = {
              name: $('usr-name').value,
              username: $('usr-username').value,
              department: $('usr-dept').value
            };
            if (!$('usr-role').disabled) patch.role = $('usr-role').value;
            if (newPass) patch.newPassword = newPass;
            return updUserFn(editId, patch);
          }).then(function (updated) {
            closeModal('user-modal');
            refreshSidebarUserChip();
            showToast((isEn() ? 'Updated user ' : 'อัปเดตข้อมูลบัญชี ') + updated.name, 'success');
            renderCurrentView();
          }).catch(function (err) {
            showToast(err.message, 'error');
          });
          return;
        }
        var fn = (typeof Store.createUserAsync === 'function') ? Store.createUserAsync : function (p) { return Promise.resolve(Store.createUser(p)); };
        Promise.resolve().then(function () {
          return fn({
            name: $('usr-name').value,
            username: $('usr-username').value,
            role: $('usr-role').value,
            department: $('usr-dept').value,
            password: $('usr-pass').value
          });
        }).then(function (created) {
          closeModal('user-modal');
          showToast((isEn() ? 'Created user ' : 'สร้างบัญชี ') + created.username, 'success');
          renderCurrentView();
        }).catch(function (err) {
          showToast(err.message, 'error');
        });
      });
    }

    /* Records toolbar filters */
    $('status-filter-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-filter-status]');
      if (!btn) return;
      ui.statusFilter = btn.getAttribute('data-filter-status');
      renderRecordsView(Store.getRecords());
    });

    $('records-search').addEventListener('input', function (e) {
      ui.searchQuery = e.target.value;
      renderRecordsView(Store.getRecords());
    });

    $('records-customer-filter').addEventListener('change', function (e) {
      ui.customerFilter = e.target.value;
      renderRecordsView(Store.getRecords());
    });

    $('records-toollife-filter').addEventListener('change', function (e) {
      ui.toolLifeFilter = e.target.value;
      renderRecordsView(Store.getRecords());
    });

    $('records-category-filter').addEventListener('change', function (e) {
      ui.categoryFilter = e.target.value;
      renderRecordsView(Store.getRecords());
    });

    $('records-sort').addEventListener('change', function (e) {
      ui.sortBy = e.target.value;
      renderRecordsView(Store.getRecords());
    });

    if ($('audit-search')) {
      $('audit-search').addEventListener('input', function (e) {
        ui.auditSearch = e.target.value;
        renderAuditView();
      });
    }

    if ($('audit-action-filter')) {
      $('audit-action-filter').addEventListener('change', function (e) {
        ui.auditAction = e.target.value;
        renderAuditView();
      });
    }

    if ($('trash-search')) {
      $('trash-search').addEventListener('input', function (e) {
        ui.trashSearch = e.target.value;
        renderTrashView();
      });
    }

    if ($('trash-type-filter')) {
      $('trash-type-filter').addEventListener('change', function (e) {
        ui.trashTypeFilter = e.target.value;
        renderTrashView();
      });
    }

    if ($('empty-trash-btn')) {
      $('empty-trash-btn').addEventListener('click', function () {
        var count = typeof Store.getTrash === 'function' ? Store.getTrash().length : 0;
        if (!count) {
          showToast(t('trashEmpty'), 'info');
          return;
        }
        if (window.confirm(isEn()
          ? ('Permanently delete all ' + count + ' items in Trash? This cannot be undone.')
          : ('ต้องการลบข้อมูลทั้งหมด ' + count + ' รายการออกจากถังขยะถาวรหรือไม่? (จะกู้คืนอีกไม่ได้)'))) {
          try {
            Store.emptyTrash();
            renderCurrentView();
            showToast(isEn() ? 'Trash emptied permanently' : 'ล้างถังขยะถาวรเรียบร้อย', 'info');
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    }

    /* Global delegated clicks */
    document.addEventListener('click', function (e) {
      var lbImg = e.target.closest('[data-lightbox-src]');
      if (lbImg) {
        openLightbox(lbImg.getAttribute('data-lightbox-src'), lbImg.getAttribute('data-lightbox-cap'));
        return;
      }

      var costBtn = e.target.closest('[data-open-cost]');
      if (costBtn) {
        openCostModal(costBtn.getAttribute('data-open-cost'));
        return;
      }

      var reportBtn = e.target.closest('[data-open-report]');
      if (reportBtn) {
        openReportModal(reportBtn.getAttribute('data-open-report'));
        return;
      }

      var drawerBtn = e.target.closest('[data-open-drawer]');
      if (drawerBtn) {
        openDrawer(drawerBtn.getAttribute('data-open-drawer'));
        return;
      }

      var openVisitBtn = e.target.closest('[data-open-visit]');
      if (openVisitBtn) {
        openVisitDrawer(openVisitBtn.getAttribute('data-open-visit'));
        return;
      }

      var addVisitDateBtn = e.target.closest('[data-add-visit-date]');
      if (addVisitDateBtn) {
        openVisitModal(null, addVisitDateBtn.getAttribute('data-add-visit-date'));
        return;
      }

      var editVisitBtn = e.target.closest('[data-edit-visit]');
      if (editVisitBtn) {
        openVisitModal(editVisitBtn.getAttribute('data-edit-visit'));
        return;
      }

      var delVisitBtn = e.target.closest('[data-delete-visit]');
      if (delVisitBtn) {
        var vid = delVisitBtn.getAttribute('data-delete-visit');
        if (window.confirm((isEn() ? 'Delete visit ' : 'ยืนยันลบนัดหมาย ') + vid + '?')) {
          try {
            Store.deleteVisit(vid);
            if (ui.drawerVisitId === vid) closeDrawer();
            showToast((isEn() ? 'Deleted visit ' : 'ลบนัดหมาย ') + vid, 'info');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
        return;
      }

      var quickCatBtn = e.target.closest('[data-mtg-quick-cat]');
      if (quickCatBtn) {
        var catVal = quickCatBtn.getAttribute('data-mtg-quick-cat');
        if ($('mtg-prod-cat')) $('mtg-prod-cat').value = catVal;
        if ($('mtg-prod-name')) {
          if (!$('mtg-prod-name').value.trim()) $('mtg-prod-name').value = catVal + ' ';
          $('mtg-prod-name').focus();
        }
        return;
      }

      var rmMtgProdBtn = e.target.closest('[data-remove-mtg-prod]');
      if (rmMtgProdBtn) {
        var pIdx = parseInt(rmMtgProdBtn.getAttribute('data-remove-mtg-prod'), 10);
        if (!isNaN(pIdx)) {
          ui.modalMeetingProducts.splice(pIdx, 1);
          renderModalMeetingProducts();
        }
        return;
      }

      var filterMtgCoBtn = e.target.closest('[data-filter-mtg-company]');
      if (filterMtgCoBtn) {
        ui.meetingsCustomerFilter = filterMtgCoBtn.getAttribute('data-filter-mtg-company') || 'ALL';
        if ($('meetings-customer-filter')) $('meetings-customer-filter').value = ui.meetingsCustomerFilter;
        if (ui.view !== 'meetings') {
          switchView('meetings');
        } else {
          renderMeetingsView(Store.getMeetings());
        }
        return;
      }

      var clearCustBtn = e.target.closest('#mtg-clear-cust-btn');
      if (clearCustBtn) {
        ui.meetingsCustomerFilter = 'ALL';
        if ($('meetings-customer-filter')) $('meetings-customer-filter').value = 'ALL';
        renderMeetingsView(Store.getMeetings());
        return;
      }

      var filterMtgProdBtn = e.target.closest('[data-mtg-filter-prod]');
      if (filterMtgProdBtn) {
        ui.meetingsSearch = filterMtgProdBtn.getAttribute('data-mtg-filter-prod') || '';
        if ($('meetings-search')) $('meetings-search').value = ui.meetingsSearch;
        renderMeetingsView(Store.getMeetings());
        return;
      }

      var editMtgBtn = e.target.closest('[data-edit-meeting]');
      if (editMtgBtn) {
        openMeetingModal(editMtgBtn.getAttribute('data-edit-meeting'));
        return;
      }

      var delMtgBtn = e.target.closest('[data-delete-meeting]');
      if (delMtgBtn) {
        var mid = delMtgBtn.getAttribute('data-delete-meeting');
        if (window.confirm((isEn() ? 'Delete meeting note ' : 'ยืนยันลบบันทึกการประชุม ') + mid + '?')) {
          try {
            Store.deleteMeeting(mid);
            showToast((isEn() ? 'Moved to Admin Safety Trash: ' : 'ย้ายลงถังขยะ (Admin กู้คืนได้): ') + mid, 'info');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
        return;
      }

      var restoreTrashBtn = e.target.closest('[data-restore-trash]');
      if (restoreTrashBtn) {
        var rType = restoreTrashBtn.getAttribute('data-restore-trash');
        var rId = restoreTrashBtn.getAttribute('data-trash-id');
        var rParent = restoreTrashBtn.getAttribute('data-trash-parent');
        try {
          Store.restoreFromTrash(rType, rId, rParent);
          renderCurrentView();
          showToast((isEn() ? 'Restored ' : 'กู้คืนข้อมูลเรียบร้อย: ') + rId, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }

      var purgeTrashBtn = e.target.closest('[data-purge-trash]');
      if (purgeTrashBtn) {
        var pType = purgeTrashBtn.getAttribute('data-purge-trash');
        var pId = purgeTrashBtn.getAttribute('data-trash-id');
        var pParent = purgeTrashBtn.getAttribute('data-trash-parent');
        if (window.confirm(isEn()
          ? ('Permanently delete ' + pId + '? This cannot be undone.')
          : ('ยืนยันลบ ' + pId + ' ถาวร? (จะไม่สามารถกู้คืนได้อีก)'))) {
          try {
            Store.purgeFromTrash(pType, pId, pParent);
            renderCurrentView();
            showToast((isEn() ? 'Permanently deleted ' : 'ลบถาวรแล้ว: ') + pId, 'info');
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
        return;
      }

      var transMtgBtn = e.target.closest('[data-translate-meeting]');
      if (transMtgBtn) {
        var tMid = transMtgBtn.getAttribute('data-translate-meeting');
        var mtg = Store.getMeetingById(tMid);
        if (!mtg) return;
        transMtgBtn.disabled = true;
        transMtgBtn.textContent = '⏳...';
        Promise.all([
          translateIntoThreeLanguages(mtg.meetingTopic, mtg.meetingTopicEn, mtg.meetingTopicJa),
          translateIntoThreeLanguages(mtg.notesTh, mtg.notesEn, mtg.notesJa),
          translateIntoThreeLanguages(mtg.nextActionTh, mtg.nextActionEn, mtg.nextActionJa)
        ]).then(function (res) {
          Store.updateMeeting(tMid, {
            meetingTopic: mtg.meetingTopic || res[0].th,
            meetingTopicEn: mtg.meetingTopicEn || res[0].en,
            meetingTopicJa: mtg.meetingTopicJa || res[0].ja,
            notesTh: mtg.notesTh || res[1].th,
            notesEn: mtg.notesEn || res[1].en,
            notesJa: mtg.notesJa || res[1].ja,
            nextActionTh: mtg.nextActionTh || res[2].th,
            nextActionEn: mtg.nextActionEn || res[2].en,
            nextActionJa: mtg.nextActionJa || res[2].ja
          });
          if (ui.meetingsNoteLang === 'th') ui.meetingsNoteLang = 'all';
          renderMeetingsView(Store.getMeetings());
          showToast('แปลครบ 3 ภาษา (TH / EN / JP) เรียบร้อยครับ', 'success');
        }).catch(function (err) {
          transMtgBtn.disabled = false;
          showToast(err.message, 'error');
        });
        return;
      }

      var addFuBtn = e.target.closest('[data-add-followup]');
      if (addFuBtn) {
        openFollowupModal(addFuBtn.getAttribute('data-add-followup'));
        return;
      }

      var delFuBtn = e.target.closest('[data-delete-followup]');
      if (delFuBtn) {
        var fuMid = delFuBtn.getAttribute('data-delete-followup');
        var fuId = delFuBtn.getAttribute('data-fu-id');
        if (window.confirm(isEn() ? 'Delete this follow-up entry?' : 'ยืนยันลบรายการ Follow-up นี้?')) {
          try {
            Store.deleteMeetingFollowUp(fuMid, fuId);
            renderCurrentView();
            showToast('ลบรายการ Follow-up แล้ว', 'info');
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
        return;
      }

      var sendTrialBtn = e.target.closest('[data-send-trial-mtg]');
      if (sendTrialBtn) {
        var sMid = sendTrialBtn.getAttribute('data-send-trial-mtg');
        var sProdRaw = sendTrialBtn.getAttribute('data-send-trial-prod');
        var sProdIdx = sProdRaw !== null ? parseInt(sProdRaw, 10) : 0;
        openRecordModalFromMeeting(sMid, isNaN(sProdIdx) ? 0 : sProdIdx);
        return;
      }

      var editBtn = e.target.closest('[data-edit-record]');
      if (editBtn) {
        openRecordModal(editBtn.getAttribute('data-edit-record'));
        return;
      }

      var delBtn = e.target.closest('[data-delete-record]');
      if (delBtn) {
        var id = delBtn.getAttribute('data-delete-record');
        if (window.confirm((isEn() ? 'Confirm delete ' : 'ยืนยันการลบรายการทดสอบ ') + id + '?')) {
          try {
            Store.deleteRecord(id);
            if (ui.drawerRecordId === id) closeDrawer();
            showToast((isEn() ? 'Deleted ' : 'ลบรายการ ') + id, 'info');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
        return;
      }

      var editUserBtn = e.target.closest('[data-edit-user]');
      if (editUserBtn) {
        openUserModal(editUserBtn.getAttribute('data-edit-user'));
        return;
      }

      var resetPwdBtn = e.target.closest('[data-reset-password]');
      if (resetPwdBtn) {
        var uid = resetPwdBtn.getAttribute('data-reset-password');
        var uname = resetPwdBtn.getAttribute('data-reset-uname');
        var nextPass = window.prompt((isEn() ? 'Enter new password (min 4 chars) for ' : 'ตั้งรหัสผ่านใหม่ (อย่างน้อย 4 ตัว) สำหรับ ') + uname + ':');
        if (nextPass !== null) {
          if (nextPass.length < 4) {
            showToast(isEn() ? 'Password must be at least 4 characters' : 'รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร', 'error');
            return;
          }
          var updFn = (typeof Store.updateUserAsync === 'function') ? Store.updateUserAsync : function (id, p) { return Promise.resolve(Store.updateUser(id, p)); };
          Promise.resolve().then(function () {
            return updFn(uid, { newPassword: nextPass });
          }).then(function () {
            showToast((isEn() ? 'Password updated for ' : 'เปลี่ยนรหัสผ่านสำเร็จสำหรับ ') + uname, 'success');
          }).catch(function (err) {
            showToast(err.message, 'error');
          });
        }
        return;
      }

      var delUserBtn = e.target.closest('[data-delete-user]');
      if (delUserBtn) {
        var delUid = delUserBtn.getAttribute('data-delete-user');
        var delUname = delUserBtn.getAttribute('data-del-uname');
        if (window.confirm((isEn() ? 'Delete user ' : 'ยืนยันการลบบัญชีผู้ใช้ ') + delUname + '?')) {
          var delFn = (typeof Store.deleteUserAsync === 'function') ? Store.deleteUserAsync : function (id) { return Promise.resolve(Store.deleteUser(id)); };
          Promise.resolve().then(function () {
            return delFn(delUid);
          }).then(function () {
            showToast((isEn() ? 'Deleted user ' : 'ลบบัญชีผู้ใช้ ') + delUname + (isEn() ? '' : ' แล้ว'), 'info');
            renderUsersView();
          }).catch(function (err) {
            showToast(err.message, 'error');
          });
        }
        return;
      }

      var activeBtn = e.target.closest('[data-toggle-active]');
      if (activeBtn) {
        var togFn = (typeof Store.updateUserAsync === 'function') ? Store.updateUserAsync : function (id, p) { return Promise.resolve(Store.updateUser(id, p)); };
        Promise.resolve().then(function () {
          return togFn(activeBtn.getAttribute('data-toggle-active'), {
            active: activeBtn.getAttribute('data-next-active') === 'true'
          });
        }).then(function () {
          showToast(isEn() ? 'User status updated' : 'อัปเดตสถานะบัญชีเรียบร้อย', 'success');
          renderUsersView();
        }).catch(function (err) {
          showToast(err.message, 'error');
        });
      }
    });

    document.addEventListener('change', function (e) {
      var quickSelect = e.target.closest('[data-quick-status]');
      if (quickSelect) {
        var recId = quickSelect.getAttribute('data-quick-status');
        try {
          Store.updateStatus(recId, quickSelect.value);
          showToast(recId + ' → ' + quickSelect.value, 'success');
          renderCurrentView();
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }

      var roleSelect = e.target.closest('[data-user-role-select]');
      if (roleSelect) {
        var roleFn = (typeof Store.updateUserAsync === 'function') ? Store.updateUserAsync : function (id, p) { return Promise.resolve(Store.updateUser(id, p)); };
        Promise.resolve().then(function () {
          return roleFn(roleSelect.getAttribute('data-user-role-select'), {
            role: roleSelect.value
          });
        }).then(function () {
          showToast(isEn() ? 'Role updated' : 'เปลี่ยนสิทธิ์ผู้ใช้เรียบร้อย', 'success');
          renderUsersView();
        }).catch(function (err) {
          showToast(err.message, 'error');
        });
      }
    });

    /* Export / Import / Reset */
    $('export-csv-btn').addEventListener('click', function () {
      try {
        var csv = Store.exportCsv();
        triggerDownload('active-philosophy-cutting-tool-qa-' + new Date().toISOString().slice(0, 10) + '.csv', csv, 'text/csv;charset=utf-8;');
        showToast(isEn() ? 'CSV exported' : 'ส่งออกไฟล์ CSV เรียบร้อย', 'success');
        if (ui.view === 'audit') renderAuditView();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    if ($('export-json-btn')) {
      $('export-json-btn').addEventListener('click', function () {
        try {
          var json = Store.exportJson();
          triggerDownload('active-philosophy-qa-backup-' + new Date().toISOString().slice(0, 10) + '.json', json, 'application/json');
          showToast(isEn() ? 'JSON backup saved' : 'สำรองข้อมูล JSON เรียบร้อย', 'success');
          if (ui.view === 'audit') renderAuditView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    if ($('import-json-input')) {
      $('import-json-input').addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            Store.importJson(String(reader.result || ''));
            showToast(isEn() ? 'JSON restored' : 'นำเข้าข้อมูล JSON สำเร็จ', 'success');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          } finally {
            e.target.value = '';
          }
        };
        reader.readAsText(file);
      });
    }

    if ($('reset-demo-btn')) {
      $('reset-demo-btn').addEventListener('click', function () {
        if (window.confirm(isEn() ? 'Reset all data to initial demo dataset?' : 'ต้องการรีเซ็ตข้อมูลทั้งหมดกลับเป็นข้อมูลตัวอย่างเริ่มต้นหรือไม่?')) {
          try {
            Store.resetDemoData();
            closeDrawer();
            showToast(isEn() ? 'Demo data reset' : 'รีเซ็ตข้อมูลกลับเป็นค่าเริ่มต้นแล้ว', 'info');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    }

    if ($('clear-data-btn')) {
      $('clear-data-btn').addEventListener('click', function () {
        if (window.confirm(isEn()
          ? 'Clear ALL sample test records and customer visits to start fresh? (User accounts will be kept.)'
          : 'ต้องการล้างข้อมูลผลทดสอบและนัดหมายลูกค้าทั้งหมด เพื่อเริ่มใช้งานจริงใช่ไหม? (บัญชีผู้ใช้จะยังอยู่ครบ)')) {
          try {
            Store.clearAllBusinessData();
            closeDrawer();
            showToast(isEn() ? 'All records and visits cleared' : 'ล้างข้อมูลตัวอย่างทั้งหมดเรียบร้อย พร้อมเริ่มใช้งานจริง', 'success');
            renderCurrentView();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    }
  }

  /* ---------- Init ---------- */
  if (typeof Store.onCloudStatus === 'function') {
    Store.onCloudStatus(updateCloudStatusChip);
  }
  populateSelectOptions();
  bindEvents();
  applyLanguage();
  syncAuthView();

  if (typeof setInterval === 'function') {
    setInterval(function () {
      if (!Store.getCurrentUser()) return;
      var modalOpen = document.querySelector('.modal-backdrop:not(.hidden)');
      if (modalOpen) return;
      if (typeof Store.syncFromCloud === 'function') {
        Store.syncFromCloud().then(function (ok) {
          updateCloudStatusChip();
          if (ok && Store.getCurrentUser()) renderCurrentView();
        });
      }
    }, 20000);
  }
})();
