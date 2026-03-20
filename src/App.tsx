import React, { useState, useMemo } from 'react';
import { 
  Users, 
  GraduationCap, 
  BarChart3, 
  PieChart as PieChartIcon, 
  Filter, 
  RefreshCw, 
  FileSpreadsheet,
  ChevronDown,
  LayoutDashboard,
  Search,
  CheckCircle,
  XCircle,
  TrendingUp,
  Map as MapIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FileUpload } from './components/FileUpload';
import { ThresholdSetup } from './components/ThresholdSetup';
import { StatsCard } from './components/StatsCard';
import { GradeCharts } from './components/GradeCharts';
import { GradeTable } from './components/GradeTable';
import { CurriculumMap } from './components/CurriculumMap';
import { GradeRecord, CurriculumMapping, PLO, CT } from './types';
import { calculateSummary } from './utils/gradeParser';

const INITIAL_PLOS: PLO[] = [
  { id: 'PLO1', name: 'PLO1', ctId: 'CT1' },
  { id: 'PLO2', name: 'PLO2', ctId: 'CT1' },
  { id: 'PLO3', name: 'PLO3', ctId: 'CT2' },
  { id: 'PLO4', name: 'PLO4', ctId: 'CT1' },
  { id: 'PLO5', name: 'PLO5', ctId: 'CT3' },
];

const INITIAL_CTS: CT[] = [
  { id: 'CT1', name: 'CT1' },
  { id: 'CT2', name: 'CT2' },
  { id: 'CT3', name: 'CT3' },
];

export default function App() {
  const [data, setData] = useState<GradeRecord[]>([]);
  const [view, setView] = useState<'dashboard' | 'curriculum-map'>('dashboard');
  const [plos, setPlos] = useState<PLO[]>(INITIAL_PLOS);
  const [cts, setCts] = useState<CT[]>(INITIAL_CTS);
  const [mappings, setMappings] = useState<CurriculumMapping[]>([]);
  const [isThresholdsConfirmed, setIsThresholdsConfirmed] = useState(false);
  const [filters, setFilters] = useState({
    course: 'all',
    section: 'all',
    assignment: 'all',
    status: 'all' as 'all' | 'passed' | 'failed',
    search: ''
  });

  const assignmentThresholds = useMemo(() => {
    const mapping: Record<string, number> = {};
    if (mappings.length > 0) {
      mappings.forEach(m => {
        mapping[m.assignmentId] = m.passingGrade;
      });
    } else {
      data.forEach(r => {
        if (!mapping[r.assignmentId]) {
          mapping[r.assignmentId] = r.passingScore || 75;
        }
      });
    }
    return mapping;
  }, [data, mappings]);

  const summary = useMemo(() => calculateSummary(data, assignmentThresholds), [data, assignmentThresholds]);

  const uniqueValues = useMemo(() => {
    const courses = ['all', ...Array.from(new Set(data.map(r => r.courseId)))];
    
    const sectionsForCourse = filters.course === 'all' 
      ? data 
      : data.filter(r => r.courseId === filters.course);
    const sections = ['all', ...Array.from(new Set(sectionsForCourse.map(r => r.sectionId)))];

    const assignmentsForSection = (filters.course === 'all' && filters.section === 'all')
      ? data
      : data.filter(r => 
          (filters.course === 'all' || r.courseId === filters.course) && 
          (filters.section === 'all' || r.sectionId === filters.section)
        );
    const assignments = ['all', ...Array.from(new Set(assignmentsForSection.map(r => r.assignmentId)))];

    return { courses, sections, assignments };
  }, [data, filters.course, filters.section]);

  // Handle cascading filter resets
  React.useEffect(() => {
    if (filters.course !== 'all') {
      const validSections = new Set(data.filter(r => r.courseId === filters.course).map(r => r.sectionId));
      if (filters.section !== 'all' && !validSections.has(filters.section)) {
        setFilters(prev => ({ ...prev, section: 'all', assignment: 'all' }));
      }
    }
  }, [filters.course, data]);

  React.useEffect(() => {
    if (filters.section !== 'all') {
      const validAssignments = new Set(
        data.filter(r => 
          (filters.course === 'all' || r.courseId === filters.course) && 
          r.sectionId === filters.section
        ).map(r => r.assignmentId)
      );
      if (filters.assignment !== 'all' && !validAssignments.has(filters.assignment)) {
        setFilters(prev => ({ ...prev, assignment: 'all' }));
      }
    }
  }, [filters.section, filters.course, data]);

  const allAssignmentIds = useMemo(() => {
    return Array.from(new Set(data.map(r => r.assignmentId)));
  }, [data]);

  // Initialize or update mappings when data is loaded
  React.useEffect(() => {
    if (data.length > 0) {
      const uniqueAssignments = Array.from(new Set(data.map(r => `${r.courseId}|${r.assignmentId}`))) as string[];
      
      setMappings(prev => {
        const newMappings = [...prev];
        let changed = false;

        uniqueAssignments.forEach(key => {
          const [courseId, assignmentId] = key.split('|');
          const exists = newMappings.find(m => m.courseId === courseId && m.assignmentId === assignmentId);
          
          if (!exists) {
            const firstRecord = data.find(r => r.courseId === courseId && r.assignmentId === assignmentId);
            newMappings.push({
              courseId,
              assignmentId,
              ploMappings: {},
              passingGrade: firstRecord?.passingScore || 75
            });
            changed = true;
          }
        });

        return changed ? newMappings : prev;
      });
    }
  }, [data]);

  const filteredData = useMemo(() => {
    return data.filter(record => {
      const matchesCourse = filters.course === 'all' || record.courseId === filters.course;
      const matchesSection = filters.section === 'all' || record.sectionId === filters.section;
      const matchesAssignment = filters.assignment === 'all' || record.assignmentId === filters.assignment;
      const matchesSearch = record.studentId.toLowerCase().includes(filters.search.toLowerCase()) ||
                           record.courseId.toLowerCase().includes(filters.search.toLowerCase());
      
      const threshold = assignmentThresholds[record.assignmentId] || record.passingScore || 75;
      const passed = record.score >= threshold;
      const matchesStatus = filters.status === 'all' || 
                           (filters.status === 'passed' ? passed : !passed);

      return matchesCourse && matchesSection && matchesAssignment && matchesSearch && matchesStatus;
    });
  }, [data, filters, assignmentThresholds]);

  const filteredSummary = useMemo(() => calculateSummary(filteredData, assignmentThresholds), [filteredData, assignmentThresholds]);

  const handleReset = () => {
    setData([]);
    setMappings([]);
    setIsThresholdsConfirmed(false);
    setFilters({ course: 'all', section: 'all', assignment: 'all', status: 'all', search: '' });
  };

  const handleUpdateMapping = (assignmentId: string, courseId: string, passingGrade: number) => {
    setMappings(prev => prev.map(m => 
      (m.assignmentId === assignmentId && m.courseId === courseId) 
        ? { ...m, passingGrade } 
        : m
    ));
  };

  if (data.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center justify-center p-3 bg-indigo-600 rounded-2xl mb-6 shadow-xl shadow-indigo-200">
            <GraduationCap className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-slate-900 mb-4 tracking-tight">Grade Tracker</h1>
          <p className="text-lg text-slate-600 max-w-md mx-auto">
            Upload your student grade data to generate professional analytics and performance reports instantly.
          </p>
        </motion.div>
        
        <FileUpload onDataLoaded={(newData) => {
          setData(newData);
          setMappings([]);
          setIsThresholdsConfirmed(false);
        }} />
        
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl w-full">
          <div className="flex flex-col items-center text-center p-4">
            <div className="w-12 h-12 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center mb-4">
              <FileSpreadsheet className="w-6 h-6 text-indigo-500" />
            </div>
            <h4 className="font-semibold text-slate-900 mb-2">Excel Support</h4>
            <p className="text-sm text-slate-500">Seamlessly parse .xlsx and .xls files from any source.</p>
          </div>
          <div className="flex flex-col items-center text-center p-4">
            <div className="w-12 h-12 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center mb-4">
              <BarChart3 className="w-6 h-6 text-indigo-500" />
            </div>
            <h4 className="font-semibold text-slate-900 mb-2">Visual Analytics</h4>
            <p className="text-sm text-slate-500">Interactive charts for pass rates, trends, and distributions.</p>
          </div>
          <div className="flex flex-col items-center text-center p-4">
            <div className="w-12 h-12 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center mb-4">
              <RefreshCw className="w-6 h-6 text-indigo-500" />
            </div>
            <h4 className="font-semibold text-slate-900 mb-2">Instant Refresh</h4>
            <p className="text-sm text-slate-500">Upload new data anytime to update your dashboard instantly.</p>
          </div>
        </div>
      </div>
    );
  }

  if (data.length > 0 && !isThresholdsConfirmed) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <ThresholdSetup 
          mappings={mappings}
          onUpdateMapping={handleUpdateMapping}
          onConfirm={() => setIsThresholdsConfirmed(true)}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar/Header Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-600 rounded-lg">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-slate-900 tracking-tight">Grade Tracker</span>
            </div>
            
            <div className="flex items-center gap-4">
              {data.length > 0 && (
                <button
                  onClick={() => setView(view === 'dashboard' ? 'curriculum-map' : 'dashboard')}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-200"
                >
                  {view === 'dashboard' ? (
                    <>
                      <MapIcon className="w-4 h-4" />
                      <span>Curriculum Map</span>
                    </>
                  ) : (
                    <>
                      <LayoutDashboard className="w-4 h-4" />
                      <span>Dashboard</span>
                    </>
                  )}
                </button>
              )}
              <div className="relative hidden md:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search student ID..."
                  className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all w-64"
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                />
              </div>
              <button 
                onClick={handleReset}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                New Upload
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          {view === 'dashboard' ? (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {/* Dashboard Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Academic Overview</h2>
                  <p className="text-slate-500 text-sm mt-1">Real-time performance metrics and student analytics.</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Filter: Course */}
                  <div className="relative group">
                    <select 
                      value={filters.course}
                      onChange={(e) => setFilters(prev => ({ ...prev, course: e.target.value }))}
                      className="appearance-none pl-4 pr-10 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer hover:border-slate-300 transition-all"
                    >
                      {uniqueValues.courses.map(c => (
                        <option key={c} value={c}>{c === 'all' ? 'All Courses' : c}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  </div>

                  {/* Filter: Section */}
                  <div className="relative group">
                    <select 
                      value={filters.section}
                      onChange={(e) => setFilters(prev => ({ ...prev, section: e.target.value }))}
                      className="appearance-none pl-4 pr-10 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer hover:border-slate-300 transition-all"
                    >
                      {uniqueValues.sections.map(s => (
                        <option key={s} value={s}>{s === 'all' ? 'All Sections' : s}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  </div>

                  {/* Filter: Assignment */}
                  <div className="relative group">
                    <select 
                      value={filters.assignment}
                      onChange={(e) => setFilters(prev => ({ ...prev, assignment: e.target.value }))}
                      className="appearance-none pl-4 pr-10 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer hover:border-slate-300 transition-all"
                    >
                      {uniqueValues.assignments.map(a => (
                        <option key={a} value={a}>{a === 'all' ? 'All Assignments' : a}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatsCard 
                  title="Unique Students" 
                  value={filteredSummary?.totalStudents || 0} 
                  icon={Users} 
                  color="indigo"
                />
                <StatsCard 
                  title="Pass Rate" 
                  value={`${Math.round(filteredSummary?.overallPassRate || 0)}%`} 
                  icon={CheckCircle} 
                  color="emerald"
                />
                <StatsCard 
                  title="Average Score" 
                  value={Math.round(filteredSummary?.averageScore || 0)} 
                  icon={TrendingUp} 
                  color="amber"
                />
                <StatsCard 
                  title="Total Entries" 
                  value={filteredData.length} 
                  icon={FileSpreadsheet} 
                  color="rose"
                />
              </div>

              {/* Charts Section */}
              <GradeCharts 
                records={filteredData} 
                allAssignmentIds={allAssignmentIds} 
                assignmentThresholds={assignmentThresholds}
              />

              {/* Table Section */}
              <GradeTable 
                records={filteredData} 
                statusFilter={filters.status}
                onStatusChange={(status) => setFilters(prev => ({ ...prev, status }))}
                assignmentThresholds={assignmentThresholds}
              />
            </motion.div>
          ) : (
            <motion.div
              key="curriculum-map"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              <CurriculumMap 
                records={data} 
                mappings={mappings}
                setMappings={setMappings}
                plos={plos}
                setPlos={setPlos}
                cts={cts}
                setCts={setCts}
                onBack={() => setView('dashboard')} 
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-slate-200 mt-12">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-indigo-600" />
            <span className="font-semibold text-slate-900">Grade Tracker</span>
          </div>
          <p className="text-sm text-slate-500">© {new Date().getFullYear()} GradeTracker. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
