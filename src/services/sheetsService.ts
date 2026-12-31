/**
 * Google Sheets API Integration Service
 * Utilizes direct OAuth Bearer token to create, populate, and read Google Sheets.
 */

export interface GoogleSpreadsheetResponse {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: {
    title: string;
  };
}

export interface SheetExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  rowCount: number;
  exportedAt?: string;
}

/**
 * Creates a new Google Spreadsheet
 */
export async function createGoogleSpreadsheet(
  accessToken: string,
  title: string
): Promise<GoogleSpreadsheetResponse> {
  const response = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title,
      },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Google Sheets API error (${response.status}): ${errorBody}`);
  }

  return response.json();
}

/**
 * Appends row data to a specific range in a Google Spreadsheet
 */
export async function appendSheetValues(
  accessToken: string,
  spreadsheetId: string,
  range: string,
  values: any[][]
) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
    range
  )}:append?valueInputOption=USER_ENTERED`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      range,
      majorDimension: 'ROWS',
      values,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Failed to append rows to Google Sheet (${response.status}): ${errorBody}`);
  }

  return response.json();
}

/**
 * Reads row values from a Google Sheet range
 */
export async function getSheetValues(
  accessToken: string,
  spreadsheetId: string,
  range: string
): Promise<any[][]> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
    range
  )}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Failed to fetch rows from Google Sheet (${response.status}): ${errorBody}`);
  }

  const data = await response.json();
  return data.values || [];
}

/**
 * Exports transaction history directly into a new Google Spreadsheet
 */
export async function exportTransactionsToGoogleSheet(
  accessToken: string,
  transactions: Array<{
    id: string;
    timestamp: string;
    category: string;
    type: string;
    asset: string;
    amount: string | number;
    priceUsd: number;
    totalValueUsd: number;
    feeUsd: number;
    reference: string;
    counterparty: string;
    status: string;
  }>
): Promise<SheetExportResult> {
  const timestamp = new Date().toISOString().slice(0, 10);
  const title = `ADR Exchange - Transactions & Ledger (${timestamp})`;

  // 1. Create spreadsheet
  const sheet = await createGoogleSpreadsheet(accessToken, title);

  // 2. Prepare tabular data
  const headers = [
    'Tx ID',
    'Date & Time (UTC)',
    'Category',
    'Action Type',
    'Asset / Pair',
    'Amount / Units',
    'Execution Price ($)',
    'Total Value (USD)',
    'Platform Fee ($)',
    'Reference / Hash',
    'Counterparty / Network',
    'Verification Status',
  ];

  const rows = transactions.map((t) => [
    t.id,
    t.timestamp,
    t.category,
    t.type,
    t.asset,
    t.amount,
    t.priceUsd,
    t.totalValueUsd,
    t.feeUsd,
    t.reference,
    t.counterparty,
    t.status,
  ]);

  const allValues = [headers, ...rows];

  // 3. Append data to Sheet1
  await appendSheetValues(accessToken, sheet.spreadsheetId, 'Sheet1!A1', allValues);

  return {
    spreadsheetId: sheet.spreadsheetId,
    spreadsheetUrl: sheet.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${sheet.spreadsheetId}`,
    title,
    rowCount: rows.length,
  };
}

/**
 * Exports financial statements into a new Google Spreadsheet
 */
export async function exportStatementsToGoogleSheet(
  accessToken: string,
  statements: Array<{
    id: string;
    period: string;
    type: string;
    date: string;
    reserveValue: string;
    memberShare: string;
    status: string;
    verifiedBy: string;
  }>
): Promise<SheetExportResult> {
  const timestamp = new Date().toISOString().slice(0, 10);
  const title = `ADR Digital Reserve - Financial Statements (${timestamp})`;

  const sheet = await createGoogleSpreadsheet(accessToken, title);

  const headers = [
    'Statement Ref',
    'Reporting Period',
    'Report Type',
    'Effective Date',
    'Total Reserve Value',
    'Member Pro Rata Share',
    'Audit Status',
    'Institutional Custodian / Auditor',
  ];

  const rows = statements.map((s) => [
    s.id,
    s.period,
    s.type,
    s.date,
    s.reserveValue,
    s.memberShare,
    s.status,
    s.verifiedBy,
  ]);

  const allValues = [headers, ...rows];
  await appendSheetValues(accessToken, sheet.spreadsheetId, 'Sheet1!A1', allValues);

  return {
    spreadsheetId: sheet.spreadsheetId,
    spreadsheetUrl: sheet.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${sheet.spreadsheetId}`,
    title,
    rowCount: rows.length,
  };
}
