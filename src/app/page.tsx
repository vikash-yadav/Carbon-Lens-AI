"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getScans, ScanItem } from "@/lib/scans";
import { getUserProfile, UserProfile } from "@/lib/profile";
import {
  Camera,
  Upload,
  Leaf,
  History,
  TrendingDown,
  ChevronRight,
  LogOut,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  Flame,
  Trophy,
  Target,
  AlertTriangle,
  Info,
  CheckCircle2,
  BarChart3,
} from "lucide-react";

export default function Home() {
  const { user, loading, signInWithGoogle, logout, isMock } = useAuth();
  const [scans, setScans] = useState<ScanItem[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  
  const [activeTab, setActiveTab] = useState<"day" | "week" | "month">("month");
  const [insights, setInsights] = useState<any>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);

  useEffect(() => {
    if (user) {
      // 1. Get scans
      getScans(user.uid).then((items) => {
        setScans(items);

        // 2. Get AI Insights
        setInsightsLoading(true);
        fetch("/api/insights", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ scans: items }),
        })
          .then((res) => {
            if (!res.ok) throw new Error("API failed");
            return res.json();
          })
          .then((data) => {
            setInsights(data);
            setInsightsLoading(false);
          })
          .catch((err) => {
            console.error("Failed to load insights:", err);
            setInsightsLoading(false);
          });
      });

      // 3. Get user profile
      getUserProfile(user.uid).then((p) => {
        setProfile(p);
      });
    }
  }, [user]);

  // Image Upload handler for landing quick scan/dashboard
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      // Save base64 image data to sessionStorage and redirect to Scan page to trigger analysis
      sessionStorage.setItem("pending_scan_image", reader.result as string);
      window.location.href = "/scan?source=upload";
    };
    reader.readAsDataURL(file);
  };

  // ── Stats Calculations ──────────────────────────────────────
  const getPeriodStats = () => {
    const now = Date.now();
    let periodScans = [...scans];

    if (activeTab === "day") {
      const oneDay = 24 * 60 * 60 * 1000;
      periodScans = scans.filter((s) => now - s.timestamp <= oneDay);
    } else if (activeTab === "week") {
      const oneWeek = 7 * 24 * 60 * 60 * 1000;
      periodScans = scans.filter((s) => now - s.timestamp <= oneWeek);
    } else {
      const oneMonth = 30 * 24 * 60 * 60 * 1000;
      periodScans = scans.filter((s) => now - s.timestamp <= oneMonth);
    }

    const count = periodScans.length;
    const footprint = parseFloat(
      periodScans.reduce((sum, s) => sum + s.rawEmissions.total_kg_co2e, 0).toFixed(2)
    );
    const avgScore =
      count > 0
        ? Math.round(periodScans.reduce((sum, s) => sum + s.carbonScore.total, 0) / count)
        : 0;

    // Category emissions breakdown
    const catBreakdown: Record<string, number> = {};
    periodScans.forEach((s) => {
      const cat = s.category || "General";
      catBreakdown[cat] = (catBreakdown[cat] || 0) + s.rawEmissions.total_kg_co2e;
    });

    // Lifecycle emissions breakdown
    let ingEm = 0,
      mfgEm = 0,
      pkgEm = 0,
      trEm = 0;
    periodScans.forEach((s) => {
      ingEm += s.rawEmissions.ingredients_kg || 0;
      mfgEm += s.rawEmissions.manufacturing_kg || 0;
      pkgEm += s.rawEmissions.packaging_kg || 0;
      trEm += s.rawEmissions.transportation_kg || 0;
    });

    const totalLifecycle = ingEm + mfgEm + pkgEm + trEm || 1;

    return {
      count,
      footprint,
      avgScore,
      categories: Object.entries(catBreakdown)
        .map(([name, val]) => ({
          name,
          val: parseFloat(val.toFixed(2)),
          pct: footprint > 0 ? Math.round((val / footprint) * 100) : 0,
        }))
        .sort((a, b) => b.val - a.val),
      lifecycle: [
        {
          name: "Ingredients",
          val: parseFloat(ingEm.toFixed(2)),
          pct: Math.round((ingEm / totalLifecycle) * 100),
          color: "bg-emerald-500",
        },
        {
          name: "Manufacturing",
          val: parseFloat(mfgEm.toFixed(2)),
          pct: Math.round((mfgEm / totalLifecycle) * 100),
          color: "bg-amber-500",
        },
        {
          name: "Packaging",
          val: parseFloat(pkgEm.toFixed(2)),
          pct: Math.round((pkgEm / totalLifecycle) * 100),
          color: "bg-teal-500",
        },
        {
          name: "Transportation",
          val: parseFloat(trEm.toFixed(2)),
          pct: Math.round((trEm / totalLifecycle) * 100),
          color: "bg-indigo-500",
        },
      ].sort((a, b) => b.val - a.val),
    };
  };

  const periodStats = getPeriodStats();

  // Get current calendar month total emissions for goal comparison
  const getCurrentMonthEmissions = () => {
    const d = new Date();
    const currentMonthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthlyScans = scans.filter((s) => {
      const scanDate = new Date(s.timestamp);
      const scanMonthStr = `${scanDate.getFullYear()}-${String(scanDate.getMonth() + 1).padStart(
        2,
        "0"
      )}`;
      return scanMonthStr === currentMonthStr;
    });
    return parseFloat(
      monthlyScans.reduce((sum, s) => sum + s.rawEmissions.total_kg_co2e, 0).toFixed(2)
    );
  };

  const currentMonthEm = getCurrentMonthEmissions();
  const goalVal = profile?.monthlyGoal || 50;
  const goalPercentage = Math.min(100, Math.round((currentMonthEm / goalVal) * 100));

  const getGoalColorClass = (pct: number) => {
    if (pct >= 90) return "bg-rose-500 shadow-rose-100";
    if (pct >= 70) return "bg-amber-500 shadow-amber-100";
    return "bg-emerald-500 shadow-emerald-100";
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-slate-50 p-6">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500 font-medium">Loading Carbon Lens...</p>
      </div>
    );
  }

  // 1. Landing Screen (If not signed in)
  if (!user) {
    return (
      <div className="flex-1 flex flex-col justify-between min-h-screen bg-white relative overflow-hidden">
        {/* Decorative background shapes */}
        <div className="absolute top-[-20%] left-[-20%] w-[80%] h-[50%] rounded-full bg-emerald-50/60 blur-3xl -z-10" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[80%] h-[40%] rounded-full bg-teal-50/50 blur-3xl -z-10" />

        {/* Hero Section */}
        <div className="px-6 pt-16 pb-6 flex-1 flex flex-col justify-center items-center text-center">
          <div className="w-16 h-16 bg-gradient-to-tr from-emerald-400 to-teal-500 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-100 mb-6">
            <Leaf className="w-9 h-9 text-white" />
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 font-outfit mb-3">
            Carbon <span className="text-emerald-600">Lens</span> AI
          </h1>
          <p className="text-slate-600 max-w-sm text-base mb-8">
            Instantly decode any product's packaging carbon footprint with a single photo using Gemini Vision.
          </p>

          <div className="w-full max-w-xs space-y-4 mb-6">
            <button
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-3.5 px-6 rounded-2xl transition-all shadow-md active:scale-98"
            >
              {/* Google Icon SVG */}
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              Sign In with Google
            </button>

            {/* Quick Demo Mode Bypass */}
            <button
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold py-3 px-6 rounded-2xl transition-all border border-emerald-100"
            >
              <Sparkles className="w-4 h-4" />
              Explore Demo Instantly
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Secure connection & privacy protected</span>
          </div>
        </div>

        {/* Feature Highlights Grid */}
        <div className="bg-slate-50 border-t border-slate-100 px-6 py-8">
          <h2 className="text-xs font-bold text-slate-400 tracking-wider uppercase mb-4 text-center">
            How it works
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="flex flex-col items-center text-center">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm text-emerald-600 mb-2">
                <Camera className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-slate-800">1. Snap Photo</span>
              <span className="text-[9px] text-slate-500 leading-tight">Barcode or packaging</span>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm text-emerald-600 mb-2">
                <Sparkles className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-slate-800">2. AI Analysis</span>
              <span className="text-[9px] text-slate-500 leading-tight">Gemini decodes footprint</span>
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm text-emerald-600 mb-2">
                <Leaf className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-slate-800">3. Go Green</span>
              <span className="text-[9px] text-slate-500 leading-tight">Get eco-alternatives</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Logged-In User Dashboard
  return (
    <div className="flex-1 flex flex-col p-5 pb-8">
      {/* Header Profile Section */}
      <header className="flex justify-between items-center mb-5">
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-emerald-400 shadow-sm">
            <img
              src={
                user.photoURL ||
                "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
              }
              alt="Profile"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-medium">Personal Dashboard</span>
            <h2 className="text-lg font-bold text-slate-800 leading-tight font-outfit">
              {user.displayName?.split(" ")[0] || "Eco Friend"}
            </h2>
          </div>
        </div>

        <button
          onClick={logout}
          className="p-2.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 rounded-xl transition-all"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* Mock Mode Notification Warning */}
      {isMock && (
        <div className="mb-5 p-3.5 bg-emerald-50/75 border border-emerald-100 rounded-2xl flex gap-3 items-start">
          <ShieldAlert className="w-4.5 h-4.5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-xs font-bold text-emerald-800">Demo Storage Active</h4>
            <p className="text-[10px] text-emerald-600 leading-normal mt-0.5">
              Running locally in browser storage. Populate your `.env` to bind Firebase and live AI.
            </p>
          </div>
        </div>
      )}

      {/* Streak and Green Points Pill Grid */}
      <section className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-slate-900 text-white rounded-2xl p-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-amber-400">
              <Trophy className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold block">
                Green Points
              </span>
              <span className="text-sm font-black font-outfit">
                {profile?.greenPoints ?? 0}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-orange-50 flex items-center justify-center text-orange-500">
              <Flame className="w-4.5 h-4.5" />
            </div>
            <div>
              <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold block">
                Scan Streak
              </span>
              <span className="text-sm font-black text-slate-800 font-outfit">
                {profile?.streak ?? 0} Days
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Carbon Reduction Goal Status Widget */}
      <section className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm mb-5">
        <div className="flex justify-between items-center mb-2">
          <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1">
            <Target className="w-4 h-4 text-emerald-500" />
            Monthly Carbon Limit Goal
          </h3>
          <span className="text-[10px] font-bold text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-full">
            Goal: {goalVal} kg CO₂e
          </span>
        </div>

        <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1.5">
          <span>This Month's Footprint:</span>
          <span className={currentMonthEm > goalVal ? "text-rose-500" : "text-emerald-600"}>
            {currentMonthEm} kg CO₂e
          </span>
        </div>

        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden relative">
          <div
            className={`h-full rounded-full transition-all duration-700 shadow-inner ${getGoalColorClass(
              goalPercentage
            )}`}
            style={{ width: `${goalPercentage}%` }}
          />
        </div>
        <div className="flex justify-between text-[8px] text-slate-400 font-bold mt-1 uppercase tracking-wider">
          <span>0 kg</span>
          <span>{goalPercentage}% of maximum limit</span>
          <span>{goalVal} kg</span>
        </div>
      </section>

      {/* Aggregation Timeframe Selector Tabs */}
      <section className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm mb-5">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider font-outfit">
            Footprint Metrics
          </h3>

          <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            {(["day", "week", "month"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`text-[9px] uppercase tracking-wider font-bold py-1 px-3 rounded-lg transition-all ${
                  activeTab === tab
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                {tab === "day" ? "Today" : tab === "week" ? "Week" : "Month"}
              </button>
            ))}
          </div>
        </div>

        {/* Aggregated totals */}
        <div className="grid grid-cols-3 gap-3 mb-4 text-center">
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
              CO₂e Footprint
            </span>
            <span className="text-base font-black font-outfit text-slate-800 mt-0.5 block">
              {periodStats.footprint} kg
            </span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
              Products Logged
            </span>
            <span className="text-base font-black font-outfit text-slate-800 mt-0.5 block">
              {periodStats.count}
            </span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
              Avg Eco Score
            </span>
            <span className="text-base font-black font-outfit text-emerald-600 mt-0.5 block">
              {periodStats.avgScore || "--"}
            </span>
          </div>
        </div>

        {/* Breakdown Subsections */}
        {periodStats.count === 0 ? (
          <div className="text-center py-6 text-slate-400 text-xs font-semibold">
            No scans logged during this period
          </div>
        ) : (
          <div className="space-y-4 pt-2 border-t border-slate-50">
            {/* Category horizontal breakdown bars */}
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-2">
                Top Categories By Emissions
              </span>
              <div className="space-y-2">
                {periodStats.categories.slice(0, 3).map((cat) => (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-600">
                      <span>{cat.name}</span>
                      <span>
                        {cat.val} kg ({cat.pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-700 rounded-full"
                        style={{ width: `${cat.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Lifecycle Stages breakdown */}
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-2">
                Lifecycle Stage Distribution
              </span>
              <div className="space-y-2">
                {periodStats.lifecycle.map((stage) => (
                  <div key={stage.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-600">
                      <span>{stage.name}</span>
                      <span>
                        {stage.val} kg ({stage.pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${stage.color}`}
                        style={{ width: `${stage.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Scanner CTAs */}
      <section className="grid grid-cols-2 gap-3 mb-5">
        <Link
          href="/scan"
          className="flex items-center gap-3 p-4 bg-gradient-to-tr from-emerald-500 to-emerald-600 text-white rounded-2xl shadow-md hover:scale-[1.01] transition-all"
        >
          <div className="p-2 bg-white/10 rounded-xl">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xs font-outfit block">Scan Product</span>
            <span className="text-[9px] opacity-80 block">Barcode / Label</span>
          </div>
        </Link>

        <label className="flex items-center gap-3 p-4 bg-white border border-slate-100 text-slate-800 rounded-2xl shadow-sm cursor-pointer hover:scale-[1.01] transition-all">
          <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
          <div className="p-2 bg-slate-50 rounded-xl text-slate-600">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-xs font-outfit block text-slate-800">Upload Image</span>
            <span className="text-[9px] text-slate-400 block">From photo library</span>
          </div>
        </label>
      </section>

      {/* Gemini AI Coach Recommendations Box */}
      <section className="bg-gradient-to-tr from-slate-900 to-slate-950 text-white rounded-2xl p-4 shadow-lg mb-5 border border-slate-800 relative overflow-hidden">
        {/* Background glow overlay */}
        <div className="absolute top-[-40%] right-[-40%] w-[80%] h-[80%] rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="flex items-center gap-2 mb-3 relative z-10">
          <Sparkles className="w-4.5 h-4.5 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider font-outfit text-emerald-400">
            Gemini AI Footprint Coach
          </h3>
        </div>

        {insightsLoading ? (
          <div className="py-6 flex flex-col items-center justify-center text-slate-400 relative z-10">
            <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mb-2" />
            <span className="text-[10px] font-medium pulse-glow">Analyzing your carbon habits...</span>
          </div>
        ) : !insights ? (
          <div className="text-slate-400 text-xs py-4 text-center relative z-10">
            AI analysis unavailable. Log a scan to trigger coach.
          </div>
        ) : (
          <div className="space-y-3.5 text-xs text-slate-300 relative z-10">
            {/* Top categories breakdown summary */}
            <div>
              <span className="text-[9px] font-bold text-slate-500 uppercase block tracking-wider">
                Top Categories Impact
              </span>
              <p className="leading-relaxed mt-0.5 text-slate-200">
                {insights.topCategoriesReason}
              </p>
            </div>

            {/* High Transport warning */}
            {insights.highTransportProducts?.length > 0 && (
              <div className="p-2.5 bg-amber-500/5 border border-amber-500/10 rounded-xl flex gap-2 items-start">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[9px] font-bold text-amber-500 uppercase block tracking-wider">
                    High Logistics Miles Warning
                  </span>
                  <p className="text-[11px] leading-relaxed text-slate-300 mt-0.5">
                    {insights.highTransportReason}
                  </p>
                </div>
              </div>
            )}

            {/* Packaging circularity summary */}
            <div>
              <span className="text-[9px] font-bold text-slate-500 uppercase block tracking-wider">
                Packaging Analysis
              </span>
              <p className="leading-relaxed mt-0.5 text-slate-200">
                {insights.packagingImpactText}
              </p>
            </div>

            {/* Actions list */}
            <div className="pt-2 border-t border-slate-800">
              <span className="text-[9px] font-bold text-slate-400 uppercase block tracking-wider mb-2">
                Recommended Footprint Reductions
              </span>
              <ul className="space-y-2">
                {insights.suggestions?.map((sug: string, i: number) => (
                  <li key={i} className="flex gap-2 items-start">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="text-[11px] leading-normal text-slate-200">{sug}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Gamification Active Challenges Widget */}
      <section className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm mb-5">
        <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider font-outfit mb-3">
          Active Green Challenges
        </h3>

        <div className="space-y-3.5">
          {profile?.challenges?.map((challenge) => (
            <div
              key={challenge.id}
              className={`p-3 rounded-xl border flex flex-col justify-between transition-all ${
                challenge.completed
                  ? "bg-emerald-50/50 border-emerald-100"
                  : "bg-slate-50/50 border-slate-100"
              }`}
            >
              <div className="flex justify-between items-start mb-1.5">
                <div>
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1">
                    {challenge.completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                    {challenge.name}
                  </h4>
                  <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                    {challenge.description}
                  </p>
                </div>
                <span className="text-[9px] font-extrabold text-emerald-700 bg-emerald-100/50 px-2 py-0.5 rounded-full shrink-0">
                  +{challenge.rewardPoints} Pts
                </span>
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="w-full h-1.5 bg-slate-200/60 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      challenge.completed ? "bg-emerald-500" : "bg-slate-700"
                    }`}
                    style={{ width: `${(challenge.progress / challenge.target) * 100}%` }}
                  />
                </div>
                <div className="flex justify-between text-[8px] font-bold text-slate-400 uppercase">
                  <span>Progress</span>
                  <span>
                    {challenge.progress} / {challenge.target}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Scans Carousel */}
      <section className="flex flex-col min-h-0">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider font-outfit flex items-center gap-1">
            <History className="w-4 h-4 text-slate-400" />
            Recent Scans
          </h3>
          {scans.length > 0 && (
            <Link
              href="/history"
              className="text-xs text-emerald-600 font-bold hover:text-emerald-700 flex items-center gap-0.5"
            >
              View all <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {scans.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-100 rounded-3xl p-6 text-center text-slate-400 min-h-[160px] bg-white">
            <div className="p-3 bg-slate-50 rounded-full text-slate-300 mb-2">
              <Camera className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-slate-500">No scans logged yet</p>
            <p className="text-[10px] text-slate-400 mt-1 leading-normal max-w-xs">
              Tap "Scan Product" above to log your first product carbon footprint!
            </p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar -mx-5 px-5">
            {scans.slice(0, 5).map((scan) => (
              <Link
                key={scan.id}
                href={`/product/${scan.id}`}
                className="w-[200px] shrink-0 bg-white rounded-2xl border border-slate-100 p-3 shadow-sm hover:shadow-md transition-all flex flex-col"
              >
                <div className="relative w-full h-[110px] rounded-xl overflow-hidden mb-3 bg-slate-100">
                  <img src={scan.imageUrl} alt={scan.productName} className="w-full h-full object-cover" />
                  <div className="absolute top-2 left-2 bg-slate-900/70 backdrop-blur-md text-white text-[8px] font-bold uppercase tracking-wider py-0.5 px-2 rounded-full">
                    {scan.category}
                  </div>
                  <div
                    className={`absolute bottom-2 right-2 flex items-center justify-center w-7 h-7 rounded-full text-[10px] font-black text-white shadow-sm ${
                      scan.carbonScore.total >= 80
                        ? "bg-emerald-500"
                        : scan.carbonScore.total >= 60
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                  >
                    {scan.carbonScore.total}
                  </div>
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-800 truncate leading-snug">
                      {scan.productName}
                    </h4>
                    <span className="text-[10px] text-slate-400 font-semibold">{scan.brand}</span>
                  </div>

                  <div className="flex justify-between items-center mt-3 pt-2 border-t border-slate-50 text-[9px] text-slate-400">
                    <span>{new Date(scan.timestamp).toLocaleDateString()}</span>
                    <span className="font-bold text-emerald-600 flex items-center gap-0.5">
                      Details <ArrowRight className="w-2.5 h-2.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
