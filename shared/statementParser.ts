import { categorize } from "./categorizer.ts";

export interface ImportedTransaction {
  id: string;
  date: string;
  merchant: string;
  category: string;
  amount: number;
  paymentMode: "physical";
}

function normalizeHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseAmount(value: string) {
  const clean = value.replace(/\s/g, "").replace(/^([+-]?)\$/, "$1").replace(/^\(\$/, "(");
  if (!/^(?:[+-]?\d[\d,]*(?:\.\d{1,2})?|\(\d[\d,]*(?:\.\d{1,2})?\))$/.test(clean)) return null;
  const amount = Number(clean.replace(/,/g, "").replace(/^\(/, "-").replace(/\)$/, ""));
  return Number.isFinite(amount) ? amount : null;
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (!inQuotes && (char === "\n" || char === "\r")) {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

function normalizeDate(value: string) {
  const iso = value.match(/^(\d{4})-?(\d{2})-?(\d{2})(?:\d.*)?$/);
  const us = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
  const year = iso?.[1] ?? us?.[3];
  if (!year) return null;
  const month = iso?.[2] ?? us![1].padStart(2, "0");
  const day = iso?.[3] ?? us![2].padStart(2, "0");
  const date = [year.length === 2 ? "20" + year : year, month, day].join("-");
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : null;
}

const excluded = /\b(?:pmt|online pmt|payments?|auto\s*pay|refunds?|returns?|credits?|transfers?|xfer|cash advance|cash\s*back|interest|fees?|deposits?|reversals?|rewards redemption|pending|balance|totals?|subtotal|page|adjustments?)\b/i;
const purchase = /\b(?:sale|debit|purchase|charge|pos)\b/i;

interface Candidate {
  date: string;
  merchant: string;
  amount: number;
  category?: string;
  type: string;
}

// Use explicit transaction types first. For unlabelled rows, infer one
// convention for the whole table, never take absolute values up front.
function purchases(rows: Candidate[], defaultSign?: number) {
  let votes = 0;
  let hint = 0;
  for (const row of rows) {
    if (purchase.test(row.type) && !excluded.test(row.type)) hint = Math.sign(row.amount);
    else if (/\b(?:payments?|autopay|refund|credit)\b/i.test(row.type + " " + row.merchant)) {
      hint = -Math.sign(row.amount);
    } else if (!excluded.test(row.merchant)) votes += Math.sign(row.amount);
  }
  const sign = hint || defaultSign || (votes < 0 ? -1 : 1);
  return rows.filter(row => !excluded.test(row.merchant) && !excluded.test(row.type)
    && (purchase.test(row.type) || Math.sign(row.amount) === sign));
}

function csvTransactions(text: string) {
  const lines = text.split(/\r\n?|\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!/date/i.test(line)) continue;
    for (const delimiter of [",", "\t", ";"]) {
      if (!line.includes(delimiter)) continue;
      const headers = parseDelimited(line, delimiter)[0]?.map(normalizeHeader) ?? [];
      const column = (...names: string[]) => headers.findIndex(h => names.includes(h));
      const date = column("date", "transactiondate", "posteddate", "postingdate", "transdate", "postdate", "bookingdate");
      const merchant = column("description", "merchant", "merchantname", "name", "payee", "transactiondescription", "details", "narrative");
      const memo = column("memo");
      const amount = column("amount", "transactionamount", "amountusd");
      const debit = column("debit", "withdrawal", "charge", "debits", "withdrawals", "debitamount", "moneyout");
      const credit = column("credit", "creditamount", "moneyin");
      if (date < 0 || Math.max(merchant, memo) < 0 || Math.max(amount, debit) < 0) continue;
      const status = column("status");
      const type = column("type", "transactiontype", "transaction", "debitcredit");
      const category = column("category", "transactioncategory", "spendingcategory");
      const rows: Candidate[] = [];
      for (const cells of parseDelimited(lines.slice(index + 1).join("\n"), delimiter)) {
        const day = normalizeDate(cells[date] ?? "");
        const name = cells[merchant] || cells[memo];
        const value = parseAmount(cells[debit >= 0 ? debit : amount] ?? "");
        if (/pending|declined|cancelled/i.test(cells[status] ?? "")) continue;
        if (!day || !name || !value || parseAmount(cells[credit] ?? "")) continue;
        rows.push({ date: day, merchant: name, amount: value, category: cells[category],
          type: debit >= 0 ? "debit " + (cells[type] ?? "") : cells[type] ?? "" });
      }
      const bofa = /bank of america|bofa/i.test(lines.slice(0, index).join("\n"))
        || (headers.includes("payee") && headers.includes("posteddate"));
      return purchases(rows, bofa && rows.some(row => row.amount < 0) ? -1 : undefined);
    }
  }
  throw new Error("Include Date, Description or Payee, and Amount or Debit columns.");
}

function ofxTransactions(text: string) {
  const rows: Candidate[] = [];
  for (const block of text.split(/<STMTTRN>/i).slice(1)) {
    const body = block.split(/<\/(?:STMTTRN|BANKTRANLIST)>/i, 1)[0];
    const read = (tag: string) => body.match(new RegExp("<" + tag + ">\\s*([^<\\r\\n]+)", "i"))?.[1].trim() ?? "";
    const amount = parseAmount(read("TRNAMT"));
    const date = normalizeDate(read("DTPOSTED"));
    const type = read("TRNTYPE");
    const merchant = (read("NAME") || read("MEMO")).replace(/&amp;/gi, "&");
    if (!date || !merchant || !amount || amount >= 0 || !/^(?:debit|pos|purchase|sale|other)?$/i.test(type)) continue;
    if (excluded.test(merchant) || excluded.test(read("MEMO"))) continue;
    rows.push({ date, merchant, amount, type });
  }
  return rows;
}

function textTransactions(text: string, fallbackYear: number) {
  const fullDates = Array.from(text.matchAll(/\b(\d{1,2})\/\d{1,2}\/(20\d\d)\b/g));
  const end = fullDates.slice(0, 2).sort((a, b) => Number(b[2]) - Number(a[2]))[0];
  const year = Number(end?.[2] ?? text.match(/\b20\d{2}\b/)?.[0] ?? fallbackYear);
  const rows: Candidate[] = [];
  let skip = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/\s+/g, " ");
    if (/^(?:payments?|credits?|fees|interest charged)(?: and (?:other )?credits?)?$/i.test(line)) skip = true;
    if (/^(?:new )?(?:purchases|transactions|charges|sales)(?: and adjustments)?$/i.test(line)) skip = false;
    if (skip) continue;
    const match = line.match(/^(\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/(?:\d{2}|\d{4}))?) (?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})? )?(.+?) ([-+($]* *-?\d[\d,]*\.\d{2}\)?)(?: *(CR|DR))?$/i);
    if (!match) continue;
    const [, stamp, merchant, money, type] = match;
    if (/\d\.\d{2}$/.test(merchant) || type?.toUpperCase() === "CR") continue;
    const rollover = stamp.startsWith("12/") && Number(end?.[1]) === 1;
    const date = normalizeDate(stamp.split("/").length === 2 ? stamp + "/" + (year - Number(rollover)) : stamp);
    const amount = parseAmount(money);
    if (date && amount) rows.push({ date, merchant, amount, type: type ? "debit" : "" });
  }
  return purchases(rows);
}

export function readStructuredStatement(text: string, extension: string, fallbackYear = new Date().getUTCFullYear()) {
  const cardName = text.match(/^[ \t]*card (?:name|product)[ \t]*:[ \t]*([^\r\n]{1,100})$/im)?.[1].trim()
    || text.match(/\b(?:Bilt Mastercard|Costco Anywhere Visa(?: Card)?(?: by Citi)?)\b/i)?.[0] || null;
  const format = extension.toLowerCase();
  const rows = format === "csv" ? csvTransactions(text)
    : format === "ofx" || format === "qfx" ? ofxTransactions(text)
    : textTransactions(text, fallbackYear);
  if (!rows.length) throw new Error("No posted purchases found. Try a CSV or OFX export with transaction dates and amounts.");
  if (rows.length > 5000) throw new Error("Split the statement into files of 5,000 purchases or fewer.");
  const transactions: ImportedTransaction[] = rows.map((row, index) => ({
    id: `row-${index}`,
    date: row.date,
    merchant: row.merchant,
    amount: Math.abs(row.amount),
    category: categorize(row.merchant, row.category),
    paymentMode: "physical",
  }));
  return { cardName, transactions };
}
