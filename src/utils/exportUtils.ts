import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";

// COPY
export const exportCopy = async (data: any) => {
  const text = data.map((r: any) => Object.values(r).join("\t")).join("\n");

  await navigator.clipboard.writeText(text);
};

// EXCEL
/* export const exportExcel = (data: any, fileName = "file.xlsx") => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  XLSX.writeFile(wb, fileName);
}; */

export const exportExcel = (
  data: any[],
  fileName = "file.xlsx",
  title?: string,
) => {
  const wb = XLSX.utils.book_new();

  if (title) {
    // Insert a blank title row above the data rows
    const ws = XLSX.utils.aoa_to_sheet([[title]]);
    XLSX.utils.sheet_add_json(ws, data, { origin: "A2" });
    wb.Sheets["Sheet1"] = ws;
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  } else {
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  }

  XLSX.writeFile(wb, fileName);
};

// CSV
export const exportCSV = (data: any, fileName = "file.csv") => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  XLSX.writeFile(wb, fileName);
};

// PDF

export const exportPDF = (
  data: any[],
  fileName = "file.pdf",
  title?: string,
) => {
  if (!data || data.length === 0) return;

  const doc = new jsPDF();

  let startY = 10;

  if (title) {
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(title, 14, startY);
    startY += 8; // push the table below the title
  }

  autoTable(doc, {
    head: [Object.keys(data[0])],
    body: data.map((o: any) => Object.values(o)),
    startY,
  });

  doc.save(fileName);
};

/* export const exportPDF = (data: any, fileName = "file.pdf") => {
  const doc = new jsPDF();

  if (!data || data.length === 0) return;

  autoTable(doc, {
    head: [Object.keys(data[0])],
    body: data.map((o: any) => Object.values(o)),
  });

  doc.save(fileName);
};
 */
export const exportPDFNew = (data: any, fileName = "file.pdf") => {
  const doc = new jsPDF("p", "mm", "a4");

  if (!data || data.length === 0) return;

  //const pageWidth = doc.internal.pageSize.getWidth();
  //const currentDate = new Date().toLocaleString();

  autoTable(doc, {
    startY: 18,

    head: [Object.keys(data[0])],
    body: data.map((o: any) => Object.values(o)),

    styles: {
      fontSize: 8,
      cellPadding: { top: 2, bottom: 2, left: 1, right: 1 }, // reduced left/right padding
      overflow: "linebreak",
    },

    headStyles: {
      fillColor: [41, 128, 186],
      textColor: [255, 255, 255],
      lineColor: [191, 191, 191],
      lineWidth: 0.2,
      cellPadding: { top: 2, bottom: 2, left: 1, right: 1 }, // header padding too
      fontSize: 7.5, // slightly smaller so header words don't wrap mid-word
    },

    theme: "grid",

    didDrawPage: (data) => {
      const pageWidth = doc.internal.pageSize.getWidth();
      const currentDate = new Date().toLocaleString();

      doc.setFontSize(9);

      doc.text(`Run Date : ${currentDate}`, 5, 10);

      doc.text(`Page : ${data.pageNumber}`, pageWidth - 5, 10, {
        align: "right",
      });
    },
  });

  doc.save(fileName);
};

export const exportPDFAttendanceChecklist = (
  data: any[],
  fileName = "EmpLeaveSummary.pdf",
  options?: {
    instName?: string;
    deptCode?: string;
    monthLabel?: string;
    title?: string;
    currentDate?: string;
  },
) => {
  if (!data || data.length === 0) return;

  const doc = new jsPDF("p", "mm", "a4");
  //const pageWidth = doc.internal.pageSize.getWidth();

  const currentDate = options?.currentDate;
  // || new Date().toLocaleString("en-US", {
  //   year: "numeric",
  //   month: "numeric",
  //   day: "numeric",
  //   hour: "numeric",
  //   minute: "2-digit",
  //   hour12: true,
  // });;

  const title = options?.title || "STAFF";
 // const instName = options?.instName || "";
 // const deptCode = options?.deptCode || "";
  const monthLabel = options?.monthLabel || "";

  const head = [Object.keys(data[0])];
  const body: RowInput[] = data.map((o) => Object.values(o) as RowInput);

  // Shared border style for both header and body
  const BORDER_COLOR: [number, number, number] = [180, 180, 180];
  const BORDER_WIDTH = 0.25;

  autoTable(doc, {
    startY: 28,
    head,
    body,

    styles: {
      fontSize: 8,
      cellPadding: 1.5,
      overflow: "linebreak",
      lineColor: BORDER_COLOR,
      lineWidth: BORDER_WIDTH,
      valign: "middle",
      halign: "center",
    },
    columnStyles: {
      2: { halign: "left" }, // Emp Name
      3: { halign: "left" }, // Department
    },

    headStyles: {
      fillColor: [41, 128, 186], // header background color
      textColor: [255, 255, 255], // header text color
      fontStyle: "bold",
      lineColor: BORDER_COLOR,
      lineWidth: BORDER_WIDTH,
    },

    bodyStyles: {
      textColor: [30, 30, 30],
      lineColor: BORDER_COLOR,
      lineWidth: BORDER_WIDTH,
    },

    alternateRowStyles: {
      fillColor: [245, 247, 250],
    },

    theme: "grid", // ensures all cell borders are drawn

    margin: { top: 28, left: 8, right: 8, bottom: 14 },

    didDrawPage: (hookData) => {
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();

      // ---------- HEADER: Title (centered) ----------
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(title, pageW / 2, 10, { align: "center", maxWidth: pageW - 16 });

      // ---------- HEADER: Month label (centered) ----------
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(
        `Attendance checklist for the Month of ${monthLabel}`,
        pageW / 2,
        17,
        { align: "center" },
      );

      // Header underline
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.3);
      doc.line(8, 21, pageW - 8, 21);

      // ---------- FOOTER: Run Date (left) | Page No (right) ----------
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(80, 80, 80);
      doc.text(`Run Date : ${currentDate}`, 8, pageH - 5);
      doc.text(`Page No : ${hookData.pageNumber}`, pageW - 8, pageH - 5, {
        align: "right",
      });

      // Footer top line
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.3);
      doc.line(8, pageH - 10, pageW - 8, pageH - 10);

      // Reset text color
      doc.setTextColor(30, 30, 30);
    },
  });

  doc.save(fileName);
};

export const exportPDFAttendanceChecklistII = (
  data: any[],
  fileName = "EmpLeaveSummary.pdf",
  options?: {
    instName?: string;
    deptCode?: string;
    monthLabel?: string;
    title?: string;
    currentDate?: string;
  },
) => {
  if (!data || data.length === 0) return;

  const doc = new jsPDF("l", "mm", "a4");
//  const pageWidth = doc.internal.pageSize.getWidth();

  const currentDate = options?.currentDate;
  // || new Date().toLocaleString("en-US", {
  //   year: "numeric",
  //   month: "numeric",
  //   day: "numeric",
  //   hour: "numeric",
  //   minute: "2-digit",
  //   hour12: true,
  // });;

  const title = options?.title || "STAFF";
//  const instName = options?.instName || "";
//  const deptCode = options?.deptCode || "";
  const monthLabel = options?.monthLabel || "";

  const head = [Object.keys(data[0])];
  const body: RowInput[] = data.map((o) => Object.values(o) as RowInput);

  // Shared border style for both header and body
  const BORDER_COLOR: [number, number, number] = [180, 180, 180];
  const BORDER_WIDTH = 0.25;

  autoTable(doc, {
    startY: 28,
    head,
    body,

    styles: {
      fontSize: 8,
      cellPadding: 1.5,
      overflow: "linebreak",
      lineColor: BORDER_COLOR,
      lineWidth: BORDER_WIDTH,
      valign: "middle",
      halign: "center",
    },
    columnStyles: {
      2: { halign: "left" }, // Emp Name
      3: { halign: "left" }, // Department
    },

    headStyles: {
      fillColor: [41, 128, 186], // header background color
      textColor: [255, 255, 255], // header text color
      fontStyle: "bold",
      lineColor: BORDER_COLOR,
      lineWidth: BORDER_WIDTH,
    },

    bodyStyles: {
      textColor: [30, 30, 30],
      lineColor: BORDER_COLOR,
      lineWidth: BORDER_WIDTH,
    },

    alternateRowStyles: {
      fillColor: [245, 247, 250],
    },

    theme: "grid", // ensures all cell borders are drawn

    margin: { top: 28, left: 8, right: 8, bottom: 14 },

    didDrawPage: (hookData) => {
      const pageW = doc.internal.pageSize.getWidth();
//      const pageH = doc.internal.pageSize.getHeight();

      doc.setFontSize(10);

      // ---------- ROW 1: Run Date (left) | Page No (right) ----------
      doc.setFont("helvetica", "normal");
      doc.text(`Run Date :  ${currentDate}`, 8, 10);
      doc.text(`Page No :  ${hookData.pageNumber}`, pageW - 8, 10, {
        align: "right",
      });

      // ---------- ROW 2: Title (centered, own row) ----------
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(title, pageW / 2, 17, { align: "center", maxWidth: pageW - 16 });

      // ---------- ROW 3: Month label (centered) ----------
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(
        `Attendance checklist for the Month of ${monthLabel}`,
        pageW / 2,
        24,
        { align: "center" },
      );

      // header underline
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.3);
      doc.line(8, 27, pageW - 8, 27);

      // ---------- FOOTER ----------
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      // doc.text(`Generated on ${new Date().toLocaleString()}`, 8, pageH - 6);
    },
  });

  doc.save(fileName);
};

export const formattedDateTime = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
})
  .format(new Date())
  .replace(",", "")
  .replace(/:/g, ":");

// Install once:  npm install exceljs
// (SheetJS "xlsx" free version cannot style cells, so exceljs is used.)
// Signature is the same, so all existing calls keep working:
//   exportExcel(data, "file.xlsx", "Title")

const BRAND = "FF3F7FB3"; // header blue (same as your primary buttons)
const BRAND_LIGHT = "FFE3F0FF"; // light blue (table header colour in UI)
const ZEBRA = "FFF4F9FD";
const BORDER = "FFCFD8E3";

const thin = (argb: string) => ({ style: "thin" as const, color: { argb } });

const DEFAULT_LEFT_COLS = [
  "Shift",
  "Operation",
  "Name",
  "Category",
  "Employee Name",
  "Emp Name",
  "Department",
];

export const exportExcelNew = async (
  data: any[],
  fileName = "file.xlsx",
  title?: string,
  subtitle?: string,
  leftAlignColumns: string[] = DEFAULT_LEFT_COLS,
) => {
  if (!data || data.length === 0) return;

  // lazy load so exceljs is not in the main bundle
  // @ts-ignore -- exceljs is an optional runtime dependency and may lack type declarations.
  const ExcelJS = (await import("exceljs")).default;

  const wb = new ExcelJS.Workbook();
  wb.creator = "AMS";
  wb.created = new Date();

  const ws = wb.addWorksheet("Report", {
    views: [{ showGridLines: false }],
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  const headers = Object.keys(data[0]);
  const colCount = headers.length;
  let rowNo = 1;

  /* ---------- TITLE BANNER ---------- */
  if (title) {
    ws.mergeCells(rowNo, 1, rowNo, colCount);
    const c = ws.getCell(rowNo, 1);
    c.value = title;
    c.font = {
      name: "Calibri",
      size: 16,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND } };
    c.alignment = { vertical: "middle", horizontal: "center" };
    ws.getRow(rowNo).height = 32;
    rowNo++;
  }

  /* ---------- SUB TITLE / GENERATED ON ---------- */
  const generated = new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  ws.mergeCells(rowNo, 1, rowNo, colCount);
  const sub = ws.getCell(rowNo, 1);
  sub.value = subtitle
    ? `${subtitle}   |   Generated on ${generated}`
    : `Generated on ${generated}`;
  sub.font = {
    name: "Calibri",
    size: 10,
    italic: true,
    color: { argb: "FF55657A" },
  };
  sub.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: BRAND_LIGHT },
  };
  sub.alignment = { vertical: "middle", horizontal: "center" };
  ws.getRow(rowNo).height = 20;
  rowNo++;

  /* ---------- SPACER ---------- */
  ws.getRow(rowNo).height = 8;
  rowNo++;

  /* ---------- HEADER ROW ---------- */
  const headerRowNo = rowNo;
  const headerRow = ws.getRow(headerRowNo);
  headers.forEach((h, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = h;
    c.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    c.border = {
      top: thin("FFFFFFFF"),
      bottom: thin("FFFFFFFF"),
      left: thin("FFFFFFFF"),
      right: thin("FFFFFFFF"),
    };
  });
  headerRow.height = 26;
  rowNo++;
  /* ---------- DATA ROWS ---------- */
  const leftSet = new Set(leftAlignColumns.map((s) => s.trim().toLowerCase()));

  data.forEach((item, idx) => {
    const row = ws.getRow(rowNo);
    headers.forEach((h, i) => {
      const c = row.getCell(i + 1);
      const v = item[h];
      const isLeft = leftSet.has(h.trim().toLowerCase());

      c.value = v === null || v === undefined ? "" : v;
      c.font = { name: "Calibri", size: 10.5, color: { argb: "FF2C3E50" } };
      c.alignment = {
        vertical: "middle",
        horizontal: isLeft ? "left" : "center",
        indent: isLeft ? 1 : 0, // small gap from the border
      };
      c.border = {
        top: thin(BORDER),
        bottom: thin(BORDER),
        left: thin(BORDER),
        right: thin(BORDER),
      };
      if (idx % 2 === 1) {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: ZEBRA },
        };
      }
    });
    row.height = 20;
    rowNo++;
  });

  /* ---------- FOOTER: TOTAL RECORDS ---------- */
  ws.mergeCells(rowNo, 1, rowNo, colCount);
  const foot = ws.getCell(rowNo, 1);
  foot.value = `Total Records: ${data.length}`;
  foot.font = {
    name: "Calibri",
    size: 10.5,
    bold: true,
    color: { argb: "FF3F7FB3" },
  };
  foot.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: BRAND_LIGHT },
  };
  foot.alignment = { vertical: "middle", horizontal: "right" };
  ws.getRow(rowNo).height = 22;

  /* ---------- AUTO COLUMN WIDTH ---------- */
  headers.forEach((h, i) => {
    let max = String(h).length;
    data.forEach((d) => {
      const len = String(d[h] ?? "").length;
      if (len > max) max = len;
    });
    ws.getColumn(i + 1).width = Math.min(Math.max(max + 5, 10), 45);
  });

  /* ---------- FREEZE HEADER + FILTER ---------- */
  ws.views = [{ state: "frozen", ySplit: headerRowNo, showGridLines: false }];
  ws.autoFilter = {
    from: { row: headerRowNo, column: 1 },
    to: { row: headerRowNo, column: colCount },
  };

  /* ---------- DOWNLOAD ---------- */
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
