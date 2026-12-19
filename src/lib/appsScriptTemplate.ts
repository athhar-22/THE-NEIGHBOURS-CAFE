/**
 * Returns the complete, ready-to-deploy Google Apps Script (Code.gs) Web App API
 * for THE NEIGHBOURS CAFE – ACCOUNTS MANAGEMENT master workbook.
 */
export function generateAppsScriptCode(spreadsheetId = ''): string {
  return `/**
 * THE NEIGHBOURS CAFE – ACCOUNTS MANAGEMENT
 * Google Apps Script Web App API (Asia/Colombo, LKR)
 *
 * Deployment Instructions:
 * 1. Open your Google Spreadsheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs (replacing any default code).
 * 3. Click Deploy -> New deployment -> Web app.
 * 4. Execute as: "Me" | Who has access: "Anyone with Google account" (or "Anyone" if using shared token).
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec) into Admin Settings -> Google Apps Script.
 */

const TIMEZONE = 'Asia/Colombo';
const DEFAULT_SPREADSHEET_ID = '${spreadsheetId}';

function getSpreadsheet() {
  if (DEFAULT_SPREADSHEET_ID && DEFAULT_SPREADSHEET_ID.length > 5) {
    return SpreadsheetApp.openById(DEFAULT_SPREADSHEET_ID);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const ss = getSpreadsheet();
    const sheetName = (e && e.parameter && e.parameter.sheet) ? e.parameter.sheet : '';
    if (sheetName) {
      const sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        return jsonResponse({ ok: false, error: 'Sheet not found: ' + sheetName });
      }
      const values = sheet.getDataRange().getValues();
      return jsonResponse({ ok: true, sheet: sheetName, values: values });
    }
    return jsonResponse({
      ok: true,
      spreadsheetId: ss.getId(),
      spreadsheetName: ss.getName(),
      timezone: TIMEZONE,
      sheets: ss.getSheets().map(function (s) { return s.getName(); }),
      serverTime: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    const ss = getSpreadsheet();
    const action = body.action || 'ping';

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId(),
        serverTime: Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss')
      });
    }

    if (action === 'appendRow') {
      const sheet = ss.getSheetByName(body.sheet);
      if (!sheet) return jsonResponse({ ok: false, error: 'Missing tab: ' + body.sheet });
      const row = body.row || [];
      const txnId = row[0] ? String(row[0]) : '';
      if (txnId) {
        const existingIds = sheet.getLastRow() > 1
          ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); })
          : [];
        if (existingIds.indexOf(txnId) !== -1) {
          return jsonResponse({ ok: false, error: 'Duplicate transaction ID: ' + txnId });
        }
      }
      sheet.appendRow(row);
      return jsonResponse({ ok: true, sheet: body.sheet, id: txnId });
    }

    if (action === 'updateById') {
      const sheet = ss.getSheetByName(body.sheet);
      if (!sheet) return jsonResponse({ ok: false, error: 'Missing tab: ' + body.sheet });
      const targetId = String(body.id || '');
      const values = sheet.getDataRange().getValues();
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0]) === targetId) {
          sheet.getRange(i + 1, 1, 1, body.row.length).setValues([body.row]);
          return jsonResponse({ ok: true, updatedRow: i + 1 });
        }
      }
      return jsonResponse({ ok: false, error: 'Transaction ID not found: ' + targetId });
    }

    return jsonResponse({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Optional daily trigger to refresh summary timestamps inside the workbook
 */
function refreshDashboardTimestamp() {
  const ss = getSpreadsheet();
  const dash = ss.getSheetByName('Dashboard');
  if (dash) {
    dash.getRange('E2').setValue(
      'Last Refreshed: ' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss') + ' IST'
    );
  }
}
`;
}
