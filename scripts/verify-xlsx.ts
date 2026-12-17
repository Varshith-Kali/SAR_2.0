import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';
import { fillRandomSampleSessionForRequester } from '../src/shared/seedData';
import { DEFAULT_DEFINITION_VERSION, USER_PERSONAS } from '../src/shared/definitions';
import { buildWorkbookSheets } from '../src/shared/exportGenerator';
import { generateExcelWorkbookXlsx } from '../src/shared/xlsxWriter';
import { evaluateFlowGates } from '../src/shared/rulesEngine';

await mkdir('build/xlsx-verification', { recursive: true });
for (let scenario = 0; scenario < 6; scenario++) {
  const sar = fillRandomSampleSessionForRequester(USER_PERSONAS[0], scenario);
  assert(evaluateFlowGates(sar).canAccessReview, `Scenario ${scenario} incomplete`);
  const sheets = buildWorkbookSheets(sar, DEFAULT_DEFINITION_VERSION);
  const bytes = generateExcelWorkbookXlsx(sar);
  const archive = unzipSync(bytes);
  assert.equal(Object.keys(archive).filter(p => p.startsWith('xl/worksheets/')).length, 4);
  sheets.forEach((sheet, index) => {
    const xml = strFromU8(archive[`xl/worksheets/sheet${index + 1}.xml`]);
    assert.equal((xml.match(/<row /g) || []).length, sheet.rows.length);
    assert.equal((xml.match(/<c /g) || []).length, sheet.rows.reduce((n, row) => n + row.cells.length, 0));
    assert(xml.includes(`ySplit="${sheet.freezeRows}"`));
    assert(!/<f[ >]/.test(xml));
  });
  await writeFile(`build/xlsx-verification/scenario-${scenario}.xlsx`, bytes);
}
console.log('PASS: six completed scenarios exported as native XLSX with matching rows/cells, four sheets, freezes and no formulas.');
