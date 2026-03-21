import ExcelJS from 'exceljs';
import { GradeRecord, PLO, CT, CurriculumMapping } from '../types';

export interface ParsedData {
  records: GradeRecord[];
  plos: PLO[];
  cts: CT[];
  mappings: CurriculumMapping[];
}

export const parseGradeFile = async (file: File): Promise<ParsedData> => {
  try {
    const workbook = new ExcelJS.Workbook();
    const arrayBuffer = await file.arrayBuffer();
    
    try {
      await workbook.xlsx.load(arrayBuffer);
    } catch (loadErr) {
      console.error('Workbook load error:', loadErr);
      throw new Error('Could not read the Excel file. Please ensure it is a valid .xlsx file and not password protected.');
    }

    const allRecords: GradeRecord[] = [];
    const allDetectedPlos: PLO[] = [];
    const allDetectedCts: CT[] = [];
    const allMappings: Record<string, CurriculumMapping> = {};
    
    // Global assignment config map to store passing grades and PLO mappings from legends
    const assignmentConfigs: Record<string, { passingGrade?: number; plos: string[] }> = {};

    // Process all sheets, prioritizing "Merged"
    const sheets = workbook.worksheets;
    const sortedSheets = [...sheets].sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      if (aName === 'merged') return -1;
      if (bName === 'merged') return 1;
      return 0;
    });

    for (const worksheet of sortedSheets) {
      const rows: any[][] = [];
      const rowCount = Math.max(worksheet.actualRowCount, 100);
      
      for (let i = 1; i <= rowCount; i++) {
        const row = worksheet.getRow(i);
        const rowData: any[] = [];
        for (let j = 1; j <= 30; j++) {
          let val = row.getCell(j).value;
          if (val && typeof val === 'object') {
            if ('result' in val) val = val.result;
            else if ('richText' in val) val = (val as any).richText.map((t: any) => t.text).join('');
            else if ('text' in val) val = (val as any).text;
          }
          rowData.push(val);
        }
        rows.push(rowData);
      }

      if (rows.length < 1) continue;

      // 1. Find Legend Area for PLO/CT Definitions (Specific PLO, Specific CT)
      let ploCol = -1;
      let ctCol = -1;
      let legendStartRow = -1;

      for (let i = 0; i < Math.min(rows.length, 50); i++) {
        const row = rows[i];
        const normalized = row.map(c => String(c || '').toLowerCase().replace(/[\s_]/g, ''));
        const pIdx = normalized.indexOf('specificplo');
        const cIdx = normalized.indexOf('specificct');
        if (pIdx !== -1 && cIdx !== -1) {
          ploCol = pIdx;
          ctCol = cIdx;
          legendStartRow = i + 1;
          break;
        }
      }

      if (ploCol !== -1 && ctCol !== -1) {
        for (let i = legendStartRow; i < rows.length; i++) {
          const ploName = String(rows[i][ploCol] || '').trim();
          const ctName = String(rows[i][ctCol] || '').trim();
          if (ploName && ploName !== 'undefined' && ploName !== 'null' && ploName.length > 1) {
            const ploId = ploName.replace(/\s+/g, '');
            const ctId = ctName ? ctName.replace(/\s+/g, '') : 'CT1';
            if (ctName && ctName !== 'undefined' && !allDetectedCts.find(c => c.id === ctId)) {
              allDetectedCts.push({ id: ctId, name: ctName });
            }
            if (!allDetectedPlos.find(p => p.id === ploId)) {
              allDetectedPlos.push({ id: ploId, name: ploName, ctId });
            }
          }
        }
      }

      // 2. Find Legend Area for Assignment Configs (Assignment ID, Passing Grade, Designated PLO)
      let configAssignmentCol = -1;
      let configPassingCol = -1;
      let configPloCol = -1;
      let configStartRow = -1;

      for (let i = 0; i < Math.min(rows.length, 50); i++) {
        const row = rows[i];
        const normalized = row.map(c => String(c || '').toLowerCase().replace(/[\s_]/g, ''));
        const aIdx = normalized.indexOf('assignmentid');
        const pIdx = normalized.indexOf('passinggrade');
        const dIdx = normalized.indexOf('designatedplo');
        
        // We need at least Assignment ID and one of the others to consider it a config legend
        if (aIdx !== -1 && (pIdx !== -1 || dIdx !== -1)) {
          configAssignmentCol = aIdx;
          configPassingCol = pIdx;
          configPloCol = dIdx;
          configStartRow = i + 1;
          break;
        }
      }

      if (configAssignmentCol !== -1) {
        for (let i = configStartRow; i < rows.length; i++) {
          const assignmentId = String(rows[i][configAssignmentCol] || '').trim();
          if (!assignmentId || assignmentId === 'undefined' || assignmentId === 'null') continue;

          if (!assignmentConfigs[assignmentId]) {
            assignmentConfigs[assignmentId] = { plos: [] };
          }

          // Extract Passing Grade
          if (configPassingCol !== -1) {
            const pVal = rows[i][configPassingCol];
            let pNum: number | undefined;
            if (typeof pVal === 'number') pNum = pVal;
            else if (pVal) pNum = parseFloat(String(pVal));
            if (pNum !== undefined && !isNaN(pNum)) {
              assignmentConfigs[assignmentId].passingGrade = pNum;
            }
          }

          // Extract Designated PLOs
          if (configPloCol !== -1) {
            const dVal = String(rows[i][configPloCol] || '').trim();
            if (dVal && dVal !== 'undefined' && dVal !== 'null') {
              const ids = dVal.split(/[,;\s]+/).map(p => p.trim().replace(/\s+/g, ''));
              ids.forEach(id => {
                if (id && id.length > 1 && !assignmentConfigs[assignmentId].plos.includes(id)) {
                  assignmentConfigs[assignmentId].plos.push(id);
                }
              });
            }
          }
        }
      }

      // 3. Find Student Data Area
      let dataHeaderRow = -1;
      const studentKeywords = ['studentid', 'studentno', 'studentuserid', 'user'];
      for (let i = 0; i < Math.min(rows.length, 50); i++) {
        const row = rows[i];
        const normalized = row.map(c => String(c || '').toLowerCase().replace(/[\s_]/g, ''));
        // Check if this row contains student ID and score (to distinguish from legend)
        if (studentKeywords.some(kw => normalized.some(cell => cell.includes(kw))) && 
            normalized.some(cell => cell.includes('score') || cell.includes('points'))) {
          dataHeaderRow = i;
          break;
        }
      }

      if (dataHeaderRow !== -1) {
        const headers = rows[dataHeaderRow].map(h => String(h || '').toLowerCase().replace(/[\s_]/g, ''));
        const rawHeaders = rows[dataHeaderRow].map(h => String(h || ''));
        
        const studentIdIdx = headers.findIndex(h => studentKeywords.some(kw => h.includes(kw)));
        const courseIdIdx = headers.findIndex(h => h.includes('courseid') || h.includes('course'));
        const assignmentIdIdx = headers.findIndex(h => h.includes('assignmentid') || h.includes('assignment'));
        const scoreIdx = headers.findIndex(h => h.includes('score') || h.includes('points'));
        const sectionIdx = headers.findIndex(h => h.includes('section'));
        const gradeIdx = headers.findIndex(h => h.includes('grade') && !h.includes('passing'));

        for (let i = dataHeaderRow + 1; i < rows.length; i++) {
          const row = rows[i];
          const studentId = String(row[studentIdIdx] || '').trim();
          const courseId = String(row[courseIdIdx] || '').trim();
          const assignmentId = String(row[assignmentIdIdx] || '').trim();

          if (!courseId || !assignmentId || courseId === 'undefined' || courseId === 'null') continue;

          const key = `${courseId}|${assignmentId}`;
          
          // Get config from our extracted legend map
          const config = assignmentConfigs[assignmentId];
          const passingScore = config?.passingGrade ?? 80;

          if (!allMappings[key]) {
            allMappings[key] = { 
              courseId, 
              assignmentId, 
              ploMappings: {}, 
              passingGrade: passingScore 
            };
            
            // Apply PLO mappings from config
            if (config?.plos) {
              config.plos.forEach(id => {
                if (!allDetectedPlos.find(p => p.id === id)) {
                  allDetectedPlos.push({ id, name: id, ctId: 'CT1' });
                }
                allMappings[key].ploMappings[id] = '*';
              });
            }
          }

          // Add student record if ID is valid
          if (studentId && studentId !== 'undefined' && studentId.length > 1 && !isNaN(Number(studentId))) {
            const scoreVal = row[scoreIdx];
            let scoreNum = 0;
            if (typeof scoreVal === 'number') scoreNum = scoreVal;
            else scoreNum = parseFloat(String(scoreVal || '0'));

            allRecords.push({
              studentId,
              courseId,
              sectionId: sectionIdx !== -1 ? String(row[sectionIdx] || 'Default') : 'Default',
              assignmentId,
              score: isNaN(scoreNum) ? 0 : scoreNum,
              grade: gradeIdx !== -1 ? String(row[gradeIdx] || (scoreNum >= passingScore ? 'P' : 'F')) : (scoreNum >= passingScore ? 'P' : 'F'),
              passingScore: passingScore
            });
          }
        }
      }
    }

    if (allRecords.length === 0 && Object.keys(allMappings).length === 0) {
      throw new Error('No valid data found. Please check your Excel file structure.');
    }

    return {
      records: allRecords,
      plos: allDetectedPlos,
      cts: allDetectedCts,
      mappings: Object.values(allMappings)
    };
  } catch (err) {
    console.error('Excel parsing error:', err);
    if (err instanceof Error) throw err;
    throw new Error('Failed to parse Excel file.');
  }
};

export const calculateSummary = (records: GradeRecord[], thresholds?: Record<string, number>): any => {
  if (records.length === 0) return null;

  const total = records.length;
  const passCount = records.filter(r => {
    const threshold = thresholds?.[r.assignmentId] || r.passingScore || 80;
    return r.score >= threshold;
  }).length;
  const failCount = total - passCount;
  const averageScore = records.reduce((acc, r) => acc + r.score, 0) / total;

  return {
    totalStudents: new Set(records.map(r => r.studentId)).size,
    totalRecords: total,
    passCount,
    failCount,
    overallPassRate: (passCount / total) * 100,
    averageScore
  };
};
