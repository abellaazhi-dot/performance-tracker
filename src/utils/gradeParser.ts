import ExcelJS from 'exceljs';
import { GradeRecord } from '../types';

export const parseGradeFile = async (file: File): Promise<GradeRecord[]> => {
  try {
    const workbook = new ExcelJS.Workbook();
    const arrayBuffer = await file.arrayBuffer();
    await workbook.xlsx.load(arrayBuffer);

    const worksheet = workbook.worksheets[0];
    if (!worksheet) return [];

    const rows: any[][] = [];
    worksheet.eachRow((row) => {
      const rowData: any[] = [];
      row.eachCell({ includeEmpty: true }, (cell) => {
        rowData.push(cell.value);
      });
      rows.push(rowData);
    });

    if (rows.length < 1) return [];

    // Find the header row by looking for common keywords
    let headerIndex = -1;
    const commonKeywords = ['studentid', 'studentno', 'courseid', 'course', 'assignmentid', 'assignment', 'score', 'points'];
    
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      const row = rows[i].map(h => String(h || '').toLowerCase().replace(/[\s_]/g, ''));
      if (commonKeywords.some(keyword => row.some(cell => cell.includes(keyword)))) {
        headerIndex = i;
        break;
      }
    }

    if (headerIndex === -1) {
      // Fallback to first row if no keywords found
      headerIndex = 0;
    }

    const headers = rows[headerIndex].map(h => String(h || '').toLowerCase().replace(/[\s_]/g, ''));
    const dataRows = rows.slice(headerIndex + 1);

    const records: GradeRecord[] = dataRows.map((row) => {
      const findValue = (keys: string[]) => {
        const index = headers.findIndex(h => keys.some(search => h.includes(search.toLowerCase())));
        return index !== -1 ? row[index] : undefined;
      };

      const studentId = String(findValue(['studentid', 'studentno', 'id']) || '');
      const courseId = String(findValue(['courseid', 'course', 'subject']) || '');
      
      if (!studentId || !courseId) return null;

      const scoreValue = findValue(['score', 'points', 'mark']);
      // ExcelJS might return a formula object or a number
      let scoreNum = 0;
      if (typeof scoreValue === 'number') {
        scoreNum = scoreValue;
      } else if (scoreValue && typeof scoreValue === 'object' && 'result' in scoreValue) {
        scoreNum = Number(scoreValue.result);
      } else {
        scoreNum = parseFloat(String(scoreValue || '0'));
      }
      
      const foundPassingScore = findValue(['passinggrade', 'threshold', 'passingscore', 'passmark', 'minscore', 'requiredscore', 'passing', 'target', 'min']);
      let passingScore = 75;
      if (typeof foundPassingScore === 'number') {
        passingScore = foundPassingScore;
      } else if (foundPassingScore && typeof foundPassingScore === 'object' && 'result' in foundPassingScore) {
        passingScore = Number(foundPassingScore.result);
      } else if (foundPassingScore) {
        passingScore = parseFloat(String(foundPassingScore));
      }
      if (isNaN(passingScore)) passingScore = 75;

      return {
        studentId,
        courseId,
        sectionId: String(findValue(['sectionid', 'section', 'class']) || 'Default'),
        assignmentId: String(findValue(['assignmentid', 'assignment', 'task']) || 'Default'),
        score: isNaN(scoreNum) ? 0 : scoreNum,
        grade: String(findValue(['grade', 'lettergrade']) || (scoreNum >= passingScore ? 'P' : 'F')),
        passingScore: passingScore
      } as GradeRecord;
    }).filter((r): r is GradeRecord => r !== null);

    if (records.length === 0) {
      throw new Error('No valid grade records found. Please check your Excel file headers (Student ID, Course ID, Score, etc.).');
    }

    return records;
  } catch (err) {
    console.error('Excel parsing error:', err);
    throw new Error('Failed to parse Excel file. Please ensure it is a valid .xlsx file.');
  }
};

export const calculateSummary = (records: GradeRecord[], thresholds?: Record<string, number>): any => {
  if (records.length === 0) return null;

  const total = records.length;
  const passCount = records.filter(r => {
    const threshold = thresholds?.[r.assignmentId] || r.passingScore || 75;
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
