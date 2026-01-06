'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  PlusIcon, 
  ClockIcon, 
  ChartBarIcon,
  TrashIcon,
  PencilIcon,
  XMarkIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

// Types
interface FoodLog {
  id: string;
  mealType: string;
  foodItems: string[];
  foodCategory: string[];
  portionSize: string;
  calories: number | null;
  waterIntake: number | null;
  isHealthy: boolean | null;
  note: string | null;
  recordedAt: string;
}

interface DailySummary {
  date: string;
  totalMeals: number;
  totalCalories: number;
  waterIntake: number;
  healthyMeals: number;
  unhealthyMeals: number;
  categoryBreakdown: Record<string, number>;
}

const DEMO_USER_ID = 'demo-user-001';

const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'BEVERAGE'];

const FOOD_CATEGORIES = [
  { id: 'VEGETABLES', label: 'Vegetables', color: 'bg-green-100 text-green-700', emoji: '🥗' },
  { id: 'FRUITS', label: 'Fruits', color: 'bg-orange-100 text-orange-700', emoji: '🍎' },
  { id: 'GRAINS', label: 'Grains', color: 'bg-amber-100 text-amber-700', emoji: '🍞' },
  { id: 'PROTEIN', label: 'Protein', color: 'bg-red-100 text-red-700', emoji: '🍗' },
  { id: 'DAIRY', label: 'Dairy', color: 'bg-blue-100 text-blue-700', emoji: '🥛' },
  { id: 'SALAD', label: 'Salad', color: 'bg-emerald-100 text-emerald-700', emoji: '🥬' },
  { id: 'SOUP', label: 'Soup', color: 'bg-yellow-100 text-yellow-700', emoji: '🍲' },
  { id: 'HOME_COOKED', label: 'Home Cooked', color: 'bg-teal-100 text-teal-700', emoji: '🏠' },
  { id: 'RESTAURANT', label: 'Restaurant', color: 'bg-purple-100 text-purple-700', emoji: '🍽️' },
  { id: 'FAST_FOOD', label: 'Fast Food', color: 'bg-rose-100 text-rose-700', emoji: '🍔' },
  { id: 'FRIED', label: 'Fried', color: 'bg-orange-100 text-orange-700', emoji: '🍟' },
  { id: 'SUGARY', label: 'Sugary', color: 'bg-pink-100 text-pink-700', emoji: '🍰' },
  { id: 'BEVERAGE_HEALTHY', label: 'Healthy Drink', color: 'bg-cyan-100 text-cyan-700', emoji: '🧃' },
  { id: 'BEVERAGE_UNHEALTHY', label: 'Soda/Alcohol', color: 'bg-slate-100 text-slate-700', emoji: '🥤' },
];

const PORTION_SIZES = [
  { id: 'SMALL', label: 'Small', emoji: '🔹' },
  { id: 'MEDIUM', label: 'Medium', emoji: '🔸' },
  { id: 'LARGE', label: 'Large', emoji: '🔶' },
  { id: 'EXTRA_LARGE', label: 'Extra Large', emoji: '⬛' },
];

const MEAL_EMOJIS: Record<string, string> = {
  BREAKFAST: '🌅',
  LUNCH: '☀️',
  DINNER: '🌙',
  SNACK: '🍿',
  BEVERAGE: '🥤',
};

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16'];

const CATEGORY_COLORS: Record<string, string> = {
  VEGETABLES: '#22c55e',
  FRUITS: '#f97316',
  GRAINS: '#eab308',
  PROTEIN: '#ef4444',
  DAIRY: '#3b82f6',
  SALAD: '#10b981',
  SOUP: '#fbbf24',
  HOME_COOKED: '#14b8a6',
  RESTAURANT: '#a855f7',
  FAST_FOOD: '#f43f5e',
  FRIED: '#fb923c',
  SUGARY: '#ec4899',
  BEVERAGE_HEALTHY: '#06b6d4',
  BEVERAGE_UNHEALTHY: '#64748b',
  PROCESSED: '#78716c',
};

export default function LifestylePage() {
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [weeklySummary, setWeeklySummary] = useState<DailySummary[]>([]);
  const [weeklyTotals, setWeeklyTotals] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'log' | 'history' | 'summary'>('log');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  
  // Form state
  const [mealType, setMealType] = useState('LUNCH');
  const [foodItems, setFoodItems] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [portionSize, setPortionSize] = useState('MEDIUM');
  const [calories, setCalories] = useState('');
  const [waterIntake, setWaterIntake] = useState('');
  const [isHealthy, setIsHealthy] = useState<boolean | null>(null);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Delete state
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  useEffect(() => {
    fetchLogs();
    fetchWeeklySummary();
  }, []);

  const fetchLogs = async () => {
    try {
      const res = await fetch(`http://localhost:4002/api/food/logs?userId=${DEMO_USER_ID}&limit=50`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.data.logs);
      }
    } catch (err) {
      console.error('Failed to fetch food logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchWeeklySummary = async () => {
    try {
      const res = await fetch(`http://localhost:4002/api/food/summary/weekly?userId=${DEMO_USER_ID}`);
      const data = await res.json();
      if (data.success) {
        setWeeklySummary(data.data.dailySummaries);
        setWeeklyTotals(data.data.weeklyTotals);
      }
    } catch (err) {
      console.error('Failed to fetch weekly summary:', err);
    }
  };

  const handleLogFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodItems.trim()) {
      setError('Please enter at least one food item');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('http://localhost:4002/api/food/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: DEMO_USER_ID,
          mealType,
          foodItems: foodItems.split(',').map(f => f.trim()).filter(f => f),
          foodCategory: selectedCategories,
          portionSize,
          calories: calories ? parseInt(calories) : null,
          waterIntake: waterIntake ? parseInt(waterIntake) : null,
          isHealthy,
          note: note || null,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setSuccessMessage(`${MEAL_EMOJIS[mealType]} ${mealType.toLowerCase()} logged!`);
        resetForm();
        fetchLogs();
        fetchWeeklySummary();
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(data.error || 'Failed to log food');
      }
    } catch (err) {
      setError('Failed to connect to server');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFoodItems('');
    setSelectedCategories([]);
    setCalories('');
    setWaterIntake('');
    setIsHealthy(null);
    setNote('');
  };

  const toggleCategory = (catId: string) => {
    setSelectedCategories(prev => 
      prev.includes(catId) 
        ? prev.filter(c => c !== catId)
        : [...prev, catId]
    );
  };

  const handleDeleteLog = async (logId: string) => {
    try {
      const res = await fetch(`http://localhost:4002/api/food/logs/${logId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: DEMO_USER_ID }),
      });
      
      const data = await res.json();
      if (data.success) {
        setLogs(logs.filter(l => l.id !== logId));
        setSuccessMessage('Entry deleted');
        fetchWeeklySummary();
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    } catch (err) {
      setError('Failed to delete');
    } finally {
      setDeletingLogId(null);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    });
  };

  const getCategoryInfo = (catId: string) => {
    return FOOD_CATEGORIES.find(c => c.id === catId) || { label: catId, color: 'bg-slate-100 text-slate-700', emoji: '🍽️' };
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50">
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
              <span className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-emerald-500 to-teal-600 rounded-full">
                Lifestyle
              </span>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-800 mb-2">🍎 Food & Lifestyle</h1>
          <p className="text-slate-600">Track your meals and eating habits to understand how they affect your health.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('log')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'log'
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <PlusIcon className="w-5 h-5" />
            Log Meal
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'history'
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <ClockIcon className="w-5 h-5" />
            History
          </button>
          <button
            onClick={() => setActiveTab('summary')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'summary'
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <ChartBarIcon className="w-5 h-5" />
            Weekly Summary
          </button>
        </div>

        {/* Messages */}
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

        {/* Log Meal Tab */}
        {activeTab === 'log' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <form onSubmit={handleLogFood}>
              {/* Meal Type Selection */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-3">Meal Type</label>
                <div className="flex flex-wrap gap-2">
                  {MEAL_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setMealType(type)}
                      className={`px-4 py-2 rounded-xl font-medium transition ${
                        mealType === type
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {MEAL_EMOJIS[type]} {type.charAt(0) + type.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Food Items */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  What did you eat? <span className="text-slate-400">(comma-separated)</span>
                </label>
                <input
                  type="text"
                  value={foodItems}
                  onChange={(e) => setFoodItems(e.target.value)}
                  placeholder="e.g., Rice, Dal, Salad, Roti"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
                  required
                />
              </div>

              {/* Food Categories */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-3">Categories (select all that apply)</label>
                <div className="flex flex-wrap gap-2">
                  {FOOD_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition border ${
                        selectedCategories.includes(cat.id)
                          ? `${cat.color} border-current`
                          : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat.emoji} {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Portion Size & Other Details */}
              <div className="grid md:grid-cols-3 gap-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Portion Size</label>
                  <select
                    value={portionSize}
                    onChange={(e) => setPortionSize(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
                  >
                    {PORTION_SIZES.map((size) => (
                      <option key={size.id} value={size.id}>{size.emoji} {size.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Calories (optional)</label>
                  <input
                    type="number"
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="e.g., 500"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Water (ml)</label>
                  <input
                    type="number"
                    value={waterIntake}
                    onChange={(e) => setWaterIntake(e.target.value)}
                    placeholder="e.g., 250"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
                  />
                </div>
              </div>

              {/* Healthy Assessment */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-3">Was this meal healthy?</label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsHealthy(true)}
                    className={`flex-1 py-3 rounded-xl font-medium transition border ${
                      isHealthy === true
                        ? 'bg-emerald-500 text-white border-emerald-500'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    ✅ Yes, Healthy
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsHealthy(false)}
                    className={`flex-1 py-3 rounded-xl font-medium transition border ${
                      isHealthy === false
                        ? 'bg-rose-500 text-white border-rose-500'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50'
                    }`}
                  >
                    ❌ Not Really
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsHealthy(null)}
                    className={`flex-1 py-3 rounded-xl font-medium transition border ${
                      isHealthy === null
                        ? 'bg-slate-200 text-slate-700 border-slate-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    🤷 Skip
                  </button>
                </div>
              </div>

              {/* Note */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-700 mb-2">Note (optional)</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Had at home, felt full after"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
                />
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={isSubmitting || !foodItems.trim()}
                className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-medium rounded-xl hover:from-emerald-600 hover:to-teal-700 transition disabled:opacity-50"
              >
                {isSubmitting ? 'Logging...' : `Log ${mealType.charAt(0) + mealType.slice(1).toLowerCase()}`}
              </button>
            </form>
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-xl font-semibold text-slate-800 mb-6">Recent Meals</h2>
            
            {isLoading ? (
              <div className="text-center py-12 text-slate-500">Loading...</div>
            ) : logs.length === 0 ? (
              <div className="text-center py-12 text-slate-500">
                <span className="text-4xl mb-4 block">🍽️</span>
                <p>No meals logged yet. Start tracking!</p>
              </div>
            ) : (
              <div className="space-y-4">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4 bg-slate-50 rounded-xl group"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xl">{MEAL_EMOJIS[log.mealType]}</span>
                          <span className="font-semibold text-slate-800">
                            {log.mealType.charAt(0) + log.mealType.slice(1).toLowerCase()}
                          </span>
                          <span className="text-sm text-slate-400">•</span>
                          <span className="text-sm text-slate-500">{formatDate(log.recordedAt)}</span>
                          {log.isHealthy === true && <span className="text-sm">✅</span>}
                          {log.isHealthy === false && <span className="text-sm">❌</span>}
                        </div>
                        <p className="text-slate-700 mb-2">{log.foodItems.join(', ')}</p>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {log.foodCategory.map((cat) => {
                            const info = getCategoryInfo(cat);
                            return (
                              <span key={cat} className={`px-2 py-0.5 rounded text-xs font-medium ${info.color}`}>
                                {info.emoji} {info.label}
                              </span>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-slate-500">
                          <span>📦 {log.portionSize.charAt(0) + log.portionSize.slice(1).toLowerCase()}</span>
                          {log.calories && <span>🔥 {log.calories} cal</span>}
                          {log.waterIntake && <span>💧 {log.waterIntake}ml</span>}
                        </div>
                        {log.note && <p className="text-sm text-slate-400 mt-2 italic">"{log.note}"</p>}
                      </div>
                      
                      {/* Delete Button */}
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                        {deletingLogId === log.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleDeleteLog(log.id)}
                              className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setDeletingLogId(null)}
                              className="px-2 py-1 text-xs bg-slate-200 text-slate-600 rounded hover:bg-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeletingLogId(log.id)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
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
          </div>
        )}

        {/* Weekly Summary Tab */}
        {activeTab === 'summary' && (
          <div className="space-y-6">
            {/* Weekly Stats Cards */}
            {weeklyTotals && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
                  <p className="text-3xl font-bold text-emerald-600">{weeklyTotals.totalMeals}</p>
                  <p className="text-sm text-slate-500">Total Meals</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
                  <p className="text-3xl font-bold text-blue-600">{weeklyTotals.avgMealsPerDay}</p>
                  <p className="text-sm text-slate-500">Avg/Day</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
                  <p className="text-3xl font-bold text-green-600">{weeklyTotals.healthyMeals}</p>
                  <p className="text-sm text-slate-500">Healthy ✅</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 text-center">
                  <p className="text-3xl font-bold text-rose-600">{weeklyTotals.unhealthyMeals}</p>
                  <p className="text-sm text-slate-500">Unhealthy ❌</p>
                </div>
              </div>
            )}

            {/* Meals Per Day Chart */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Meals Per Day (Last 7 Days)</h3>
              {weeklySummary.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeklySummary.map(s => ({
                      ...s,
                      day: new Date(s.date).toLocaleDateString('en-IN', { weekday: 'short' }),
                    }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#fff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                        }}
                      />
                      <Bar dataKey="totalMeals" fill="#10b981" radius={[4, 4, 0, 0]} name="Meals" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-slate-400">
                  No data for the last 7 days
                </div>
              )}
            </div>

            {/* Food Category Breakdown */}
            {weeklySummary.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h3 className="text-lg font-semibold text-slate-800 mb-4">🥗 Food Categories This Week</h3>
                {(() => {
                  // Aggregate all category counts from the week
                  const categoryTotals: Record<string, number> = {};
                  weeklySummary.forEach(day => {
                    if (day.categoryBreakdown) {
                      Object.entries(day.categoryBreakdown).forEach(([cat, count]) => {
                        categoryTotals[cat] = (categoryTotals[cat] || 0) + count;
                      });
                    }
                  });
                  
                  const sortedCategories = Object.entries(categoryTotals)
                    .sort(([, a], [, b]) => b - a);
                  
                  const totalCount = sortedCategories.reduce((sum, [, count]) => sum + count, 0);
                  
                  if (sortedCategories.length === 0) {
                    return (
                      <div className="text-center py-8 text-slate-400">
                        <p>No category data yet. Tag your meals with categories!</p>
                      </div>
                    );
                  }
                  
                  const pieData = sortedCategories.map(([cat, count]) => ({
                    name: getCategoryInfo(cat).label,
                    value: count,
                    color: CATEGORY_COLORS[cat] || '#94a3b8',
                  }));
                  
                  // Group into healthy vs less healthy for summary
                  const healthyCategories = ['VEGETABLES', 'FRUITS', 'SALAD', 'SOUP', 'HOME_COOKED', 'PROTEIN', 'GRAINS', 'DAIRY', 'BEVERAGE_HEALTHY'];
                  const healthyCount = sortedCategories
                    .filter(([cat]) => healthyCategories.includes(cat))
                    .reduce((sum, [, count]) => sum + count, 0);
                  const lessHealthyCount = totalCount - healthyCount;
                  
                  return (
                    <div>
                      {/* Summary Stats */}
                      <div className="grid grid-cols-3 gap-4 mb-6">
                        <div className="bg-emerald-50 rounded-xl p-4 text-center">
                          <p className="text-2xl font-bold text-emerald-600">{healthyCount}</p>
                          <p className="text-xs text-emerald-700">Nutritious Items</p>
                        </div>
                        <div className="bg-rose-50 rounded-xl p-4 text-center">
                          <p className="text-2xl font-bold text-rose-600">{lessHealthyCount}</p>
                          <p className="text-xs text-rose-700">Indulgent Items</p>
                        </div>
                        <div className="bg-blue-50 rounded-xl p-4 text-center">
                          <p className="text-2xl font-bold text-blue-600">{sortedCategories.length}</p>
                          <p className="text-xs text-blue-700">Categories</p>
                        </div>
                      </div>
                      
                      <div className="grid md:grid-cols-2 gap-6">
                        {/* Pie Chart */}
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={pieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={80}
                                paddingAngle={2}
                                dataKey="value"
                              >
                                {pieData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip 
                                formatter={(value: number) => [`${value} times`, 'Count']}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        
                        {/* Category List with Progress Bars */}
                        <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                          {sortedCategories.map(([cat, count]) => {
                            const info = getCategoryInfo(cat);
                            const percentage = (count / totalCount) * 100;
                            const isHealthy = healthyCategories.includes(cat);
                            return (
                              <div key={cat}>
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-sm">{info.emoji}</span>
                                  <span className="flex-1 text-sm text-slate-700">{info.label}</span>
                                  <span className="text-sm font-semibold text-slate-800">{count}x</span>
                                </div>
                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full rounded-full transition-all"
                                    style={{ 
                                      width: `${percentage}%`,
                                      backgroundColor: CATEGORY_COLORS[cat] || '#94a3b8'
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Healthy vs Unhealthy */}
            {weeklyTotals && (weeklyTotals.healthyMeals > 0 || weeklyTotals.unhealthyMeals > 0) && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <h3 className="text-lg font-semibold text-slate-800 mb-4">⚖️ Health Balance</h3>
                <div className="grid md:grid-cols-2 gap-6 items-center">
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'Healthy', value: weeklyTotals.healthyMeals },
                            { name: 'Unhealthy', value: weeklyTotals.unhealthyMeals },
                          ]}
                          cx="50%"
                          cy="50%"
                          innerRadius={40}
                          outerRadius={70}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          <Cell fill="#10b981" />
                          <Cell fill="#f43f5e" />
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 rounded-full bg-emerald-500"></div>
                      <span className="text-slate-700">Healthy Meals</span>
                      <span className="font-bold text-emerald-600 ml-auto">{weeklyTotals.healthyMeals}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-4 h-4 rounded-full bg-rose-500"></div>
                      <span className="text-slate-700">Unhealthy Meals</span>
                      <span className="font-bold text-rose-600 ml-auto">{weeklyTotals.unhealthyMeals}</span>
                    </div>
                    <div className="pt-2 border-t">
                      <p className="text-sm text-slate-500">
                        {weeklyTotals.healthyMeals > weeklyTotals.unhealthyMeals 
                          ? '✅ Great job! You\'re eating more healthy meals.'
                          : weeklyTotals.healthyMeals < weeklyTotals.unhealthyMeals
                          ? '⚠️ Try to increase your healthy meal intake.'
                          : '🔄 Your healthy and unhealthy meals are balanced.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tip */}
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
              <h3 className="font-semibold text-amber-800 mb-2">💡 Tip</h3>
              <p className="text-amber-700 text-sm">
                Track your meals consistently to identify patterns. Compare your food logs with your symptom logs (like blood pressure) to see how diet affects your health!
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
