import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { dashboardService } from '../services/api';
import type { DashboardData } from '../types';
import {
  ShieldAlert,
  HeartPulse,
  Check,
  Save,
  Utensils,
  Sparkles,
  SlidersHorizontal,
  Info,
  Pencil,
  X,
  TrendingUp,
  Activity,
  Award,
  Flame,
  Scan,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
} from 'recharts';

interface ProfilePageProps {
  onNavigate?: (tab: string, data?: any) => void;
}

const HEALTH_GOALS_LIST = [
  {
    id: 'general_healthy_eating',
    title: 'General Healthy Eating',
    desc: 'Balanced whole-food nutrition, low additives & optimal nourishment',
  },
  {
    id: 'diabetes_oriented',
    title: 'Diabetes-Oriented',
    desc: 'Strict low-sugar & glycemic control with blood-sugar stabilizing fiber',
  },
  {
    id: 'weight_management',
    title: 'Weight Management',
    desc: 'Calorie-conscious limits, reduced excess sugar & enhanced satiety',
  },
  {
    id: 'high_protein',
    title: 'High Protein / Fitness',
    desc: 'Maximizes protein density for muscle repair, strength & active lifestyle',
  },
  {
    id: 'low_sodium',
    title: 'Low Sodium',
    desc: 'Hypertension support: strictly limits salt & sodium density',
  },
  {
    id: 'low_sugar',
    title: 'Low Sugar',
    desc: 'Focus on minimal refined sugars, avoiding spikes and artificial sweeteners',
  },
  {
    id: 'heart_conscious',
    title: 'Heart Conscious',
    desc: 'Low saturated & zero trans fats combined with healthy cardiac limits',
  },
];

const PRIMARY_DIETARY_LIST = [
  { id: 'vegetarian', title: 'Vegetarian', desc: 'No meat, poultry, or fish (dairy included)' },
  { id: 'vegan', title: 'Vegan', desc: '100% plant-based: no animal flesh, eggs, dairy, or honey' },
  { id: 'eggetarian', title: 'Eggetarian', desc: 'Vegetarian plus eggs' },
  { id: 'non_vegetarian', title: 'Non-Vegetarian / Flexitarian', desc: 'All poultry, fish, and meat allowed' },
  { id: 'pescatarian', title: 'Pescatarian', desc: 'Plant-based diet including fish and seafood' },
  { id: 'keto', title: 'Keto / Low-Carb', desc: 'High healthy fats, moderate protein, very low carbohydrates' },
  { id: 'dairy_free', title: 'Dairy-Free', desc: 'Avoids milk, butter, whey, cheese, paneer, and lactose' },
  { id: 'gluten_free', title: 'Gluten-Free', desc: 'Avoids wheat, barley, rye, maida, and gluten derivatives' },
  { id: 'halal', title: 'Halal', desc: 'Follows Halal dietary compliance guidelines' },
  { id: 'jain', title: 'Jain Diet', desc: 'Vegetarian excluding root vegetables (onion, garlic, potato)' },
];

const COMMON_ALLERGIES = ['Peanuts', 'Gluten', 'Milk', 'Soy', 'Eggs', 'Tree Nuts', 'Shellfish', 'Sesame', 'Fish'];

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigate }) => {
  const { user, updateProfile } = useAuth();

  const getInitialGoals = () => {
    if (user?.health_goals && user.health_goals.length > 0) return user.health_goals;
    if (user?.dietary_goal) return user.dietary_goal.split(',').map(g => g.trim()).filter(Boolean);
    return ['general_healthy_eating'];
  };

  const getInitialDietary = () => {
    if (user?.dietary_preferences && user.dietary_preferences.length > 0) return user.dietary_preferences;
    if (user?.preferences && user.preferences.length > 0) return user.preferences;
    return [];
  };

  const [selectedHealthGoals, setSelectedHealthGoals] = useState<string[]>(getInitialGoals);
  const [selectedDietary, setSelectedDietary] = useState<string[]>(getInitialDietary);
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(user?.allergies || []);

  const [isEditing, setIsEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [proteinView, setProteinView] = useState<'daily' | 'weekly'>('daily');

  const syncFromUser = useCallback(() => {
    if (!user) return;
    const g =
      user.health_goals && user.health_goals.length > 0
        ? user.health_goals
        : user.dietary_goal
        ? user.dietary_goal.split(',').map(x => x.trim()).filter(Boolean)
        : ['general_healthy_eating'];
    setSelectedHealthGoals(g);

    const d =
      user.dietary_preferences && user.dietary_preferences.length > 0
        ? user.dietary_preferences
        : user.preferences && user.preferences.length > 0
        ? user.preferences
        : [];
    setSelectedDietary(d);

    setSelectedAllergies(user.allergies || []);
  }, [user]);

  useEffect(() => {
    syncFromUser();
  }, [syncFromUser]);

  const loadAnalytics = async () => {
    try {
      const res = await dashboardService.getDashboard();
      setDashboardData(res);
    } catch (err) {
      console.error('Failed to load profile analytics:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const toggleHealthGoal = (goalId: string) => {
    if (selectedHealthGoals.includes(goalId)) {
      const remaining = selectedHealthGoals.filter(g => g !== goalId);
      setSelectedHealthGoals(remaining.length > 0 ? remaining : ['general_healthy_eating']);
    } else {
      setSelectedHealthGoals([...selectedHealthGoals, goalId]);
    }
  };

  const toggleDietary = (dietId: string) => {
    if (selectedDietary.includes(dietId)) {
      setSelectedDietary(selectedDietary.filter(d => d !== dietId));
    } else {
      setSelectedDietary([...selectedDietary, dietId]);
    }
  };

  const toggleAllergy = (alg: string) => {
    const clean = alg.toLowerCase();
    if (selectedAllergies.includes(clean)) {
      setSelectedAllergies(selectedAllergies.filter(a => a !== clean));
    } else {
      setSelectedAllergies([...selectedAllergies, clean]);
    }
  };

  const handleStartEdit = () => {
    syncFromUser();
    setSaved(false);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    syncFromUser();
    setIsEditing(false);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await updateProfile({
        health_goals: selectedHealthGoals,
        dietary_goal: selectedHealthGoals.join(','),
        dietary_preferences: selectedDietary,
        preferences: selectedDietary,
        allergies: selectedAllergies,
      });
      await loadAnalytics();
      setIsEditing(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error('Failed to update profile:', err);
    } finally {
      setLoading(false);
    }
  };

  // Analytics derived metrics (matching Home Dashboard)
  const profileNeeds = dashboardData?.profile_needs;
  const weeklyTrends = dashboardData?.weekly_score_trends || [];
  const nutrientTrends = dashboardData?.nutrient_trends || [];

  const hasWeeklyScans = weeklyTrends.some(t => (t.scans_count || 0) > 0 || t.personalized_score !== null);
  const hasNutrientScans = nutrientTrends.some(t => (t.scans_count || 0) > 0 || t.protein > 0 || t.sugar > 0);

  const weeklyProteinTotal = Math.round(nutrientTrends.reduce((sum, d) => sum + (d.protein || 0), 0) * 10) / 10;
  const weeklySugarTotal = Math.round(nutrientTrends.reduce((sum, d) => sum + (d.sugar || 0), 0) * 10) / 10;
  const activeProteinDays = nutrientTrends.filter(d => (d.scans_count || 0) > 0).length;
  const dailyAvgProtein = activeProteinDays > 0 ? Math.round((weeklyProteinTotal / activeProteinDays) * 10) / 10 : 0;
  const todayProtein =
    (dashboardData?.today_scans_count || 0) > 0 && nutrientTrends.length > 0
      ? Math.round((nutrientTrends[nutrientTrends.length - 1].protein || 0) * 10) / 10
      : 0;

  const weeklyProteinSummaryChart = [
    {
      period: dashboardData?.timeframe_label || 'Past 7 Days',
      protein: weeklyProteinTotal,
      sugar: weeklySugarTotal,
    },
  ];

  const activeGoalCards = HEALTH_GOALS_LIST.filter(g => selectedHealthGoals.includes(g.id));
  const activeDietaryCards = PRIMARY_DIETARY_LIST.filter(d => selectedDietary.includes(d.id));

  return (
    <div className="max-w-5xl mx-auto py-6 px-4 space-y-6">
      {/* Header Profile Summary */}
      <div className="card-fresh p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white border border-[#E2E8F0]">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white font-black text-2xl flex items-center justify-center shadow-md shrink-0">
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-black text-[#18181B] tracking-tight">{user?.name || 'User Profile'}</h1>
            <p className="text-xs text-[#64748B] font-semibold">{user?.email}</p>
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Sparkles className="w-3 h-3 text-emerald-600" /> Multi-Goal Engine Active
              </span>
              {saved && (
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#10B981]/30">
                  <Check className="w-3 h-3" /> Profile Updated
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action & Active Badges */}
        <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-3">
          {!isEditing ? (
            <button
              type="button"
              onClick={handleStartEdit}
              className="px-5 py-2.5 rounded-[14px] font-extrabold text-xs bg-slate-900 text-white hover:bg-slate-800 flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer active:scale-95"
            >
              <Pencil className="w-3.5 h-3.5 text-[#B9F24A]" />
              Edit Goals & Preferences
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={loading}
                className="px-4 py-2.5 rounded-[14px] font-bold text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={loading}
                className="px-5 py-2.5 rounded-[14px] font-extrabold text-xs bg-[#10B981] text-white hover:bg-[#059669] flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95"
              >
                <Save className="w-3.5 h-3.5" />
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 md:justify-end">
            {selectedHealthGoals.map(g => (
              <span key={g} className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white shadow-2xs">
                🎯 {g.replace(/_/g, ' ')}
              </span>
            ))}
            {selectedDietary.map(d => (
              <span key={d} className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500 text-white shadow-2xs">
                🥗 {d.replace(/_/g, ' ')}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* WEEKLY SCORES & PROTEIN INTAKE (Mirrors Home Dashboard Analytics)         */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-[#18181B] uppercase tracking-wider flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#635BFF]" /> Weekly Scores & Protein Intake
            </h2>
            <p className="text-xs text-[#64748B] font-semibold">
              Your real nutrition score trajectory and daily/weekly protein intake
            </p>
          </div>
          <span className="text-xs font-bold text-[#64748B] bg-white px-3 py-1 rounded-full border border-[#E2E8F0] w-fit">
            {dashboardData?.timeframe_label || 'Past 7 Days'}
          </span>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-fresh p-4 bg-white border border-[#E2E8F0] space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#94A3B8] flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-[#635BFF]" /> Weekly Avg Score
            </span>
            <p
              className={`text-2xl font-black ${
                (profileNeeds?.weekly_avg_score || 0) >= 75
                  ? 'text-[#10B981]'
                  : (profileNeeds?.weekly_avg_score || 0) >= 50
                  ? 'text-[#F59E0B]'
                  : profileNeeds?.weekly_avg_score != null
                  ? 'text-[#EF4444]'
                  : 'text-[#18181B]'
              }`}
            >
              {analyticsLoading
                ? '...'
                : profileNeeds?.weekly_avg_score !== null && profileNeeds?.weekly_avg_score !== undefined
                ? `${profileNeeds.weekly_avg_score}/100`
                : '--'}
            </p>
            <span className="text-[11px] font-semibold text-[#64748B] block">
              {profileNeeds?.weekly_total_scans || 0} scans this week
            </span>
          </div>

          <div className="card-fresh p-4 bg-white border border-[#E2E8F0] space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#94A3B8] flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[#F59E0B]" /> Today's Score
            </span>
            <p className="text-2xl font-black text-[#18181B]">
              {analyticsLoading
                ? '...'
                : (dashboardData?.today_scans_count || 0) > 0
                ? `${dashboardData?.average_today_score}/100`
                : '--'}
            </p>
            <span className="text-[11px] font-semibold text-[#64748B] block">
              {dashboardData?.today_scans_count || 0} scanned today
            </span>
          </div>

          <div className="card-fresh p-4 bg-[#ECFDF5]/60 border border-[#10B981]/30 space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#065F46] flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-[#10B981]" /> Daily Protein Intake
            </span>
            <p className="text-2xl font-black text-[#065F46]">
              {analyticsLoading ? '...' : `${todayProtein}g`}
            </p>
            <span className="text-[11px] font-semibold text-[#047857] block">
              Avg {dailyAvgProtein}g / active day
            </span>
          </div>

          <div className="card-fresh p-4 bg-white border border-[#E2E8F0] space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#94A3B8] flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-[#10B981]" /> Weekly Protein Total
            </span>
            <p className="text-2xl font-black text-[#10B981]">
              {analyticsLoading ? '...' : `${weeklyProteinTotal}g`}
            </p>
            <span className="text-[11px] font-semibold text-[#64748B] block">
              Across {activeProteinDays} active {activeProteinDays === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>

        {/* Charts Grid (Weekly Score Trend + Daily/Weekly Protein Intake) */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Weekly Score Trend Line Chart */}
          <div className="card-fresh p-6 space-y-4 bg-white border border-[#E2E8F0]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#17172B] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#635BFF]" /> Weekly Score Trend
              </h3>
              <span className="text-xs font-bold text-[#64748B] bg-[#F8F9FD] px-2.5 py-0.5 rounded-md border border-[#E2E8F0]">
                {dashboardData?.timeframe_label || 'Past 7 Days'}
              </span>
            </div>

            {hasWeeklyScans ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weeklyTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" stroke="#64748B" fontSize={11} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#17172B',
                        borderRadius: '12px',
                        color: '#fff',
                        fontSize: '12px',
                        border: 'none',
                      }}
                      formatter={(val: any, name: any) => [
                        val !== null && val !== undefined ? `${val} / 100` : 'No scans',
                        String(name ?? ''),
                      ]}
                    />
                    <Legend verticalAlign="top" height={34} wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                    <Line
                      type="monotone"
                      dataKey="personalized_score"
                      stroke="#635BFF"
                      strokeWidth={3}
                      name="Personalized Score"
                      connectNulls
                      dot={{ r: 4, fill: '#635BFF' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="general_score"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      name="General Score"
                      connectNulls
                      dot={{ r: 3, fill: '#F59E0B' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-56 flex flex-col items-center justify-center text-center p-6 bg-[#F8F9FD] rounded-2xl border border-dashed border-[#E2E8F0] space-y-2">
                <TrendingUp className="w-8 h-8 text-[#94A3B8]" />
                <p className="text-xs font-extrabold text-[#17172B]">No weekly score trends yet</p>
                <p className="text-[11px] text-[#64748B] max-w-xs">
                  Scan food products to track your daily and weekly FoodLens score trajectory here.
                </p>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('scan')}
                    className="mt-1 px-4 py-2 rounded-xl text-xs font-extrabold bg-[#635BFF] text-white hover:bg-[#4E44E6] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scan className="w-3.5 h-3.5" /> Scan Product
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Daily / Weekly Protein Intake Chart */}
          <div className="card-fresh p-6 space-y-4 bg-white border border-[#E2E8F0]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-[#17172B] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#10B981]" /> Protein Intake
              </h3>
              <div className="inline-flex rounded-lg bg-[#F8F9FD] p-0.5 border border-[#E2E8F0] text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setProteinView('daily')}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                    proteinView === 'daily'
                      ? 'bg-[#10B981] text-white shadow-2xs'
                      : 'text-[#64748B] hover:text-[#17172B]'
                  }`}
                >
                  Daily
                </button>
                <button
                  type="button"
                  onClick={() => setProteinView('weekly')}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                    proteinView === 'weekly'
                      ? 'bg-[#10B981] text-white shadow-2xs'
                      : 'text-[#64748B] hover:text-[#17172B]'
                  }`}
                >
                  Weekly
                </button>
              </div>
            </div>

            {hasNutrientScans ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {proteinView === 'daily' ? (
                    <BarChart data={nutrientTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="day" stroke="#64748B" fontSize={11} tickLine={false} />
                      <YAxis stroke="#64748B" fontSize={11} tickLine={false} unit="g" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#17172B',
                          borderRadius: '12px',
                          color: '#fff',
                          fontSize: '12px',
                          border: 'none',
                        }}
                        formatter={(val: any, name: any) => [`${val} g`, String(name ?? '')]}
                      />
                      <Legend verticalAlign="top" height={34} wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                      <Bar dataKey="protein" fill="#10B981" name="Protein (g)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="sugar" fill="#F59E0B" name="Sugar (g)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : (
                    <BarChart data={weeklyProteinSummaryChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="period" stroke="#64748B" fontSize={11} tickLine={false} />
                      <YAxis stroke="#64748B" fontSize={11} tickLine={false} unit="g" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#17172B',
                          borderRadius: '12px',
                          color: '#fff',
                          fontSize: '12px',
                          border: 'none',
                        }}
                        formatter={(val: any, name: any) => [`${val} g`, String(name ?? '')]}
                      />
                      <Legend verticalAlign="top" height={34} wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                      <Bar dataKey="protein" fill="#10B981" name="Weekly Protein Total (g)" radius={[6, 6, 0, 0]} barSize={56} />
                      <Bar dataKey="sugar" fill="#F59E0B" name="Weekly Sugar Total (g)" radius={[6, 6, 0, 0]} barSize={56} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-56 flex flex-col items-center justify-center text-center p-6 bg-[#F8F9FD] rounded-2xl border border-dashed border-[#E2E8F0] space-y-2">
                <Activity className="w-8 h-8 text-[#94A3B8]" />
                <p className="text-xs font-extrabold text-[#17172B]">No protein intake logged yet</p>
                <p className="text-[11px] text-[#64748B] max-w-xs">
                  Scan packaged foods or nutrition labels to monitor your daily and weekly protein intake.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* PROFILE SETTINGS: VIEW MODE (Read-only summary) vs EDIT MODE (All options) */}
      {/* ========================================================================= */}
      {!isEditing ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-[#18181B] uppercase tracking-wider flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-600" /> Your Saved Profile Configuration
              </h2>
              <p className="text-xs text-[#64748B] font-medium">
                Click "Edit Goals & Preferences" to view and change all available options.
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartEdit}
              className="px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          </div>

          {/* Saved Health Goals */}
          <div className="card-fresh p-6 bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-[#18181B] uppercase tracking-wider flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-emerald-600" /> Active Health & Wellness Goals
              </h3>
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100/70 text-emerald-800">
                {activeGoalCards.length} Active
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {activeGoalCards.map(g => (
                <div
                  key={g.id}
                  className="p-4 rounded-[18px] bg-emerald-50/70 border border-emerald-200 flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-black text-emerald-950 block">{g.title}</span>
                    <p className="text-[11px] text-emerald-800/80 font-medium leading-relaxed">{g.desc}</p>
                  </div>
                  <div className="w-5 h-5 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Saved Dietary Preferences */}
          <div className="card-fresh p-6 bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-[#18181B] uppercase tracking-wider flex items-center gap-2">
                <Utensils className="w-4 h-4 text-amber-600" /> Dietary Preferences & Lifestyle
              </h3>
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                {activeDietaryCards.length} Selected
              </span>
            </div>
            {activeDietaryCards.length > 0 ? (
              <div className="grid sm:grid-cols-2 gap-3">
                {activeDietaryCards.map(d => (
                  <div
                    key={d.id}
                    className="p-3.5 rounded-[18px] bg-amber-50/70 border border-amber-200 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <span className="text-xs font-black text-amber-950 block">{d.title}</span>
                      <p className="text-[11px] text-amber-900/75 font-medium leading-relaxed">{d.desc}</p>
                    </div>
                    <div className="w-5 h-5 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#64748B] font-medium bg-slate-50 p-4 rounded-2xl border border-slate-200">
                No dietary restrictions configured. Click <strong>Edit</strong> above to choose Vegetarian, Vegan, Keto, Jain, or others.
              </p>
            )}
          </div>

          {/* Saved Allergens */}
          <div className="card-fresh p-6 bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-[#18181B] uppercase tracking-wider flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#EF4444]" /> Flagged Allergens
              </h3>
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
                {selectedAllergies.length} Excluded
              </span>
            </div>
            {selectedAllergies.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {selectedAllergies.map(alg => (
                  <span
                    key={alg}
                    className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#FFF1F2] border border-[#EF4444] text-[#EF4444] capitalize"
                  >
                    ⚠ Exclude {alg}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#10B981] font-semibold bg-[#ECFDF5] p-3.5 rounded-2xl border border-[#10B981]/20">
                ✓ No active allergen exclusions configured. Click <strong>Edit</strong> to add allergen alerts.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Info notice about multi-goal anytime customization */}
          <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-xs text-emerald-950 flex items-start gap-3">
            <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold">Editing Mode — Select From All Options</p>
              <p className="font-medium text-emerald-800 text-[11px] mt-0.5">
                You can select <strong>more than one health goal</strong> (e.g. Diabetes-Oriented + Low Sodium) and{' '}
                <strong>multiple dietary lifestyles</strong> (e.g. Vegetarian + Gluten-Free). Click{' '}
                <strong>Save Profile Changes</strong> when done.
              </p>
            </div>
          </div>

          {/* 1. Health Goals Setting (Multi-select) */}
          <div className="card-fresh p-6 sm:p-7 space-y-4 bg-white border border-[#E2E8F0]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-[#18181B] uppercase tracking-wider flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-emerald-600" /> Health & Wellness Goals
                </h3>
                <p className="text-xs text-[#64748B] font-medium mt-0.5">
                  Select one or more targets. The scoring engine evaluates your selections together.
                </p>
              </div>
              <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-100/70 text-emerald-800 shrink-0 w-fit">
                {selectedHealthGoals.length} Selected
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              {HEALTH_GOALS_LIST.map(g => {
                const isSelected = selectedHealthGoals.includes(g.id);
                return (
                  <button
                    type="button"
                    key={g.id}
                    onClick={() => toggleHealthGoal(g.id)}
                    className={`p-4 rounded-[18px] text-left transition-all flex items-start justify-between gap-3 cursor-pointer active:scale-98 border ${
                      isSelected
                        ? 'bg-emerald-50/90 border-2 border-emerald-600 shadow-xs'
                        : 'bg-slate-50 border-[#E2E8F0] hover:bg-slate-100/70 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-black ${isSelected ? 'text-emerald-950' : 'text-[#18181B]'}`}>
                          {g.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium leading-relaxed">{g.desc}</p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        isSelected ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Primary Dietary Lifestyle Setting (Multi-select) */}
          <div className="card-fresh p-6 sm:p-7 space-y-4 bg-white border border-[#E2E8F0]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-[#18181B] uppercase tracking-wider flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-amber-600" /> Primary Dietary Preferences & Lifestyle
                </h3>
                <p className="text-xs text-[#64748B] font-medium mt-0.5">
                  Select any dietary patterns you follow (e.g. Vegetarian, Dairy-Free, Vegan, Jain).
                </p>
              </div>
              <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 shrink-0 w-fit">
                {selectedDietary.length} Selected
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              {PRIMARY_DIETARY_LIST.map(d => {
                const isSelected = selectedDietary.includes(d.id);
                return (
                  <button
                    type="button"
                    key={d.id}
                    onClick={() => toggleDietary(d.id)}
                    className={`p-3.5 rounded-[18px] text-left transition-all flex items-start justify-between gap-3 cursor-pointer active:scale-98 border ${
                      isSelected
                        ? 'bg-amber-50/90 border-2 border-amber-600 shadow-xs'
                        : 'bg-slate-50 border-[#E2E8F0] hover:bg-slate-100/70 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <span className={`text-xs font-black ${isSelected ? 'text-amber-950' : 'text-[#18181B]'}`}>
                        {d.title}
                      </span>
                      <p className="text-[11px] text-slate-500 font-medium leading-relaxed">{d.desc}</p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        isSelected ? 'bg-amber-600 text-white' : 'border border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Allergens Setting (Red Alert exclusions) */}
          <div className="card-fresh p-6 sm:p-7 space-y-4 bg-white border border-[#E2E8F0]">
            <div>
              <h3 className="text-sm font-black text-[#18181B] uppercase tracking-wider flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#EF4444]" /> Flagged Allergens (Immediate Safety Collisions)
              </h3>
              <p className="text-xs text-[#64748B] font-medium mt-0.5">
                Products containing these items trigger strict red allergen warnings and score penalties.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {COMMON_ALLERGIES.map(alg => {
                const clean = alg.toLowerCase();
                const isSelected = selectedAllergies.includes(clean);
                return (
                  <button
                    type="button"
                    key={alg}
                    onClick={() => toggleAllergy(alg)}
                    className={`px-4 py-2.5 rounded-full text-xs font-extrabold transition-all cursor-pointer active:scale-95 ${
                      isSelected
                        ? 'bg-[#FFF1F2] border-2 border-[#EF4444] text-[#EF4444] shadow-xs'
                        : 'bg-slate-100 border border-slate-200 text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {isSelected ? `⚠ Exclude ${alg}` : alg}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sticky Save / Cancel CTA Bar */}
          <div className="card-fresh p-4 sm:p-5 bg-white border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky bottom-4 shadow-lg">
            <div className="text-xs font-semibold text-slate-600">
              Save your updated health goals, dietary preferences, and allergen exclusions.
            </div>
            <div className="flex items-center gap-2.5 justify-end">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={loading}
                className="px-5 py-3 rounded-[16px] font-bold text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={loading}
                className="px-7 py-3 rounded-[16px] font-extrabold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer active:scale-95 bg-slate-900 text-white hover:bg-slate-800"
              >
                <Save className="w-4 h-4 text-white" />
                {loading ? 'Saving Profile...' : 'Save Profile Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
