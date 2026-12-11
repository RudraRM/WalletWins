import { test } from "node:test";
import assert from "node:assert/strict";
import { readStructuredStatement as parse } from "../shared/statementParser.ts";
import { categorize } from "../shared/categorizer.ts";

test("BofA skips summary and keeps quoted CSV fields", () => {
  const result = parse('Bank of America\nTotal,500\nPosted Date,Reference Number,Payee,Address,Amount\n01/05/2026,2,"Costco, Inc.",IL,"-1,252.42"\n01/06/2026,3,Store,TX,30\n01/07/2026,4,Transfer,IL,-20', "csv");
  assert.deepEqual(result, { cardName: null, transactions: [
    { id: "row-0", date: "2026-01-05", merchant: "Costco, Inc.", amount: 1252.42, category: "Groceries", paymentMode: "physical" }
  ] });
});

test("Citi Costco debit and credit columns", () => {
  const result = parse("Card Name: Costco Anywhere Visa\nStatus,Date,Description,Debit,Credit\nCleared,12/01/2025,Costco Gas,30,\nCleared,12/02/2025,Store,,10\nCleared,12/03/2025,Payment,100,", "csv");
  assert.equal(result.cardName, "Costco Anywhere Visa");
  assert.deepEqual(result.transactions.map(t => t.category), ["Gas"]);
});

test("Bilt positive purchases, credits and duplicate rows", () => {
  const result = parse("Bilt Mastercard\nTransaction Date;Merchant;Amount;Type\n2026-01-01;Delta;60;Purchase\n2026-01-01;Delta;60;Purchase\n2026-01-02;Delta;-20;Credit\n2026-01-03;Autopay;-100;Payment", "csv");
  assert.deepEqual(result.transactions.map(t => t.amount), [60, 60]);
});

test("OFX SGML and QFX XML, negative debits only", () => {
  for (const ext of ["ofx", "qfx"]) {
    const result = parse("<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260228120000[-5:EST]<TRNAMT>-4.15<MEMO>CVS</STMTTRN><STMTTRN><DTPOSTED>20260301</DTPOSTED><TRNAMT>-9</TRNAMT><NAME>Lyft</NAME></STMTTRN><STMTTRN><TRNTYPE>XFER<DTPOSTED>20260101<TRNAMT>-3<NAME>Bank<STMTTRN><DTPOSTED>20260102<TRNAMT>10<NAME>Store", ext);
    assert.deepEqual(result.transactions.map(t => [t.date, t.amount, t.category]), [["2026-02-28", 4.15, "Drugstores"], ["2026-03-01", 9, "Transit"]]);
  }
});

test("digital PDF date range, two dates, payment and footer", () => {
  const result = parse("12/10/2025 - 01/09/2026\n12/31 01/01 Starbucks $ 4.50\n01/02/2026 AMAZON $12.34\n01/03 Payment -15.00\n01/05 Total $16.84\nPage 1", "pdf");
  assert.deepEqual(result.transactions.map(t => t.date), ["2025-12-31", "2026-01-02"]);
});

test("negative text purchases, malformed dates and credit markers", () => {
  const result = parse("02/30 Shell -12.34\n02/20 Unknown -12.34\n02/21 Target 10.00 CR", "txt", 2026);
  assert.deepEqual(result.transactions.map(t => [t.amount, t.category]), [[12.34, "Other"]]);
  assert.throws(() => parse("01/01 Payment $15.00", "pdf"), /No posted/);
});

test("case insensitive and specific merchant rules", () => {
  assert.deepEqual(["Uber Eats", "UBER", "Trader Joe's", "whole foods", "Walgreens", "Netflix", "Chevron", "Airbnb"].map(name => categorize(name)),
    ["Dining", "Transit", "Groceries", "Groceries", "Drugstores", "Streaming", "Gas", "Travel"]);
});
