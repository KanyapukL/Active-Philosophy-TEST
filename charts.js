/* ==========================================================================
   QA Pulse — Pure SVG & HTML Chart Renderers (Bilingual TH / EN)
   ========================================================================== */
(function (global) {
  'use strict';

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function lang() {
    return global.QAI18n ? global.QAI18n.getLang() : 'th';
  }

  function renderStatusDonut(container, analytics, onSelectStatus) {
    if (!container) return;
    var isEn = lang() === 'en';
    var statuses = ['Pass', 'Fail', 'In Progress', 'Re-test', 'Pending'];
    var total = analytics.total || 0;
    var radius = 64;
    var circumference = 2 * Math.PI * radius;
    var offset = 0;

    var circles = '';
    if (total === 0) {
      circles = '<circle cx="85" cy="85" r="' + radius + '" fill="none" stroke="#dbeafe" stroke-width="22"></circle>';
    } else {
      statuses.forEach(function (st) {
        var count = analytics.counts[st] || 0;
        if (count === 0) return;
        var segLen = (count / total) * circumference;
        var color = global.QAData.STATUS_META[st].color;
        var label = isEn ? global.QAData.STATUS_META[st].labelEn : global.QAData.STATUS_META[st].label;
        circles +=
          '<circle cx="85" cy="85" r="' + radius + '" fill="none" ' +
          'stroke="' + color + '" stroke-width="22" ' +
          'stroke-dasharray="' + segLen.toFixed(2) + ' ' + circumference.toFixed(2) + '" ' +
          'stroke-dashoffset="' + (-offset).toFixed(2) + '" ' +
          'style="cursor:pointer; transition: opacity 0.15s;" ' +
          'data-status="' + escHtml(st) + '">' +
          '<title>' + escHtml(label + ': ' + count) + '</title>' +
          '</circle>';
        offset += segLen;
      });
    }

    var legendHtml = statuses.map(function (st) {
      var meta = global.QAData.STATUS_META[st];
      var label = isEn ? meta.labelEn : meta.label;
      var count = analytics.counts[st] || 0;
      var pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return (
        '<div class="legend-item" data-status="' + escHtml(st) + '">' +
          '<div class="legend-left">' +
            '<span class="legend-swatch" style="background:' + meta.color + '"></span>' +
            '<span>' + escHtml(label) + '</span>' +
          '</div>' +
          '<div class="legend-right">' + count + ' <span style="color:#627d98;font-weight:500;">(' + pct + '%)</span></div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<div class="donut-layout">' +
        '<div class="donut-svg-wrap">' +
          '<svg width="170" height="170" viewBox="0 0 170 170" style="transform: rotate(-90deg);">' +
            circles +
          '</svg>' +
          '<div class="donut-center">' +
            '<strong>' + analytics.passRate + '%</strong>' +
            '<span>Pass Rate</span>' +
          '</div>' +
        '</div>' +
        '<div class="legend-list">' + legendHtml + '</div>' +
      '</div>';

    if (typeof onSelectStatus === 'function') {
      container.querySelectorAll('[data-status]').forEach(function (el) {
        el.addEventListener('click', function () {
          onSelectStatus(el.getAttribute('data-status'));
        });
      });
    }
  }

  function renderCategoryChart(container, analytics) {
    if (!container) return;
    var isEn = lang() === 'en';
    if (!analytics.categories.length) {
      container.innerHTML = '<div class="empty-state">' + (isEn ? 'No category data yet' : 'ยังไม่มีข้อมูลกลุ่มเครื่องมือตัด') + '</div>';
      return;
    }

    var rowsHtml = analytics.categories.map(function (cat) {
      var t = cat.total || 1;
      var pPct = (cat.Pass / t) * 100;
      var fPct = (cat.Fail / t) * 100;
      var oPct = (cat.other / t) * 100;
      return (
        '<div>' +
          '<div class="bar-row-head">' +
            '<strong>' + escHtml(cat.category) + '</strong>' +
            '<span style="color:#334e68;">' +
              (isEn ? 'Pass ' : 'ผ่าน ') + '<b style="color:#047857;">' + cat.Pass + '</b> · ' +
              (isEn ? 'Fail ' : 'ไม่ผ่าน ') + '<b style="color:#be123c;">' + cat.Fail + '</b> · ' +
              (isEn ? 'Active ' : 'รอดำเนินการ ') + '<b>' + cat.other + '</b> (' + (isEn ? 'Total ' : 'รวม ') + cat.total + ')' +
            '</span>' +
          '</div>' +
          '<div class="bar-track">' +
            '<div class="bar-seg-pass" style="width:' + pPct.toFixed(1) + '%"></div>' +
            '<div class="bar-seg-fail" style="width:' + fPct.toFixed(1) + '%"></div>' +
            '<div class="bar-seg-progress" style="width:' + oPct.toFixed(1) + '%"></div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML = '<div class="bar-chart-list">' + rowsHtml + '</div>';
  }

  function renderToolLifeComparison(container, analytics, onOpenRecord) {
    if (!container) return;
    var isEn = lang() === 'en';
    var items = analytics.comparisons || [];
    if (!items.length) {
      container.innerHTML = '<div class="empty-state">' + (isEn ? 'No customer tool life benchmarks yet' : 'ยังไม่มีข้อมูลเปรียบเทียบ Tool Life ลูกค้า') + '</div>';
      return;
    }

    var html = items.map(function (item) {
      var maxVal = Math.max(item.baseline, item.achieved, 1);
      var basePct = Math.round((item.baseline / maxVal) * 100);
      var achPct = Math.round((item.achieved / maxVal) * 100);
      var st = item.assessment.state;
      var achColor = st === 'achieved' ? '#10b981' : (st === 'not_achieved' ? '#f43f5e' : '#0284c7');
      var badgeCls = st === 'achieved' ? 'tl-achieved' : (st === 'not_achieved' ? 'tl-not-achieved' : 'tl-testing');
      var ct = item.costTime;
      var costBadge = (ct && ct.hasPriceData)
        ? '<span class="cost-pill ' + (ct.costDownPct >= 0 ? 'cost-save' : 'cost-warn') + '">' +
            (ct.costDownPct >= 0 ? 'Cost -' + ct.costDownPct + '%' : 'Cost +' + Math.abs(ct.costDownPct) + '%') +
          '</span>'
        : '';

      return (
        '<div class="tl-comp-row" data-open-drawer="' + escHtml(item.id) + '" style="cursor:pointer;">' +
          '<div class="tl-comp-head">' +
            '<div>' +
              '<strong>' + escHtml(item.customer) + '</strong> ' +
              '<span style="color:#627d98;font-size:12px;">· ' + escHtml(item.productName) + '</span>' +
            '</div>' +
            '<div style="display:flex;gap:5px;align-items:center;">' +
              costBadge +
              '<span class="badge ' + badgeCls + '">' + escHtml(item.assessment.label) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="tl-bars">' +
            '<div class="tl-bar-line">' +
              '<span class="tl-bar-label">' + (isEn ? 'Baseline' : 'เดิมลูกค้า') + '</span>' +
              '<div class="tl-bar-track"><div class="tl-bar-fill" style="width:' + basePct + '%;background:#94a3b8;"></div></div>' +
              '<span class="tl-bar-num">' + item.baseline.toLocaleString() + ' ' + escHtml(item.unit) + '</span>' +
            '</div>' +
            '<div class="tl-bar-line">' +
              '<span class="tl-bar-label">' + (isEn ? 'Our Result' : 'ผลทดสอบ') + '</span>' +
              '<div class="tl-bar-track"><div class="tl-bar-fill" style="width:' + achPct + '%;background:' + achColor + ';"></div></div>' +
              '<span class="tl-bar-num"><b>' + item.achieved.toLocaleString() + ' ' + escHtml(item.unit) + '</b></span>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML = '<div class="tl-comp-list">' + html + '</div>';
    if (typeof onOpenRecord === 'function') {
      container.querySelectorAll('[data-open-drawer]').forEach(function (el) {
        el.addEventListener('click', function () {
          onOpenRecord(el.getAttribute('data-open-drawer'));
        });
      });
    }
  }

  function renderTimelineChart(container, analytics) {
    if (!container) return;
    var isEn = lang() === 'en';
    var data = analytics.timeline || [];
    if (!data.length) {
      container.innerHTML = '<div class="empty-state">' + (isEn ? 'No daily trend data yet' : 'ยังไม่มีข้อมูลแนวโน้มรายวัน') + '</div>';
      return;
    }

    var width = 480;
    var height = 180;
    var padLeft = 28;
    var padBottom = 26;
    var padTop = 14;
    var chartW = width - padLeft - 14;
    var chartH = height - padTop - padBottom;

    var maxTotal = 1;
    data.forEach(function (d) {
      if (d.total > maxTotal) maxTotal = d.total;
    });

    var slotW = chartW / data.length;
    var barW = Math.min(34, Math.max(14, slotW * 0.54));

    var gridLines = '';
    for (var step = 0; step <= 2; step++) {
      var val = Math.round((maxTotal / 2) * step);
      var y = padTop + chartH - (chartH * (step / 2));
      gridLines +=
        '<line x1="' + padLeft + '" y1="' + y + '" x2="' + (width - 10) + '" y2="' + y + '" stroke="#dbeafe" stroke-dasharray="3 3" />' +
        '<text x="' + (padLeft - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10" fill="#627d98">' + val + '</text>';
    }

    var bars = data.map(function (d, idx) {
      var x = padLeft + idx * slotW + (slotW - barW) / 2;
      var passH = (d.Pass / maxTotal) * chartH;
      var failH = (d.Fail / maxTotal) * chartH;
      var otherH = (d.other / maxTotal) * chartH;

      var yPass = padTop + chartH - passH;
      var yFail = yPass - failH;
      var yOther = yFail - otherH;
      var shortDate = d.date.length >= 10 ? d.date.slice(5) : d.date;

      return (
        '<g>' +
          '<title>' + escHtml(d.date) + ': Pass ' + d.Pass + ', Fail ' + d.Fail + ', Other ' + d.other + '</title>' +
          (passH > 0 ? '<rect x="' + x + '" y="' + yPass + '" width="' + barW + '" height="' + passH + '" rx="3" fill="#10b981" />' : '') +
          (failH > 0 ? '<rect x="' + x + '" y="' + yFail + '" width="' + barW + '" height="' + failH + '" rx="3" fill="#f43f5e" />' : '') +
          (otherH > 0 ? '<rect x="' + x + '" y="' + yOther + '" width="' + barW + '" height="' + otherH + '" rx="3" fill="#0ea5e9" />' : '') +
          '<text x="' + (x + barW / 2) + '" y="' + (height - 6) + '" text-anchor="middle" font-size="10.5" fill="#334e68">' + escHtml(shortDate) + '</text>' +
        '</g>'
      );
    }).join('');

    container.innerHTML =
      '<svg viewBox="0 0 ' + width + ' ' + height + '" style="width:100%;height:auto;display:block;">' +
        gridLines +
        bars +
      '</svg>' +
      '<div style="display:flex;gap:14px;font-size:12px;color:#334e68;margin-top:8px;">' +
        '<span><span class="legend-swatch" style="display:inline-block;background:#10b981;margin-right:5px;"></span>Pass</span>' +
        '<span><span class="legend-swatch" style="display:inline-block;background:#f43f5e;margin-right:5px;"></span>Fail</span>' +
        '<span><span class="legend-swatch" style="display:inline-block;background:#0ea5e9;margin-right:5px;"></span>In Progress / Re-test / Pending</span>' +
      '</div>';
  }

  function renderDefectSummary(container, analytics) {
    if (!container) return;
    var isEn = lang() === 'en';
    var defects = analytics.defects || [];
    if (!defects.length) {
      container.innerHTML = '<div class="empty-state">' + (isEn ? 'No wear or failure reasons logged' : 'ยังไม่พบรายการสึกหรอ/ข้อบกพร่องที่บันทึกไว้') + '</div>';
      return;
    }
    var maxCount = defects[0].count || 1;
    var html = defects.slice(0, 6).map(function (d) {
      var pct = Math.round((d.count / maxCount) * 100);
      return (
        '<div class="defect-row">' +
          '<div class="defect-label">' + escHtml(d.reason) + '</div>' +
          '<div class="defect-bar-wrap"><div class="defect-bar-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="defect-count">' + d.count + '</div>' +
        '</div>'
      );
    }).join('');
    container.innerHTML = '<div class="defect-list">' + html + '</div>';
  }

  global.QACharts = {
    renderStatusDonut: renderStatusDonut,
    renderCategoryChart: renderCategoryChart,
    renderToolLifeComparison: renderToolLifeComparison,
    renderTimelineChart: renderTimelineChart,
    renderDefectSummary: renderDefectSummary
  };
})(typeof window !== 'undefined' ? window : globalThis);
