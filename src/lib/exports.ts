import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BANKS, PeriodReport } from '../types/accounting';
import { formatLKR, getColomboTimestamp } from './format';

export function exportReportToExcel(report: PeriodReport, filePrefix = 'NeighborsCafe_Report') {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    ['THE NEIGHBOURS CAFE – ACCOUNTING REPORT'],
    ['Report Period', report.label],
    ['Date Range', `${report.startDate} to ${report.endDate}`],
    ['Generated (Asia/Colombo)', getColomboTimestamp()],
    ['Currency', 'LKR (Rs.)'],
    [],
    ['Metric', 'Amount (LKR)'],
    ['Gross Total Sales', report.grossSales],
    ['Discounts & Refunds', report.discountsAndRefunds],
    ['Net Sales', report.netSales],
    ['Cash Sales', report.cashSales],
    ['Card Sales', report.cardSales],
    ['PickMe Sales (Gross)', report.pickMeSales],
    ['Uber Eats Sales (Gross)', report.uberEatsSales],
    ['Direct Bank Transfer Sales', report.directBankTransferSales],
    ['Direct Online Orders', report.directOnlineSales],
    ['Other Sales', report.otherSales],
    ['Other Income (Cash)', report.cashIncome],
    ['Other Income (Bank)', report.bankIncome],
    ['Total Other Income', report.otherIncome],
    ['Cash Expenses', report.cashExpenses],
    ['Bank Expenses', report.bankExpenses],
    ['Total Expenses', report.totalExpenses],
    ['Platform Commissions & Deductions', report.totalCommissions],
    ['Operating Profit (Net Sales - Comm. + Income - Exp.)', report.operatingProfit],
    ['Average Daily Sales', report.averageDailySales],
    ['Highest Sales Day', report.highestDay ? `${report.highestDay.date} (${report.highestDay.amount})` : 'N/A'],
    ['Lowest Sales Day', report.lowestDay ? `${report.lowestDay.date} (${report.lowestDay.amount})` : 'N/A'],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  const bankRows = [
    ['Bank', 'Card Sales (LKR)'],
    ...BANKS.map((b) => [b, report.bankCardSales[b] ?? 0]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bankRows), 'Bank Card Sales');

  const platformRows = [
    ['Platform', 'Orders', 'Gross Sales', 'Discounts', 'Refunds', 'Commission', 'Other Deductions', 'Net Settlement', 'Received', 'Pending'],
    [
      'PickMe',
      report.pickMeSummary.orders,
      report.pickMeSummary.gross,
      report.pickMeSummary.discounts,
      report.pickMeSummary.refunds,
      report.pickMeSummary.commission,
      report.pickMeSummary.otherDeductions,
      report.pickMeSummary.netSettlement,
      report.pickMeSummary.received,
      report.pickMeSummary.pending,
    ],
    [
      'Uber Eats',
      report.uberEatsSummary.orders,
      report.uberEatsSummary.gross,
      report.uberEatsSummary.discounts,
      report.uberEatsSummary.refunds,
      report.uberEatsSummary.commission,
      report.uberEatsSummary.otherDeductions,
      report.uberEatsSummary.netSettlement,
      report.uberEatsSummary.received,
      report.uberEatsSummary.pending,
    ],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(platformRows), 'Delivery Platforms');

  const expenseRows = [
    ['Category Group', 'Category', 'Amount (LKR)'],
    ...report.expenseByCategory.map((e) => [e.group, e.category, e.amount]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(expenseRows), 'Expense Breakdown');

  const seriesRows = [
    ['Date / Period', 'Label', 'Sales', 'Expenses', 'Cash', 'Card', 'PickMe', 'Uber Eats', 'Bank Transfer', 'Other Income'],
    ...report.dailySeries.map((r) => [
      r.date, r.label, r.sales, r.expenses, r.cash, r.card, r.pickMe, r.uberEats, r.bankTransfer, r.income,
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(seriesRows), 'Timeline');

  const safeName = `${filePrefix}_${report.startDate}_${report.endDate}.xlsx`.replace(/[^a-zA-Z0-9._-]/g, '_');
  XLSX.writeFile(wb, safeName);
}

export function exportReportToPDF(report: PeriodReport, filePrefix = 'NeighborsCafe_Report') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  // Executive header band
  doc.setFillColor(12, 26, 20);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 82, 'F');
  doc.setTextColor(242, 245, 243);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('THE NEIGHBOURS CAFE', 40, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(16, 185, 129);
  doc.text(`Financial Report  ·  ${report.label}`, 40, 54);
  doc.setTextColor(180, 195, 188);
  doc.text(`Range: ${report.startDate} to ${report.endDate}  ·  Generated: ${getColomboTimestamp()}`, 40, 69);

  // Summary table
  autoTable(doc, {
    startY: 102,
    head: [['Financial Summary', 'Amount (LKR)']],
    body: [
      ['Gross Total Sales', formatLKR(report.grossSales)],
      ['Less: Discounts & Refunds', formatLKR(report.discountsAndRefunds)],
      ['Net Sales', formatLKR(report.netSales)],
      ['Cash Sales', formatLKR(report.cashSales)],
      ['Card Sales', formatLKR(report.cardSales)],
      ['PickMe Sales (Gross)', formatLKR(report.pickMeSales)],
      ['Uber Eats Sales (Gross)', formatLKR(report.uberEatsSales)],
      ['Direct Bank Transfer Sales', formatLKR(report.directBankTransferSales)],
      ['Total Other Income', formatLKR(report.otherIncome)],
      ['Total Expenses', formatLKR(report.totalExpenses)],
      ['Platform Commissions & Deductions', formatLKR(report.totalCommissions)],
      ['Operating Profit Estimate', formatLKR(report.operatingProfit)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [16, 85, 62], textColor: 255, fontSize: 9.5 },
    bodyStyles: { fontSize: 9, textColor: [30, 35, 32] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 40, right: 40 },
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 380;

  // Bank-wise Card Sales
  autoTable(doc, {
    startY: afterSummaryY + 20,
    head: [['Bank', 'Card Sales (LKR)']],
    body: BANKS.map((b) => [b, formatLKR(report.bankCardSales[b] ?? 0)]),
    theme: 'grid',
    headStyles: { fillColor: [24, 38, 32], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: 40, right: 40 },
  });

  const afterBankY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 520;

  // Delivery Platforms
  autoTable(doc, {
    startY: afterBankY + 20,
    head: [['Platform', 'Orders', 'Gross Sales', 'Commission', 'Net Settlement', 'Received', 'Pending']],
    body: [
      [
        'PickMe',
        String(report.pickMeSummary.orders),
        formatLKR(report.pickMeSummary.gross),
        formatLKR(report.pickMeSummary.commission),
        formatLKR(report.pickMeSummary.netSettlement),
        formatLKR(report.pickMeSummary.received),
        formatLKR(report.pickMeSummary.pending),
      ],
      [
        'Uber Eats',
        String(report.uberEatsSummary.orders),
        formatLKR(report.uberEatsSummary.gross),
        formatLKR(report.uberEatsSummary.commission),
        formatLKR(report.uberEatsSummary.netSettlement),
        formatLKR(report.uberEatsSummary.received),
        formatLKR(report.uberEatsSummary.pending),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [24, 38, 32], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 40, right: 40 },
  });

  if (report.expenseByCategory.length > 0) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(12, 26, 20);
    doc.text('Expense Category Breakdown', 40, 48);

    autoTable(doc, {
      startY: 62,
      head: [['Category Group', 'Category', 'Amount (LKR)']],
      body: report.expenseByCategory.map((e) => [e.group, e.category, formatLKR(e.amount)]),
      theme: 'grid',
      headStyles: { fillColor: [16, 85, 62], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 8.5 },
      columnStyles: { 2: { halign: 'right' } },
      margin: { left: 40, right: 40 },
    });
  }

  const safeName = `${filePrefix}_${report.startDate}_${report.endDate}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');
  doc.save(safeName);
}
