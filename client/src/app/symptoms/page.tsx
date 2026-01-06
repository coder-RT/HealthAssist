'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BellIcon, ChartBarIcon, ClockIcon, PlusIcon, PencilIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

// Types
interface SymptomType {
  id: string;
  name: string;
  displayName: string;
  category: string;
  unit: string | null;
  minValue: number | null;
  maxValue: number | null;
  isBuiltIn: boolean;
}

interface SymptomLog {
  id: string;
  value: number;
  value2: number | null;
  note: string | null;
  recordedAt: string;
  symptomType: SymptomType;
}

interface ChartDataPoint {
  date: string;
  value: number;
  value2?: number | null;
}

// Demo user ID (in real app, would come from auth)
const DEMO_USER_ID = 'demo-user-001';

export default function SymptomsPage() {
  const [symptomTypes, setSymptomTypes] = useState<SymptomType[]>([]);
  const [logs, setLogs] = useState<SymptomLog[]>([]);
  const [selectedType, setSelectedType] = useState<SymptomType | null>(null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [activeTab, setActiveTab] = useState<'log' | 'history' | 'charts'>('log');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Form state
  const [logValue, setLogValue] = useState('');
  const [logValue2, setLogValue2] = useState('');
  const [logNote, setLogNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  
  // Edit/Delete state
  const [editingLog, setEditingLog] = useState<SymptomLog | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editValue2, setEditValue2] = useState('');
  const [editNote, setEditNote] = useState('');
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  // Fetch symptom types on mount
  useEffect(() => {
    fetchSymptomTypes();
    fetchLogs();
  }, []);

  const fetchSymptomTypes = async () => {
    try {
      const res = await fetch(`http://localhost:4002/api/symptoms/types?userId=${DEMO_USER_ID}`);
      const data = await res.json();
      if (data.success) {
        setSymptomTypes(data.data.types);
      }
    } catch (err) {
      console.error('Failed to fetch symptom types:', err);
      setError('Failed to load symptom types');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch(`http://localhost:4002/api/symptoms/logs?userId=${DEMO_USER_ID}&limit=50`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.data.logs);
      }
    } catch (err) {
      console.error('Failed to fetch logs:', err);
    }
  };

  const fetchChartData = async (symptomTypeId: string) => {
    try {
      const res = await fetch(
        `http://localhost:4002/api/symptoms/logs/${symptomTypeId}/chart?userId=${DEMO_USER_ID}&days=30`
      );
      const data = await res.json();
      if (data.success) {
        setChartData(data.data.chartData);
      }
    } catch (err) {
      console.error('Failed to fetch chart data:', err);
    }
  };

  const handleSelectType = (type: SymptomType) => {
    setSelectedType(type);
    setLogValue('');
    setLogValue2('');
    setLogNote('');
    setSuccessMessage(null);
    
    if (activeTab === 'charts') {
      fetchChartData(type.id);
    }
  };

  const handleLogSymptom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedType || !logValue) return;

    setIsSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await fetch('http://localhost:4002/api/symptoms/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: DEMO_USER_ID,
          symptomTypeId: selectedType.id,
          value: parseFloat(logValue),
          value2: logValue2 ? parseFloat(logValue2) : null,
          note: logNote || null,
        }),
      });

      const data = await res.json();

      if (data.success) {
        // Format the success message based on symptom type
        let valueDisplay = logValue;
        if (selectedType.name === 'blood_pressure' && logValue2) {
          valueDisplay = `${logValue}/${logValue2}`;
        }
        setSuccessMessage(`Logged ${selectedType.displayName}: ${valueDisplay}${selectedType.unit ? ` ${selectedType.unit}` : '/10'}`);
        setLogValue('');
        setLogValue2('');
        setLogNote('');
        fetchLogs(); // Refresh logs
        
        // Show insight if available
        if (data.data.insight) {
          setTimeout(() => {
            setSuccessMessage(`${data.data.insight.message}`);
          }, 2000);
        }
      } else {
        setError(data.error || 'Failed to log symptom');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    try {
      const res = await fetch(`http://localhost:4002/api/symptoms/logs/${logId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: DEMO_USER_ID }),
      });
      
      const data = await res.json();
      if (data.success) {
        setLogs(logs.filter(l => l.id !== logId));
        setSuccessMessage('Log entry deleted');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(data.error || 'Failed to delete');
      }
    } catch (err) {
      setError('Failed to delete log');
    } finally {
      setDeletingLogId(null);
    }
  };

  const startEditing = (log: SymptomLog) => {
    setEditingLog(log);
    setEditValue(log.value.toString());
    setEditValue2(log.value2?.toString() || '');
    setEditNote(log.note || '');
  };

  const cancelEditing = () => {
    setEditingLog(null);
    setEditValue('');
    setEditValue2('');
    setEditNote('');
  };

  const handleUpdateLog = async () => {
    if (!editingLog) return;
    
    setIsSubmitting(true);
    try {
      // Delete old and create new (simpler than implementing PATCH)
      await fetch(`http://localhost:4002/api/symptoms/logs/${editingLog.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: DEMO_USER_ID }),
      });
      
      const res = await fetch('http://localhost:4002/api/symptoms/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: DEMO_USER_ID,
          symptomTypeId: editingLog.symptomType.id,
          value: parseFloat(editValue),
          value2: editValue2 ? parseFloat(editValue2) : null,
          note: editNote || null,
          recordedAt: editingLog.recordedAt,
        }),
      });
      
      const data = await res.json();
      if (data.success) {
        setSuccessMessage('Log entry updated');
        fetchLogs();
        cancelEditing();
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(data.error || 'Failed to update');
      }
    } catch (err) {
      setError('Failed to update log');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    });
  };

  const formatValue = (log: SymptomLog) => {
    if (log.symptomType.name === 'blood_pressure' && log.value2) {
      return `${log.value}/${log.value2} ${log.symptomType.unit || ''}`;
    }
    return `${log.value}${log.symptomType.unit ? ` ${log.symptomType.unit}` : '/10'}`;
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      VITAL: 'bg-blue-100 text-blue-700 border-blue-200',
      PAIN: 'bg-red-100 text-red-700 border-red-200',
      RESPIRATORY: 'bg-teal-100 text-teal-700 border-teal-200',
      DIGESTIVE: 'bg-amber-100 text-amber-700 border-amber-200',
      GENERAL: 'bg-slate-100 text-slate-700 border-slate-200',
      CUSTOM: 'bg-purple-100 text-purple-700 border-purple-200',
    };
    return colors[category] || colors.GENERAL;
  };

  const groupedTypes = symptomTypes.reduce((acc, type) => {
    if (!acc[type.category]) acc[type.category] = [];
    acc[type.category].push(type);
    return acc;
  }, {} as Record<string, SymptomType[]>);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="bg-white/70 backdrop-blur-xl border-b border-slate-100 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="relative w-10 h-10">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/25"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-white font-bold text-lg">H</span>
                </div>
              </div>
              <span className="font-semibold text-lg text-slate-800">HealthAssist</span>
            </Link>
            
            <nav className="flex items-center gap-2">
              <Link href="/" className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-full hover:bg-slate-100 transition">
                Home
              </Link>
              <span className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full">
                Symptoms
              </span>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-800 mb-2">Symptom Tracker</h1>
          <p className="text-slate-600">Log your symptoms and track your health over time.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('log')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'log'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <PlusIcon className="w-5 h-5" />
            Log Symptom
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'history'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <ClockIcon className="w-5 h-5" />
            History
          </button>
          <button
            onClick={() => {
              setActiveTab('charts');
              if (selectedType) fetchChartData(selectedType.id);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'charts'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <ChartBarIcon className="w-5 h-5" />
            Charts
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Symptom Types Sidebar */}
          <div className="md:col-span-1">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <h2 className="font-semibold text-slate-800 mb-4">Select Symptom</h2>
              
              {isLoading ? (
                <div className="text-center py-8 text-slate-500">Loading...</div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(groupedTypes).map(([category, types]) => (
                    <div key={category}>
                      <h3 className={`text-xs font-semibold uppercase tracking-wider mb-2 px-2 py-1 rounded ${getCategoryColor(category)}`}>
                        {category}
                      </h3>
                      <div className="space-y-1">
                        {types.map((type) => (
                          <button
                            key={type.id}
                            onClick={() => handleSelectType(type)}
                            className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${
                              selectedType?.id === type.id
                                ? 'bg-blue-50 text-blue-700 font-medium'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {type.displayName}
                            {type.unit && (
                              <span className="text-slate-400 ml-1">({type.unit})</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Main Content Area */}
          <div className="md:col-span-2">
            {/* Log Symptom Tab */}
            {activeTab === 'log' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                {!selectedType ? (
                  <div className="text-center py-12 text-slate-500">
                    <ChartBarIcon className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                    <p>Select a symptom from the list to log</p>
                  </div>
                ) : (
                  <form onSubmit={handleLogSymptom}>
                    <h2 className="text-xl font-semibold text-slate-800 mb-6">
                      Log {selectedType.displayName}
                    </h2>

                    {/* Value Input */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        {selectedType.name === 'blood_pressure' ? 'Systolic (top number)' : 'Value'}
                        {selectedType.unit && ` (${selectedType.unit})`}
                        {!selectedType.unit && ' (1-10 severity)'}
                      </label>
                      <input
                        type="number"
                        value={logValue}
                        onChange={(e) => setLogValue(e.target.value)}
                        step="0.1"
                        min={selectedType.minValue || undefined}
                        max={selectedType.maxValue || undefined}
                        placeholder={selectedType.unit ? `e.g., 98.6` : `e.g., 5`}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                        required
                      />
                    </div>

                    {/* Second value for BP */}
                    {selectedType.name === 'blood_pressure' && (
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Diastolic (bottom number)
                        </label>
                        <input
                          type="number"
                          value={logValue2}
                          onChange={(e) => setLogValue2(e.target.value)}
                          placeholder="e.g., 80"
                          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                        />
                      </div>
                    )}

                    {/* Note */}
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Note (optional)
                      </label>
                      <input
                        type="text"
                        value={logNote}
                        onChange={(e) => setLogNote(e.target.value)}
                        placeholder="Any additional notes..."
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                      />
                    </div>

                    {/* Error/Success Messages */}
                    {error && (
                      <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                        {error}
                      </div>
                    )}
                    {successMessage && (
                      <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm">
                        {successMessage}
                      </div>
                    )}

                    {/* Submit Button */}
                    <button
                      type="submit"
                      disabled={isSubmitting || !logValue}
                      className="w-full py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-medium rounded-xl hover:from-blue-600 hover:to-indigo-700 transition disabled:opacity-50"
                    >
                      {isSubmitting ? 'Logging...' : 'Log Symptom'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* History Tab */}
            {activeTab === 'history' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-xl font-semibold text-slate-800 mb-6">Recent Logs</h2>
                
                {/* Success/Error Messages */}
                {successMessage && activeTab === 'history' && (
                  <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm">
                    {successMessage}
                  </div>
                )}
                {error && activeTab === 'history' && (
                  <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                    {error}
                  </div>
                )}

                {logs.length === 0 ? (
                  <div className="text-center py-12 text-slate-500">
                    <ClockIcon className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                    <p>No symptom logs yet. Start tracking!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {logs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between p-4 bg-slate-50 rounded-xl group"
                      >
                        <div className="flex-1">
                          <p className="font-medium text-slate-800">
                            {log.symptomType.displayName}
                          </p>
                          <p className="text-sm text-slate-500">
                            {formatDate(log.recordedAt)}
                          </p>
                          {log.note && (
                            <p className="text-sm text-slate-400 mt-1">{log.note}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <p className="text-lg font-semibold text-blue-600">
                            {formatValue(log)}
                          </p>
                          
                          {/* Edit/Delete Buttons */}
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => startEditing(log)}
                              className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                              title="Edit"
                            >
                              <PencilIcon className="w-4 h-4" />
                            </button>
                            
                            {deletingLogId === log.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleDeleteLog(log.id)}
                                  className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600 transition"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => setDeletingLogId(null)}
                                  className="px-2 py-1 text-xs bg-slate-200 text-slate-600 rounded hover:bg-slate-300 transition"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setDeletingLogId(log.id)}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                title="Delete"
                              >
                                <TrashIcon className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Edit Modal */}
                {editingLog && (
                  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-slate-800">
                          Edit {editingLog.symptomType.displayName}
                        </h3>
                        <button
                          onClick={cancelEditing}
                          className="p-2 text-slate-400 hover:text-slate-600 rounded-lg"
                        >
                          <XMarkIcon className="w-5 h-5" />
                        </button>
                      </div>
                      
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">
                            {editingLog.symptomType.name === 'blood_pressure' ? 'Systolic' : 'Value'}
                            {editingLog.symptomType.unit && ` (${editingLog.symptomType.unit})`}
                          </label>
                          <input
                            type="number"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            step="0.1"
                            className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                          />
                        </div>
                        
                        {editingLog.symptomType.name === 'blood_pressure' && (
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Diastolic
                            </label>
                            <input
                              type="number"
                              value={editValue2}
                              onChange={(e) => setEditValue2(e.target.value)}
                              className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                            />
                          </div>
                        )}
                        
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">
                            Note (optional)
                          </label>
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                          />
                        </div>
                        
                        <div className="flex gap-3 pt-2">
                          <button
                            onClick={cancelEditing}
                            className="flex-1 py-2 border border-slate-200 text-slate-600 font-medium rounded-xl hover:bg-slate-50 transition"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleUpdateLog}
                            disabled={isSubmitting || !editValue}
                            className="flex-1 py-2 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition disabled:opacity-50"
                          >
                            {isSubmitting ? 'Saving...' : 'Save Changes'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Charts Tab */}
            {activeTab === 'charts' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="text-xl font-semibold text-slate-800 mb-6">
                  {selectedType ? `${selectedType.displayName} Trend` : 'Select a Symptom'}
                </h2>
                
                {!selectedType ? (
                  <div className="text-center py-12 text-slate-500">
                    <ChartBarIcon className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                    <p>Select a symptom to view charts</p>
                  </div>
                ) : chartData.length === 0 ? (
                  <div className="text-center py-12 text-slate-500">
                    <ChartBarIcon className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                    <p>No data for the last 30 days</p>
                  </div>
                ) : (
                  <div>
                    {/* Recharts Line Chart */}
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={chartData.map((d) => ({
                            ...d,
                            date: new Date(d.date).toLocaleDateString('en-IN', {
                              month: 'short',
                              day: 'numeric',
                            }),
                            time: new Date(d.date).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            }),
                          }))}
                          margin={{ top: 20, right: 30, left: 0, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 12, fill: '#64748b' }}
                            tickLine={false}
                            axisLine={{ stroke: '#e2e8f0' }}
                          />
                          <YAxis
                            tick={{ fontSize: 12, fill: '#64748b' }}
                            tickLine={false}
                            axisLine={{ stroke: '#e2e8f0' }}
                            domain={selectedType?.minValue && selectedType?.maxValue 
                              ? [selectedType.minValue, selectedType.maxValue]
                              : ['auto', 'auto']
                            }
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#fff',
                              border: '1px solid #e2e8f0',
                              borderRadius: '8px',
                              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                            }}
                            labelFormatter={(label, payload) => {
                              if (payload && payload[0]) {
                                return `${label} at ${payload[0].payload.time}`;
                              }
                              return label;
                            }}
                            formatter={(value: number) => [
                              `${value}${selectedType?.unit ? ` ${selectedType.unit}` : ''}`,
                              selectedType?.displayName || 'Value',
                            ]}
                          />
                          {/* Reference line for fever threshold */}
                          {selectedType?.name === 'temperature' && (
                            <ReferenceLine
                              y={100.4}
                              stroke="#ef4444"
                              strokeDasharray="5 5"
                              label={{ value: 'Fever', fill: '#ef4444', fontSize: 12 }}
                            />
                          )}
                          {/* Reference line for low oxygen */}
                          {selectedType?.name === 'oxygen_level' && (
                            <ReferenceLine
                              y={95}
                              stroke="#f59e0b"
                              strokeDasharray="5 5"
                              label={{ value: 'Low', fill: '#f59e0b', fontSize: 12 }}
                            />
                          )}
                          <Line
                            type="monotone"
                            dataKey="value"
                            stroke="#3b82f6"
                            strokeWidth={2}
                            dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                            activeDot={{ r: 6, fill: '#2563eb' }}
                          />
                          {/* Second line for BP diastolic */}
                          {selectedType?.name === 'blood_pressure' && (
                            <Line
                              type="monotone"
                              dataKey="value2"
                              stroke="#8b5cf6"
                              strokeWidth={2}
                              dot={{ fill: '#8b5cf6', strokeWidth: 2, r: 4 }}
                              activeDot={{ r: 6, fill: '#7c3aed' }}
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                    
                    {/* Legend for BP */}
                    {selectedType?.name === 'blood_pressure' && (
                      <div className="flex justify-center gap-6 mt-4">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                          <span className="text-sm text-slate-600">Systolic</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                          <span className="text-sm text-slate-600">Diastolic</span>
                        </div>
                      </div>
                    )}
                    
                    {/* Data summary */}
                    <div className="mt-6 grid grid-cols-3 gap-4">
                      <div className="bg-blue-50 rounded-xl p-4 text-center">
                        <p className="text-sm text-blue-600 font-medium">Latest</p>
                        <p className="text-2xl font-bold text-blue-700">
                          {chartData[chartData.length - 1]?.value.toFixed(1) || '-'}
                          {selectedType?.unit && <span className="text-sm ml-1">{selectedType.unit}</span>}
                        </p>
                      </div>
                      <div className="bg-emerald-50 rounded-xl p-4 text-center">
                        <p className="text-sm text-emerald-600 font-medium">Average</p>
                        <p className="text-2xl font-bold text-emerald-700">
                          {(chartData.reduce((a, b) => a + b.value, 0) / chartData.length).toFixed(1)}
                          {selectedType?.unit && <span className="text-sm ml-1">{selectedType.unit}</span>}
                        </p>
                      </div>
                      <div className="bg-amber-50 rounded-xl p-4 text-center">
                        <p className="text-sm text-amber-600 font-medium">Entries</p>
                        <p className="text-2xl font-bold text-amber-700">{chartData.length}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* WhatsApp Tip */}
        <div className="mt-8 bg-emerald-50 border border-emerald-200 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0">
              <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
            </div>
            <div>
              <h3 className="font-semibold text-emerald-800 mb-1">Log via WhatsApp</h3>
              <p className="text-emerald-700 text-sm mb-3">
                You can also log symptoms directly through WhatsApp! Just send messages like:
              </p>
              <div className="flex flex-wrap gap-2">
                <code className="px-2 py-1 bg-emerald-100 rounded text-emerald-800 text-xs">log fever 101.5</code>
                <code className="px-2 py-1 bg-emerald-100 rounded text-emerald-800 text-xs">BP 120/80</code>
                <code className="px-2 py-1 bg-emerald-100 rounded text-emerald-800 text-xs">headache 7/10</code>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
