import { strToU8, zipSync } from 'fflate';
import { buildWorkbookSheets, escapeHtml, type WorkbookSheet, type CellStyleId } from './exportGenerator';
import type { DefinitionVersion, SARRecord } from './types';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const styles: CellStyleId[] = ['Body', 'BodyAlt', 'TitleBanner', 'SectionBanner', 'Header', 'SubHeader', 'CodeCell', 'AnswerCell', 'PatternSelected', 'PatternUnselected'];
const fills = ['FFFFFF', 'FAF8F5', '6D0E16', '5D1114', '6D0E16', 'F3EFEA', 'F3EFEA', 'FAF2E5', 'F5E7BF', 'FAF8F5'];

function columnName(index: number): string {
  let result = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) result = String.fromCharCode(65 + (n - 1) % 26) + result;
  return result;
}

function worksheet(sheet: WorkbookSheet): string {
  const merges: string[] = [];
  const rows = sheet.rows.map((row, ri) => {
    let col = 0;
    const cells = row.cells.map(cell => {
      const ref = `${columnName(col)}${ri + 1}`;
      const span = cell.mergeAcross || 0;
      if (span) merges.push(`${ref}:${columnName(col + span)}${ri + 1}`);
      col += span + 1;
      if (col > sheet.widths.length) throw new Error(`Invalid workbook column bounds in ${sheet.name}`);
      // Always inline strings: user text can never become formulas or hyperlinks.
      return `<c r="${ref}" s="${styles.indexOf(cell.styleId || 'Body')}" t="inlineStr"><is><t xml:space="preserve">${escapeHtml(cell.value)}</t></is></c>`;
    }).join('');
    return `<row r="${ri + 1}" ht="${row.height}" customHeight="1">${cells}</row>`;
  }).join('');
  return `${declaration}<worksheet xmlns="${ns}"><dimension ref="A1:${columnName(sheet.widths.length - 1)}${sheet.rows.length}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="${sheet.freezeRows}" topLeftCell="A${sheet.freezeRows + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="24"/><cols>${sheet.widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1"/></worksheet>`;
}

function stylesheet(): string {
  const fonts = styles.map((_, i) => `<font><sz val="${i === 2 ? 12 : 10}"/><color rgb="FF${i >= 2 && i <= 4 ? 'FFFFFF' : i === 7 || i === 8 ? '6D0E16' : '493B37'}"/><name val="Calibri"/>${i >= 2 && i <= 8 ? '<b/>' : ''}</font>`).join('');
  const backgrounds = fills.map(color => `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`).join('');
  const xfs = styles.map((_, i) => `<xf numFmtId="0" fontId="${i}" fillId="${i + 2}" borderId="1" xfId="0" applyAlignment="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>`).join('');
  return `${declaration}<styleSheet xmlns="${ns}"><fonts count="10">${fonts}</fonts><fills count="12"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${backgrounds}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFE8E0D8"/></left><right style="thin"><color rgb="FFE8E0D8"/></right><top style="thin"><color rgb="FFE8E0D8"/></top><bottom style="thin"><color rgb="FFE8E0D8"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">${xfs}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

/** Native Office Open XML archive, loaded only when a workbook is requested. */
export function generateExcelWorkbookXlsx(sar: SARRecord, definition?: DefinitionVersion): Uint8Array<ArrayBuffer> {
  const sheets = buildWorkbookSheets(sar, definition);
  const files: Record<string, Uint8Array> = {};
  const add = (path: string, xml: string) => { files[path] = strToU8(xml); };
  add('[Content_Types].xml', `${declaration}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  add('_rels/.rels', `${declaration}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  add('xl/workbook.xml', `${declaration}<workbook xmlns="${ns}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((sheet, i) => `<sheet name="${escapeHtml(sheet.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  add('xl/_rels/workbook.xml.rels', `${declaration}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="styles" Type="${rel}/styles" Target="styles.xml"/></Relationships>`);
  add('xl/styles.xml', stylesheet());
  sheets.forEach((sheet, i) => add(`xl/worksheets/sheet${i + 1}.xml`, worksheet(sheet)));
  return new Uint8Array(zipSync(files, { level: 6 }));
}
