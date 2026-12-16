/**
 * Music Showcase 2027 — 演出素材上傳後端 (Google Apps Script)
 *
 * 部署方式:
 *  1. 建立新的 Google Sheet(命名:Music Showcase 2027 素材紀錄)
 *  2. 擴充功能 → Apps Script → 貼上本檔
 *  3. 部署 → 新增部署作業 → 類型「網頁應用程式」
 *     執行身分:我   存取權:任何人
 *  4. 複製 /exec 網址,填到 index.html 的 API_URL
 */

var SPREADSHEET_ID = '1n05ULaQTqpmwKQgT42-25-QpskjsxE2RVw9IKKBtrSs';  // Music Showcase 2027 素材紀錄
var ROOT_FOLDER_NAME = 'Music Showcase 2027 演出素材';
var SHEET_NAME = '上傳紀錄';
var MAX_IMAGE = 15 * 1024 * 1024;   // 15 MB
var MAX_VIDEO = 25 * 1024 * 1024;   // 25 MB

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'status';
  if (action === 'status') return json_(statusAll_());
  if (action === 'ping')   return json_({ ok: true, ts: new Date().toISOString() });
  return json_({ ok: false, error: 'unknown action' });
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad json' });
  }
  var action = body.action;

  if (action === 'upload')  return json_(handleUpload_(body));
  if (action === 'meta')    return json_(handleMeta_(body));
  if (action === 'delete')  return json_(handleDelete_(body));
  if (action === 'confirm') return json_(handleConfirm_(body));
  return json_({ ok: false, error: 'unknown action' });
}

/* ---------------- helpers ---------------- */

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function rootFolder_() {
  var it = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_FOLDER_NAME);
}

function perfFolder_(performer) {
  var root = rootFolder_();
  var safe = String(performer).replace(/[\\\/:*?"<>|]/g, '_');
  var it = root.getFoldersByName(safe);
  return it.hasNext() ? it.next() : root.createFolder(safe);
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['時間', '表演者', '中文姓名', '欄位', '檔名', '大小', '連結', 'ID']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function sanitize_(name) {
  return String(name || 'file').replace(/[\\\/:*?"<>|\n\r]/g, '_').slice(0, 120);
}

/* ---------------- upload ---------------- */

function handleUpload_(b) {
  var performer = String(b.performer || '').trim();
  var slot = String(b.slot || '').trim();
  var filename = sanitize_(b.filename);
  var mime = String(b.mime || 'application/octet-stream');
  if (!performer || !slot || !b.data) return { ok: false, error: 'missing fields' };
  var nameZh = String(b.name_zh || '').trim();
  if (!nameZh) return { ok: false, error: 'missing chinese name' };
  // 中文姓名一併寫進 meta,避免只存在前端
  var mp = PropertiesService.getScriptProperties();
  var mk = 'meta:' + performer;
  var cur = {};
  try { cur = JSON.parse(mp.getProperty(mk) || '{}'); } catch (e) { cur = {}; }
  cur.name_zh = nameZh;
  mp.setProperty(mk, JSON.stringify(cur));

  var isVideo = mime.indexOf('video/') === 0;
  var max = isVideo ? MAX_VIDEO : MAX_IMAGE;

  var bytes;
  try {
    bytes = Utilities.base64Decode(b.data);
  } catch (err) {
    return { ok: false, error: 'bad base64' };
  }
  if (bytes.length > max) {
    return { ok: false, error: 'too large', limit: max, got: bytes.length };
  }

  var folder = perfFolder_(performer);
  var blob = Utilities.newBlob(bytes, mime, slot + '_' + filename);
  var file = folder.createFile(blob);

  // 同一欄位只保留最新一筆:舊檔改名加 _old 或直接刪除
  var olds = folder.getFilesByName(blob.getName());
  while (olds.hasNext()) {
    var f = olds.next();
    if (f.getId() !== file.getId()) f.setTrashed(true);
  }

  sheet_().appendRow([new Date(), performer, nameZh, slot, file.getName(),
                      file.getSize(), file.getUrl(), file.getId()]);

  return { ok: true, id: file.getId(), url: file.getUrl(), name: file.getName(),
           size: file.getSize(), at: new Date().toISOString() };
}

/* ---------------- meta (姓名/一句話) ---------------- */

function handleMeta_(b) {
  var performer = String(b.performer || '').trim();
  if (!performer) return { ok: false, error: 'missing performer' };
  var props = PropertiesService.getScriptProperties();
  props.setProperty('meta:' + performer, JSON.stringify({
    name_en: b.name_en || '',
    name_zh: b.name_zh || '',
    tagline_zh: b.tagline_zh || '',
    tagline_en: b.tagline_en || '',
    consent: !!b.consent,
    at: new Date().toISOString()
  }));
  return { ok: true };
}

/* ---------------- 節目流程確認 ---------------- */

function confirmSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
  var sh = ss.getSheetByName('曲目確認');
  if (!sh) {
    sh = ss.insertSheet('曲目確認');
    sh.appendRow(['時間', 'Key', '曲序', '表演者', '曲目', '確認', '需要更正']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function handleConfirm_(b) {
  var key = String(b.key || '').trim();
  if (!key) return { ok: false, error: 'missing key' };
  var rec = {
    key: key,
    seq: String(b.seq || ''),
    performer: String(b.performer || ''),
    piece: String(b.piece || ''),
    ok: !!b.ok,
    note: String(b.note || ''),
    at: new Date().toISOString()
  };
  PropertiesService.getScriptProperties()
    .setProperty('confirm:' + key, JSON.stringify(rec));

  var sh = confirmSheet_();
  var last = sh.getLastRow();
  var found = 0;
  if (last > 1) {
    var keys = sh.getRange(2, 2, last - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === key) { found = i + 2; break; }
    }
  }
  var row = [new Date(), key, rec.seq, rec.performer, rec.piece, rec.ok ? '✓' : '需更正', rec.note];
  if (found) {
    sh.getRange(found, 1, 1, row.length).setValues([row]);
  } else {
    sh.appendRow(row);
  }
  return { ok: true, at: rec.at };
}

/* ---------------- delete ---------------- */

function handleDelete_(b) {
  var id = String(b.id || '');
  if (!id) return { ok: false, error: 'missing id' };
  try { DriveApp.getFileById(id).setTrashed(true); return { ok: true }; }
  catch (e) { return { ok: false, error: String(e) }; }
}

/* ---------------- status ---------------- */

function statusAll_() {
  var root = rootFolder_();
  var out = {};
  var folders = root.getFolders();
  while (folders.hasNext()) {
    var f = folders.next();
    var files = f.getFiles();
    var arr = [];
    while (files.hasNext()) {
      var file = files.next();
      arr.push({ name: file.getName(), size: file.getSize(),
                 url: file.getUrl(), id: file.getId(),
                 at: file.getDateCreated().toISOString() });
    }
    out[f.getName()] = arr;
  }
  var props = PropertiesService.getScriptProperties().getProperties();
  var metas = {};
  var confirms = {};
  for (var k in props) {
    if (k.indexOf('meta:') === 0) {
      try { metas[k.slice(5)] = JSON.parse(props[k]); } catch (e) {}
    }
    if (k.indexOf('confirm:') === 0) {
      try { confirms[k.slice(8)] = JSON.parse(props[k]); } catch (e) {}
    }
  }
  return { ok: true, files: out, metas: metas, confirms: confirms };
}
