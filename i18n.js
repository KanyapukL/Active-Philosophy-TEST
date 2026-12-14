/* ==========================================================================
   QA Pulse — Active Philosophy (Thailand) Co., Ltd.
   Bilingual Dictionary (Thai / English)
   ========================================================================== */
(function (global) {
  'use strict';

  var STORAGE_LANG_KEY = 'qa_pulse_lang_v1';

  var DICT = {
    th: {
      companyName: 'Active Philosophy (Thailand) Co., Ltd.',
      appTitle: 'QA Pulse · Cutting Tools',
      loginSubtitle: 'ระบบติดตามผลทดสอบ Drill, Tool Life และ Cost Down',
      username: 'ชื่อผู้ใช้ (Username)',
      usernamePh: 'เช่น admin, staff หรือ viewer',
      password: 'รหัสผ่าน (Password)',
      passwordPh: 'กรอกรหัสผ่าน',
      signIn: 'เข้าสู่ระบบ',
      demoTitle: 'บัญชีทดสอบสำหรับทีมงาน (คลิกเพื่อเข้าใช้งาน):',
      demoAdminTitle: 'Admin (วิศวกร / ผู้ดูแล)',
      demoAdminSub: 'admin / admin123 · จัดการข้อมูลทั้งหมด',
      demoStaffTitle: 'Staff (ทีมทดสอบ)',
      demoStaffSub: 'staff / staff123 · บันทึก/อัปเดตผล',
      demoViewerTitle: 'User (ผู้ใช้งานทั่วไป)',
      demoViewerSub: 'viewer / viewer123 · ดูผลและ Export เท่านั้น',
      openUserPortal: 'ไปหน้าสำหรับผู้ใช้งานทั่วไป (User Portal) →',
      openAdminPortal: 'ไปหน้าผู้ดูแล / วิศวกร (Admin Portal) →',

      navDashboard: 'ภาพรวม Dashboard',
      navRecords: 'รายการทดสอบ Drill / Tool',
      navCalendar: 'ปฏิทิน & นัดหมายลูกค้า',
      navAudit: 'ประวัติและ Audit Log',
      navUsers: 'จัดการผู้ใช้งาน',
      logout: 'ออกจากระบบ',
      menu: 'เมนู',

      pageDashboardTitle: 'ภาพรวมผลการทดสอบ Cutting Tools',
      pageDashboardSub: 'สรุปอัตราการ Achieved Tool Life ลูกค้า, Cost Down และสถานะล่าสุด',
      pageRecordsTitle: 'รายการทดสอบ Drill & Cutting Tools',
      pageRecordsSub: 'ระบุลูกค้า, วันที่ทดสอบ, Cutting Condition, Tool Life, ราคาเทียบ Cost Down และรูปภาพ',
      pageCalendarTitle: 'ปฏิทินนัดหมาย & ฐานข้อมูลการเข้าพบลูกค้า',
      pageCalendarSub: 'ลงตารางนัดเวลา บันทึกชื่อ-ตำแหน่ง, ลักษณะธุรกิจ และสินค้าที่ลูกค้าสนใจเป็น Database',
      pageAuditTitle: 'ประวัติการใช้งานและ Audit Log',
      pageAuditSub: 'ติดตามทุกการแก้ไข สถานะ การคำนวณราคา และกิจกรรมในระบบ',
      pageUsersTitle: 'จัดการผู้ใช้งาน (Admin)',
      pageUsersSub: 'เพิ่มบัญชีผู้ใช้ กำหนดสิทธิ์ Admin / Staff / Viewer และเปิด-ปิดการใช้งาน',

      userPortalTitle: 'พอร์ทัลผู้ใช้งาน (User Portal)',
      userPortalSub: 'ดูสรุปผลการทดสอบ Drill, Tool Life, Cost Down และดาวน์โหลดรายงาน',
      userPortalBadge: 'โหมดผู้ใช้งาน (View & Track)',

      exportCsv: 'Export CSV',
      backupJson: 'Backup JSON',
      restoreJson: 'Restore JSON',
      resetData: 'รีเซ็ตข้อมูล',
      newRecord: '+ บันทึกผลทดสอบ',
      newUser: '+ เพิ่มผู้ใช้งาน',

      kpiTotal: 'รายการทดสอบทั้งหมด',
      kpiAvgScore: 'คะแนนเฉลี่ย',
      kpiAchieved: 'Achieved Tool Life ลูกค้า',
      kpiAchievedFoot: 'ทำได้ถึงเป้า',
      kpiCases: 'เคส',
      kpiAvgTarget: 'เฉลี่ย',
      kpiCostDown: 'Cost Down เฉลี่ย (เมื่อผ่านเป้า)',
      kpiCostDownFoot: 'ประหยัดเวลาเฉลี่ย',
      kpiActive: 'กำลังทดสอบ / ไม่ผ่าน',

      chartDonutTitle: 'สัดส่วนสถานะการทดสอบ',
      chartDonutSub: 'คลิกที่สถานะเพื่อกรองรายการที่เกี่ยวข้อง',
      chartToolLifeTitle: 'เปรียบเทียบ Tool Life เดิมลูกค้า vs ผลทดสอบของเรา',
      chartToolLifeSub: 'คลิกที่รายการเพื่อดูรายละเอียด รูปถ่ายคมตัด และ Cost Down',
      chartCatTitle: 'สรุปผลทดสอบแยกตามประเภท Cutting Tool',
      chartCatSub: 'Solid Carbide Drill, Indexable Drill, End Mill, Tap, Reamer',
      chartDefectTitle: 'สาเหตุการสึกหรอ / ปัญหาที่พบบ่อย',
      chartDefectSub: 'เช่น Chipping, Flank Wear, Built-up Edge (BUE)',
      chartTrendTitle: 'แนวโน้มจำนวนการทดสอบรายวัน',
      chartTrendSub: 'ข้อมูลย้อนหลัง 7 วันที่มีการทดสอบหน้างาน',
      urgentTitle: 'รายการที่ต้องติดตาม (Not Achieved / Fail / Re-test / High)',
      urgentSub: 'คลิกเปิดดูเพื่อตรวจสอบรูปถ่ายคมตัด Cutting Condition หรือคำนวณ Cost Down',
      viewAll: 'ดูทั้งหมด →',

      colCode: 'รหัส',
      colCustomerTool: 'ลูกค้า & สินค้า (Drill / Tool)',
      colConditionMat: 'Cutting Condition & วัสดุ',
      colToolLife: 'Tool Life (เดิมลูกค้า vs ทำได้)',
      colCostTime: 'Cost / Time Down',
      colPhoto: 'รูป',
      colStatusDate: 'สถานะ & วันที่ทดสอบ',
      colActions: 'จัดการ',

      openBtn: 'เปิดดู',
      editBtn: 'แก้ไข',
      deleteBtn: 'ลบ',
      calcCostBtn: 'คำนวณราคา / Cost Down',

      allStatus: 'ทั้งหมด',
      allCustomers: 'ทุกลูกค้า',
      allToolLife: 'Tool Life: ทั้งหมด',
      tlAchievedOpt: 'Achieved (ถึง/เกินเป้าลูกค้า)',
      tlNotAchievedOpt: 'Not Achieved (ต่ำกว่าเป้า)',
      tlTestingOpt: 'กำลังทดสอบ',
      allToolTypes: 'ทุกประเภท Tool',
      sortDateDesc: 'เรียง: วันที่ทดสอบล่าสุด',
      sortTlDesc: 'เรียง: % Tool Life สูงสุด',
      sortCostDesc: 'เรียง: % Cost Down สูงสุด',
      sortScoreDesc: 'เรียง: คะแนนสูงสุด',

      searchPh: 'ค้นหา ID, ลูกค้า, รุ่น Drill, วัสดุ, Condition...',
      emptyRecords: 'ไม่พบรายการทดสอบที่ตรงกับเงื่อนไขการค้นหา',
      emptyUrgent: 'ไม่มีรายการเร่งด่วนค้างดำเนินการในขณะนี้',

      customerLabel: 'ลูกค้า (Customer)',
      testDateLabel: 'วันที่ทดสอบ (Test Date)',
      toolTypeLabel: 'ประเภท Tool / การทดสอบ',
      materialLabel: 'วัสดุชิ้นงาน (Workpiece)',
      custTlLabel: 'Tool Life เดิมของลูกค้า',
      achTlLabel: 'Tool Life ที่ทำได้จริง (ส่วนต่าง)',
      testerLabel: 'วิศวกรผู้ทดสอบ',
      scoreLabel: 'คะแนนประเมิน',
      conditionLabel: 'Cutting Condition',
      wearLabel: 'อาการสึกหรอ / สาเหตุ',
      costSectionTitle: 'เปรียบเทียบราคา & Cost / Time Down',
      custPriceLabel: 'ราคาเดิมลูกค้า / ชิ้น',
      ourPriceLabel: 'ราคาของเรา / ชิ้น',
      costPerUnitLabel: 'ต้นทุนต่อหน่วย (เดิม → ใหม่)',
      moneySavedLabel: 'ประหยัดเงินต่อรอบ / ต่อเดือน',
      timeSavedLabel: 'ประหยัดเวลาต่อชิ้น / ต่อเดือน',
      photosTitle: 'รูปภาพประกอบการทดสอบ',
      addPhotoBtn: '+ เพิ่มรูปภาพ',
      checklistTitle: 'รายการตรวจเช็ก (QA Checklist)',
      notesTitle: 'หมายเหตุทีมงาน (Team Notes)',
      notePh: 'เพิ่มหมายเหตุหรือผลการวัดหน้างาน...',
      sendBtn: 'ส่ง',
      historyTitle: 'ประวัติการเปลี่ยนแปลงรายการนี้',

      modalNewTitle: 'บันทึกผลทดสอบ Drill / Cutting Tool ใหม่',
      modalEditTitle: 'แก้ไขผลทดสอบ',
      cancelBtn: 'ยกเลิก',
      saveBtn: 'บันทึกข้อมูล',
      costModalTitle: 'ใส่ราคา & คำนวณ Cost / Time Down',
      saveCostBtn: 'บันทึกข้อมูลราคาและเวลา',
      closePhotoBtn: '✕ ปิดรูป',

      offlineTitle: 'สถานะการใช้งานแบบ Offline / Standalone',
      offlineNote: 'บันทึกข้อมูลในเครื่อง (พร้อมใช้งานแม้ไม่ต่ออินเทอร์เน็ต)',

      calNewVisit: '+ นัดหมายเข้าพบลูกค้า',
      calTodayBtn: 'เดือนนี้',
      calDbTitle: 'ฐานข้อมูลการเข้าพบลูกค้า (Customer Visit Database)',
      calDbSub: 'เก็บประวัติชื่อ-ตำแหน่งผู้ติดต่อ, ลักษณะธุรกิจ และสินค้าที่ลูกค้าสนใจ',
      calExportVisits: 'Export Visits CSV',
      calSearchPh: 'ค้นหาบริษัท, ชื่อผู้ติดต่อ, ตำแหน่ง, ธุรกิจ, สิ่งที่สนใจ...',
      calVisitModalNew: 'เพิ่มนัดหมาย & ข้อมูลเข้าพบลูกค้า',
      calVisitModalEdit: 'แก้ไขนัดหมายเข้าพบลูกค้า',
      calEmptyVisits: 'ยังไม่มีข้อมูลการเข้าพบลูกค้าที่ตรงกับเงื่อนไข',
      calAllStatuses: 'สถานะนัดหมาย: ทั้งหมด'
    },
    en: {
      companyName: 'Active Philosophy (Thailand) Co., Ltd.',
      appTitle: 'QA Pulse · Cutting Tools',
      loginSubtitle: 'Drill Testing, Tool Life Benchmark & Cost Down Summary',
      username: 'Username',
      usernamePh: 'e.g. admin, staff, or viewer',
      password: 'Password',
      passwordPh: 'Enter password',
      signIn: 'Sign In',
      demoTitle: 'Quick Demo Accounts (Click to sign in):',
      demoAdminTitle: 'Admin (Lead Engineer)',
      demoAdminSub: 'admin / admin123 · Full Access',
      demoStaffTitle: 'Staff (Test Engineer)',
      demoStaffSub: 'staff / staff123 · Record & Update',
      demoViewerTitle: 'User (Viewer Portal)',
      demoViewerSub: 'viewer / viewer123 · View & Export Only',
      openUserPortal: 'Go to User Portal (View-Only Webpage) →',
      openAdminPortal: 'Go to Admin / Engineer Portal →',

      navDashboard: 'Dashboard Overview',
      navRecords: 'Drill / Tool Trials',
      navCalendar: 'Calendar & Customer Visits',
      navAudit: 'Audit Log',
      navUsers: 'User Management',
      logout: 'Sign Out',
      menu: 'Menu',

      pageDashboardTitle: 'Cutting Tools QA & Trial Overview',
      pageDashboardSub: 'Customer Tool Life Achievement, Cost Down Savings & Latest Trial Status',
      pageRecordsTitle: 'Drill & Cutting Tool Test Records',
      pageRecordsSub: 'Track customer, test date, cutting condition, tool life, cost down & inspection photos',
      pageCalendarTitle: 'Customer Visit Calendar & CRM Database',
      pageCalendarSub: 'Schedule appointments and record contact name, job title, business activity & customer interests',
      pageAuditTitle: 'Activity History & Audit Log',
      pageAuditSub: 'Full trace of edits, status changes, price calculations, and user actions',
      pageUsersTitle: 'User Management (Admin)',
      pageUsersSub: 'Create accounts and manage Admin / Staff / Viewer roles and account status',

      userPortalTitle: 'User Portal (View & Track)',
      userPortalSub: 'Browse Drill Trial Results, Tool Life Achievement, Cost Down & Export Reports',
      userPortalBadge: 'User Mode (View & Track)',

      exportCsv: 'Export CSV',
      backupJson: 'Backup JSON',
      restoreJson: 'Restore JSON',
      resetData: 'Reset Demo',
      newRecord: '+ New Trial',
      newUser: '+ Add User',

      kpiTotal: 'Total Trials',
      kpiAvgScore: 'Avg QA Score',
      kpiAchieved: 'Customer Tool Life Achieved',
      kpiAchievedFoot: 'Achieved target in',
      kpiCases: 'trials',
      kpiAvgTarget: 'Avg',
      kpiCostDown: 'Avg Cost Down (Achieved)',
      kpiCostDownFoot: 'Avg time saved',
      kpiActive: 'In Progress / Failed',

      chartDonutTitle: 'Trial Status Breakdown',
      chartDonutSub: 'Click any status slice or item to filter trials',
      chartToolLifeTitle: 'Customer Baseline vs Our Achieved Tool Life',
      chartToolLifeSub: 'Click any trial to inspect photos, cutting conditions & cost down',
      chartCatTitle: 'Results by Cutting Tool Category',
      chartCatSub: 'Solid Carbide Drill, Indexable Drill, End Mill, Tap, Reamer',
      chartDefectTitle: 'Top Wear / Failure Reasons',
      chartDefectSub: 'e.g. Chipping, Flank Wear, Built-up Edge (BUE)',
      chartTrendTitle: 'Daily Trial Volume Trend',
      chartTrendSub: 'Last 7 active testing dates',
      urgentTitle: 'Priority Follow-Up (Not Achieved / Fail / Re-test / High)',
      urgentSub: 'Click Open to view inspection photos, cutting condition or Cost Down',
      viewAll: 'View All →',

      colCode: 'ID',
      colCustomerTool: 'Customer & Tool (Drill)',
      colConditionMat: 'Cutting Condition & Material',
      colToolLife: 'Tool Life (Baseline vs Achieved)',
      colCostTime: 'Cost / Time Down',
      colPhoto: 'Photos',
      colStatusDate: 'Status & Test Date',
      colActions: 'Actions',

      openBtn: 'Open',
      editBtn: 'Edit',
      deleteBtn: 'Delete',
      calcCostBtn: 'Price & Cost Down',

      allStatus: 'All',
      allCustomers: 'All Customers',
      allToolLife: 'Tool Life: All',
      tlAchievedOpt: 'Achieved (Met/Exceeded Target)',
      tlNotAchievedOpt: 'Not Achieved (Below Target)',
      tlTestingOpt: 'In Progress',
      allToolTypes: 'All Tool Types',
      sortDateDesc: 'Sort: Latest Test Date',
      sortTlDesc: 'Sort: Highest Tool Life %',
      sortCostDesc: 'Sort: Highest Cost Down %',
      sortScoreDesc: 'Sort: Highest Score',

      searchPh: 'Search ID, customer, drill, material, condition...',
      emptyRecords: 'No matching test records found',
      emptyUrgent: 'No urgent follow-up trials at the moment',

      customerLabel: 'Customer',
      testDateLabel: 'Test Date',
      toolTypeLabel: 'Tool Category / Test Type',
      materialLabel: 'Workpiece Material',
      custTlLabel: 'Customer Baseline Tool Life',
      achTlLabel: 'Achieved Tool Life (Diff)',
      testerLabel: 'Test Engineer',
      scoreLabel: 'QA Score',
      conditionLabel: 'Cutting Condition',
      wearLabel: 'Wear / Failure Mode',
      costSectionTitle: 'Pricing & Cost / Time Down Analysis',
      custPriceLabel: 'Customer Tool Price',
      ourPriceLabel: 'Our Tool Price',
      costPerUnitLabel: 'Cost / Unit (Old → New)',
      moneySavedLabel: 'Cost Down (Per Tool Life / Monthly)',
      timeSavedLabel: 'Time Saved (Per Unit / Monthly)',
      photosTitle: 'Inspection Photos',
      addPhotoBtn: '+ Add Photo',
      checklistTitle: 'QA Checklist',
      notesTitle: 'Team Notes',
      notePh: 'Add inspection note or field observation...',
      sendBtn: 'Send',
      historyTitle: 'Record Audit History',

      modalNewTitle: 'New Drill / Cutting Tool Trial',
      modalEditTitle: 'Edit Trial',
      cancelBtn: 'Cancel',
      saveBtn: 'Save Record',
      costModalTitle: 'Tool Pricing & Cost / Time Down Calculator',
      saveCostBtn: 'Save Pricing & Time Data',
      closePhotoBtn: '✕ Close',

      offlineTitle: 'Offline / Standalone Mode',
      offlineNote: 'Local browser storage (works offline without internet)',

      calNewVisit: '+ New Customer Visit',
      calTodayBtn: 'This Month',
      calDbTitle: 'Customer Visit & Contact Database',
      calDbSub: 'Store contact name, job title, what customer manufactures, and tools of interest',
      calExportVisits: 'Export Visits CSV',
      calSearchPh: 'Search company, contact name, position, business, interests...',
      calVisitModalNew: 'Schedule Customer Visit & Contact Details',
      calVisitModalEdit: 'Edit Customer Visit',
      calEmptyVisits: 'No customer visits match your filters',
      calAllStatuses: 'All Visit Statuses'
    }
  };

  var currentLang = (function () {
    try {
      var saved = global.localStorage && global.localStorage.getItem(STORAGE_LANG_KEY);
      return saved === 'en' ? 'en' : 'th';
    } catch (e) {
      return 'th';
    }
  })();

  function getLang() {
    return currentLang;
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'th';
    try {
      if (global.localStorage) global.localStorage.setItem(STORAGE_LANG_KEY, currentLang);
    } catch (e) {}
    return currentLang;
  }

  function t(key) {
    var lang = getLang();
    return (DICT[lang] && DICT[lang][key]) || (DICT.th && DICT.th[key]) || key;
  }

  global.QAI18n = {
    getLang: getLang,
    setLang: setLang,
    t: t
  };
})(typeof window !== 'undefined' ? window : globalThis);
