import ExcelJS from 'exceljs';
import type { Response } from 'express';

export interface ExcelColumn {
  header: string;
  key: string;
  width?: number;
  money?: boolean; // тыйындан сомго айлантылат
}

export async function sendExcel(
  res: Response,
  filename: string,
  sheetName: string,
  columns: ExcelColumn[],
  rows: Record<string, unknown>[],
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Paidalan Techno CRM';
  const ws = wb.addWorksheet(sheetName.slice(0, 31));
  ws.columns = columns.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width ?? 18,
    style: c.money ? { numFmt: '#,##0.00' } : undefined,
  }));
  for (const row of rows) {
    const copy: Record<string, unknown> = { ...row };
    for (const c of columns) {
      if (c.money && typeof copy[c.key] === 'number') copy[c.key] = (copy[c.key] as number) / 100;
    }
    ws.addRow(copy);
  }
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF1FF' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}.xlsx`);
  await wb.xlsx.write(res);
  res.end();
}
