'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  DocumentChartBarIcon,
  CalendarDaysIcon,
  ClockIcon,
  LightBulbIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ComposedChart,
  Area,
} from 'recharts';

const DEMO_USER_ID = 'demo-user-001';

// Types
interface TimelineEvent {
  type: 'symptom' | 'food';
  id: string;
  time: string;
  data: any;
}

interface DailySummary {
  date: string;
  dayName: string;
  symptoms: {
    total: number;
    vitals: Record<string, { value: number; time: Date }[]>;
    bpReadings: { systolic: number; diastolic: number | null; time: Date }[];
  };
  food: {
    totalMeals: number;
    calories: number;
    healthyMeals: number;
    unhealthyMeals: number;
    categories: Record<string, number>;
  };
}

interface WeeklyReport {
  startDate: string;
  endDate: string;
  dailySummaries: DailySummary[];
  weeklyTotals: {
    symptoms: { total: number; vitalLogs: number };
    food: {
      totalMeals: number;
      totalCalories: number;
      healthyMeals: number;
      unhealthyMeals: number;
      avgMealsPerDay: string;
    };
  };
  insights: string[];
}

const MEAL_EMOJIS: Record<string, string> = {
  BREAKFAST: '🌅',
  LUNCH: '☀️',
  DINNER: '🌙',
  SNACK: '🍿',
  BEVERAGE: '🥤',
};

const CATEGORY_EMOJIS: Record<string, string> = {
  VITAL: '❤️',
  PAIN: '🤕',
  RESPIRATORY: '🫁',
  DIGESTIVE: '🤢',
  GENERAL: '😔',
};

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<'weekly' | 'timeline' | 'daily'>('weekly');
  const [weeklyReport, setWeeklyReport] = useState<WeeklyReport | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [dailyReport, setDailyReport] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchWeeklyReport();
    fetchTimeline();
  }, []);

  useEffect(() => {
    if (activeTab === 'daily') {
      fetchDailyReport(selectedDate);
    }
  }, [selectedDate, activeTab]);

  const fetchWeeklyReport = async () => {
    try {
      const res = await fetch(`http://localhost:4002/api/reports/weekly?userId=${DEMO_USER_ID}`);
      const data = await res.json();
      if (data.success) {
        setWeeklyReport(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch weekly report:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTimeline = async () => {
    try {
      const res = await fetch(`http://localhost:4002/api/reports/timeline?userId=${DEMO_USER_ID}&days=14`);
      const data = await res.json();
      if (data.success) {
        setTimeline(data.data.timeline);
      }
    } catch (err) {
      console.error('Failed to fetch timeline:', err);
    }
  };

  const fetchDailyReport = async (date: string) => {
    try {
      const res = await fetch(`http://localhost:4002/api/reports/daily?userId=${DEMO_USER_ID}&date=${date}`);
      const data = await res.json();
      if (data.success) {
        setDailyReport(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch daily report:', err);
    }
  };

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    });
  };

  const changeDate = (days: number) => {
    const date = new Date(selectedDate);
    date.setDate(date.getDate() + days);
    setSelectedDate(date.toISOString().split('T')[0]);
  };

  // Prepare chart data for weekly view
  const getChartData = () => {
    if (!weeklyReport) return [];
    return weeklyReport.dailySummaries.map(day => {
      const avgBp = day.symptoms.bpReadings.length > 0
        ? Math.round(day.symptoms.bpReadings.reduce((s, r) => s + r.systolic, 0) / day.symptoms.bpReadings.length)
        : null;
      return {
        day: day.dayName,
        date: day.date,
        meals: day.food.totalMeals,
        healthy: day.food.healthyMeals,
        unhealthy: day.food.unhealthyMeals,
        calories: day.food.calories,
        symptoms: day.symptoms.total,
        avgBpSystolic: avgBp,
      };
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50">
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
              <Link href="/symptoms" className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-full hover:bg-slate-100 transition">
                Symptoms
              </Link>
              <Link href="/lifestyle" className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-full hover:bg-slate-100 transition">
                Lifestyle
              </Link>
              <span className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full">
                Reports
              </span>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-800 mb-2">📊 Health Reports</h1>
          <p className="text-slate-600">Unified view of your symptoms and lifestyle to identify patterns and correlations.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('weekly')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'weekly'
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <DocumentChartBarIcon className="w-5 h-5" />
            Weekly Summary
          </button>
          <button
            onClick={() => setActiveTab('daily')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'daily'
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <CalendarDaysIcon className="w-5 h-5" />
            Daily View
          </button>
          <button
            onClick={() => setActiveTab('timeline')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'timeline'
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <ClockIcon className="w-5 h-5" />
            Timeline
          </button>
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-slate-500">Loading reports...</div>
        ) : (
          <>
            {/* Weekly Summary Tab */}
            {activeTab === 'weekly' && weeklyReport && (
              <div className="space-y-6">
                {/* Date Range */}
                <div className="text-center text-sm text-slate-500">
                  {formatDate(weeklyReport.startDate)} - {formatDate(weeklyReport.endDate)}
                </div>

                {/* Weekly Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <p className="text-sm text-slate-500 mb-1">Symptom Logs</p>
                    <p className="text-3xl font-bold text-indigo-600">{weeklyReport.weeklyTotals.symptoms.total}</p>
                    <p className="text-xs text-slate-400">{weeklyReport.weeklyTotals.symptoms.vitalLogs} vitals</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <p className="text-sm text-slate-500 mb-1">Meals Logged</p>
                    <p className="text-3xl font-bold text-emerald-600">{weeklyReport.weeklyTotals.food.totalMeals}</p>
                    <p className="text-xs text-slate-400">{weeklyReport.weeklyTotals.food.avgMealsPerDay}/day avg</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <p className="text-sm text-slate-500 mb-1">Healthy Meals</p>
                    <p className="text-3xl font-bold text-green-600">{weeklyReport.weeklyTotals.food.healthyMeals}</p>
                    <p className="text-xs text-slate-400">vs {weeklyReport.weeklyTotals.food.unhealthyMeals} unhealthy</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <p className="text-sm text-slate-500 mb-1">Total Calories</p>
                    <p className="text-3xl font-bold text-orange-600">{weeklyReport.weeklyTotals.food.totalCalories}</p>
                    <p className="text-xs text-slate-400">{Math.round(weeklyReport.weeklyTotals.food.totalCalories / 7)}/day avg</p>
                  </div>
                </div>

                {/* Insights */}
                {weeklyReport.insights.length > 0 && (
                  <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-6">
                    <h3 className="flex items-center gap-2 font-semibold text-amber-800 mb-4">
                      <LightBulbIcon className="w-5 h-5" />
                      Insights & Correlations
                    </h3>
                    <ul className="space-y-2">
                      {weeklyReport.insights.map((insight, i) => (
                        <li key={i} className="text-amber-700">{insight}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Combined Chart: Meals + BP */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <h3 className="text-lg font-semibold text-slate-800 mb-4">📈 Weekly Trends</h3>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={getChartData()}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#64748b' }} />
                        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#64748b' }} domain={[60, 180]} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#fff',
                            border: '1px solid #e2e8f0',
                            borderRadius: '12px',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                          }}
                        />
                        <Legend />
                        <Bar yAxisId="left" dataKey="healthy" fill="#22c55e" name="Healthy Meals" radius={[4, 4, 0, 0]} />
                        <Bar yAxisId="left" dataKey="unhealthy" fill="#f43f5e" name="Unhealthy Meals" radius={[4, 4, 0, 0]} />
                        <Line yAxisId="right" type="monotone" dataKey="avgBpSystolic" stroke="#6366f1" strokeWidth={3} dot={{ fill: '#6366f1', r: 4 }} name="Avg BP (Systolic)" connectNulls />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-xs text-slate-400 mt-2 text-center">
                    Compare your meal quality with blood pressure readings to identify patterns
                  </p>
                </div>

                {/* Daily Breakdown Table */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <h3 className="text-lg font-semibold text-slate-800 mb-4">📅 Daily Breakdown</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="text-left py-3 px-2 text-slate-600 font-medium">Day</th>
                          <th className="text-center py-3 px-2 text-slate-600 font-medium">Meals</th>
                          <th className="text-center py-3 px-2 text-slate-600 font-medium">Healthy</th>
                          <th className="text-center py-3 px-2 text-slate-600 font-medium">Unhealthy</th>
                          <th className="text-center py-3 px-2 text-slate-600 font-medium">Calories</th>
                          <th className="text-center py-3 px-2 text-slate-600 font-medium">Symptoms</th>
                          <th className="text-center py-3 px-2 text-slate-600 font-medium">Avg BP</th>
                        </tr>
                      </thead>
                      <tbody>
                        {weeklyReport.dailySummaries.map((day) => {
                          const avgBp = day.symptoms.bpReadings.length > 0
                            ? Math.round(day.symptoms.bpReadings.reduce((s, r) => s + r.systolic, 0) / day.symptoms.bpReadings.length)
                            : null;
                          return (
                            <tr key={day.date} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="py-3 px-2">
                                <span className="font-medium text-slate-800">{day.dayName}</span>
                                <span className="text-slate-400 ml-1 text-xs">{day.date.slice(5)}</span>
                              </td>
                              <td className="text-center py-3 px-2 text-slate-700">{day.food.totalMeals}</td>
                              <td className="text-center py-3 px-2">
                                <span className="text-green-600 font-medium">{day.food.healthyMeals}</span>
                              </td>
                              <td className="text-center py-3 px-2">
                                <span className="text-rose-600 font-medium">{day.food.unhealthyMeals}</span>
                              </td>
                              <td className="text-center py-3 px-2 text-slate-700">{day.food.calories || '-'}</td>
                              <td className="text-center py-3 px-2 text-slate-700">{day.symptoms.total}</td>
                              <td className="text-center py-3 px-2">
                                {avgBp ? (
                                  <span className={`font-medium ${avgBp > 130 ? 'text-rose-600' : avgBp < 90 ? 'text-amber-600' : 'text-green-600'}`}>
                                    {avgBp}
                                  </span>
                                ) : (
                                  <span className="text-slate-300">-</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Daily View Tab */}
            {activeTab === 'daily' && (
              <div className="space-y-6">
                {/* Date Picker */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-center gap-4">
                  <button
                    onClick={() => changeDate(-1)}
                    className="p-2 hover:bg-slate-100 rounded-lg transition"
                  >
                    <ArrowLeftIcon className="w-5 h-5 text-slate-600" />
                  </button>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-4 py-2 border border-slate-200 rounded-lg text-slate-800 font-medium"
                  />
                  <button
                    onClick={() => changeDate(1)}
                    className="p-2 hover:bg-slate-100 rounded-lg transition"
                    disabled={selectedDate >= new Date().toISOString().split('T')[0]}
                  >
                    <ArrowRightIcon className="w-5 h-5 text-slate-600" />
                  </button>
                </div>

                {dailyReport && (
                  <>
                    {/* Daily Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
                        <p className="text-2xl font-bold text-indigo-600">{dailyReport.symptomSummary.totalLogs}</p>
                        <p className="text-sm text-slate-500">Symptom Logs</p>
                      </div>
                      <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
                        <p className="text-2xl font-bold text-emerald-600">{dailyReport.foodSummary.totalMeals}</p>
                        <p className="text-sm text-slate-500">Meals</p>
                      </div>
                      <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
                        <p className="text-2xl font-bold text-green-600">{dailyReport.foodSummary.healthyMeals}</p>
                        <p className="text-sm text-slate-500">Healthy ✅</p>
                      </div>
                      <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
                        <p className="text-2xl font-bold text-orange-600">{dailyReport.foodSummary.totalCalories || 0}</p>
                        <p className="text-sm text-slate-500">Calories</p>
                      </div>
                    </div>

                    {/* Vitals Summary */}
                    {dailyReport.symptomSummary.vitals.length > 0 && (
                      <div className="bg-white rounded-2xl border border-slate-200 p-6">
                        <h3 className="text-lg font-semibold text-slate-800 mb-4">❤️ Vitals</h3>
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {dailyReport.symptomSummary.vitals.map((vital: any, i: number) => (
                            <div key={i} className="bg-slate-50 rounded-xl p-4">
                              <p className="text-sm text-slate-500">{vital.name}</p>
                              <p className="text-2xl font-bold text-slate-800">
                                {vital.value}{vital.value2 ? `/${vital.value2}` : ''} 
                                <span className="text-sm font-normal text-slate-400 ml-1">{vital.unit}</span>
                              </p>
                              <p className="text-xs text-slate-400">{formatTime(vital.time)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Timeline for the Day */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-6">
                      <h3 className="text-lg font-semibold text-slate-800 mb-4">🕐 Day Timeline</h3>
                      {dailyReport.timeline.length === 0 ? (
                        <p className="text-center py-8 text-slate-400">No entries for this day</p>
                      ) : (
                        <div className="space-y-4">
                          {dailyReport.timeline.map((event: TimelineEvent) => (
                            <div
                              key={event.id}
                              className={`flex gap-4 p-4 rounded-xl ${
                                event.type === 'symptom' ? 'bg-indigo-50' : 'bg-emerald-50'
                              }`}
                            >
                              <div className="text-2xl">
                                {event.type === 'symptom'
                                  ? CATEGORY_EMOJIS[event.data.category] || '📋'
                                  : MEAL_EMOJIS[event.data.mealType] || '🍽️'}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                    event.type === 'symptom'
                                      ? 'bg-indigo-200 text-indigo-700'
                                      : 'bg-emerald-200 text-emerald-700'
                                  }`}>
                                    {event.type === 'symptom' ? 'Symptom' : 'Meal'}
                                  </span>
                                  <span className="text-sm text-slate-500">{formatTime(event.time)}</span>
                                </div>
                                {event.type === 'symptom' ? (
                                  <p className="text-slate-800">
                                    <span className="font-medium">{event.data.name}</span>: {event.data.value}
                                    {event.data.value2 && `/${event.data.value2}`} {event.data.unit}
                                  </p>
                                ) : (
                                  <div>
                                    <p className="font-medium text-slate-800">
                                      {event.data.mealType.charAt(0) + event.data.mealType.slice(1).toLowerCase()}
                                    </p>
                                    <p className="text-slate-600 text-sm">{event.data.foodItems.join(', ')}</p>
                                    {event.data.isHealthy !== null && (
                                      <span className="text-xs">{event.data.isHealthy ? '✅ Healthy' : '❌ Unhealthy'}</span>
                                    )}
                                  </div>
                                )}
                                {event.data.note && (
                                  <p className="text-sm text-slate-400 mt-1 italic">"{event.data.note}"</p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Timeline Tab */}
            {activeTab === 'timeline' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h3 className="text-lg font-semibold text-slate-800 mb-2">🕐 Health Timeline</h3>
                <p className="text-sm text-slate-500 mb-6">Last 14 days of symptoms and meals</p>
                
                {timeline.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <p className="text-4xl mb-4">📋</p>
                    <p>No entries yet. Start logging symptoms and meals!</p>
                  </div>
                ) : (
                  <div className="relative">
                    {/* Timeline line */}
                    <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-slate-200"></div>
                    
                    <div className="space-y-4">
                      {timeline.map((event, index) => {
                        // Show date header if it's a new day
                        const eventDate = new Date(event.time).toDateString();
                        const prevDate = index > 0 ? new Date(timeline[index - 1].time).toDateString() : null;
                        const showDateHeader = eventDate !== prevDate;
                        
                        return (
                          <div key={event.id}>
                            {showDateHeader && (
                              <div className="flex items-center gap-3 mb-4 mt-6 first:mt-0">
                                <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-white font-bold text-sm z-10">
                                  {new Date(event.time).getDate()}
                                </div>
                                <span className="text-sm font-medium text-slate-600">
                                  {formatDate(event.time)}
                                </span>
                              </div>
                            )}
                            
                            <div className="flex gap-4 ml-14 pl-4 relative">
                              {/* Dot on timeline */}
                              <div className={`absolute -left-[26px] w-3 h-3 rounded-full ${
                                event.type === 'symptom' ? 'bg-indigo-500' : 'bg-emerald-500'
                              }`}></div>
                              
                              <div className={`flex-1 p-4 rounded-xl ${
                                event.type === 'symptom' ? 'bg-indigo-50' : 'bg-emerald-50'
                              }`}>
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-lg">
                                    {event.type === 'symptom'
                                      ? CATEGORY_EMOJIS[event.data.category] || '📋'
                                      : MEAL_EMOJIS[event.data.mealType] || '🍽️'}
                                  </span>
                                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                    event.type === 'symptom'
                                      ? 'bg-indigo-200 text-indigo-700'
                                      : 'bg-emerald-200 text-emerald-700'
                                  }`}>
                                    {event.type === 'symptom' ? event.data.category : event.data.mealType}
                                  </span>
                                  <span className="text-xs text-slate-400 ml-auto">{formatTime(event.time)}</span>
                                </div>
                                
                                {event.type === 'symptom' ? (
                                  <p className="text-slate-800">
                                    <span className="font-medium">{event.data.name}</span>: {event.data.value}
                                    {event.data.value2 && `/${event.data.value2}`} {event.data.unit}
                                  </p>
                                ) : (
                                  <div>
                                    <p className="text-slate-700">{event.data.foodItems.join(', ')}</p>
                                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                                      {event.data.calories && <span>🔥 {event.data.calories} cal</span>}
                                      {event.data.isHealthy !== null && (
                                        <span>{event.data.isHealthy ? '✅' : '❌'}</span>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
