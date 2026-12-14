/**
 * 책 한 걸음 자동 제출 웹 앱
 * 학생 번호를 스프레드시트 행 번호로 사용합니다.
 * 예: 1번 학생은 1행, 2번 학생은 2행에 저장됩니다.
 *
 * Apps Script 편집기에서 Code.gs의 전체 내용을 이 코드로 바꾸고
 * 웹 앱을 새 버전으로 배포하세요.
 */

var BOOK_JOURNAL_SPREADSHEET_ID_KEY = 'BOOK_JOURNAL_SPREADSHEET_ID';
var BOOK_JOURNAL_SHEET_NAME = '독서록 제출';
var MAX_STUDENT_NUMBER = 50;

function doGet() {
  try {
    var spreadsheet = getOrCreateSpreadsheet_();
    return jsonOutput_({
      ok: true,
      service: '책 한 걸음 자동 제출',
      spreadsheetUrl: spreadsheet.getUrl(),
      message: '연결됐어요. 학생 앱에서 제출하면 스프레드시트에 저장합니다.'
    });
  } catch (error) {
    return jsonOutput_({
      ok: false,
      message: '스프레드시트를 열지 못했어요. Apps Script 실행 기록을 확인해 주세요.'
    });
  }
}

function doPost(e) {
  var lock = null;
  var lockAcquired = false;

  try {
    var raw = e && e.postData && e.postData.contents;
    var payload = JSON.parse(raw || '{}');

    var studentNumberText = cleanText_(payload.studentNumber, 40);
    var studentNumber = Number(studentNumberText);
    var title = cleanText_(payload.title, 200) || '제목 없는 책';
    var author = cleanText_(payload.author, 200);
    var publisher = cleanText_(payload.publisher, 200);
    var review = cleanText_(payload.review, 12000);
    var story = cleanText_(payload.story, 6000);
    var submittedAt = cleanText_(payload.submittedAt, 80);

    if (!/^\d+$/u.test(studentNumberText) || !Number.isSafeInteger(studentNumber) || studentNumber < 1 || studentNumber > MAX_STUDENT_NUMBER) {
      return jsonOutput_({
        ok: false,
        message: '학생 번호는 1부터 ' + MAX_STUDENT_NUMBER + ' 사이의 숫자로 입력해 주세요.'
      });
    }
    if (!review || !story) {
      return jsonOutput_({
        ok: false,
        message: '독서록과 AI 요약본을 확인해 주세요.'
      });
    }

    var submittedDate = submittedAt ? new Date(submittedAt) : new Date();
    if (isNaN(submittedDate.getTime())) submittedDate = new Date();
    var timeZone = Session.getScriptTimeZone() || 'Asia/Seoul';
    var dateLabel = Utilities.formatDate(submittedDate, timeZone, 'yyyy-MM-dd HH:mm');

    // 여러 학생이 동시에 제출해도 한 스프레드시트에 안전하게 기록합니다.
    lock = LockService.getScriptLock();
    lock.waitLock(30000);
    lockAcquired = true;

    var spreadsheet = getOrCreateSpreadsheet_();
    var sheet = spreadsheet.getSheetByName(BOOK_JOURNAL_SHEET_NAME);
    var row = studentNumber;

    if (row > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), row - sheet.getMaxRows());
    }

    // 열 이름 행은 두지 않습니다. 학생 번호가 곧 행 번호입니다.
    // 같은 번호가 다시 제출되면 해당 학생의 기존 행을 갱신합니다.
    sheet.getRange(row, 1, 1, 7).setValues([[
      studentNumberText,
      title,
      author,
      publisher,
      review,
      story,
      dateLabel
    ]]);
    sheet.getRange(row, 1, 1, 7).setWrap(true).setVerticalAlignment('top');

    SpreadsheetApp.flush();
    var spreadsheetUrl = spreadsheet.getUrl();

    lock.releaseLock();
    lockAcquired = false;

    return jsonOutput_({
      ok: true,
      spreadsheetId: spreadsheet.getId(),
      spreadsheetUrl: spreadsheetUrl,
      row: row,
      message: '독서록과 AI 요약본을 스프레드시트에 저장했어요.'
    });
  } catch (error) {
    if (lockAcquired && lock) {
      try {
        lock.releaseLock();
      } catch (ignored) {
        // 이미 해제된 잠금은 넘어갑니다.
      }
    }

    var detail = error && error.message ? String(error.message) : '';
    return jsonOutput_({
      ok: false,
      message: '스프레드시트에 저장하지 못했어요. Apps Script 실행 기록과 권한을 확인해 주세요.',
      detail: detail.slice(0, 300)
    });
  }
}

function getOrCreateSpreadsheet_() {
  var properties = PropertiesService.getScriptProperties();
  var spreadsheetId = properties.getProperty(BOOK_JOURNAL_SPREADSHEET_ID_KEY);
  var spreadsheet;

  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create('책 한 걸음 · 학생 독서록 모음');
    properties.setProperty(BOOK_JOURNAL_SPREADSHEET_ID_KEY, spreadsheet.getId());
  }

  var sheet = spreadsheet.getSheetByName(BOOK_JOURNAL_SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.getSheets()[0];
    sheet.setName(BOOK_JOURNAL_SHEET_NAME);
  }

  return spreadsheet;
}

function cleanText_(value, maxLength) {
  return String(value == null ? '' : value).trim().slice(0, maxLength);
}

function jsonOutput_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
