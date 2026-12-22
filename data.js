/* ==========================================================================
   QA Pulse — Active Philosophy (Thailand) Co., Ltd.
   Constants, Seed Accounts & SHA-256 (Clean Empty Workspace — No Sample Data)
   ========================================================================== */
(function (global) {
  'use strict';

  function sha256Hex(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }

    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = 'length';
    var i, j;
    var result = '';

    var words = [];
    var asciiBitLength = ascii[lengthProperty] * 8;

    var hash = [];
    var k = [];
    var primeCounter = 0;

    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii += '\x80';
    while ((ascii[lengthProperty] % 64) - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength;

    for (j = 0; j < words[lengthProperty];) {
      var w = words.slice(j, (j += 16));
      var oldHash = hash.slice(0);
      hash = hash.slice(0, 8);

      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        var temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }

      for (i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  var STATUS_META = {
    'Pass': { label: 'ผ่านเกณฑ์ (Pass)', labelEn: 'Pass', short: 'Pass', css: 'status-pass', color: '#111111' },
    'Fail': { label: 'ไม่ผ่าน (Fail)', labelEn: 'Fail', short: 'Fail', css: 'status-fail', color: '#737373' },
    'In Progress': { label: 'กำลังทดสอบ', labelEn: 'In Progress', short: 'In Progress', css: 'status-in-progress', color: '#404040' },
    'Re-test': { label: 'รอทดสอบซ้ำ (Re-test)', labelEn: 'Re-test', short: 'Re-test', css: 'status-re-test', color: '#a3a3a3' },
    'Pending': { label: 'รอตรวจสอบ', labelEn: 'Pending', short: 'Pending', css: 'status-pending', color: '#d4d4d4' }
  };

  var PRIORITY_META = {
    'High': { label: 'สูง (High)', css: 'priority-high' },
    'Medium': { label: 'กลาง (Medium)', css: 'priority-medium' },
    'Low': { label: 'ต่ำ (Low)', css: 'priority-low' }
  };

  var CATEGORIES = [
    'Solid Carbide Drill',
    'Indexable Drill',
    'End Mill',
    'Tap / Threading',
    'Reamer / Boring',
    'Turning Insert',
    'Milling Insert',
    'Holder / Coolant',
    'Special Custom Tool'
  ];

  var MEETING_STATUS_META = {
    'Open': { label: 'ติดตามต่อ (Open)', labelEn: 'Open Follow-up', labelJa: 'フォロー中 (Open)', css: 'status-in-progress', color: '#404040' },
    'Quoted': { label: 'เสนอราคาแล้ว (Quoted)', labelEn: 'Quoted', labelJa: '見積提出済 (Quoted)', css: 'status-re-test', color: '#737373' },
    'Trial': { label: 'นัดส่งตัวอย่าง / เทส (Trial)', labelEn: 'Sample / Trial', labelJa: 'サンプル・テスト中 (Trial)', css: 'status-pending', color: '#262626' },
    'Closed': { label: 'ปิดดีล / เสร็จสิ้น (Closed)', labelEn: 'Closed / Won', labelJa: '成約・完了 (Closed)', css: 'status-pass', color: '#111111' }
  };

  var TEST_TYPES = [
    'Drill Tool Life Test',
    'High-Speed Drilling',
    'Deep Hole Drilling',
    'Dry / MQL Cutting Test',
    'Wear & Chipping Inspection'
  ];

  var TOOL_LIFE_UNITS = [
    'holes',
    'min',
    'pcs',
    'meters'
  ];

  var VISIT_STATUS_META = {
    'Scheduled': { label: 'นัดหมายแล้ว (Scheduled)', labelEn: 'Scheduled', css: 'status-in-progress', color: '#404040' },
    'Completed': { label: 'เข้าพบแล้ว (Completed)', labelEn: 'Completed', css: 'status-pass', color: '#111111' },
    'Follow-up': { label: 'ติดตามผล / นัดเทส (Follow-up)', labelEn: 'Follow-up', css: 'status-re-test', color: '#737373' },
    'Cancelled': { label: 'ยกเลิก (Cancelled)', labelEn: 'Cancelled', css: 'status-fail', color: '#a3a3a3' }
  };

  function createSeedState() {
    var users = [
      {
        id: 'USR-01',
        username: 'admin',
        passwordHash: sha256Hex('admin123'),
        name: 'กัญญาภัค ลีโอประเสริฐกุล',
        role: 'Admin',
        department: 'QA & Tooling Lead',
        active: true,
        lastLogin: null
      },
      {
        id: 'USR-02',
        username: 'staff',
        passwordHash: sha256Hex('staff123'),
        name: 'ธนกร วัฒนชัย',
        role: 'User',
        department: 'Cutting Tool Test Engineer',
        active: true,
        lastLogin: null
      },
      {
        id: 'USR-03',
        username: 'staff2',
        passwordHash: sha256Hex('staff123'),
        name: 'พิมพ์ชนก ศรีสุวรรณ',
        role: 'User',
        department: 'Metallurgy & Wear Lab',
        active: true,
        lastLogin: null
      },
      {
        id: 'USR-04',
        username: 'viewer',
        passwordHash: sha256Hex('viewer123'),
        name: 'วิชัย ฝ่ายขาย / ลูกค้า',
        role: 'Viewer',
        department: 'Sales & Customer Portal',
        active: true,
        lastLogin: null
      }
    ];

    return {
      version: 6,
      users: users,
      records: [],
      visits: [],
      meetings: [],
      auditLogs: []
    };
  }

  global.QAData = {
    sha256Hex: sha256Hex,
    STATUS_META: STATUS_META,
    VISIT_STATUS_META: VISIT_STATUS_META,
    MEETING_STATUS_META: MEETING_STATUS_META,
    PRIORITY_META: PRIORITY_META,
    CATEGORIES: CATEGORIES,
    TEST_TYPES: TEST_TYPES,
    TOOL_LIFE_UNITS: TOOL_LIFE_UNITS,
    createSeedState: createSeedState
  };
})(typeof window !== 'undefined' ? window : globalThis);
