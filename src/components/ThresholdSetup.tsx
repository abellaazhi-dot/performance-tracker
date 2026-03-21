import React from 'react';
import { CheckCircle, AlertCircle, FileSpreadsheet } from 'lucide-react';
import { motion } from 'motion/react';
import { CurriculumMapping } from '../types';

interface ThresholdSetupProps {
  mappings: CurriculumMapping[];
  onUpdateMapping: (assignmentId: string, courseId: string, passingGrade: number) => void;
  onConfirm: () => void;
}

export const ThresholdSetup: React.FC<ThresholdSetupProps> = ({ 
  mappings, 
  onUpdateMapping, 
  onConfirm 
}) => {
  return (
    <div className="max-w-2xl mx-auto w-full">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden"
      >
        <div className="p-8 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-200">
              <FileSpreadsheet className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Configure Thresholds</h2>
              <p className="text-slate-500 text-sm">Set the passing grade for each assignment found in your file.</p>
            </div>
          </div>
          
          <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-100 rounded-2xl text-amber-800 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <p>
              These thresholds will determine the pass/fail status for all students. 
              Passing grades are determined based on values inside the Excel file, but please verify them below.
            </p>
          </div>
        </div>

        <div className="p-8 max-h-[400px] overflow-y-auto">
          <div className="space-y-4">
            {mappings.map((mapping) => (
              <div 
                key={`${mapping.courseId}-${mapping.assignmentId}`}
                className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:border-indigo-200 transition-all group"
              >
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider mb-1">
                    {mapping.courseId}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {mapping.assignmentId}
                  </span>
                </div>
                
                <div className="flex items-center gap-3">
                  <label className="text-xs font-medium text-slate-500 uppercase">Passing Grade</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={mapping.passingGrade}
                      onChange={(e) => onUpdateMapping(mapping.assignmentId, mapping.courseId, parseInt(e.target.value) || 0)}
                      className="w-20 px-3 py-2 bg-white border border-slate-200 rounded-xl text-center font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                    <span className="absolute -right-6 top-1/2 -translate-y-1/2 text-slate-400 font-medium">%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-8 bg-slate-50/50 border-t border-slate-100">
          <button
            onClick={onConfirm}
            className="w-full flex items-center justify-center gap-2 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 active:scale-[0.98]"
          >
            <CheckCircle className="w-5 h-5" />
            Confirm & View Dashboard
          </button>
        </div>
      </motion.div>
    </div>
  );
};
