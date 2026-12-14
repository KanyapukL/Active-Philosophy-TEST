/* ==========================================================================
   QA Pulse — Active Philosophy (Thailand) Co., Ltd.
   Cutting Tools & Drill Testing Seed Data, Constants, SHA-256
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
    'Pass': { label: 'ผ่านเกณฑ์ (Pass)', labelEn: 'Pass', short: 'Pass', css: 'status-pass', color: '#10b981' },
    'Fail': { label: 'ไม่ผ่าน (Fail)', labelEn: 'Fail', short: 'Fail', css: 'status-fail', color: '#f43f5e' },
    'In Progress': { label: 'กำลังทดสอบ', labelEn: 'In Progress', short: 'In Progress', css: 'status-in-progress', color: '#0284c7' },
    'Re-test': { label: 'รอทดสอบซ้ำ (Re-test)', labelEn: 'Re-test', short: 'Re-test', css: 'status-re-test', color: '#f59e0b' },
    'Pending': { label: 'รอตรวจสอบ', labelEn: 'Pending', short: 'Pending', css: 'status-pending', color: '#94a3b8' }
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
    'Reamer / Boring'
  ];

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
    'Scheduled': { label: 'นัดหมายแล้ว (Scheduled)', labelEn: 'Scheduled', css: 'status-in-progress', color: '#0284c7' },
    'Completed': { label: 'เข้าพบแล้ว (Completed)', labelEn: 'Completed', css: 'status-pass', color: '#10b981' },
    'Follow-up': { label: 'ติดตามผล / นัดเทส (Follow-up)', labelEn: 'Follow-up', css: 'status-re-test', color: '#f59e0b' },
    'Cancelled': { label: 'ยกเลิก (Cancelled)', labelEn: 'Cancelled', css: 'status-fail', color: '#f43f5e' }
  };

  function makeSvgDataUrl(title, subtitle, accentColor) {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">' +
        '<rect width="640" height="400" fill="#0c4a6e"/>' +
        '<rect x="24" y="24" width="592" height="352" rx="14" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>' +
        '<circle cx="150" cy="200" r="76" fill="#082f49" stroke="' + accentColor + '" stroke-width="4"/>' +
        '<path d="M110 200 L190 200 M150 160 L150 240" stroke="#475569" stroke-width="1.5" stroke-dasharray="4 4"/>' +
        '<path d="M126 185 Q150 158 176 188 L166 218 L134 218 Z" fill="' + accentColor + '" opacity="0.88"/>' +
        '<text x="260" y="168" fill="#f8fafc" font-family="sans-serif" font-size="22" font-weight="bold">' + title + '</text>' +
        '<text x="260" y="204" fill="#bae6fd" font-family="sans-serif" font-size="16">' + subtitle + '</text>' +
        '<text x="260" y="246" fill="' + accentColor + '" font-family="monospace" font-size="13">Active Philosophy (Thailand) Co., Ltd.</text>' +
      '</svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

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
        lastLogin: '2026-12-14T08:45:00+07:00'
      },
      {
        id: 'USR-02',
        username: 'staff',
        passwordHash: sha256Hex('staff123'),
        name: 'ธนกร วัฒนชัย',
        role: 'Staff',
        department: 'Cutting Tool Test Engineer',
        active: true,
        lastLogin: '2026-12-14T09:10:00+07:00'
      },
      {
        id: 'USR-03',
        username: 'staff2',
        passwordHash: sha256Hex('staff123'),
        name: 'พิมพ์ชนก ศรีสุวรรณ',
        role: 'Staff',
        department: 'Metallurgy & Wear Lab',
        active: true,
        lastLogin: '2026-12-13T16:30:00+07:00'
      },
      {
        id: 'USR-04',
        username: 'viewer',
        passwordHash: sha256Hex('viewer123'),
        name: 'วิชัย ฝ่ายขาย / ลูกค้า',
        role: 'Viewer',
        department: 'Sales & Customer Portal',
        active: true,
        lastLogin: '2026-12-14T09:50:00+07:00'
      }
    ];

    var records = [
      {
        id: 'QA-2026-001',
        customer: 'Thai Summit Autoparts Co., Ltd.',
        productName: 'Carbide Drill Ø8.5mm 5D TiAlN',
        sku: 'DRL-SC085-5D / LOT-2612A',
        category: 'Solid Carbide Drill',
        testType: 'Drill Tool Life Test',
        workpieceMaterial: 'S45C (Carbon Steel)',
        cuttingCondition: 'Vc 95 m/min | n 3,557 RPM | f 0.22 mm/rev | Through Coolant (Emulsion 8%)',
        customerToolLife: 800,
        achievedToolLife: 960,
        toolLifeUnit: 'holes',
        customerToolPrice: 1450,
        ourToolPrice: 1250,
        customerCycleTimeSec: 6.5,
        ourCycleTimeSec: 5.2,
        monthlyVolume: 12000,
        status: 'Pass',
        priority: 'High',
        score: 96,
        defectReason: '',
        tester: 'ธนกร วัฒนชัย',
        testedAt: '2026-12-14',
        updatedAt: '2026-12-14T09:20:00+07:00',
        images: [
          {
            id: 'IMG-101',
            name: 'flank_wear_960holes.svg',
            caption: 'สภาพคมตัดหลังเจาะครบ 960 รู (VB = 0.18mm)',
            dataUrl: makeSvgDataUrl('Drill Tip @ 960 Holes', 'Flank Wear VB = 0.18 mm (Pass)', '#10b981'),
            uploadedAt: '2026-12-14T09:15:00+07:00'
          }
        ],
        checklist: [
          { id: 'c1', label: 'ตรวจสอบขนาดรูเจาะ Ø8.50 +0.02/-0.00 mm (H7)', done: true },
          { id: 'c2', label: 'วัด Flank Wear (VB) หลังทดสอบ (< 0.30 mm)', done: true },
          { id: 'c3', label: 'ตรวจสอบการคายเศษ (Chip Evacuation) ไม่พันดอก', done: true },
          { id: 'c4', label: 'เปรียบเทียบ Tool Life เทียบ Baseline ลูกค้า (800 holes)', done: true }
        ],
        notes: [
          {
            id: 'N-101',
            author: 'ธนกร วัฒนชัย',
            role: 'Staff',
            text: 'เจาะ S45C ความลึก 32mm ครบ 960 รูแล้วคมตัดยังสึกหรอน้อยกว่า 0.2mm เศษหักดีมาก ชนะเป้าลูกค้า +20%',
            createdAt: '2026-12-14T09:15:00+07:00'
          },
          {
            id: 'N-102',
            author: 'กัญญาภัค ลีโอประเสริฐกุล',
            role: 'Admin',
            text: 'Achieved tool life ของลูกค้าเรียบร้อย ลดต้นทุนต่อรูได้ 28.2% และลดเวลาเจาะลง 20%',
            createdAt: '2026-12-14T09:20:00+07:00'
          }
        ]
      },
      {
        id: 'QA-2026-002',
        customer: 'Siam Precision Machining',
        productName: 'Carbide Drill Ø6.0mm 8D AlCrN',
        sku: 'DRL-SC060-8D / LOT-2612B',
        category: 'Solid Carbide Drill',
        testType: 'Deep Hole Drilling',
        workpieceMaterial: 'SUS304 (Stainless Steel)',
        cuttingCondition: 'Vc 55 m/min | n 2,918 RPM | f 0.12 mm/rev | External Oil Coolant',
        customerToolLife: 450,
        achievedToolLife: 310,
        toolLifeUnit: 'holes',
        customerToolPrice: 1380,
        ourToolPrice: 1290,
        customerCycleTimeSec: 9.0,
        ourCycleTimeSec: 9.2,
        monthlyVolume: 6000,
        status: 'Fail',
        priority: 'High',
        score: 58,
        defectReason: 'Chipping / คมตัดบิ่นก่อนถึงเป้า',
        tester: 'ธนกร วัฒนชัย',
        testedAt: '2026-12-14',
        updatedAt: '2026-12-14T08:50:00+07:00',
        images: [
          {
            id: 'IMG-102',
            name: 'chipping_310holes.svg',
            caption: 'พบรอยบิ่นบริเวณมุมนอกที่รูที่ 310 (SUS304)',
            dataUrl: makeSvgDataUrl('Corner Chipping @ 310', 'Outer Margin Chipping on SUS304', '#f43f5e'),
            uploadedAt: '2026-12-14T08:48:00+07:00'
          }
        ],
        checklist: [
          { id: 'c1', label: 'ทดสอบเจาะลึก 8D ต่อเนื่อง (48mm)', done: false },
          { id: 'c2', label: 'ตรวจสอบอาการ Built-up Edge (BUE)', done: false },
          { id: 'c3', label: 'วัดภาระโหลดแกน Spindle (< 75%)', done: true }
        ],
        notes: [
          {
            id: 'N-103',
            author: 'ธนกร วัฒนชัย',
            role: 'Staff',
            text: 'เจาะ SUS304 ด้วยน้ำหล่อเย็นภายนอกทำให้ความร้อนสะสม เกิด BUE และมุมนอกบิ่นที่ 310 รู (ลูกค้าเดิมทำได้ 450 รู)',
            createdAt: '2026-12-14T08:50:00+07:00'
          }
        ]
      },
      {
        id: 'QA-2026-003',
        customer: 'Aisin Automotive Casting',
        productName: 'Indexable Drill Ø22.0mm 3D',
        sku: 'DRL-IDX220-3D / LOT-2612C',
        category: 'Indexable Drill',
        testType: 'High-Speed Drilling',
        workpieceMaterial: 'FC250 (Cast Iron)',
        cuttingCondition: 'Vc 140 m/min | n 2,026 RPM | f 0.25 mm/rev | MQL Mist',
        customerToolLife: 1200,
        achievedToolLife: 1120,
        toolLifeUnit: 'holes',
        customerToolPrice: 3200,
        ourToolPrice: 2850,
        customerCycleTimeSec: 5.5,
        ourCycleTimeSec: 5.0,
        monthlyVolume: 15000,
        status: 'Re-test',
        priority: 'Medium',
        score: 78,
        defectReason: 'Flank Wear สูงกว่าเกณฑ์เล็กน้อย',
        tester: 'พิมพ์ชนก ศรีสุวรรณ',
        testedAt: '2026-12-13',
        updatedAt: '2026-12-13T17:05:00+07:00',
        images: [],
        checklist: [
          { id: 'c1', label: 'ตรวจสภาพ Insert ด้านนอก (Outer) ที่ 1,200 รู', done: false },
          { id: 'c2', label: 'ตรวจสอบผิวรูและความกลม (Cylindricity)', done: true },
          { id: 'c3', label: 'ทดสอบปรับลด Vc เป็น 125 m/min', done: false }
        ],
        notes: [
          {
            id: 'N-104',
            author: 'พิมพ์ชนก ศรีสุวรรณ',
            role: 'Staff',
            text: 'ทำได้ 1,120 รู ใกล้เคียงเป้าลูกค้า 1,200 รูมาก นัดหน้างาน Re-test โดยปรับ Vc ลงจาก 140 เป็น 125 m/min',
            createdAt: '2026-12-13T17:05:00+07:00'
          }
        ]
      },
      {
        id: 'QA-2026-004',
        customer: 'Denso Manufacturing (TH)',
        productName: 'Micro Carbide Drill Ø3.2mm 3D DLC',
        sku: 'DRL-MC032-DLC / LOT-2611Z',
        category: 'Solid Carbide Drill',
        testType: 'Dry / MQL Cutting Test',
        workpieceMaterial: 'ADC12 (Aluminum Die-Cast)',
        cuttingCondition: 'Vc 160 m/min | n 15,915 RPM | f 0.16 mm/rev | MQL Oil Mist',
        customerToolLife: 2500,
        achievedToolLife: 3150,
        toolLifeUnit: 'holes',
        customerToolPrice: 980,
        ourToolPrice: 890,
        customerCycleTimeSec: 3.2,
        ourCycleTimeSec: 2.5,
        monthlyVolume: 30000,
        status: 'Pass',
        priority: 'Medium',
        score: 94,
        defectReason: '',
        tester: 'พิมพ์ชนก ศรีสุวรรณ',
        testedAt: '2026-12-13',
        updatedAt: '2026-12-13T14:40:00+07:00',
        images: [],
        checklist: [
          { id: 'c1', label: 'ตรวจสอบการติดอะลูมิเนียมที่ร่องคายเศษ (No BUE)', done: true },
          { id: 'c2', label: 'ตรวจค่า Burr ปากรู < 0.05 mm', done: true },
          { id: 'c3', label: 'ยืนยัน Tool Life > 2,500 holes', done: true }
        ],
        notes: []
      },
      {
        id: 'QA-2026-005',
        customer: 'Kobe Steel Components',
        productName: 'Carbide Drill Ø10.2mm 5D Internal Coolant',
        sku: 'DRL-SC102-5D / LOT-2612D',
        category: 'Solid Carbide Drill',
        testType: 'Drill Tool Life Test',
        workpieceMaterial: 'SCM440 (Alloy Steel 32HRC)',
        cuttingCondition: 'Vc 75 m/min | n 2,340 RPM | f 0.20 mm/rev | High-Pressure Coolant 40 bar',
        customerToolLife: 600,
        achievedToolLife: 685,
        toolLifeUnit: 'holes',
        customerToolPrice: 1850,
        ourToolPrice: 1620,
        customerCycleTimeSec: 8.4,
        ourCycleTimeSec: 7.0,
        monthlyVolume: 8000,
        status: 'Pass',
        priority: 'Medium',
        score: 91,
        defectReason: '',
        tester: 'ธนกร วัฒนชัย',
        testedAt: '2026-12-12',
        updatedAt: '2026-12-12T15:10:00+07:00',
        images: [],
        checklist: [
          { id: 'c1', label: 'เช็กแรงดันน้ำหล่อเย็นผ่านรู (40 bar)', done: true },
          { id: 'c2', label: 'ตรวจขนาดรูเจาะนำต๊าป M12x1.75', done: true }
        ],
        notes: []
      },
      {
        id: 'QA-2026-006',
        customer: 'Thai Summit Autoparts Co., Ltd.',
        productName: '4-Flute Carbide End Mill Ø12mm',
        sku: 'EML-4F120-ALTIN / LOT-2612E',
        category: 'End Mill',
        testType: 'Wear & Chipping Inspection',
        workpieceMaterial: 'SKD11 (Tool Steel 50HRC)',
        cuttingCondition: 'Vc 65 m/min | n 1,724 RPM | Vf 240 mm/min | Air Blow',
        customerToolLife: 180,
        achievedToolLife: 145,
        toolLifeUnit: 'min',
        customerToolPrice: 2100,
        ourToolPrice: 1850,
        customerCycleTimeSec: 45,
        ourCycleTimeSec: 40,
        monthlyVolume: 1800,
        status: 'In Progress',
        priority: 'High',
        score: 80,
        defectReason: '',
        tester: 'ธนกร วัฒนชัย',
        testedAt: '2026-12-14',
        updatedAt: '2026-12-14T09:40:00+07:00',
        images: [],
        checklist: [
          { id: 'c1', label: 'ทดสอบกัดต่อเนื่องครบ 120 นาที', done: true },
          { id: 'c2', label: 'ทดสอบช่วง 120-200 นาทีเพื่อเทียบเป้า 180 นาที', done: false },
          { id: 'c3', label: 'วัดผิวงาน Ra < 0.8 µm', done: true }
        ],
        notes: [
          {
            id: 'N-105',
            author: 'ธนกร วัฒนชัย',
            role: 'Staff',
            text: 'เดินเครื่องถึงนาทีที่ 145 แล้ว คมตัดยังนิ่ง กำลังเดินต่อให้ครบเป้า 180 นาทีของลูกค้า',
            createdAt: '2026-12-14T09:40:00+07:00'
          }
        ]
      },
      {
        id: 'QA-2026-007',
        customer: 'Brembo Asia Brake Line',
        productName: 'Spiral Flute Tap M10x1.5 TiCN',
        sku: 'TAP-M10S-TICN / LOT-2612F',
        category: 'Tap / Threading',
        testType: 'Drill Tool Life Test',
        workpieceMaterial: 'FCD450 (Ductile Iron)',
        cuttingCondition: 'Vc 18 m/min | n 573 RPM | Pitch 1.5 mm | Emulsion 10%',
        customerToolLife: 1500,
        achievedToolLife: 0,
        toolLifeUnit: 'holes',
        customerToolPrice: 1100,
        ourToolPrice: 950,
        customerCycleTimeSec: 4.0,
        ourCycleTimeSec: 3.6,
        monthlyVolume: 10000,
        status: 'Pending',
        priority: 'Low',
        score: 0,
        defectReason: '',
        tester: 'พิมพ์ชนก ศรีสุวรรณ',
        testedAt: '2026-12-14',
        updatedAt: '2026-12-14T08:00:00+07:00',
        images: [],
        checklist: [
          { id: 'c1', label: 'เช็กเกจเกลียว Go / No-Go หลังต๊าป', done: false },
          { id: 'c2', label: 'บันทึกจำนวนรูสูงสุดก่อนฟันต๊าปสึก', done: false }
        ],
        notes: []
      },
      {
        id: 'QA-2026-008',
        customer: 'Denso Manufacturing (TH)',
        productName: 'Carbide Reamer Ø10.00mm H7',
        sku: 'RMR-SC100-H7 / LOT-2611K',
        category: 'Reamer / Boring',
        testType: 'Wear & Chipping Inspection',
        workpieceMaterial: 'S45C (Carbon Steel)',
        cuttingCondition: 'Vc 35 m/min | n 1,114 RPM | f 0.15 mm/rev | Emulsion Coolant',
        customerToolLife: 900,
        achievedToolLife: 1050,
        toolLifeUnit: 'holes',
        customerToolPrice: 1650,
        ourToolPrice: 1480,
        customerCycleTimeSec: 6.0,
        ourCycleTimeSec: 5.1,
        monthlyVolume: 9000,
        status: 'Pass',
        priority: 'Medium',
        score: 95,
        defectReason: '',
        tester: 'ธนกร วัฒนชัย',
        testedAt: '2026-12-11',
        updatedAt: '2026-12-11T16:20:00+07:00',
        images: [],
        checklist: [
          { id: 'c1', label: 'วัดรูด้วย Air Micrometer อยู่ในพิกัด H7', done: true },
          { id: 'c2', label: 'Tool Life เกิน 900 holes (ทำได้ 1,050)', done: true }
        ],
        notes: []
      },
      {
        id: 'QA-2026-009',
        customer: 'Siam Precision Machining',
        productName: 'Carbide Drill Ø5.0mm 5D Uncoated',
        sku: 'DRL-SC050-UNC / LOT-2612G',
        category: 'Solid Carbide Drill',
        testType: 'Dry / MQL Cutting Test',
        workpieceMaterial: 'SUS316L (Stainless Steel)',
        cuttingCondition: 'Vc 45 m/min | n 2,865 RPM | f 0.10 mm/rev | Dry Air Blow',
        customerToolLife: 300,
        achievedToolLife: 190,
        toolLifeUnit: 'holes',
        customerToolPrice: 920,
        ourToolPrice: 820,
        customerCycleTimeSec: 7.5,
        ourCycleTimeSec: 7.8,
        monthlyVolume: 4500,
        status: 'Fail',
        priority: 'Medium',
        score: 60,
        defectReason: 'Built-up Edge (BUE) / เศษพอกคมตัด',
        tester: 'พิมพ์ชนก ศรีสุวรรณ',
        testedAt: '2026-12-10',
        updatedAt: '2026-12-10T14:15:00+07:00',
        images: [],
        checklist: [
          { id: 'c1', label: 'ทดสอบการเจาะแห้งบน SUS316L', done: false },
          { id: 'c2', label: 'ประเมินการเปลี่ยนไปใช้รุ่นเคลือบ TiAlN/AlCrN', done: true }
        ],
        notes: [
          {
            id: 'N-106',
            author: 'พิมพ์ชนก ศรีสุวรรณ',
            role: 'Staff',
            text: 'ดอกไม่เคลือบผิวเกิดพอกคมตัดเร็วเมื่อเจาะแห้ง แนะนำเสนอตัวเคลือบ AlCrN ในรอบถัดไป',
            createdAt: '2026-12-10T14:15:00+07:00'
          }
        ]
      }
    ];

    var auditLogs = [
      {
        id: 'LOG-005',
        timestamp: '2026-12-14T09:40:00+07:00',
        actorId: 'USR-02',
        actorName: 'ธนกร วัฒนชัย',
        actorRole: 'Staff',
        action: 'ADD_NOTE',
        targetId: 'QA-2026-006',
        summary: 'เพิ่มหมายเหตุใน 4-Flute Carbide End Mill Ø12mm: เดินเครื่องถึงนาทีที่ 145 แล้ว'
      },
      {
        id: 'LOG-004',
        timestamp: '2026-12-14T09:20:00+07:00',
        actorId: 'USR-01',
        actorName: 'กัญญาภัค ลีโอประเสริฐกุล',
        actorRole: 'Admin',
        action: 'STATUS_CHANGE',
        targetId: 'QA-2026-001',
        summary: 'เปลี่ยนสถานะ QA-2026-001 เป็น Pass — Achieved Tool Life 960/800 holes (Cost Down 28.2%)'
      },
      {
        id: 'LOG-003',
        timestamp: '2026-12-14T08:50:00+07:00',
        actorId: 'USR-02',
        actorName: 'ธนกร วัฒนชัย',
        actorRole: 'Staff',
        action: 'STATUS_CHANGE',
        targetId: 'QA-2026-002',
        summary: 'เปลี่ยนสถานะ QA-2026-002 เป็น Fail (ทำได้ 310/450 holes — Chipping)'
      },
      {
        id: 'LOG-002',
        timestamp: '2026-12-13T17:05:00+07:00',
        actorId: 'USR-03',
        actorName: 'พิมพ์ชนก ศรีสุวรรณ',
        actorRole: 'Staff',
        action: 'UPDATE_RECORD',
        targetId: 'QA-2026-003',
        summary: 'อัปเดตสถานะเป็น Re-test สำหรับลูกค้า Aisin Automotive Casting (1,120/1,200 holes)'
      },
      {
        id: 'LOG-001',
        timestamp: '2026-12-13T09:00:00+07:00',
        actorId: 'USR-01',
        actorName: 'กัญญาภัค ลีโอประเสริฐกุล',
        actorRole: 'Admin',
        action: 'CREATE_RECORD',
        targetId: 'QA-2026-006',
        summary: 'สร้างรายการทดสอบใหม่ QA-2026-006 (Thai Summit Autoparts Co., Ltd.)'
      }
    ];

    var visits = [
      {
        id: 'VST-2026-001',
        visitDate: '2026-12-14',
        visitTime: '13:30',
        customerCompany: 'Thai Summit Autoparts Co., Ltd.',
        contactName: 'คุณสมชาย รัตนากร',
        contactPosition: 'Production & Tooling Manager',
        contactPhone: '081-456-7890',
        customerBusiness: 'ผลิตชิ้นส่วนยานยนต์ ปั๊มขึ้นรูป และกลึงเจาะชิ้นส่วนเหล็ก S45C / SKD11',
        interestedIn: 'Solid Carbide Drill Ø8.5mm 5D และ End Mill 4-Flute สำหรับลด Cost Down ไลน์ประกอบ',
        status: 'Completed',
        assignedTo: 'กัญญาภัค ลีโอประเสริฐกุล',
        linkedTrialId: 'QA-2026-001',
        visitNotes: 'นำเสนอผลทดสอบ QA-2026-001 (Achieved 960 holes / Cost Down 28.2%) ลูกค้าพึงพอใจ เตรียมเปิด PO ล็อตแรก',
        updatedAt: '2026-12-14T10:30:00+07:00'
      },
      {
        id: 'VST-2026-002',
        visitDate: '2026-12-15',
        visitTime: '10:00',
        customerCompany: 'Siam Precision Machining',
        contactName: 'คุณณัฐพล ศิริวัฒน์',
        contactPosition: 'Senior CNC Process Engineer',
        contactPhone: '089-234-5511',
        customerBusiness: 'รับจ้างกลึง CNC ชิ้นส่วนสแตนเลส SUS304 / SUS316L สำหรับอุตสาหกรรมอาหารและการแพทย์',
        interestedIn: 'Deep Hole Drill 8D เคลือบ AlCrN และ MQL Coolant Solution เพื่อแก้ปัญหา Chipping',
        status: 'Scheduled',
        assignedTo: 'ธนกร วัฒนชัย',
        linkedTrialId: 'QA-2026-002',
        visitNotes: 'นัดเข้าปรับ Cutting Condition หน้าเครื่อง CNC และนำตัวอย่างรุ่นใหม่ไป Re-test',
        updatedAt: '2026-12-14T09:00:00+07:00'
      },
      {
        id: 'VST-2026-003',
        visitDate: '2026-12-16',
        visitTime: '14:00',
        customerCompany: 'Aisin Automotive Casting',
        contactName: 'Mr. Kenji Sato',
        contactPosition: 'Head of Machining Department',
        contactPhone: '038-112-8900',
        customerBusiness: 'หล่อและกลึงเสื้อสูบ-ชิ้นส่วนเหล็กหล่อ FC250 / FCD450 สำหรับค่ายรถยนต์',
        interestedIn: 'Indexable Drill Ø22mm 3D และ High-Speed Drilling บนไลน์ FC250',
        status: 'Follow-up',
        assignedTo: 'พิมพ์ชนก ศรีสุวรรณ',
        linkedTrialId: 'QA-2026-003',
        visitNotes: 'เข้าตรวจหน้างานเพื่อปรับ Vc จาก 140 เป็น 125 m/min และตั้งเป้า Tool Life > 1,300 รู',
        updatedAt: '2026-12-13T17:30:00+07:00'
      },
      {
        id: 'VST-2026-004',
        visitDate: '2026-12-18',
        visitTime: '09:30',
        customerCompany: 'Denso Manufacturing (TH)',
        contactName: 'คุณวิภาดา เจริญสุข',
        contactPosition: 'Tooling Procurement Supervisor',
        contactPhone: '086-778-1122',
        customerBusiness: 'ผลิตชิ้นส่วนอะลูมิเนียม ADC12 และชิ้นส่วนระบบฉีดเชื้อเพลิงความละเอียดสูง',
        interestedIn: 'Micro Drill DLC Ø3.2mm และ Carbide Reamer H7 สำหรับขยายกำลังการผลิต Q1/2027',
        status: 'Scheduled',
        assignedTo: 'กัญญาภัค ลีโอประเสริฐกุล',
        linkedTrialId: 'QA-2026-004',
        visitNotes: 'ประชุมสรุปรายงาน Cost Down รายเดือนและรับสเปกรูเจาะรุ่นใหม่',
        updatedAt: '2026-12-14T08:15:00+07:00'
      },
      {
        id: 'VST-2026-005',
        visitDate: '2026-12-22',
        visitTime: '11:00',
        customerCompany: 'Brembo Asia Brake Line',
        contactName: 'คุณอนุชา พงษ์ไพบูลย์',
        contactPosition: 'Plant Maintenance & QA Lead',
        contactPhone: '084-990-3344',
        customerBusiness: 'ผลิตจานเบรกและคาลิเปอร์เหล็กหล่อเหนียว FCD450',
        interestedIn: 'Spiral Flute Tap M10x1.5 TiCN และชุดดอกสว่านเจาะนำต๊าป',
        status: 'Scheduled',
        assignedTo: 'พิมพ์ชนก ศรีสุวรรณ',
        linkedTrialId: 'QA-2026-007',
        visitNotes: 'นัดนำตัวอย่าง Tap รุ่นใหม่ส่งมอบและเริ่มทดสอบ Trial QA-2026-007',
        updatedAt: '2026-12-14T08:30:00+07:00'
      }
    ];

    return {
      version: 4,
      users: users,
      records: records,
      visits: visits,
      auditLogs: auditLogs
    };
  }

  global.QAData = {
    sha256Hex: sha256Hex,
    STATUS_META: STATUS_META,
    VISIT_STATUS_META: VISIT_STATUS_META,
    PRIORITY_META: PRIORITY_META,
    CATEGORIES: CATEGORIES,
    TEST_TYPES: TEST_TYPES,
    TOOL_LIFE_UNITS: TOOL_LIFE_UNITS,
    createSeedState: createSeedState
  };
})(typeof window !== 'undefined' ? window : globalThis);
