/* ใบระเบียนแสดงผลการเรียน : ตราสถาบันพระบรมราชชนก + ฉบับภาษาอังกฤษ
   ข้อห้ามใหญ่ : เอกสารทางการต้องไม่มีข้อความที่ระบบเดาเอง และต้องไม่ปนภาษา */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const vm = require('vm');
const P = path.join(__dirname, '..') + path.sep;
const APP = fs.readFileSync(P + 'app.js', 'utf8');
let pass = 0, fail = 0;
function t(n, f) { try { f(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n      ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n      ')); } }
function grab(sig) {
  const i = APP.indexOf(sig);
  assert.ok(i > -1, 'ไม่พบ ' + sig);
  let d = 0;
  for (let k = APP.indexOf('{', i + sig.length); k < APP.length; k++) {
    if (APP[k] === '{') d++; else if (APP[k] === '}') { d--; if (!d) return APP.slice(i, k + 1); }
  }
  throw new Error('อ่านไม่จบ');
}
const BODY = grab('function buildOfficialTranscript(stu, logoSrc, lang)');

console.log('[1] ตราสถาบันพระบรมราชชนก');
t('ใบระเบียนใช้ตรา สบช. ไม่ใช่ตราวิทยาลัย', () => {
  const g = grab('function transcriptLogo(lang)');
  assert.ok(/assets\/logo-pi-th\.png/.test(g), 'ไม่ได้ชี้ไปตรา สบช.');
  const r = grab('function _renderOfficialTranscript(stu, lang)');
  assert.ok(!/cdn\.jsdelivr|LOGO%20Thai|Logo%20Thai/.test(r), 'ยังใช้ตราวิทยาลัยจาก CDN');
});
t('ใช้ตราเดียวกันทั้งฉบับไทยและอังกฤษ', () => {
  const g = grab('function transcriptLogo(lang)');
  assert.ok(!/logo-pi-en/.test(g), 'ฉบับอังกฤษยังใช้ตราคนละอัน');
  assert.ok(!/=== 'en'|lang \|\| 'th'/.test(g), 'ยังแยกตราตามภาษาอยู่');
});
t('ไฟล์ตราอยู่ในโปรเจกต์จริง', () => {
  const f = 'assets/logo-pi-th.png';
  assert.ok(fs.existsSync(P + f), 'ไม่มีไฟล์ ' + f);
  assert.ok(fs.statSync(P + f).size > 5000, f + ' เล็กผิดปกติ');
});
t('ตอนทำ PDF ฝังตราเป็น base64 และไม่พังถ้าโหลดรูปไม่ได้', () => {
  const g = grab('async function _printOfficialTranscript(stu, lang)');
  assert.ok(/readAsDataURL/.test(g), 'ไม่ได้ฝังรูป');
  assert.ok(/catch \(e\) \{ \/\* โหลดโลโก้ไม่ได้/.test(g), 'โหลดรูปพลาดแล้วจะพิมพ์เอกสารไม่ได้เลย');
});

console.log('\n[2] ฉบับภาษาอังกฤษ');
t('ใช้ฟังก์ชันเดียวกันโดยส่งภาษาเข้าไป ไม่ได้ก๊อปโค้ดไปอีกชุด', () => {
  assert.strictEqual((APP.match(/function buildOfficialTranscript\(/g) || []).length, 1, 'มีตัวสร้างเอกสารมากกว่าหนึ่งชุด');
  assert.ok(/const L = \(th, en\) => \(EN \? en : th\);/.test(BODY), 'ไม่มีตัวสลับภาษา');
});
t('หัวเอกสารและหัวตารางมีทั้งสองภาษา', () => {
  [['ระเบียนแสดงผลการเรียน', 'Official Transcript of Academic Record'], ['รหัสรายวิชา', 'CODE'],
   ['ชื่อรายวิชา', 'COURSE'], ['หน่วยกิต', 'CR.'], ['เกรด', 'GR.'],
   ['รวม', 'Total'], ['ความหมายเกรด', 'Grading System'], ['นายทะเบียน', 'Registrar']]
    .forEach(([th, en]) => assert.ok(BODY.includes("'" + th + "'") && BODY.includes("'" + en + "'"),
      'ขาดคู่คำ ' + th + ' / ' + en));
});
t('ชื่อรายวิชาภาษาอังกฤษอ่านจากตารางรายวิชา และมีทางถอยเป็นชื่อไทย', () => {
  assert.ok(/subject_name_en/.test(BODY), 'ไม่ได้ใช้ชื่ออังกฤษของรายวิชา');
  assert.ok(/return \(hit && norm\(hit\.subject_name_en\)\) \|\| th;/.test(BODY),
    'ไม่มีชื่ออังกฤษแล้วช่องจะว่างในเอกสารทางการ');
});
t('ช่องที่ยังไม่มีคำแปล ต้องไม่เอาภาษาไทยไปแสดงในฉบับอังกฤษ', () => {
  // ชื่อ-นามสกุลภาษาไทยเป็นข้อยกเว้น ใบระเบียนฉบับจริงมีทั้งสองภาษา (ตรวจในหมวด 7)
  assert.ok(/const enOrDash = key => \(EN \? norm\(stu\[key \+ '_en'\]\) : norm\(stu\[key\]\)\);/.test(BODY),
    'จังหวัดที่เกิด ศาสนา เกียรตินิยม จะหลุดเป็นภาษาไทยในเอกสารอังกฤษ');
  ['birth_province', 'religion', 'honors', 'prev_education'].forEach(k =>
    assert.ok(BODY.includes("enOrDash('" + k + "')"), 'ช่อง ' + k + ' ไม่ได้ผ่าน enOrDash'));
});
t('วันที่ในฉบับอังกฤษเป็นคริสต์ศักราช ไม่ใช่พุทธศักราช', () => {
  const g = grab('function toEnLongDate(v)');
  assert.ok(!/\+ 543/.test(g), 'ยังบวก 543 อยู่');
  const code = g.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(/parseAnyDate/.test(code) && !/new Date\(/.test(code),
    'new Date() อ่าน Date(2022,5,27) ไม่ออก และมอง 2546 เป็น ค.ศ. — ต้องใช้ตัวอ่านร่างเดียวกัน');
  assert.ok(/const longDate = v => \(EN \? toEnLongDate\(v\) : toThaiLongDate\(v\)\);/.test(BODY), 'ไม่ได้สลับรูปแบบวันที่');
});
t('ไม่ประกาศชื่อเดือนซ้ำกับของเดิมในไฟล์', () =>
  assert.strictEqual((APP.match(/const EN_MONTHS\b/g) || []).length, 1, 'ประกาศ EN_MONTHS ซ้ำ ไฟล์จะโหลดไม่ผ่าน'));

console.log('\n[3] ออกให้เฉพาะผู้สำเร็จการศึกษา');
t('ฟังก์ชันเปิดเอกสารกันไว้เอง ไม่พึ่งแค่การซ่อนปุ่ม', () => {
  const g = grab('function showOfficialTranscript(studentKey, lang)');
  assert.ok(/if \(!isGraduate\(stu\)\)/.test(g), 'เรียกจากคอนโซลแล้วออกใบให้คนที่ยังไม่จบได้');
});
t('ปุ่ม English Transcript ขึ้นเฉพาะผู้สำเร็จการศึกษา', () => {
  const i = APP.indexOf('English Transcript</button>');
  assert.ok(i > 0, 'ไม่มีปุ่ม');
  const seg = APP.slice(i - 900, i);
  assert.ok(/if \(!who \|\| !isGraduate\(who\)\) return '';/.test(seg), 'ปุ่มขึ้นกับทุกคน');
});

console.log('\n[4] หัวเอกสารต้องไม่หายเพราะหยิบหลักสูตรผิดแถว');
t('เลือกหลักสูตรที่กรอกข้อมูลไว้ ไม่ใช่แถวแรกเสมอ', () => {
  const g = grab('function curriculumForStudent(stu)');
  assert.ok(/rows\.find\(filled\)/.test(g), 'ยังหยิบแถวแรกที่อาจยังว่าง');
  assert.ok(/norm\(r\.curriculum_year\) === want/.test(g), 'ไม่ได้เลือกตามปีหลักสูตรของนักศึกษา');
  assert.ok(!/getDataByType\('curriculum'\)\[0\]/.test(BODY), 'ตัวสร้างเอกสารยังใช้แถวแรก');
});

console.log('\n[6] ปุ่มเติมคำแปล');
const ctx = vm.createContext({
  norm: v => String(v == null ? '' : v).trim(),
  showToast: () => { },
  document: { getElementById: () => null }
});
vm.runInContext([APP.match(/const TH_EN_PROVINCE = \{[\s\S]*?\n\};/)[0],
  APP.match(/const TH_EN_MISC = \{[\s\S]*?\n\};/)[0]].join('\n'), ctx);
t('ตารางจังหวัดครบ 77 จังหวัด', () => {
  const n = vm.runInContext('Object.keys(TH_EN_PROVINCE).length', ctx);
  assert.ok(n >= 77, 'มีแค่ ' + n + ' รายการ');
  ['กรุงเทพมหานคร', 'เชียงใหม่', 'ภูเก็ต', 'บึงกาฬ', 'ยะลา'].forEach(k =>
    assert.ok(vm.runInContext('TH_EN_PROVINCE[' + JSON.stringify(k) + ']', ctx), 'ขาด ' + k));
});
t('เติมเฉพาะช่องที่ยังว่าง ไม่ทับของที่เจ้าหน้าที่พิมพ์เอง', () => {
  const g = grab('function fillTranscriptEnFields(btn)');
  assert.ok(/if \(norm\(el\.value\)\) return;/.test(g), 'ทับค่าที่กรอกไว้แล้ว');
});
t('คำที่ไม่มีในตารางต้องไม่เดา แต่บอกให้กรอกเอง', () => {
  const g = grab('function fillTranscriptEnFields(btn)');
  assert.ok(/missed\.push\(thv\)/.test(g) && /กรุณากรอกเอง/.test(g), 'เดาคำแปลเองบนเอกสารทางการ');
});
t('การแปลเกิดตอนกดปุ่มเท่านั้น ไม่ได้แปลตอนพิมพ์เอกสาร', () => {
  assert.ok(!/TH_EN_PROVINCE|TH_EN_MISC/.test(BODY),
    'ตัวสร้างเอกสารแปลเอง ข้อความในใบจะเปลี่ยนโดยไม่มีคนตรวจ');
});

console.log('\n[7] รูปแบบตรงกับใบระเบียนฉบับจริงของสถาบัน');
t('หน่วยกิตแสดงเป็นตัวเลขล้วน ไม่ใช่รหัส 3(2-2-5)', () =>
  assert.ok(/Number\(_gradeCredits\(g\)\) \|\| _gradeCreditCode\(g\)/.test(BODY),
    'คอลัมน์หน่วยกิตยังเป็นรหัสหน่วยกิต ไม่ตรงกับฉบับจริง'));
t('แถวรวมของแต่ละชั้นปีมีเกรดเฉลี่ยของปีนั้น', () => {
  assert.ok(/const yrGpa = grp\.gpaCr \? \(grp\.pts \/ grp\.gpaCr\)\.toFixed\(2\) : '';/.test(BODY),
    'ไม่ได้คิดเกรดเฉลี่ยรายชั้นปี');
  assert.ok(/yearGroups\[sy\] = \{ courses: \[\], credits: 0, pts: 0, gpaCr: 0 \}/.test(BODY),
    'ไม่ได้เก็บแต้มรายชั้นปี');
  assert.ok(/>\$\{yrGpa\}<\/td>/.test(BODY), 'คิดแล้วแต่ไม่ได้แสดงในแถวรวม');
});
t('ชั้นปีไม่มีวิชาที่คิดเกรด ต้องไม่โชว์ NaN', () =>
  assert.ok(/grp\.gpaCr \? /.test(BODY), 'หารศูนย์แล้วจะได้ NaN บนเอกสารทางการ'));
t('ป้ายภาษาไทยตรงกับฉบับจริง', () => {
  ['วันที่เข้ารับการศึกษา:', 'วันที่สำเร็จการศึกษา:', 'วันที่เกิด:',
   'การทดสอบภาษาอังกฤษตามเกณฑ์มาตรฐานของสถาบันพระบรมราชชนก']
    .forEach(k => assert.ok(BODY.includes("'" + k + "'"), 'ขาดป้าย ' + k));
  ['วันเข้ารับการศึกษา:', 'วันสำเร็จการศึกษา:'].forEach(k =>
    assert.ok(!BODY.includes("'" + k + "'"), 'ยังเหลือป้ายเดิม ' + k));
});
t('ป้ายภาษาอังกฤษตรงกับฉบับจริง', () => {
  ['Official Transcript of Academic Record', 'Name (Thai):', '(English):', 'Date of Birth:',
   'Place of Birth:', 'Degree:', 'Honour:', 'Qualification for Admission:',
   'CODE', 'COURSE', 'CR.', 'GR.', 'Total Credit Earned', 'Total Credit Registered',
   'Total Grade Point Average', 'Certified Practicum Hours:',
   'Praboromarajchanok Institute English Test', 'Comprehensive Examination']
    .forEach(k => assert.ok(BODY.includes("'" + k + "'"), 'ขาดป้าย ' + k));
});
t('ฉบับอังกฤษมีชื่อภาษาไทยกำกับ ตามฉบับจริง', () =>
  assert.ok(/info\(L\('ชื่อ-นามสกุล \(ไทย\):', 'Name \(Thai\):'\), fullThaiName\(stu\)\)/.test(BODY),
    'ตัดบรรทัดชื่อไทยออก ไม่ตรงกับฉบับจริงที่มีทั้งสองภาษา'));
t('ชื่อชั้นปีอังกฤษใช้ First/Second/Third/Fourth Year', () => {
  assert.ok(/EN_YEAR_WORD/.test(BODY), 'ยังใช้ Year 1');
  const m = APP.match(/const EN_YEAR_WORD = \{[^}]*\}/)[0];
  ['First', 'Second', 'Third', 'Fourth'].forEach(w => assert.ok(m.includes("'" + w + "'"), 'ขาด ' + w));
});
t('วันที่อังกฤษเป็นรูปแบบ June 27, 2022', () => {
  const g = grab('function toEnLongDate(v)');
  assert.ok(/EN_MONTH_NAMES\[p\.m - 1\] \+ ' ' \+ p\.d \+ ', ' \+ p\.y/.test(g),
    'ลำดับวันเดือนปีไม่ตรงกับฉบับจริง');
});
t('ผลสอบภาษาอังกฤษแสดงแค่ผ่าน ไม่ใส่ชื่อข้อสอบในวงเล็บ', () => {
  assert.ok(/const engTxt = engPassed \? L\('ผ่าน', 'Pass'\)/.test(BODY), 'ยังใส่วงเล็บชื่อข้อสอบ');
  assert.ok(!/ผ่าน \(สบช\.\)/.test(BODY), 'ยังเหลือวงเล็บ (สบช.)');
});
t('นับผ่านจากผลสอบครั้งใดก็ได้ที่ผ่าน รวมข้อสอบของสถาบันอื่น', () => {
  assert.ok(/\.some\(e => norm\(e\.student_id\) === stuId && norm\(e\.eng_status\) === 'ผ่าน'\)/.test(BODY),
    'กรองประเภทข้อสอบอยู่ ทำให้คนที่ผ่าน TOEIC กลายเป็นไม่ผ่าน');
});

console.log('\n[8] วันที่ในฉบับอังกฤษ');
const DATE_FNS = grab('function parseAnyDate(v)') + '\n'
  + grab('function toThaiLongDate(dateStr)') + '\n'
  + grab('function toEnLongDate(v)') + '\n'
  + APP.match(/^const THAI_MONTHS = .*;$/m)[0] + '\n'
  + APP.match(/^const EN_MONTHS = [\s\S]*?\];$/m)[0] + '\n'
  + APP.match(/^const EN_MONTH_NAMES = [\s\S]*?\];$/m)[0] + '\n'
  + grab('function norm(v)');
const D = {};
vm.createContext(D);
vm.runInContext(DATE_FNS + ';this.toEnLongDate=toEnLongDate;this.toThaiLongDate=toThaiLongDate;', D);

t('รูปแบบ Date(y,m,d) ที่เก็บอยู่จริงในฐานข้อมูล อ่านออกเป็น June 27, 2022', () => {
  assert.strictEqual(D.toEnLongDate('Date(2022,5,27)'), 'June 27, 2022');
  assert.strictEqual(D.toEnLongDate('Date(2026,1,16)'), 'February 16, 2026');
});
t('ปี พ.ศ. ต้องแปลงเป็น ค.ศ. ก่อนพิมพ์ในฉบับอังกฤษ', () => {
  assert.strictEqual(D.toEnLongDate('2546-09-16'), 'September 16, 2003');
  assert.strictEqual(D.toEnLongDate('16/09/2546'), 'September 16, 2003');
  assert.strictEqual(D.toEnLongDate('3 August 2549'), 'August 3, 2006');
});
t('ปี ค.ศ. ที่เก็บมาเป็น ค.ศ. อยู่แล้ว ต้องไม่ถูกหัก 543 ส้ำ', () => {
  assert.strictEqual(D.toEnLongDate('2003-09-16'), 'September 16, 2003');
  assert.strictEqual(D.toEnLongDate('September 16, 2003'), 'September 16, 2003');
});
t('อ่านไม่ออกต้องคืนข้อความเดิม ห้ามเดาวันที่ใส่เอง', () => {
  assert.strictEqual(D.toEnLongDate('-'), '-');
  assert.strictEqual(D.toEnLongDate('รออนุมัติ'), 'รออนุมัติ');
  assert.strictEqual(D.toEnLongDate(''), '');
  assert.strictEqual(D.toEnLongDate(null), '');
});
t('ฉบับไทยยังออกเหมือนเดิม และรองรับรูปแบบที่เคยอ่านไม่ออกได้ด้วย', () => {
  assert.strictEqual(D.toThaiLongDate('Date(2022,5,27)'), '27 มิถุนายน 2565');
  assert.strictEqual(D.toThaiLongDate('2003-11-02'), '2 พฤศจิกายน 2546');
  assert.strictEqual(D.toThaiLongDate('2/11/2546'), '2 พฤศจิกายน 2546');
  assert.strictEqual(D.toThaiLongDate('September 16, 2003'), '16 กันยายน 2546');
  assert.strictEqual(D.toThaiLongDate('3 August 2549'), '3 สิงหาคม 2549');
  assert.strictEqual(D.toThaiLongDate('08-02-2550'), '8 กุมภาพันธ์ 2550');
});
t('วันที่เข้าฯ / สำเร็จฯ ในเอกสารเดินผ่านตัวแปลงตามภาษา', () => {
  assert.ok(/const longDate = v => \(EN \? toEnLongDate\(v\) : toThaiLongDate\(v\)\);/.test(BODY),
    'ไม่ได้สลับรูปแบบวันที่ตามภาษา');
  ['birth_date', 'admission_date', 'graduation_date'].forEach(k =>
    assert.ok(BODY.includes('longDate(stu.' + k + ')'), k + ' ไม่ได้ผ่านตัวแปลงวันที่'));
});

t('หัวเอกสารระบุกระทรวงต้นสังกัดต่อจากสถาบัน', () => {
  assert.ok(/'สถาบันพระบรมราชชนก กระทรวงสาธารณสุข'/.test(BODY),
    'ค่าตั้งต้นของหัวเอกสารไทยขาด กระทรวงสาธารณสุข');
  assert.ok(/Praboromarajchanok Institute, Ministry of Public Health/.test(BODY),
    'ฉบับอังกฤษขาด Ministry of Public Health');
});

console.log('\n[9] กรอบติดรูปถ่าย');
t('มีกรอบรูปขนาด 2.5 x 3.4 ซม. วัดรวมเส้นกรอบ', () => {
  assert.ok(/const photoBox = /.test(BODY), 'ไม่มีกรอบรูป');
  assert.ok(/width:2\.5cm;height:3\.4cm/.test(BODY), 'ขนาดกรอบไม่ตรง 2.5 x 3.4 ซม.');
  assert.ok(/box-sizing:border-box/.test(BODY), 'ไม่บวก border ขนาดกรอบจะเกิน 2.5 x 3.4 ซม.');
});
t('กรอบรูปอยู่มุมบนขวา คร่อมลงมาถึงช่องข้อมูล จะไม่กินความสูงเพิ่ม', () => {
  assert.ok(/<td rowspan="2"[^>]*>\$\{photoBox\}<\/td>/.test(BODY), 'กรอบรูปไม่ได้ rowspan');
  const iLogo = BODY.indexOf('${logoTag}'), iPhoto = BODY.indexOf('${photoBox}');
  assert.ok(iLogo > -1 && iPhoto > iLogo, 'กรอบรูปต้องอยู่หลังตรา คือมุมขวา');
});
t('กรอบรูปมีทั้งสองฉบับ และคำกำกับเปลี่ยนตามภาษา', () => {
  assert.ok(/L\('ติดรูปถ่าย/.test(BODY), 'คำกำกับไม่สลับภาษา');
  assert.ok(/Attach Photo/.test(BODY), 'ฉบับอังกฤษไม่มีคำกำกับ');
});

console.log('\n' + (fail ? '✗' : '✓') + ' ผ่าน ' + pass + ' ข้อ  ไม่ผ่าน ' + fail + ' ข้อ');
process.exit(fail ? 1 : 0);
