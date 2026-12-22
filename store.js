/* ==========================================================================
   QA Pulse — Active Philosophy (Thailand) Co., Ltd.
   State Management, Auth, RBAC (Admin/Staff/Viewer), Cost & Time Down
   ========================================================================== */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'qa_pulse_state_v6';
  var SESSION_KEY = 'qa_pulse_session_v1';

  function createMemoryStorage() {
    var mem = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
      setItem: function (k, v) { mem[k] = String(v); },
      removeItem: function (k) { delete mem[k]; }
    };
  }

  function getStorage() {
    try {
      if (typeof global.localStorage !== 'undefined' && global.localStorage !== null) {
        var probe = '__qa_probe__';
        global.localStorage.setItem(probe, '1');
        global.localStorage.removeItem(probe);
        return global.localStorage;
      }
    } catch (e) {
      // Fallback
    }
    return createMemoryStorage();
  }

  var storage = getStorage();

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function todayDate() {
    return new Date().toISOString().slice(0, 10);
  }

  function loadState() {
    var raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      var seed = global.QAData.createSeedState();
      storage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.records) || !Array.isArray(parsed.users)) {
        throw new Error('Invalid stored schema');
      }
      if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = [];
      if (!Array.isArray(parsed.visits)) parsed.visits = [];
      if (!Array.isArray(parsed.meetings)) parsed.meetings = [];
      if (!Array.isArray(parsed.trash)) parsed.trash = [];
      return parsed;
    } catch (e) {
      var fallback = global.QAData.createSeedState();
      storage.setItem(STORAGE_KEY, JSON.stringify(fallback));
      return fallback;
    }
  }

  var state = loadState();
  var currentUserId = storage.getItem(SESSION_KEY) || null;
  var Cloud = global.QACloud || null;
  var cloudStatus = (Cloud && Cloud.isAvailable()) ? 'syncing' : 'offline';
  var cloudListeners = [];
  var pendingWrites = 0;

  function notifyCloudChange() {
    cloudListeners.forEach(function (cb) {
      try { cb(cloudStatus); } catch (e) {}
    });
  }

  function setCloudStatus(next) {
    if (cloudStatus !== next) {
      cloudStatus = next;
      notifyCloudChange();
    }
  }

  function isSchemaMissingErr(err) {
    if (!err) return false;
    var msg = String(err.message || '');
    return err.status === 404 || err.code === 'PGRST202' || err.code === 'PGRST205' || err.code === '42P01' || err.code === '42501' || msg.indexOf('Could not find') !== -1 || msg.indexOf('permission denied') !== -1;
  }

  function pushCloud(promiseFactory) {
    if (!Cloud || !Cloud.isAvailable()) return;
    pendingWrites++;
    try {
      Promise.resolve().then(promiseFactory).then(function () {
        pendingWrites = Math.max(0, pendingWrites - 1);
        setCloudStatus('connected');
      }).catch(function (err) {
        pendingWrites = Math.max(0, pendingWrites - 1);
        if (isSchemaMissingErr(err)) setCloudStatus('setup_needed');
        else setCloudStatus('offline');
      });
    } catch (e) {
      pendingWrites = Math.max(0, pendingWrites - 1);
    }
  }

  function saveState() {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      throw new Error('พื้นที่จัดเก็บบนเบราว์เซอร์เต็ม (กรุณาลบรูปขนาดใหญ่หรือสำรองข้อมูล JSON)');
    }
  }

  function getCurrentUser() {
    if (!currentUserId) return null;
    for (var i = 0; i < state.users.length; i++) {
      if (state.users[i].id === currentUserId && state.users[i].active) {
        return clone(state.users[i]);
      }
    }
    currentUserId = null;
    storage.removeItem(SESSION_KEY);
    return null;
  }

  function requireAuth() {
    var user = getCurrentUser();
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนทำรายการ / Please sign in first');
    return user;
  }

  function requireEditor() {
    var user = requireAuth();
    if (user.role !== 'Admin' && user.role !== 'User' && user.role !== 'Staff') {
      throw new Error('บัญชีผู้ใช้งานทั่วไป (Viewer) สามารถดูและดาวน์โหลดรายงานได้เท่านั้น');
    }
    return user;
  }

  function requireAdmin() {
    var user = requireAuth();
    if (user.role !== 'Admin') {
      throw new Error('สิทธิ์ไม่เพียงพอ: เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น');
    }
    return user;
  }

  function appendAudit(actor, action, targetId, summary) {
    var entry = {
      id: 'LOG-' + Date.now().toString(36).toUpperCase(),
      timestamp: nowIso(),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: action,
      targetId: targetId || '-',
      summary: summary
    };
    state.auditLogs.unshift(entry);
    if (state.auditLogs.length > 500) {
      state.auditLogs = state.auditLogs.slice(0, 500);
    }
    pushCloud(function () { return Cloud.insertAuditLog(entry); });
    return entry;
  }

  function getToolLifeAssessment(record) {
    var baseline = Number(record.customerToolLife || 0);
    var achieved = Number(record.achievedToolLife || 0);
    var unit = record.toolLifeUnit || 'holes';

    if (baseline <= 0) {
      return {
        state: 'no_target',
        pct: 0,
        diff: 0,
        label: 'ไม่ระบุเป้าเดิม',
        unit: unit
      };
    }

    var pct = Math.round((achieved / baseline) * 100);
    var diff = achieved - baseline;

    if (achieved >= baseline) {
      return {
        state: 'achieved',
        pct: pct,
        diff: diff,
        label: 'Achieved (' + pct + '%)',
        unit: unit
      };
    }

    if (record.status === 'Pending' || record.status === 'In Progress') {
      return {
        state: 'testing',
        pct: pct,
        diff: diff,
        label: 'Testing (' + pct + '%)',
        unit: unit
      };
    }

    return {
      state: 'not_achieved',
      pct: pct,
      diff: diff,
      label: 'Not Achieved (' + pct + '%)',
      unit: unit
    };
  }

  function normalizeVolumeMode(mode, monthlyVol) {
    if (mode === 'new_tools' || mode === 'old_tools' || mode === 'work_units') {
      return mode;
    }
    return (monthlyVol > 0 && monthlyVol <= 50) ? 'new_tools' : 'work_units';
  }

  function getCostTimeAssessment(record) {
    var custPrice = Number(record.customerToolPrice || 0);
    var ourPrice = Number(record.ourToolPrice || 0);
    var custLife = Number(record.customerToolLife || 0);
    var ourLife = Number(record.achievedToolLife || 0);
    var custCycle = Number(record.customerCycleTimeSec || 0);
    var ourCycle = Number(record.ourCycleTimeSec || 0);
    var monthlyVol = Number(record.monthlyVolume || 0);
    var volMode = normalizeVolumeMode(record.monthlyVolumeMode, monthlyVol);

    var effectiveMonthlyUnits = 0;
    if (monthlyVol > 0) {
      if (volMode === 'new_tools') {
        effectiveMonthlyUnits = ourLife > 0 ? monthlyVol * ourLife : 0;
      } else if (volMode === 'old_tools') {
        effectiveMonthlyUnits = custLife > 0 ? monthlyVol * custLife : 0;
      } else {
        effectiveMonthlyUnits = monthlyVol;
      }
    }

    var effectiveToolPcsPerMonth = (ourLife > 0 && effectiveMonthlyUnits > 0)
      ? Math.round((effectiveMonthlyUnits / ourLife) * 10) / 10
      : 0;

    var hasPriceData = custPrice > 0 && ourPrice > 0 && custLife > 0 && ourLife > 0;
    var custCostPerUnit = hasPriceData ? custPrice / custLife : 0;
    var ourCostPerUnit = hasPriceData ? ourPrice / ourLife : 0;
    var costSavedPerUnit = hasPriceData ? custCostPerUnit - ourCostPerUnit : 0;
    var costDownPct = (hasPriceData && custCostPerUnit > 0)
      ? Math.round(((costSavedPerUnit / custCostPerUnit) * 100) * 10) / 10
      : 0;
    var custCostForOurLife = hasPriceData ? Math.round(custCostPerUnit * ourLife) : 0;
    var moneySavedPerLife = hasPriceData ? Math.round(costSavedPerUnit * ourLife) : 0;
    var moneySavedPerMonth = (hasPriceData && effectiveMonthlyUnits > 0)
      ? Math.round(costSavedPerUnit * effectiveMonthlyUnits)
      : 0;

    var lifeDiffPct = (custLife > 0 && ourLife > 0)
      ? Math.round(((ourLife - custLife) / custLife) * 1000) / 10
      : 0;

    var hasTimeData = custCycle > 0 && ourCycle > 0;
    var timeSavedPerUnitSec = hasTimeData ? Math.round((custCycle - ourCycle) * 100) / 100 : 0;
    var timeDownPct = (hasTimeData && custCycle > 0)
      ? Math.round(((timeSavedPerUnitSec / custCycle) * 100) * 10) / 10
      : 0;
    var timeSavedPerLifeMin = hasTimeData && ourLife > 0
      ? Math.round(((timeSavedPerUnitSec * ourLife) / 60) * 10) / 10
      : 0;
    var timeSavedPerMonthMin = (hasTimeData && effectiveMonthlyUnits > 0)
      ? Math.round(((timeSavedPerUnitSec * effectiveMonthlyUnits) / 60) * 10) / 10
      : 0;

    return {
      hasPriceData: hasPriceData,
      custCostPerUnit: custCostPerUnit,
      ourCostPerUnit: ourCostPerUnit,
      costSavedPerUnit: costSavedPerUnit,
      costDownPct: costDownPct,
      custCostForOurLife: custCostForOurLife,
      moneySavedPerLife: moneySavedPerLife,
      moneySavedPerMonth: moneySavedPerMonth,
      lifeDiffPct: lifeDiffPct,
      hasTimeData: hasTimeData,
      timeSavedPerUnitSec: timeSavedPerUnitSec,
      timeDownPct: timeDownPct,
      timeSavedPerLifeMin: timeSavedPerLifeMin,
      timeSavedPerMonthMin: timeSavedPerMonthMin,
      monthlyVolume: monthlyVol,
      monthlyVolumeMode: volMode,
      effectiveMonthlyUnits: effectiveMonthlyUnits,
      effectiveToolPcsPerMonth: effectiveToolPcsPerMonth
    };
  }

  function login(username, password) {
    var cleanUser = String(username || '').trim().toLowerCase();
    var cleanPass = String(password || '');
    if (!cleanUser || !cleanPass) {
      return { ok: false, error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' };
    }
    var hash = global.QAData.sha256Hex(cleanPass);
    for (var i = 0; i < state.users.length; i++) {
      var u = state.users[i];
      if (u.username.toLowerCase() === cleanUser) {
        if (!u.active) {
          return { ok: false, error: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อ Admin' };
        }
        if (u.passwordHash !== hash) {
          return { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
        }
        u.lastLogin = nowIso();
        currentUserId = u.id;
        storage.setItem(SESSION_KEY, u.id);
        appendAudit(u, 'LOGIN', u.id, 'เข้าสู่ระบบสำเร็จ (' + u.role + ')');
        saveState();
        return { ok: true, user: clone(u) };
      }
    }
    return { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }

  function logout() {
    var user = getCurrentUser();
    if (user) {
      appendAudit(user, 'LOGOUT', user.id, 'ออกจากระบบ');
      saveState();
    }
    currentUserId = null;
    storage.removeItem(SESSION_KEY);
  }

  function nextRecordId() {
    var year = new Date().getFullYear();
    var maxNum = 0;
    var all = (state.records || []).concat(
      (state.trash || []).filter(function (t) { return t && t.trashType === 'record'; }).map(function (t) { return t.item; })
    );
    all.forEach(function (r) {
      if (!r || !r.id) return;
      var m = String(r.id).match(/(\d+)$/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    var next = String(maxNum + 1);
    while (next.length < 3) next = '0' + next;
    return 'QA-' + year + '-' + next;
  }

  function sanitizeScore(val) {
    var num = Number(val);
    if (isNaN(num)) return 0;
    return Math.max(0, Math.min(100, Math.round(num)));
  }

  function sanitizeNonNeg(val) {
    var num = Number(val);
    if (isNaN(num) || num < 0) return 0;
    return Math.round(num * 100) / 100;
  }

  function sanitizeImages(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (img) {
      return img && img.dataUrl;
    }).map(function (img, idx) {
      return {
        id: img.id || ('IMG-' + Date.now().toString(36).toUpperCase() + '-' + idx),
        name: String(img.name || 'inspection.jpg'),
        caption: String(img.caption || '').trim(),
        dataUrl: String(img.dataUrl),
        uploadedAt: img.uploadedAt || nowIso()
      };
    });
  }

  function getRecords() {
    requireAuth();
    return clone(state.records);
  }

  function getRecordById(id) {
    requireAuth();
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === id) return clone(state.records[i]);
    }
    return null;
  }

  function getCustomers() {
    var map = {};
    state.records.forEach(function (r) {
      if (r.customer && String(r.customer).trim()) {
        map[String(r.customer).trim()] = true;
      }
    });
    (state.visits || []).forEach(function (v) {
      if (v.customerCompany && String(v.customerCompany).trim()) {
        map[String(v.customerCompany).trim()] = true;
      }
    });
    (state.meetings || []).forEach(function (m) {
      if (m.customerCompany && String(m.customerCompany).trim()) {
        map[String(m.customerCompany).trim()] = true;
      }
    });
    return Object.keys(map).sort();
  }

  function createRecord(payload) {
    var actor = requireEditor();
    var customer = String(payload.customer || '').trim();
    var productName = String(payload.productName || '').trim();
    var sku = String(payload.sku || '').trim() || 'TBD';
    if (!customer || !productName) {
      throw new Error('กรุณาระบุชื่อลูกค้า และชื่อสินค้า (Drill/Tool)');
    }

    var checklistItems = Array.isArray(payload.checklist) && payload.checklist.length > 0
      ? payload.checklist.map(function (c, idx) {
          return {
            id: c.id || ('c' + (idx + 1)),
            label: String(c.label || '').trim(),
            done: Boolean(c.done)
          };
        }).filter(function (c) { return c.label; })
      : [
          { id: 'c1', label: 'ตรวจสอบขนาดรูเจาะและผิวงานตามสเปกลูกค้า', done: false },
          { id: 'c2', label: 'วัดค่าการสึกหรอ Flank Wear (VB)', done: false }
        ];

    var unit = global.QAData.TOOL_LIFE_UNITS.indexOf(payload.toolLifeUnit) !== -1
      ? payload.toolLifeUnit
      : 'holes';

    var record = {
      id: nextRecordId(),
      customer: customer,
      productName: productName,
      sku: sku,
      category: payload.category || global.QAData.CATEGORIES[0],
      testType: payload.testType || global.QAData.TEST_TYPES[0],
      workpieceMaterial: String(payload.workpieceMaterial || '').trim(),
      cuttingCondition: String(payload.cuttingCondition || '').trim(),
      customerToolLife: sanitizeNonNeg(payload.customerToolLife),
      achievedToolLife: sanitizeNonNeg(payload.achievedToolLife),
      toolLifeUnit: unit,
      customerToolPrice: sanitizeNonNeg(payload.customerToolPrice),
      ourToolPrice: sanitizeNonNeg(payload.ourToolPrice),
      customerCycleTimeSec: sanitizeNonNeg(payload.customerCycleTimeSec),
      ourCycleTimeSec: sanitizeNonNeg(payload.ourCycleTimeSec),
      monthlyVolume: sanitizeNonNeg(payload.monthlyVolume),
      monthlyVolumeMode: normalizeVolumeMode(payload.monthlyVolumeMode, sanitizeNonNeg(payload.monthlyVolume)),
      status: global.QAData.STATUS_META[payload.status] ? payload.status : 'Pending',
      priority: global.QAData.PRIORITY_META[payload.priority] ? payload.priority : 'Medium',
      score: sanitizeScore(payload.score),
      defectReason: String(payload.defectReason || '').trim(),
      tester: String(payload.tester || actor.name).trim(),
      testedAt: payload.testedAt || todayDate(),
      updatedAt: nowIso(),
      linkedMeetingId: String(payload.linkedMeetingId || '').trim(),
      images: sanitizeImages(payload.images),
      checklist: checklistItems,
      notes: []
    };

    if (payload.initialNote && String(payload.initialNote).trim()) {
      record.notes.push({
        id: 'N-' + Date.now().toString(36).toUpperCase(),
        author: actor.name,
        role: actor.role,
        text: String(payload.initialNote).trim(),
        createdAt: nowIso()
      });
    }

    var tl = getToolLifeAssessment(record);
    state.records.unshift(record);
    if (record.linkedMeetingId && Array.isArray(state.meetings)) {
      for (var mi = 0; mi < state.meetings.length; mi++) {
        var mtg = state.meetings[mi];
        if (mtg.id === record.linkedMeetingId) {
          if (!Array.isArray(mtg.linkedTrialIds)) mtg.linkedTrialIds = mtg.linkedTrialId ? [mtg.linkedTrialId] : [];
          if (mtg.linkedTrialIds.indexOf(record.id) === -1) mtg.linkedTrialIds.push(record.id);
          if (!mtg.linkedTrialId) mtg.linkedTrialId = record.id;
          if (mtg.status === 'Open' || mtg.status === 'Quoted') mtg.status = 'Trial';
          mtg.updatedAt = nowIso();
          pushCloud(function (mCopy) { return function () { return Cloud.upsertMeeting(mCopy); }; }(clone(mtg)));
          break;
        }
      }
    }
    appendAudit(
      actor,
      'CREATE_RECORD',
      record.id,
      'สร้างผลทดสอบ ' + record.id + ' สำหรับลูกค้า ' + record.customer + ' (' + record.productName + ') · ' + tl.label
    );
    saveState();
    pushCloud(function () { return Cloud.upsertRecord(record); });
    return clone(record);
  }

  function updateRecord(id, patch) {
    var actor = requireEditor();
    var target = null;
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === id) {
        target = state.records[i];
        break;
      }
    }
    if (!target) throw new Error('ไม่พบรายการทดสอบที่ต้องการแก้ไข');

    var changes = [];
    if (patch.customer !== undefined) {
      var nextCust = String(patch.customer).trim();
      if (!nextCust) throw new Error('ชื่อลูกค้าห้ามว่าง');
      if (nextCust !== target.customer) {
        changes.push('ลูกค้า: ' + target.customer + ' → ' + nextCust);
        target.customer = nextCust;
      }
    }
    if (patch.productName !== undefined) {
      var nextName = String(patch.productName).trim();
      if (!nextName) throw new Error('ชื่อสินค้าห้ามว่าง');
      if (nextName !== target.productName) {
        changes.push('สินค้า: ' + target.productName + ' → ' + nextName);
        target.productName = nextName;
      }
    }
    if (patch.sku !== undefined) {
      var nextSku = String(patch.sku).trim();
      if (!nextSku) throw new Error('รหัส SKU / Batch ห้ามว่าง');
      if (nextSku !== target.sku) {
        changes.push('SKU: ' + target.sku + ' → ' + nextSku);
        target.sku = nextSku;
      }
    }
    if (patch.category && patch.category !== target.category) {
      changes.push('หมวดหมู่: ' + target.category + ' → ' + patch.category);
      target.category = patch.category;
    }
    if (patch.testType && patch.testType !== target.testType) {
      changes.push('ประเภททดสอบ: ' + target.testType + ' → ' + patch.testType);
      target.testType = patch.testType;
    }
    if (patch.workpieceMaterial !== undefined) {
      var nextMat = String(patch.workpieceMaterial).trim();
      if (nextMat !== (target.workpieceMaterial || '')) {
        changes.push('วัสดุชิ้นงาน: ' + nextMat);
        target.workpieceMaterial = nextMat;
      }
    }
    if (patch.cuttingCondition !== undefined) {
      var nextCond = String(patch.cuttingCondition).trim();
      if (nextCond !== (target.cuttingCondition || '')) {
        changes.push('อัปเดต Cutting Condition');
        target.cuttingCondition = nextCond;
      }
    }
    if (patch.customerToolLife !== undefined) {
      var nextBase = sanitizeNonNeg(patch.customerToolLife);
      if (nextBase !== Number(target.customerToolLife || 0)) {
        changes.push('เป้า Tool Life ลูกค้า: ' + target.customerToolLife + ' → ' + nextBase);
        target.customerToolLife = nextBase;
      }
    }
    if (patch.achievedToolLife !== undefined) {
      var nextAch = sanitizeNonNeg(patch.achievedToolLife);
      if (nextAch !== Number(target.achievedToolLife || 0)) {
        changes.push('Tool Life ที่ทำได้: ' + target.achievedToolLife + ' → ' + nextAch);
        target.achievedToolLife = nextAch;
      }
    }
    if (patch.toolLifeUnit && global.QAData.TOOL_LIFE_UNITS.indexOf(patch.toolLifeUnit) !== -1 && patch.toolLifeUnit !== target.toolLifeUnit) {
      changes.push('หน่วย: ' + target.toolLifeUnit + ' → ' + patch.toolLifeUnit);
      target.toolLifeUnit = patch.toolLifeUnit;
    }
    if (patch.customerToolPrice !== undefined) target.customerToolPrice = sanitizeNonNeg(patch.customerToolPrice);
    if (patch.ourToolPrice !== undefined) target.ourToolPrice = sanitizeNonNeg(patch.ourToolPrice);
    if (patch.customerCycleTimeSec !== undefined) target.customerCycleTimeSec = sanitizeNonNeg(patch.customerCycleTimeSec);
    if (patch.ourCycleTimeSec !== undefined) target.ourCycleTimeSec = sanitizeNonNeg(patch.ourCycleTimeSec);
    if (patch.monthlyVolume !== undefined) target.monthlyVolume = sanitizeNonNeg(patch.monthlyVolume);
    if (patch.monthlyVolumeMode !== undefined) {
      target.monthlyVolumeMode = normalizeVolumeMode(patch.monthlyVolumeMode, Number(target.monthlyVolume || 0));
    }

    if (patch.status && global.QAData.STATUS_META[patch.status] && patch.status !== target.status) {
      changes.push('สถานะ: ' + target.status + ' → ' + patch.status);
      target.status = patch.status;
    }
    if (patch.priority && global.QAData.PRIORITY_META[patch.priority] && patch.priority !== target.priority) {
      changes.push('ความสำคัญ: ' + target.priority + ' → ' + patch.priority);
      target.priority = patch.priority;
    }
    if (patch.score !== undefined) {
      var nextScore = sanitizeScore(patch.score);
      if (nextScore !== target.score) {
        changes.push('คะแนน: ' + target.score + ' → ' + nextScore);
        target.score = nextScore;
      }
    }
    if (patch.defectReason !== undefined) {
      var nextDefect = String(patch.defectReason).trim();
      if (nextDefect !== (target.defectReason || '')) {
        changes.push('สาเหตุ/การสึกหรอ: ' + (nextDefect || '(ล้างค่า)'));
        target.defectReason = nextDefect;
      }
    }
    if (patch.tester !== undefined) {
      var nextTester = String(patch.tester).trim() || target.tester;
      if (nextTester !== target.tester) {
        changes.push('ผู้ทดสอบ: ' + target.tester + ' → ' + nextTester);
        target.tester = nextTester;
      }
    }
    if (patch.testedAt && patch.testedAt !== target.testedAt) {
      changes.push('วันที่ทดสอบ: ' + target.testedAt + ' → ' + patch.testedAt);
      target.testedAt = patch.testedAt;
    }
    if (Array.isArray(patch.images)) {
      var nextImages = sanitizeImages(patch.images);
      if (nextImages.length !== (target.images || []).length) {
        changes.push('อัปเดตรูปภาพ (' + nextImages.length + ' รูป)');
      }
      target.images = nextImages;
    }
    if (Array.isArray(patch.checklist)) {
      target.checklist = patch.checklist.map(function (c, idx) {
        return {
          id: c.id || ('c' + (idx + 1)),
          label: String(c.label || '').trim(),
          done: Boolean(c.done)
        };
      }).filter(function (c) { return c.label; });
      changes.push('อัปเดตรายการตรวจเช็ก (' + target.checklist.length + ' ข้อ)');
    }

    target.updatedAt = nowIso();
    if (changes.length > 0) {
      appendAudit(actor, 'UPDATE_RECORD', target.id, 'แก้ไข ' + target.id + ': ' + changes.join(' | '));
      saveState();
      pushCloud(function () { return Cloud.upsertRecord(target); });
    }
    return clone(target);
  }

  function updateCostTime(id, payload) {
    var actor = requireEditor();
    var target = null;
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === id) {
        target = state.records[i];
        break;
      }
    }
    if (!target) throw new Error('ไม่พบรายการทดสอบ');

    target.customerToolPrice = sanitizeNonNeg(payload.customerToolPrice);
    target.ourToolPrice = sanitizeNonNeg(payload.ourToolPrice);
    target.customerCycleTimeSec = sanitizeNonNeg(payload.customerCycleTimeSec);
    target.ourCycleTimeSec = sanitizeNonNeg(payload.ourCycleTimeSec);
    target.monthlyVolume = sanitizeNonNeg(payload.monthlyVolume);
    target.monthlyVolumeMode = normalizeVolumeMode(payload.monthlyVolumeMode, target.monthlyVolume);
    target.updatedAt = nowIso();

    var ct = getCostTimeAssessment(target);
    appendAudit(
      actor,
      'UPDATE_COST_TIME',
      target.id,
      'คำนวณ Cost/Time Down ' + target.id + ': Cost Down ' + ct.costDownPct + '% · Time Down ' + ct.timeDownPct + '%'
    );
    saveState();
    pushCloud(function () { return Cloud.upsertRecord(target); });
    return clone(target);
  }

  function updateStatus(id, newStatus) {
    var actor = requireEditor();
    if (!global.QAData.STATUS_META[newStatus]) {
      throw new Error('สถานะไม่ถูกต้อง');
    }
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === id) {
        var rec = state.records[i];
        var oldStatus = rec.status;
        if (oldStatus === newStatus) return clone(rec);
        rec.status = newStatus;
        rec.updatedAt = nowIso();
        appendAudit(
          actor,
          'STATUS_CHANGE',
          rec.id,
          'เปลี่ยนสถานะ ' + rec.id + ' (' + rec.customer + ') จาก ' + oldStatus + ' → ' + newStatus
        );
        saveState();
        pushCloud(function () { return Cloud.upsertRecord(rec); });
        return clone(rec);
      }
    }
    throw new Error('ไม่พบรายการทดสอบ');
  }

  function toggleChecklistItem(recordId, itemId) {
    var actor = requireEditor();
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === recordId) {
        var rec = state.records[i];
        for (var j = 0; j < rec.checklist.length; j++) {
          if (rec.checklist[j].id === itemId) {
            rec.checklist[j].done = !rec.checklist[j].done;
            rec.updatedAt = nowIso();
            appendAudit(
              actor,
              'UPDATE_RECORD',
              rec.id,
              (rec.checklist[j].done ? 'ติ๊กผ่าน' : 'ยกเลิกติ๊กผ่าน') + ' "' + rec.checklist[j].label + '"'
            );
            saveState();
            pushCloud(function () { return Cloud.upsertRecord(rec); });
            return clone(rec);
          }
        }
      }
    }
    throw new Error('ไม่พบหัวข้อตรวจเช็ก');
  }

  function addNote(recordId, text) {
    var actor = requireEditor();
    var clean = String(text || '').trim();
    if (!clean) throw new Error('กรุณากรอกข้อความหมายเหตุ');

    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === recordId) {
        var rec = state.records[i];
        var note = {
          id: 'N-' + Date.now().toString(36).toUpperCase(),
          author: actor.name,
          role: actor.role,
          text: clean,
          createdAt: nowIso()
        };
        rec.notes.push(note);
        rec.updatedAt = nowIso();
        appendAudit(
          actor,
          'ADD_NOTE',
          rec.id,
          'เพิ่มหมายเหตุใน ' + rec.productName + ': ' + clean.slice(0, 90)
        );
        saveState();
        pushCloud(function () { return Cloud.upsertRecord(rec); });
        return clone(rec);
      }
    }
    throw new Error('ไม่พบรายการทดสอบ');
  }

  function addImage(recordId, imgPayload) {
    var actor = requireEditor();
    if (!imgPayload || !imgPayload.dataUrl) {
      throw new Error('ไม่พบข้อมูลรูปภาพ');
    }
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === recordId) {
        var rec = state.records[i];
        if (!Array.isArray(rec.images)) rec.images = [];
        var img = {
          id: 'IMG-' + Date.now().toString(36).toUpperCase(),
          name: String(imgPayload.name || 'tool-photo.jpg'),
          caption: String(imgPayload.caption || '').trim(),
          dataUrl: String(imgPayload.dataUrl),
          uploadedAt: nowIso()
        };
        rec.images.push(img);
        rec.updatedAt = nowIso();
        appendAudit(
          actor,
          'ADD_IMAGE',
          rec.id,
          'อัปโหลดรูปภาพ "' + img.name + '" ใน ' + rec.id
        );
        saveState();
        pushCloud(function () { return Cloud.upsertRecord(rec); });
        return clone(rec);
      }
    }
    throw new Error('ไม่พบรายการทดสอบ');
  }

  function removeImage(recordId, imageId) {
    var actor = requireEditor();
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === recordId) {
        var rec = state.records[i];
        var imgs = rec.images || [];
        for (var j = 0; j < imgs.length; j++) {
          if (imgs[j].id === imageId) {
            var removed = imgs.splice(j, 1)[0];
            rec.updatedAt = nowIso();
            appendAudit(actor, 'REMOVE_IMAGE', rec.id, 'ลบรูปภาพ "' + removed.name + '" ออกจาก ' + rec.id);
            saveState();
            pushCloud(function () { return Cloud.upsertRecord(rec); });
            return clone(rec);
          }
        }
      }
    }
    throw new Error('ไม่พบรูปภาพที่ต้องการลบ');
  }

  function pushToTrash(entry) {
    if (!Array.isArray(state.trash)) state.trash = [];
    state.trash = state.trash.filter(function (t) {
      return !(t && t.trashType === entry.trashType && t.id === entry.id && (t.parentId || '') === (entry.parentId || ''));
    });
    state.trash.unshift(entry);
  }

  function deleteRecord(id) {
    var actor = requireEditor();
    for (var i = 0; i < state.records.length; i++) {
      if (state.records[i].id === id) {
        var removed = state.records.splice(i, 1)[0];
        var delIso = nowIso();
        removed.deletedAt = delIso;
        removed.deletedBy = actor.name;
        removed.deletedByRole = actor.role;
        removed.updatedAt = delIso;
        pushToTrash({
          trashType: 'record',
          id: removed.id,
          deletedAt: delIso,
          deletedBy: actor.name,
          deletedByRole: actor.role,
          item: clone(removed)
        });
        appendAudit(
          actor,
          'DELETE_RECORD',
          removed.id,
          'ลบรายการทดสอบ ' + removed.id + ' (' + removed.customer + ' - ' + removed.productName + ') → เก็บในถังขยะ Admin'
        );
        saveState();
        pushCloud(function () { return Cloud.upsertRecord(removed); });
        return true;
      }
    }
    throw new Error('ไม่พบรายการทดสอบที่ต้องการลบ');
  }

  function getUsers() {
    requireAdmin();
    return state.users.map(function (u) {
      return {
        id: u.id,
        username: u.username,
        name: u.name,
        role: u.role,
        department: u.department,
        active: u.active,
        lastLogin: u.lastLogin
      };
    });
  }

  function createUser(payload) {
    var actor = requireAdmin();
    var username = String(payload.username || '').trim().toLowerCase();
    var name = String(payload.name || '').trim();
    var password = String(payload.password || '');
    var role = (payload.role === 'Admin' || payload.role === 'Viewer') ? payload.role : 'User';
    var department = String(payload.department || 'QA Team').trim();

    if (!username || !name || password.length < 4) {
      throw new Error('กรุณากรอกชื่อผู้ใช้ ชื่อ-นามสกุล และรหัสผ่านอย่างน้อย 4 ตัวอักษร');
    }
    for (var i = 0; i < state.users.length; i++) {
      if (state.users[i].username.toLowerCase() === username) {
        throw new Error('ชื่อผู้ใช้ "' + username + '" มีอยู่ในระบบแล้ว');
      }
    }

    var newUser = {
      id: 'USR-' + String(state.users.length + 1).padStart(2, '0') + '-' + Date.now().toString(36).slice(-3).toUpperCase(),
      username: username,
      passwordHash: global.QAData.sha256Hex(password),
      name: name,
      role: role,
      department: department,
      active: true,
      lastLogin: null
    };
    state.users.push(newUser);
    appendAudit(actor, 'CREATE_USER', newUser.id, 'เพิ่มผู้ใช้งานใหม่ ' + newUser.username + ' (' + newUser.role + ')');
    saveState();
    return clone(newUser);
  }

  function updateUser(userId, patch) {
    var actor = requireAdmin();
    var target = null;
    for (var i = 0; i < state.users.length; i++) {
      if (state.users[i].id === userId) {
        target = state.users[i];
        break;
      }
    }
    if (!target) throw new Error('ไม่พบผู้ใช้งาน');

    if (target.id === actor.id) {
      if (patch.active === false) {
        throw new Error('ไม่สามารถระงับบัญชีตัวเองที่กำลังใช้งานอยู่ได้');
      }
      if (patch.role && patch.role !== 'Admin') {
        throw new Error('ไม่สามารถลดสิทธิ์ตัวเองจาก Admin ได้');
      }
    }

    var changes = [];
    if (patch.name !== undefined) {
      var nextName = String(patch.name || '').trim();
      if (!nextName) throw new Error('กรุณาระบุชื่อ-นามสกุล');
      if (nextName !== target.name) {
        changes.push('ชื่อ: ' + target.name + ' → ' + nextName);
        target.name = nextName;
      }
    }
    if (patch.username !== undefined) {
      var nextUsername = String(patch.username || '').trim().toLowerCase();
      if (!nextUsername) throw new Error('กรุณาระบุ Username');
      for (var uIdx = 0; uIdx < state.users.length; uIdx++) {
        if (state.users[uIdx].id !== target.id && state.users[uIdx].username.toLowerCase() === nextUsername) {
          throw new Error('ชื่อผู้ใช้ "' + nextUsername + '" มีอยู่ในระบบแล้ว');
        }
      }
      if (nextUsername !== target.username) {
        changes.push('Username: ' + target.username + ' → ' + nextUsername);
        target.username = nextUsername;
      }
    }
    if (patch.department !== undefined) {
      var nextDept = String(patch.department || '').trim();
      if (nextDept !== (target.department || '')) {
        changes.push('แผนก: ' + (target.department || '-') + ' → ' + (nextDept || '-'));
        target.department = nextDept;
      }
    }
    if (patch.role && (patch.role === 'Admin' || patch.role === 'User' || patch.role === 'Viewer') && patch.role !== target.role) {
      changes.push('สิทธิ์: ' + target.role + ' → ' + patch.role);
      target.role = patch.role;
    }
    if (typeof patch.active === 'boolean' && patch.active !== target.active) {
      changes.push('สถานะบัญชี: ' + (patch.active ? 'เปิดใช้งาน' : 'ระงับใช้งาน'));
      target.active = patch.active;
    }
    if (patch.newPassword && String(patch.newPassword).length >= 4) {
      target.passwordHash = global.QAData.sha256Hex(String(patch.newPassword));
      changes.push('รีเซ็ตรหัสผ่านใหม่');
    }

    if (changes.length > 0) {
      appendAudit(actor, 'UPDATE_USER', target.id, 'อัปเดตบัญชี ' + target.username + ': ' + changes.join(', '));
      saveState();
    }
    return clone(target);
  }

  function deleteUser(userId) {
    var actor = requireAdmin();
    if (userId === actor.id) {
      throw new Error('ไม่สามารถลบบัญชีตัวเองที่กำลังใช้งานอยู่ได้');
    }
    for (var i = 0; i < state.users.length; i++) {
      if (state.users[i].id === userId) {
        var removed = state.users.splice(i, 1)[0];
        appendAudit(actor, 'DELETE_USER', removed.id, 'ลบบัญชีผู้ใช้ ' + removed.username + ' (' + removed.role + ')');
        saveState();
        return true;
      }
    }
    throw new Error('ไม่พบผู้ใช้งานที่ต้องการลบ');
  }

  function getAuditLogs(targetId) {
    requireAuth();
    var list = targetId
      ? state.auditLogs.filter(function (l) { return l.targetId === targetId; })
      : state.auditLogs;
    return clone(list);
  }

  function getAnalytics(recordsOverride) {
    var list = recordsOverride || state.records;
    var total = list.length;
    var counts = {
      'Pass': 0,
      'Fail': 0,
      'In Progress': 0,
      'Re-test': 0,
      'Pending': 0
    };
    var toolLifeStats = {
      achieved: 0,
      notAchieved: 0,
      testing: 0,
      evaluatedTotal: 0,
      achievementRate: 0,
      avgVsTargetPct: 0
    };
    var costStats = {
      avgCostDownPct: 0,
      avgTimeDownPct: 0,
      totalMonthlySavings: 0,
      totalMonthlyTimeSavedMin: 0
    };
    var categoryMap = {};
    var defectMap = {};
    var dateMap = {};
    var scoreSum = 0;
    var scoredCount = 0;
    var pctSum = 0;
    var pctCount = 0;
    var costDownSum = 0;
    var costDownCount = 0;
    var timeDownSum = 0;
    var timeDownCount = 0;
    var comparisons = [];

    list.forEach(function (r) {
      if (Object.prototype.hasOwnProperty.call(counts, r.status)) {
        counts[r.status]++;
      }
      if (r.status === 'Pass' || r.status === 'Fail' || r.status === 'Re-test' || r.score > 0) {
        scoreSum += Number(r.score || 0);
        scoredCount++;
      }

      var tl = getToolLifeAssessment(r);
      var ct = getCostTimeAssessment(r);

      if (tl.state === 'achieved') {
        toolLifeStats.achieved++;
        toolLifeStats.evaluatedTotal++;
        pctSum += tl.pct;
        pctCount++;
        if (ct.hasPriceData) {
          costDownSum += ct.costDownPct;
          costDownCount++;
          costStats.totalMonthlySavings += ct.moneySavedPerMonth;
        }
        if (ct.hasTimeData) {
          timeDownSum += ct.timeDownPct;
          timeDownCount++;
          costStats.totalMonthlyTimeSavedMin += ct.timeSavedPerMonthMin;
        }
      } else if (tl.state === 'not_achieved') {
        toolLifeStats.notAchieved++;
        toolLifeStats.evaluatedTotal++;
        pctSum += tl.pct;
        pctCount++;
      } else if (tl.state === 'testing') {
        toolLifeStats.testing++;
      }

      if (Number(r.customerToolLife || 0) > 0) {
        comparisons.push({
          id: r.id,
          customer: r.customer,
          productName: r.productName,
          baseline: Number(r.customerToolLife),
          achieved: Number(r.achievedToolLife || 0),
          unit: r.toolLifeUnit || 'holes',
          assessment: tl,
          costTime: ct
        });
      }

      if (!categoryMap[r.category]) {
        categoryMap[r.category] = { category: r.category, Pass: 0, Fail: 0, other: 0, total: 0 };
      }
      categoryMap[r.category].total++;
      if (r.status === 'Pass') categoryMap[r.category].Pass++;
      else if (r.status === 'Fail') categoryMap[r.category].Fail++;
      else categoryMap[r.category].other++;

      if (r.defectReason && String(r.defectReason).trim()) {
        var key = String(r.defectReason).trim();
        defectMap[key] = (defectMap[key] || 0) + 1;
      }

      var day = r.testedAt || 'Unknown';
      if (!dateMap[day]) {
        dateMap[day] = { date: day, Pass: 0, Fail: 0, other: 0, total: 0 };
      }
      dateMap[day].total++;
      if (r.status === 'Pass') dateMap[day].Pass++;
      else if (r.status === 'Fail') dateMap[day].Fail++;
      else dateMap[day].other++;
    });

    var completed = counts['Pass'] + counts['Fail'];
    var passRate = completed > 0 ? Math.round((counts['Pass'] / completed) * 100) : 0;
    var avgScore = scoredCount > 0 ? Math.round(scoreSum / scoredCount) : 0;

    toolLifeStats.achievementRate = toolLifeStats.evaluatedTotal > 0
      ? Math.round((toolLifeStats.achieved / toolLifeStats.evaluatedTotal) * 100)
      : 0;
    toolLifeStats.avgVsTargetPct = pctCount > 0 ? Math.round(pctSum / pctCount) : 0;

    costStats.avgCostDownPct = costDownCount > 0 ? Math.round((costDownSum / costDownCount) * 10) / 10 : 0;
    costStats.avgTimeDownPct = timeDownCount > 0 ? Math.round((timeDownSum / timeDownCount) * 10) / 10 : 0;
    costStats.totalMonthlyTimeSavedMin = Math.round(costStats.totalMonthlyTimeSavedMin * 10) / 10;

    var categories = Object.keys(categoryMap).map(function (k) { return categoryMap[k]; })
      .sort(function (a, b) { return b.total - a.total; });

    var defects = Object.keys(defectMap).map(function (k) {
      return { reason: k, count: defectMap[k] };
    }).sort(function (a, b) { return b.count - a.count; });

    var timeline = Object.keys(dateMap).sort().slice(-7).map(function (k) {
      return dateMap[k];
    });

    return {
      total: total,
      counts: counts,
      completed: completed,
      passRate: passRate,
      avgScore: avgScore,
      toolLife: toolLifeStats,
      costStats: costStats,
      comparisons: comparisons.slice(0, 6),
      categories: categories,
      defects: defects,
      timeline: timeline
    };
  }

  function getVisitAnalytics(yearMonthOverride) {
    var now = new Date();
    var targetYear = yearMonthOverride ? String(yearMonthOverride).slice(0, 4) : String(now.getFullYear());
    var targetMonth = yearMonthOverride && String(yearMonthOverride).length >= 7
      ? String(yearMonthOverride).slice(0, 7)
      : (targetYear + '-' + String(now.getMonth() + 1).padStart(2, '0'));

    var monthMap = {};
    for (var m = 1; m <= 12; m++) {
      var mk = targetYear + '-' + String(m).padStart(2, '0');
      monthMap[mk] = { monthKey: mk, initialCount: 0, followUpCount: 0, total: 0 };
    }

    var thisMonthCount = 0;
    var thisYearCount = 0;
    var custMap = {};

    function recordEvent(dateStr, customer, kind) {
      var d = String(dateStr || '').trim();
      if (!d || d.length < 7) return;
      var ym = d.slice(0, 7);
      var y = d.slice(0, 4);
      var co = String(customer || '-').trim() || '-';

      if (y === targetYear) {
        thisYearCount++;
        if (monthMap[ym]) {
          if (kind === 'followup') monthMap[ym].followUpCount++;
          else monthMap[ym].initialCount++;
          monthMap[ym].total++;
        }
      }
      if (ym === targetMonth) {
        thisMonthCount++;
        if (!custMap[co]) {
          custMap[co] = { customer: co, count: 0, initialCount: 0, followUpCount: 0, dates: [] };
        }
        custMap[co].count++;
        if (kind === 'followup') custMap[co].followUpCount++;
        else custMap[co].initialCount++;
        if (custMap[co].dates.indexOf(d) === -1) custMap[co].dates.push(d);
      }
    }

    (state.meetings || []).forEach(function (mtg) {
      recordEvent(mtg.meetingDate, mtg.customerCompany, 'initial');
      (mtg.followUps || []).forEach(function (fu) {
        recordEvent(fu.date, mtg.customerCompany, 'followup');
      });
    });

    (state.visits || []).forEach(function (v) {
      if (v.status === 'Cancelled') return;
      recordEvent(v.visitDate, v.customerCompany, 'initial');
    });

    var thisMonthCustomers = Object.keys(custMap).map(function (k) {
      custMap[k].dates.sort();
      return custMap[k];
    }).sort(function (a, b) {
      return b.count - a.count || a.customer.localeCompare(b.customer);
    });

    var monthlySeries = Object.keys(monthMap).sort().map(function (k) {
      return monthMap[k];
    });

    return {
      thisMonthKey: targetMonth,
      thisYearKey: targetYear,
      thisMonthCount: thisMonthCount,
      thisYearCount: thisYearCount,
      thisMonthCustomerCount: thisMonthCustomers.length,
      thisMonthCustomers: thisMonthCustomers,
      monthlySeries: monthlySeries
    };
  }

  function escapeCsvCell(val) {
    var s = String(val === null || val === undefined ? '' : val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function exportCsv() {
    var actor = requireAuth();
    var headers = [
      'ID', 'Customer', 'Product / Tool', 'SKU / Batch', 'Category', 'Test Type',
      'Workpiece Material', 'Cutting Condition',
      'Customer Tool Life', 'Achieved Tool Life', 'Unit', 'Tool Life Status', 'Achievement %',
      'Customer Price (THB)', 'Our Price (THB)', 'Cost/Unit Old', 'Cost/Unit New', 'Cost Down %', 'Monthly Savings (THB)',
      'Time Down %', 'Monthly Time Saved (min)',
      'QA Status', 'Priority', 'Score', 'Defect / Wear', 'Tester', 'Tested Date', 'Images Count'
    ];
    var rows = [headers.join(',')];
    state.records.forEach(function (r) {
      var tl = getToolLifeAssessment(r);
      var ct = getCostTimeAssessment(r);
      var tlLabel = tl.state === 'achieved' ? 'Achieved' : (tl.state === 'not_achieved' ? 'Not Achieved' : tl.label);
      rows.push([
        r.id, r.customer, r.productName, r.sku, r.category, r.testType,
        r.workpieceMaterial, r.cuttingCondition,
        r.customerToolLife, r.achievedToolLife, r.toolLifeUnit, tlLabel, tl.pct + '%',
        r.customerToolPrice || 0, r.ourToolPrice || 0,
        ct.hasPriceData ? ct.custCostPerUnit.toFixed(2) : '',
        ct.hasPriceData ? ct.ourCostPerUnit.toFixed(2) : '',
        ct.hasPriceData ? ct.costDownPct + '%' : '',
        ct.moneySavedPerMonth || 0,
        ct.hasTimeData ? ct.timeDownPct + '%' : '',
        ct.timeSavedPerMonthMin || 0,
        r.status, r.priority, r.score, r.defectReason, r.tester, r.testedAt, (r.images || []).length
      ].map(escapeCsvCell).join(','));
    });
    appendAudit(actor, 'EXPORT_CSV', 'ALL', 'ส่งออกรายงานผลทดสอบ Cutting Tool & Cost Down CSV (' + state.records.length + ' รายการ)');
    saveState();
    return '\uFEFF' + rows.join('\n');
  }

  function exportJson() {
    var actor = requireAuth();
    appendAudit(actor, 'EXPORT_JSON', 'BACKUP', 'ส่งออกไฟล์สำรองข้อมูลระบบ JSON');
    saveState();
    return JSON.stringify(state, null, 2);
  }

  /* ---------- Customer Visits & Calendar Database ---------- */
  function nextVisitId() {
    var year = new Date().getFullYear();
    var maxNum = 0;
    (state.visits || []).forEach(function (v) {
      var m = String(v.id).match(/(\d+)$/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    var next = String(maxNum + 1);
    while (next.length < 3) next = '0' + next;
    return 'VST-' + year + '-' + next;
  }

  function getVisits() {
    requireAuth();
    return clone(state.visits || []);
  }

  function getVisitById(id) {
    requireAuth();
    var list = state.visits || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return clone(list[i]);
    }
    return null;
  }

  function createVisit(payload) {
    var actor = requireEditor();
    var company = String(payload.customerCompany || '').trim();
    var contactName = String(payload.contactName || '').trim();
    var visitDate = String(payload.visitDate || '').trim();
    if (!company || !contactName || !visitDate) {
      throw new Error('กรุณาระบุชื่อบริษัทลูกค้า ชื่อผู้ติดต่อ และวันที่นัดหมาย');
    }
    if (!Array.isArray(state.visits)) state.visits = [];
    var visit = {
      id: nextVisitId(),
      visitDate: visitDate,
      visitTime: String(payload.visitTime || '09:00').trim(),
      customerCompany: company,
      contactName: contactName,
      contactPosition: String(payload.contactPosition || '').trim(),
      contactPhone: String(payload.contactPhone || '').trim(),
      customerBusiness: String(payload.customerBusiness || '').trim(),
      interestedIn: String(payload.interestedIn || '').trim(),
      status: global.QAData.VISIT_STATUS_META[payload.status] ? payload.status : 'Scheduled',
      assignedTo: String(payload.assignedTo || actor.name).trim(),
      linkedTrialId: String(payload.linkedTrialId || '').trim(),
      visitNotes: String(payload.visitNotes || '').trim(),
      updatedAt: nowIso()
    };
    state.visits.unshift(visit);
    appendAudit(
      actor,
      'CREATE_VISIT',
      visit.id,
      'ลงนัดหมายลูกค้า ' + visit.customerCompany + ' (' + visit.contactName + ' - ' + (visit.contactPosition || '-') + ') วันที่ ' + visit.visitDate + ' ' + visit.visitTime
    );
    saveState();
    pushCloud(function () { return Cloud.upsertVisit(visit); });
    return clone(visit);
  }

  function updateVisit(id, patch) {
    var actor = requireEditor();
    var list = state.visits || [];
    var target = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        target = list[i];
        break;
      }
    }
    if (!target) throw new Error('ไม่พบข้อมูลนัดหมายลูกค้า');

    if (patch.customerCompany !== undefined) {
      var nextCo = String(patch.customerCompany).trim();
      if (!nextCo) throw new Error('ชื่อบริษัทลูกค้าห้ามว่าง');
      target.customerCompany = nextCo;
    }
    if (patch.contactName !== undefined) {
      var nextContact = String(patch.contactName).trim();
      if (!nextContact) throw new Error('ชื่อผู้ติดต่อห้ามว่าง');
      target.contactName = nextContact;
    }
    if (patch.visitDate) target.visitDate = String(patch.visitDate).trim();
    if (patch.visitTime !== undefined) target.visitTime = String(patch.visitTime || '09:00').trim();
    if (patch.contactPosition !== undefined) target.contactPosition = String(patch.contactPosition).trim();
    if (patch.contactPhone !== undefined) target.contactPhone = String(patch.contactPhone).trim();
    if (patch.customerBusiness !== undefined) target.customerBusiness = String(patch.customerBusiness).trim();
    if (patch.interestedIn !== undefined) target.interestedIn = String(patch.interestedIn).trim();
    if (patch.status && global.QAData.VISIT_STATUS_META[patch.status]) target.status = patch.status;
    if (patch.assignedTo !== undefined) target.assignedTo = String(patch.assignedTo).trim() || target.assignedTo;
    if (patch.linkedTrialId !== undefined) target.linkedTrialId = String(patch.linkedTrialId).trim();
    if (patch.visitNotes !== undefined) target.visitNotes = String(patch.visitNotes).trim();
    target.updatedAt = nowIso();

    appendAudit(
      actor,
      'UPDATE_VISIT',
      target.id,
      'อัปเดตข้อมูลเข้าพบลูกค้า ' + target.customerCompany + ' (' + target.visitDate + ' ' + target.visitTime + ' · ' + target.status + ')'
    );
    saveState();
    pushCloud(function () { return Cloud.upsertVisit(target); });
    return clone(target);
  }

  function deleteVisit(id) {
    var actor = requireEditor();
    var list = state.visits || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        var removed = list.splice(i, 1)[0];
        var delIso = nowIso();
        removed.deletedAt = delIso;
        removed.deletedBy = actor.name;
        removed.deletedByRole = actor.role;
        removed.updatedAt = delIso;
        pushToTrash({
          trashType: 'visit',
          id: removed.id,
          deletedAt: delIso,
          deletedBy: actor.name,
          deletedByRole: actor.role,
          item: clone(removed)
        });
        appendAudit(actor, 'DELETE_VISIT', removed.id, 'ลบนัดหมาย ' + removed.id + ' (' + removed.customerCompany + ') → เก็บในถังขยะ Admin');
        saveState();
        pushCloud(function () { return Cloud.upsertVisit(removed); });
        return true;
      }
    }
    throw new Error('ไม่พบนัดหมายที่ต้องการลบ');
  }

  function exportVisitsCsv() {
    var actor = requireAuth();
    var list = state.visits || [];
    var headers = [
      'Visit ID', 'Visit Date', 'Visit Time', 'Customer Company',
      'Contact Name', 'Position / Title', 'Phone / Contact',
      'What Customer Does (Business)', 'Interested In', 'Status',
      'Assigned To', 'Linked QA Trial', 'Visit Notes'
    ];
    var rows = [headers.join(',')];
    list.forEach(function (v) {
      rows.push([
        v.id, v.visitDate, v.visitTime, v.customerCompany,
        v.contactName, v.contactPosition, v.contactPhone,
        v.customerBusiness, v.interestedIn, v.status,
        v.assignedTo, v.linkedTrialId, v.visitNotes
      ].map(escapeCsvCell).join(','));
    });
    appendAudit(actor, 'EXPORT_VISITS_CSV', 'VISITS', 'ส่งออกฐานข้อมูลการเข้าพบลูกค้า CSV (' + list.length + ' รายการ)');
    saveState();
    return '\uFEFF' + rows.join('\n');
  }

  /* ---------- Customer Meeting Notes & Product Interests ---------- */
  function nextMeetingId() {
    var year = new Date().getFullYear();
    var maxNum = 0;
    var all = (state.meetings || []).concat(
      (state.trash || []).filter(function (t) { return t && t.trashType === 'meeting'; }).map(function (t) { return t.item; })
    );
    all.forEach(function (m) {
      if (!m || !m.id) return;
      var match = String(m.id).match(/(\d+)$/);
      if (match) {
        var n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    var next = String(maxNum + 1);
    while (next.length < 3) next = '0' + next;
    return 'MTG-' + year + '-' + next;
  }

  function sanitizeInterestedProducts(list) {
    if (!Array.isArray(list)) return [];
    return list.map(function (item) {
      if (typeof item === 'string') {
        return { name: item.trim(), category: '', note: '' };
      }
      return {
        name: String((item && item.name) || '').trim(),
        category: String((item && item.category) || '').trim(),
        note: String((item && item.note) || '').trim()
      };
    }).filter(function (p) { return p.name; });
  }

  function sanitizeFollowUps(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (f) {
      return f && (f.date || f.notesTh || f.notesEn || f.notesJa);
    }).map(function (f, idx) {
      return {
        id: f.id || ('FU-' + Date.now().toString(36).toUpperCase() + '-' + idx),
        date: String(f.date || todayDate()).trim(),
        time: String(f.time || '').trim(),
        attendees: String(f.attendees || '').trim(),
        notesTh: String(f.notesTh || '').trim(),
        notesEn: String(f.notesEn || '').trim(),
        notesJa: String(f.notesJa || '').trim(),
        actionTh: String(f.actionTh || '').trim(),
        actionEn: String(f.actionEn || '').trim(),
        actionJa: String(f.actionJa || '').trim(),
        addedProducts: sanitizeInterestedProducts(f.addedProducts),
        author: String(f.author || '').trim(),
        createdAt: f.createdAt || nowIso()
      };
    });
  }

  function getMeetings() {
    requireAuth();
    return clone(state.meetings || []);
  }

  function getMeetingById(id) {
    requireAuth();
    var list = state.meetings || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return clone(list[i]);
    }
    return null;
  }

  function createMeeting(payload) {
    var actor = requireEditor();
    var company = String(payload.customerCompany || '').trim();
    var meetingDate = String(payload.meetingDate || '').trim();
    if (!company || !meetingDate) {
      throw new Error('กรุณาระบุชื่อบริษัทลูกค้า และวันที่ประชุม');
    }
    if (!Array.isArray(state.meetings)) state.meetings = [];
    var linkedId = String(payload.linkedTrialId || '').trim();
    var linkedIds = Array.isArray(payload.linkedTrialIds) ? payload.linkedTrialIds.filter(Boolean) : (linkedId ? [linkedId] : []);
    var meeting = {
      id: nextMeetingId(),
      meetingDate: meetingDate,
      meetingTime: String(payload.meetingTime || '10:00').trim(),
      customerCompany: company,
      attendees: String(payload.attendees || '').trim(),
      meetingTopic: String(payload.meetingTopic || '').trim(),
      meetingTopicEn: String(payload.meetingTopicEn || '').trim(),
      meetingTopicJa: String(payload.meetingTopicJa || '').trim(),
      interestedProducts: sanitizeInterestedProducts(payload.interestedProducts),
      notesTh: String(payload.notesTh || '').trim(),
      notesEn: String(payload.notesEn || '').trim(),
      notesJa: String(payload.notesJa || '').trim(),
      nextActionTh: String(payload.nextActionTh || '').trim(),
      nextActionEn: String(payload.nextActionEn || '').trim(),
      nextActionJa: String(payload.nextActionJa || '').trim(),
      followUps: sanitizeFollowUps(payload.followUps),
      status: (global.QAData.MEETING_STATUS_META && global.QAData.MEETING_STATUS_META[payload.status]) ? payload.status : 'Open',
      owner: String(payload.owner || actor.name).trim(),
      linkedTrialId: linkedId,
      linkedTrialIds: linkedIds,
      recordKind: 'meeting',
      updatedAt: nowIso()
    };
    state.meetings.unshift(meeting);
    appendAudit(
      actor,
      'CREATE_MEETING',
      meeting.id,
      'บันทึกการประชุมลูกค้า ' + meeting.customerCompany + ' (' + meeting.meetingDate + ') · สินค้าสนใจ ' + meeting.interestedProducts.length + ' รายการ'
    );
    saveState();
    pushCloud(function () { return Cloud.upsertMeeting(meeting); });
    return clone(meeting);
  }

  function updateMeeting(id, patch) {
    var actor = requireEditor();
    var list = state.meetings || [];
    var target = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        target = list[i];
        break;
      }
    }
    if (!target) throw new Error('ไม่พบบันทึกการประชุมที่ต้องการแก้ไข');

    if (patch.customerCompany !== undefined) {
      var nextCo = String(patch.customerCompany).trim();
      if (!nextCo) throw new Error('ชื่อบริษัทลูกค้าห้ามว่าง');
      target.customerCompany = nextCo;
    }
    if (patch.meetingDate) target.meetingDate = String(patch.meetingDate).trim();
    if (patch.meetingTime !== undefined) target.meetingTime = String(patch.meetingTime || '10:00').trim();
    if (patch.attendees !== undefined) target.attendees = String(patch.attendees).trim();
    if (patch.meetingTopic !== undefined) target.meetingTopic = String(patch.meetingTopic).trim();
    if (patch.meetingTopicEn !== undefined) target.meetingTopicEn = String(patch.meetingTopicEn).trim();
    if (patch.meetingTopicJa !== undefined) target.meetingTopicJa = String(patch.meetingTopicJa).trim();
    if (Array.isArray(patch.interestedProducts)) {
      target.interestedProducts = sanitizeInterestedProducts(patch.interestedProducts);
    }
    if (patch.notesTh !== undefined) target.notesTh = String(patch.notesTh).trim();
    if (patch.notesEn !== undefined) target.notesEn = String(patch.notesEn).trim();
    if (patch.notesJa !== undefined) target.notesJa = String(patch.notesJa).trim();
    if (patch.nextActionTh !== undefined) target.nextActionTh = String(patch.nextActionTh).trim();
    if (patch.nextActionEn !== undefined) target.nextActionEn = String(patch.nextActionEn).trim();
    if (patch.nextActionJa !== undefined) target.nextActionJa = String(patch.nextActionJa).trim();
    if (Array.isArray(patch.followUps)) {
      target.followUps = sanitizeFollowUps(patch.followUps);
    }
    if (patch.status && global.QAData.MEETING_STATUS_META && global.QAData.MEETING_STATUS_META[patch.status]) {
      target.status = patch.status;
    }
    if (patch.owner !== undefined) target.owner = String(patch.owner).trim() || target.owner;
    if (patch.linkedTrialId !== undefined) {
      target.linkedTrialId = String(patch.linkedTrialId).trim();
      if (!Array.isArray(target.linkedTrialIds)) target.linkedTrialIds = [];
      if (target.linkedTrialId && target.linkedTrialIds.indexOf(target.linkedTrialId) === -1) {
        target.linkedTrialIds.push(target.linkedTrialId);
      }
    }
    if (Array.isArray(patch.linkedTrialIds)) {
      target.linkedTrialIds = patch.linkedTrialIds.filter(Boolean);
    }
    target.recordKind = 'meeting';
    target.updatedAt = nowIso();

    appendAudit(
      actor,
      'UPDATE_MEETING',
      target.id,
      'อัปเดตบันทึกการประชุม ' + target.customerCompany + ' (' + target.meetingDate + ' · ' + target.status + ')'
    );
    saveState();
    pushCloud(function () { return Cloud.upsertMeeting(target); });
    return clone(target);
  }

  function addMeetingFollowUp(meetingId, fuPayload) {
    var actor = requireEditor();
    var list = state.meetings || [];
    var target = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === meetingId) {
        target = list[i];
        break;
      }
    }
    if (!target) throw new Error('ไม่พบบันทึกการประชุม');
    if (!Array.isArray(target.followUps)) target.followUps = [];

    var addedProds = sanitizeInterestedProducts(fuPayload.addedProducts);
    if (addedProds.length) {
      if (!Array.isArray(target.interestedProducts)) target.interestedProducts = [];
      addedProds.forEach(function (ap) {
        var exists = target.interestedProducts.some(function (ep) {
          return ep.name.toLowerCase() === ap.name.toLowerCase();
        });
        if (!exists) target.interestedProducts.push(ap);
      });
    }

    var entry = {
      id: 'FU-' + Date.now().toString(36).toUpperCase(),
      date: String(fuPayload.date || todayDate()).trim(),
      time: String(fuPayload.time || '').trim(),
      attendees: String(fuPayload.attendees || '').trim(),
      notesTh: String(fuPayload.notesTh || '').trim(),
      notesEn: String(fuPayload.notesEn || '').trim(),
      notesJa: String(fuPayload.notesJa || '').trim(),
      actionTh: String(fuPayload.actionTh || '').trim(),
      actionEn: String(fuPayload.actionEn || '').trim(),
      actionJa: String(fuPayload.actionJa || '').trim(),
      addedProducts: addedProds,
      author: actor.name,
      createdAt: nowIso()
    };
    if (!entry.notesTh && !entry.notesEn && !entry.notesJa) {
      throw new Error('กรุณากรอกรายละเอียดการติดตามผลอย่างน้อย 1 ภาษา');
    }

    target.followUps.push(entry);
    target.followUps.sort(function (a, b) {
      return String(a.date + ' ' + a.time).localeCompare(String(b.date + ' ' + b.time));
    });
    if (fuPayload.status && global.QAData.MEETING_STATUS_META && global.QAData.MEETING_STATUS_META[fuPayload.status]) {
      target.status = fuPayload.status;
    }
    target.updatedAt = nowIso();

    appendAudit(actor, 'UPDATE_MEETING', target.id, 'เพิ่มวัน Follow-up ' + entry.date + ' สำหรับ ' + target.customerCompany);
    saveState();
    pushCloud(function () { return Cloud.upsertMeeting(target); });
    return clone(target);
  }

  function deleteMeetingFollowUp(meetingId, fuId) {
    var actor = requireEditor();
    var list = state.meetings || [];
    var target = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === meetingId) {
        target = list[i];
        break;
      }
    }
    if (!target || !Array.isArray(target.followUps)) throw new Error('ไม่พบรายการ Follow-up');
    var removedFu = null;
    target.followUps = target.followUps.filter(function (f) {
      if (f.id === fuId) {
        removedFu = f;
        return false;
      }
      return true;
    });
    if (!removedFu) throw new Error('ไม่พบรายการ Follow-up');
    var delIso = nowIso();
    removedFu.deletedAt = delIso;
    removedFu.deletedBy = actor.name;
    removedFu.deletedByRole = actor.role;
    if (!Array.isArray(target.deletedFollowUps)) target.deletedFollowUps = [];
    target.deletedFollowUps.unshift(removedFu);
    pushToTrash({
      trashType: 'followup',
      id: removedFu.id,
      parentId: target.id,
      parentCompany: target.customerCompany,
      parentTopic: target.meetingTopic,
      deletedAt: delIso,
      deletedBy: actor.name,
      deletedByRole: actor.role,
      item: clone(removedFu)
    });
    target.updatedAt = delIso;
    appendAudit(actor, 'UPDATE_MEETING', target.id, 'ลบรายการ Follow-up ' + fuId + ' → เก็บในถังขยะ Admin');
    saveState();
    pushCloud(function () { return Cloud.upsertMeeting(target); });
    return clone(target);
  }

  function deleteMeeting(id) {
    var actor = requireEditor();
    var list = state.meetings || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        var removed = list.splice(i, 1)[0];
        var delIso = nowIso();
        removed.deletedAt = delIso;
        removed.deletedBy = actor.name;
        removed.deletedByRole = actor.role;
        removed.recordKind = 'meeting';
        removed.updatedAt = delIso;
        pushToTrash({
          trashType: 'meeting',
          id: removed.id,
          deletedAt: delIso,
          deletedBy: actor.name,
          deletedByRole: actor.role,
          item: clone(removed)
        });
        appendAudit(actor, 'DELETE_MEETING', removed.id, 'ลบบันทึกการประชุม ' + removed.id + ' (' + removed.customerCompany + ') → เก็บในถังขยะ Admin');
        saveState();
        pushCloud(function () { return Cloud.upsertMeeting(removed); });
        return true;
      }
    }
    throw new Error('ไม่พบบันทึกการประชุมที่ต้องการลบ');
  }

  function getTrash() {
    requireAdmin();
    var list = Array.isArray(state.trash) ? state.trash.slice() : [];
    var seen = {};
    list.forEach(function (t) {
      if (t && t.id) seen[t.trashType + ':' + t.id + ':' + (t.parentId || '')] = true;
    });
    (state.meetings || []).forEach(function (m) {
      (m.deletedFollowUps || []).forEach(function (fu) {
        var key = 'followup:' + fu.id + ':' + m.id;
        if (!seen[key]) {
          seen[key] = true;
          list.push({
            trashType: 'followup',
            id: fu.id,
            parentId: m.id,
            parentCompany: m.customerCompany,
            parentTopic: m.meetingTopic,
            deletedAt: fu.deletedAt || m.updatedAt,
            deletedBy: fu.deletedBy || '-',
            deletedByRole: fu.deletedByRole || '-',
            item: clone(fu)
          });
        }
      });
    });
    return list.filter(Boolean).sort(function (a, b) {
      return String(b.deletedAt || '').localeCompare(String(a.deletedAt || ''));
    }).map(function (t) {
      var item = t.item || {};
      var customer = item.customer || item.customerCompany || t.parentCompany || '-';
      var title = '';
      var summary = '';
      if (t.trashType === 'record') {
        title = item.productName || item.sku || item.id;
        summary = (item.workpieceMaterial || '-') + ' · ' + (item.status || '') + ' · ' + (item.testedAt || '');
      } else if (t.trashType === 'meeting') {
        title = item.meetingTopic || item.meetingTopicEn || item.meetingTopicJa || item.id;
        summary = (item.meetingDate || '') + ' · ' + (item.notesTh || item.notesEn || item.notesJa || '').slice(0, 80);
      } else if (t.trashType === 'followup') {
        title = (t.parentTopic || t.parentId || '') + ' (Follow-up ' + (item.date || '') + ')';
        summary = (item.notesTh || item.notesEn || item.notesJa || '').slice(0, 80);
      } else {
        title = item.customerCompany || item.id;
        summary = (item.visitDate || '') + ' · ' + (item.visitNotes || '');
      }
      return {
        trashType: t.trashType,
        id: t.id,
        parentId: t.parentId || '',
        customer: customer,
        title: title,
        summary: summary,
        deletedAt: t.deletedAt || item.deletedAt || '',
        deletedBy: t.deletedBy || item.deletedBy || '-',
        deletedByRole: t.deletedByRole || item.deletedByRole || '-'
      };
    });
  }

  function clearDeletedFlags(obj, actor) {
    delete obj.deletedAt;
    delete obj.deletedBy;
    delete obj.deletedByRole;
    obj.restoredAt = nowIso();
    obj.restoredBy = actor.name;
    obj.updatedAt = obj.restoredAt;
  }

  function restoreFromTrash(trashType, id, parentId) {
    var actor = requireAdmin();
    var pId = parentId || '';
    if (!Array.isArray(state.trash)) state.trash = [];
    var entry = null;
    for (var i = 0; i < state.trash.length; i++) {
      var t = state.trash[i];
      if (t && t.trashType === trashType && t.id === id && (t.parentId || '') === pId) {
        entry = state.trash.splice(i, 1)[0];
        break;
      }
    }

    if (trashType === 'record') {
      if (!entry || !entry.item) throw new Error('ไม่พบข้อมูลในถังขยะ');
      var rec = clone(entry.item);
      clearDeletedFlags(rec, actor);
      if (!state.records.some(function (r) { return r.id === rec.id; })) {
        state.records.unshift(rec);
      }
      appendAudit(actor, 'RESTORE_DATA', rec.id, 'Admin กู้คืนรายการทดสอบ ' + rec.id + ' (' + rec.customer + ')');
      saveState();
      pushCloud(function () { return Cloud.upsertRecord(rec); });
      return clone(rec);
    }

    if (trashType === 'meeting') {
      if (!entry || !entry.item) throw new Error('ไม่พบข้อมูลในถังขยะ');
      var mtg = clone(entry.item);
      clearDeletedFlags(mtg, actor);
      mtg.recordKind = 'meeting';
      if (!state.meetings.some(function (m) { return m.id === mtg.id; })) {
        state.meetings.unshift(mtg);
      }
      appendAudit(actor, 'RESTORE_DATA', mtg.id, 'Admin กู้คืนบันทึกการประชุม ' + mtg.id + ' (' + mtg.customerCompany + ')');
      saveState();
      pushCloud(function () { return Cloud.upsertMeeting(mtg); });
      return clone(mtg);
    }

    if (trashType === 'visit') {
      if (!entry || !entry.item) throw new Error('ไม่พบข้อมูลในถังขยะ');
      var vst = clone(entry.item);
      clearDeletedFlags(vst, actor);
      if (!state.visits.some(function (v) { return v.id === vst.id; })) {
        state.visits.unshift(vst);
      }
      appendAudit(actor, 'RESTORE_DATA', vst.id, 'Admin กู้คืนข้อมูลเข้าพบ ' + vst.id + ' (' + vst.customerCompany + ')');
      saveState();
      pushCloud(function () { return Cloud.upsertVisit(vst); });
      return clone(vst);
    }

    if (trashType === 'followup') {
      var target = null;
      for (var k = 0; k < (state.meetings || []).length; k++) {
        if (state.meetings[k].id === pId) {
          target = state.meetings[k];
          break;
        }
      }
      if (!target) {
        // If parent meeting itself is in trash, restore parent meeting first!
        for (var j = 0; j < state.trash.length; j++) {
          if (state.trash[j].trashType === 'meeting' && state.trash[j].id === pId) {
            var parentMtg = clone(state.trash.splice(j, 1)[0].item);
            clearDeletedFlags(parentMtg, actor);
            state.meetings.unshift(parentMtg);
            target = state.meetings[0];
            break;
          }
        }
      }
      if (!target) throw new Error('ไม่พบโปรเจกต์หลัก (' + pId + ') สำหรับกู้คืน Follow-up');
      var restoredFu = entry && entry.item ? clone(entry.item) : null;
      if (Array.isArray(target.deletedFollowUps)) {
        target.deletedFollowUps = target.deletedFollowUps.filter(function (f) {
          if (f.id === id) {
            if (!restoredFu) restoredFu = clone(f);
            return false;
          }
          return true;
        });
      }
      if (!restoredFu) throw new Error('ไม่พบรายการ Follow-up ในถังขยะ');
      delete restoredFu.deletedAt;
      delete restoredFu.deletedBy;
      delete restoredFu.deletedByRole;
      if (!Array.isArray(target.followUps)) target.followUps = [];
      if (!target.followUps.some(function (f) { return f.id === restoredFu.id; })) {
        target.followUps.push(restoredFu);
        target.followUps.sort(function (a, b) {
          return String(a.date + ' ' + a.time).localeCompare(String(b.date + ' ' + b.time));
        });
      }
      target.updatedAt = nowIso();
      appendAudit(actor, 'RESTORE_DATA', restoredFu.id, 'Admin กู้คืน Follow-up ' + restoredFu.date + ' ใน ' + target.id);
      saveState();
      pushCloud(function () { return Cloud.upsertMeeting(target); });
      return clone(restoredFu);
    }

    throw new Error('ไม่รองรับประเภทข้อมูลนี้');
  }

  function purgeFromTrash(trashType, id, parentId) {
    var actor = requireAdmin();
    var pId = parentId || '';
    if (!Array.isArray(state.trash)) state.trash = [];
    state.trash = state.trash.filter(function (t) {
      return !(t && t.trashType === trashType && t.id === id && (t.parentId || '') === pId);
    });

    if (trashType === 'followup') {
      (state.meetings || []).forEach(function (m) {
        if (m.id === pId && Array.isArray(m.deletedFollowUps)) {
          m.deletedFollowUps = m.deletedFollowUps.filter(function (f) { return f.id !== id; });
          m.updatedAt = nowIso();
          pushCloud(function () { return Cloud.upsertMeeting(m); });
        }
      });
    } else if (trashType === 'record') {
      pushCloud(function () { return Cloud.deleteRecord(id); });
    } else if (trashType === 'meeting') {
      pushCloud(function () { return Cloud.deleteMeeting(id); });
    } else if (trashType === 'visit') {
      pushCloud(function () { return Cloud.deleteVisit(id); });
    }

    appendAudit(actor, 'PURGE_DATA', id, 'Admin ลบข้อมูลถาวรออกจากถังขยะ (' + trashType + ': ' + id + ')');
    saveState();
    return true;
  }

  function emptyTrash() {
    var actor = requireAdmin();
    var items = getTrash();
    items.forEach(function (item) {
      if (item.trashType === 'followup') {
        (state.meetings || []).forEach(function (m) {
          if (m.id === item.parentId && Array.isArray(m.deletedFollowUps)) {
            m.deletedFollowUps = [];
            m.updatedAt = nowIso();
            pushCloud(function () { return Cloud.upsertMeeting(m); });
          }
        });
      } else if (item.trashType === 'record') {
        pushCloud(function () { return Cloud.deleteRecord(item.id); });
      } else if (item.trashType === 'meeting') {
        pushCloud(function () { return Cloud.deleteMeeting(item.id); });
      } else if (item.trashType === 'visit') {
        pushCloud(function () { return Cloud.deleteVisit(item.id); });
      }
    });
    state.trash = [];
    appendAudit(actor, 'PURGE_DATA', 'TRASH', 'Admin ล้างถังขยะถาวร (' + items.length + ' รายการ)');
    saveState();
    return items.length;
  }

  function exportMeetingsCsv() {
    var actor = requireAuth();
    var list = state.meetings || [];
    var headers = [
      'Meeting ID', 'Initial Date', 'Time', 'Customer Company', 'Attendees',
      'Topic (TH)', 'Topic (EN)', 'Topic (JP)', 'Interested Products',
      'Notes (TH)', 'Notes (EN)', 'Notes (JP)',
      'Next Action (TH)', 'Next Action (EN)', 'Next Action (JP)',
      'Follow-up Dates', 'Status', 'Owner', 'Linked Trials'
    ];
    var rows = [headers.join(',')];
    list.forEach(function (m) {
      var prodStr = (m.interestedProducts || []).map(function (p) {
        return p.name + (p.category ? ' [' + p.category + ']' : '') + (p.note ? ' (' + p.note + ')' : '');
      }).join(' | ');
      var fuStr = (m.followUps || []).map(function (f) {
        return f.date + ': ' + (f.notesTh || f.notesEn || f.notesJa || '');
      }).join(' || ');
      var trialsStr = (Array.isArray(m.linkedTrialIds) && m.linkedTrialIds.length)
        ? m.linkedTrialIds.join(', ')
        : (m.linkedTrialId || '');
      rows.push([
        m.id, m.meetingDate, m.meetingTime, m.customerCompany, m.attendees,
        m.meetingTopic, m.meetingTopicEn || '', m.meetingTopicJa || '', prodStr,
        m.notesTh, m.notesEn || '', m.notesJa || '',
        m.nextActionTh, m.nextActionEn || '', m.nextActionJa || '',
        fuStr, m.status, m.owner, trialsStr
      ].map(escapeCsvCell).join(','));
    });
    appendAudit(actor, 'EXPORT_MEETINGS_CSV', 'MEETINGS', 'ส่งออกบันทึกการประชุม CSV (' + list.length + ' รายการ)');
    saveState();
    return '\uFEFF' + rows.join('\n');
  }

  function importJson(jsonText) {
    var actor = requireAdmin();
    var parsed = JSON.parse(jsonText);
    if (!parsed || !Array.isArray(parsed.records) || !Array.isArray(parsed.users)) {
      throw new Error('โครงสร้างไฟล์ JSON ไม่ถูกต้อง');
    }
    state = parsed;
    if (!Array.isArray(state.auditLogs)) state.auditLogs = [];
    if (!Array.isArray(state.visits)) state.visits = [];
    if (!Array.isArray(state.meetings)) state.meetings = [];
    appendAudit(actor, 'IMPORT_JSON', 'BACKUP', 'นำเข้าข้อมูลระบบจากไฟล์ JSON (' + state.records.length + ' รายการ)');
    saveState();
    return true;
  }

  function resetDemoData() {
    var actor = requireAdmin();
    state = global.QAData.createSeedState();
    appendAudit(actor, 'RESET_DATA', 'SYSTEM', 'รีเซ็ตข้อมูลระบบกลับเป็นค่าเริ่มต้น');
    saveState();
    pushCloud(function () { return Cloud.seedCollectionIfNeeded(state); });
    return true;
  }

  function clearAllBusinessData() {
    var actor = requireAdmin();
    state.records = [];
    state.visits = [];
    state.meetings = [];
    appendAudit(actor, 'CLEAR_DATA', 'SYSTEM', 'ล้างข้อมูลทดสอบ นัดหมาย และบันทึกการประชุมตัวอย่างทั้งหมด (เริ่มใช้งานจริง)');
    saveState();
    pushCloud(function () { return Cloud.clearBusinessTables(); });
    return true;
  }

  /* ---------- Async Cloud Sync & Auth Wrappers ---------- */
  function upsertLocalUserCache(userObj) {
    if (!userObj || !userObj.id) return;
    var found = false;
    for (var i = 0; i < state.users.length; i++) {
      if (state.users[i].id === userObj.id) {
        state.users[i].name = userObj.name;
        state.users[i].username = userObj.username;
        state.users[i].role = userObj.role;
        state.users[i].department = userObj.department;
        state.users[i].active = userObj.active;
        state.users[i].lastLogin = userObj.lastLogin;
        found = true;
        break;
      }
    }
    if (!found) {
      state.users.push(clone(userObj));
    }
  }

  function syncFromCloud() {
    if (!Cloud || !Cloud.isAvailable()) {
      setCloudStatus('offline');
      return Promise.resolve(false);
    }
    if (pendingWrites > 0) {
      return Promise.resolve(false);
    }
    return Cloud.fetchAllData().then(function (data) {
      if (pendingWrites > 0) return false;
      state.records = data.records || [];
      state.visits = data.visits || [];
      state.meetings = data.meetings || [];
      state.trash = data.trash || [];
      if (data.auditLogs && data.auditLogs.length > 0) {
        state.auditLogs = data.auditLogs;
      }
      saveState();
      setCloudStatus('connected');
      return true;
    }).catch(function (err) {
      if (isSchemaMissingErr(err)) setCloudStatus('setup_needed');
      else setCloudStatus('offline');
      return false;
    });
  }

  function loginAsync(username, password) {
    var cleanUser = String(username || '').trim().toLowerCase();
    var cleanPass = String(password || '');
    if (!cleanUser || !cleanPass) {
      return Promise.resolve({ ok: false, error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
    }
    if (!Cloud || !Cloud.isAvailable()) {
      setCloudStatus('offline');
      return Promise.resolve(login(cleanUser, cleanPass));
    }
    var hash = global.QAData.sha256Hex(cleanPass);
    return Cloud.login(cleanUser, hash).then(function (res) {
      if (!res || !res.ok) {
        setCloudStatus('connected');
        return { ok: false, error: (res && res.error) || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
      }
      var user = res.user;
      upsertLocalUserCache(user);
      currentUserId = user.id;
      storage.setItem(SESSION_KEY, user.id);
      appendAudit(user, 'LOGIN', user.id, 'เข้าสู่ระบบออนไลน์สำเร็จ (' + user.role + ')');
      saveState();
      setCloudStatus('connected');
      return syncFromCloud().then(function () {
        return { ok: true, user: clone(user) };
      });
    }).catch(function (err) {
      if (isSchemaMissingErr(err)) setCloudStatus('setup_needed');
      else setCloudStatus('offline');
      return login(cleanUser, cleanPass);
    });
  }

  function syncUsersAsync() {
    var actor = requireAdmin();
    if (!Cloud || !Cloud.isAvailable() || cloudStatus !== 'connected') {
      return Promise.resolve(getUsers());
    }
    return Cloud.listUsers(actor.id).then(function (res) {
      if (res && res.ok && Array.isArray(res.users)) {
        res.users.forEach(upsertLocalUserCache);
        // Remove any deleted users not in cloud list
        var cloudIds = {};
        res.users.forEach(function (u) { cloudIds[u.id] = true; });
        state.users = state.users.filter(function (u) { return cloudIds[u.id]; });
        saveState();
        return clone(res.users);
      }
      return getUsers();
    }).catch(function () {
      return getUsers();
    });
  }

  function createUserAsync(payload) {
    var actor = requireAdmin();
    var created = createUser(payload);
    if (!Cloud || !Cloud.isAvailable() || cloudStatus !== 'connected') {
      return Promise.resolve(created);
    }
    return Cloud.createUser(actor.id, created).then(function (res) {
      if (!res || !res.ok) {
        // Revert local user if cloud rejected
        state.users = state.users.filter(function (u) { return u.id !== created.id; });
        saveState();
        throw new Error((res && res.error) || 'ไม่สามารถสร้างบัญชีบน Cloud ได้');
      }
      return created;
    });
  }

  function updateUserAsync(userId, patch) {
    var actor = requireAdmin();
    var updated = updateUser(userId, patch);
    if (!Cloud || !Cloud.isAvailable() || cloudStatus !== 'connected') {
      return Promise.resolve(updated);
    }
    var cloudPatch = {};
    if (patch.name !== undefined) cloudPatch.name = updated.name;
    if (patch.username !== undefined) cloudPatch.username = updated.username;
    if (patch.department !== undefined) cloudPatch.department = updated.department;
    if (patch.role) cloudPatch.role = patch.role;
    if (typeof patch.active === 'boolean') cloudPatch.active = patch.active;
    if (patch.newPassword && String(patch.newPassword).length >= 4) {
      cloudPatch.passwordHash = global.QAData.sha256Hex(String(patch.newPassword));
    }
    return Cloud.updateUser(actor.id, userId, cloudPatch).then(function (res) {
      if (!res || !res.ok) {
        throw new Error((res && res.error) || 'ไม่สามารถอัปเดตบัญชีบน Cloud ได้');
      }
      if (res.user) {
        var profileMismatch = (cloudPatch.name !== undefined && res.user.name !== cloudPatch.name) ||
          (cloudPatch.username !== undefined && res.user.username !== cloudPatch.username) ||
          (cloudPatch.department !== undefined && (res.user.department || '') !== cloudPatch.department);
        if (profileMismatch) {
          throw new Error('กรุณารันคำสั่ง SQL อัปเดต qa_update_user ใน Supabase SQL Editor ก่อน เพื่อให้บันทึกชื่อ/แผนกขึ้น Cloud ได้');
        }
        upsertLocalUserCache(res.user);
        saveState();
      }
      return clone(res.user || updated);
    });
  }

  function deleteUserAsync(userId) {
    var actor = requireAdmin();
    deleteUser(userId);
    if (!Cloud || !Cloud.isAvailable() || cloudStatus !== 'connected') {
      return Promise.resolve(true);
    }
    return Cloud.deleteUser(actor.id, userId).then(function (res) {
      if (!res || !res.ok) {
        throw new Error((res && res.error) || 'ไม่สามารถลบบัญชีบน Cloud ได้');
      }
      return true;
    });
  }

  function getCloudStatus() {
    return cloudStatus;
  }

  function onCloudStatus(cb) {
    if (typeof cb === 'function') cloudListeners.push(cb);
  }

  global.QAStore = {
    login: login,
    loginAsync: loginAsync,
    logout: logout,
    getCurrentUser: getCurrentUser,
    getCloudStatus: getCloudStatus,
    onCloudStatus: onCloudStatus,
    syncFromCloud: syncFromCloud,
    syncUsersAsync: syncUsersAsync,
    createUserAsync: createUserAsync,
    updateUserAsync: updateUserAsync,
    deleteUserAsync: deleteUserAsync,
    getRecords: getRecords,
    getRecordById: getRecordById,
    getCustomers: getCustomers,
    getToolLifeAssessment: getToolLifeAssessment,
    getCostTimeAssessment: getCostTimeAssessment,
    createRecord: createRecord,
    updateRecord: updateRecord,
    updateCostTime: updateCostTime,
    updateStatus: updateStatus,
    toggleChecklistItem: toggleChecklistItem,
    addNote: addNote,
    addImage: addImage,
    removeImage: removeImage,
    deleteRecord: deleteRecord,
    getTrash: getTrash,
    restoreFromTrash: restoreFromTrash,
    purgeFromTrash: purgeFromTrash,
    emptyTrash: emptyTrash,
    getVisits: getVisits,
    getVisitById: getVisitById,
    createVisit: createVisit,
    updateVisit: updateVisit,
    deleteVisit: deleteVisit,
    exportVisitsCsv: exportVisitsCsv,
    getMeetings: getMeetings,
    getMeetingById: getMeetingById,
    createMeeting: createMeeting,
    updateMeeting: updateMeeting,
    addMeetingFollowUp: addMeetingFollowUp,
    deleteMeetingFollowUp: deleteMeetingFollowUp,
    deleteMeeting: deleteMeeting,
    exportMeetingsCsv: exportMeetingsCsv,
    getUsers: getUsers,
    createUser: createUser,
    updateUser: updateUser,
    deleteUser: deleteUser,
    getAuditLogs: getAuditLogs,
    getAnalytics: getAnalytics,
    getVisitAnalytics: getVisitAnalytics,
    exportCsv: exportCsv,
    exportJson: exportJson,
    importJson: importJson,
    resetDemoData: resetDemoData,
    clearAllBusinessData: clearAllBusinessData
  };
})(typeof window !== 'undefined' ? window : globalThis);
