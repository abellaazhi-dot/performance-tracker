import React, { useState, useMemo } from 'react';
import { GradeRecord, PLO, CT, CurriculumMapping } from '../types';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, 
  ResponsiveContainer, Legend, Tooltip 
} from 'recharts';
import { LayoutGrid, Table as TableIcon, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';

interface CurriculumMapProps {
  records: GradeRecord[];
  mappings: CurriculumMapping[];
  setMappings: React.Dispatch<React.SetStateAction<CurriculumMapping[]>>;
  plos: PLO[];
  setPlos: React.Dispatch<React.SetStateAction<PLO[]>>;
  cts: CT[];
  setCts: React.Dispatch<React.SetStateAction<CT[]>>;
  onBack: () => void;
}

export const CurriculumMap: React.FC<CurriculumMapProps> = ({ 
  records, 
  mappings, 
  setMappings,
  plos,
  setPlos,
  cts,
  setCts,
  onBack 
}) => {
  const [studentIdPrefix, setStudentIdPrefix] = useState('');

  const filteredRecords = useMemo(() => {
    if (!studentIdPrefix) return records;
    return records.filter(r => r.studentId.startsWith(studentIdPrefix));
  }, [records, studentIdPrefix]);

  const handleMappingChange = (assignmentId: string, courseId: string, ploId: string, value: string) => {
    setMappings(prev => prev.map(m => {
      if (m.assignmentId === assignmentId && m.courseId === courseId) {
        return {
          ...m,
          ploMappings: { ...m.ploMappings, [ploId]: value }
        };
      }
      return m;
    }));
  };

  const handlePloLabelChange = (ploId: string, label: string) => {
    setPlos(prev => prev.map(p => p.id === ploId ? { ...p, label } : p));
  };

  const handleCtLabelChange = (ctId: string, label: string) => {
    setCts(prev => prev.map(c => c.id === ctId ? { ...c, label } : c));
  };

  const ploData = useMemo(() => {
    return plos
      .map(plo => {
        // Find all assignments mapped to this PLO with an asterisk
        const mappedAssignments = mappings.filter(m => m.ploMappings[plo.id] === '*');
        
        if (mappedAssignments.length === 0) return null;

        const passRates = mappedAssignments.map(m => {
          const assignmentRecords = filteredRecords.filter(r => 
            r.assignmentId === m.assignmentId && r.courseId === m.courseId
          );
          if (assignmentRecords.length === 0) return 0;
          const passCount = assignmentRecords.filter(r => r.score >= m.passingGrade).length;
          return (passCount / assignmentRecords.length) * 100;
        });

        const averagePassRate = passRates.reduce((acc, val) => acc + val, 0) / passRates.length;
        return { name: plo.label || plo.name, value: Math.round(averagePassRate) };
      })
      .filter((d): d is { name: string; value: number } => d !== null);
  }, [plos, mappings, filteredRecords]);

  const ctData = useMemo(() => {
    return cts
      .map(ct => {
        const plosInCt = plos.filter(p => p.ctId === ct.id);
        // Only consider PLOs that are currently active in ploData (those with mappings)
        const activePloValues = plosInCt
          .map(p => ploData.find(d => d.name === (p.label || p.name)))
          .filter((d): d is { name: string; value: number } => d !== undefined);
        
        if (activePloValues.length === 0) return null;
        
        const averageValue = activePloValues.reduce((acc, val) => acc + val.value, 0) / activePloValues.length;
        return { name: ct.label || ct.name, value: Math.round(averageValue) };
      })
      .filter((d): d is { name: string; value: number } => d !== null);
  }, [cts, plos, ploData]);

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="p-2 hover:bg-black/5 rounded-full transition-colors"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-3xl font-bold tracking-tight">Curriculum Map</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Student ID Prefix (e.g. 122)"
              value={studentIdPrefix}
              onChange={(e) => setStudentIdPrefix(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white border border-black/10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-black/5 w-64"
            />
          </div>
        </div>
      </div>

      {plos.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-black/5 text-center shadow-sm">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <TableIcon className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 mb-2">No PLOs Detected</h3>
          <p className="text-slate-500 max-w-md mx-auto">
            We couldn't find any PLO definitions in your Excel file. 
            Please ensure your file includes "Specific PLO" and "Specific CT" columns in the LEGEND section.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-6 rounded-2xl border border-black/5 shadow-sm overflow-x-auto"
        >
          <div className="flex items-center gap-2 mb-6">
            <TableIcon className="w-5 h-5 text-gray-400" />
            <h2 className="text-lg font-semibold">Mapping Table</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/5">
                <th className="text-left py-3 px-4 font-medium text-gray-500">Course ID</th>
                <th className="text-left py-3 px-4 font-medium text-gray-500">Assignment ID</th>
                {plos.map(plo => (
                  <th key={plo.id} className="text-center py-3 px-2 font-medium text-gray-500 min-w-[60px]">
                    <div className="text-[10px] text-gray-400 mb-1">
                      <input
                        type="text"
                        value={cts.find(c => c.id === plo.ctId)?.label || cts.find(c => c.id === plo.ctId)?.name || plo.ctId}
                        onChange={(e) => handleCtLabelChange(plo.ctId, e.target.value)}
                        className="w-full bg-transparent text-center focus:outline-none border-b border-transparent hover:border-gray-200 transition-colors"
                        placeholder="CT Label"
                      />
                    </div>
                    <input
                      type="text"
                      value={plo.label || plo.name}
                      onChange={(e) => handlePloLabelChange(plo.id, e.target.value)}
                      className="w-full bg-transparent text-center focus:outline-none border-b border-transparent hover:border-gray-200 transition-colors font-semibold"
                      placeholder="PLO Label"
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {mappings.map((m, idx) => (
                <tr key={`${m.courseId}-${m.assignmentId}`} className="border-b border-black/5 hover:bg-black/[0.02] transition-colors">
                  <td className="py-3 px-4 font-mono text-xs">{m.courseId}</td>
                  <td className="py-3 px-4 font-mono text-xs">{m.assignmentId}</td>
                  {plos.map(plo => {
                    const isMapped = m.ploMappings[plo.id] === '*';
                    return (
                      <td key={plo.id} className="py-3 px-2 text-center">
                        <button
                          onClick={() => handleMappingChange(m.assignmentId, m.courseId, plo.id, isMapped ? '' : '*')}
                          className={`w-8 h-8 rounded-lg border transition-all duration-200 flex items-center justify-center text-lg font-bold ${
                            isMapped 
                              ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm' 
                              : 'bg-white border-black/10 text-transparent hover:border-indigo-300 hover:text-indigo-300'
                          }`}
                        >
                          *
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>

        <div className="space-y-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white p-6 rounded-2xl border border-black/5 shadow-sm h-[400px]"
          >
            <div className="flex items-center gap-2 mb-6">
              <LayoutGrid className="w-5 h-5 text-gray-400" />
              <h2 className="text-lg font-semibold">Spider Graph 1: PLOs</h2>
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={ploData}>
                <PolarGrid gridType="circle" stroke="#e5e7eb" />
                <PolarAngleAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 12 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#9ca3af', fontSize: 10 }} />
                <Radar
                  name="Pass Rate (%)"
                  dataKey="value"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.5}
                  dot={{ r: 4, fill: '#10b981' }}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white p-6 rounded-2xl border border-black/5 shadow-sm h-[400px]"
          >
            <div className="flex items-center gap-2 mb-6">
              <LayoutGrid className="w-5 h-5 text-gray-400" />
              <h2 className="text-lg font-semibold">Spider Graph 2: Competency Themes</h2>
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={ctData}>
                <PolarGrid gridType="circle" stroke="#e5e7eb" />
                <PolarAngleAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 12 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#9ca3af', fontSize: 10 }} />
                <Radar
                  name="Average Pass Rate (%)"
                  dataKey="value"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.5}
                  dot={{ r: 4, fill: '#6366f1' }}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </motion.div>
        </div>
      </div>
      )}
    </div>
  );
};
