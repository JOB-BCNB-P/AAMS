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
  assert.ok(/assets\/logo-pi-en\.png/.test(g) && /assets\/logo-pi-th\.png/.test(g), 'ไม่ได้ชี้ไปตรา สบช.');
  const r = grab('function _renderOfficialTranscript(stu, lang)');
  assert.ok(!/cdn\.jsdelivr|LOGO%20Thai|Logo%20Thai/.test(r), 'ยังใช้ตราวิทยาลัยจาก CDN');
});
t('ไฟล์ตราอยู่ในโปรเจกต์จริง', () => {
  ['assets/logo-pi-th.png', 'assets/logo-pi-en.png'].forEach(f => {
    assert.ok(fs.existsSync(P + f), 'ไม่มีไฟล์ ' + f);
    assert.ok(fs.statSync(P + f).size > 5000, f + ' เล็กผิดปกติ');
  });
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
  [['ระเบียนแสดงผลการเรียน', 'ACADEMIC TRANSCRIPT'], ['รหัสรายวิชา', 'Course Code'],
   ['ชื่อรายวิชา', 'Course Title'], ['หน่วยกิต', 'Credits'], ['เกรด', 'Grade'],
   ['รวม', 'Total'], ['ความหมายเกรด', 'Grading System'], ['นายทะเบียน', 'Registrar']]
    .forEach(([th, en]) => assert.ok(BODY.includes("'" + th + "'") && BODY.includes("'" + en + "'"),
      'ขาดคู่คำ ' + th + ' / ' + en));
});
t('ชื่อรายวิชาภาษาอังกฤษอ่านจากตารางรายวิชา และมีทางถอยเป็นชื่อไทย', () => {
  assert.ok(/subject_name_en/.test(BODY), 'ไม่ได้ใช้ชื่ออังกฤษของรายวิชา');
  assert.ok(/return \(hit && norm\(hit\.subject_name_en\)\) \|\| th;/.test(BODY),
    'ไม่มีชื่ออังกฤษแล้วช่องจะว่างในเอกสารทางการ');
});
t('ฉบับอังกฤษไม่พิมพ์ชื่อไทยปนลงไป', () => {
  assert.ok(/\$\{EN \? '' : info\('ชื่อ-นามสกุล \(ไทย\):'/.test(BODY), 'ยังมีบรรทัดชื่อไทยในฉบับอังกฤษ');
  assert.ok(/const enOrDash = key => \(EN \? norm\(stu\[key \+ '_en'\]\) : norm\(stu\[key\]\)\);/.test(BODY),
    'ช่องที่ไม่มีคำแปลจะเอาภาษาไทยไปแสดงในเอกสารอังกฤษ');
});
t('วันที่ในฉบับอังกฤษเป็นคริสต์ศักราช ไม่ใช่พุทธศักราช', () => {
  const g = grab('function toEnLongDate(v)');
  assert.ok(/d\.getFullYear\(\)/.test(g) && !/543/.test(g), 'ยังบวก 543 อยู่');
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

console.log('\n[5] บรรทัดผลสอบภาษาอังกฤษ');
t('ระบุชื่อข้อสอบที่ผ่านกำกับไว้ ไม่ใช่คำว่าผ่านลอย ๆ', () => {
  assert.ok(/ผ่าน \(สบช\.\)/.test(BODY) && /Passed \(PI\)/.test(BODY), 'ไม่ได้บอกว่าผ่านด้วยข้อสอบอะไร');
  assert.ok(/engOther\.join\(', '\)/.test(BODY), 'ผ่านข้อสอบภายนอกแล้วไม่ได้ระบุชื่อข้อสอบ');
});
t('หัวข้อไม่ระบุว่าเป็นข้อสอบของ สบช. เพราะนับผลข้อสอบอื่นด้วย', () => {
  assert.ok(/'การทดสอบภาษาอังกฤษตามเกณฑ์มาตรฐาน'/.test(BODY), 'ยังใช้หัวข้อเดิม');
  assert.ok(!/การทดสอบภาษาอังกฤษมาตรฐานของสถาบันพระบรมราชชนก/.test(BODY),
    'หัวข้อยังบอกว่าเป็นของ สบช. ทั้งที่นับผล TOEIC ด้วย');
});
t('ยังแยกได้ว่าผ่านของ สบช. หรือของภายนอก', () =>
  assert.ok(/norm\(e\.eng_type\) === 'สบช\.'/.test(BODY), 'ไม่ได้แยกประเภทข้อสอบ'));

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

console.log('\n' + (fail ? '✗' : '✓') + ' ผ่าน ' + pass + ' ข้อ  ไม่ผ่าน ' + fail + ' ข้อ');
process.exit(fail ? 1 : 0);
