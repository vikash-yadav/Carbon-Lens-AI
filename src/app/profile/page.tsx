"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getScans, ScanItem } from "@/lib/scans";
import { getUserProfile, saveUserProfile, updateCarbonGoal, UserProfile, MonthlyReport } from "@/lib/profile";
import {
  ArrowLeft,
  Award,
  ShieldCheck,
  ShieldAlert,
  LogOut,
  ChevronRight,
  Leaf,
  Activity,
  Zap,
  HelpCircle,
  Trophy,
  Flame,
  Target,
  ClipboardList,
  Calendar,
  X,
  Sparkles,
} from "lucide-react";

interface BadgeType {
  id: string;
  name: string;
  desc: string;
  requirement: string;
  icon: string;
  unlocked: boolean;
}

export default function ProfilePage() {
  const { user, logout, isMock } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [scans, setScans] = useState<ScanItem[]>([]);
  const [scanCount, setScanCount] = useState(0);
  const [avgScore, setAvgScore] = useState(0);

  // Goal editing state
  const [editingGoal, setEditingGoal] = useState(false);
  const [tempGoal, setTempGoal] = useState(50);

  // Report viewing states
  const [selectedReport, setSelectedReport] = useState<MonthlyReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Set up Achievements/Badges
  const [badges, setBadges] = useState<BadgeType[]>([
    {
      id: "scholar",
      name: "Eco Scholar",
      desc: "Logged your first product scan",
      requirement: "Scan 1 product",
      icon: "🎓",
      unlocked: false,
    },
    {
      id: "low_carbon",
      name: "Carbon Cutter",
      desc: "Scanned an item with a Carbon Score >= 80",
      requirement: "Scan high-sustainability item",
      icon: "🍃",
      unlocked: false,
    },
    {
      id: "collector",
      name: "Green Auditor",
      desc: "Successfully scanned at least 5 products",
      requirement: "Scan 5 products",
      icon: "📊",
      unlocked: false,
    },
    {
      id: "zero_waste",
      name: "Zero-Waste Warrior",
      desc: "Scanned a product with cardboard packaging",
      requirement: "Scan paper-packaged item",
      icon: "📦",
      unlocked: false,
    },
  ]);

  useEffect(() => {
    if (user) {
      // Load scans
      getScans(user.uid).then((items) => {
        setScans(items);
        setScanCount(items.length);
        if (items.length > 0) {
          const avg = Math.round(
            items.reduce((acc, item) => acc + item.carbonScore.total, 0) / items.length
          );
          setAvgScore(avg);

          // Update badges state based on user scan data
          setBadges((prevBadges) =>
            prevBadges.map((badge) => {
              let unlocked = false;
              if (badge.id === "scholar") unlocked = items.length >= 1;
              if (badge.id === "collector") unlocked = items.length >= 5;
              if (badge.id === "low_carbon") unlocked = items.some((i) => i.carbonScore.total >= 80);
              if (badge.id === "zero_waste")
                unlocked = items.some(
                  (i) =>
                    i.packagingType?.toLowerCase().includes("cardboard") ||
                    i.packagingType?.toLowerCase().includes("paper")
                );
              return { ...badge, unlocked };
            })
          );
        }
      });

      // Load Profile
      getUserProfile(user.uid).then((p) => {
        setProfile(p);
        setTempGoal(p.monthlyGoal || 50);
      });
    }
  }, [user]);

  const handleGoalSave = async () => {
    if (!user || !profile) return;
    const updated = await updateCarbonGoal(user.uid, tempGoal);
    setProfile(updated);
    setEditingGoal(false);
  };

  // Compile unique months with scans to select from
  const getUniqueScanMonths = () => {
    const months = new Set<string>();
    scans.forEach((s) => {
      const d = new Date(s.timestamp);
      months.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    });
    return Array.from(months).sort().reverse();
  };

  const availableMonths = getUniqueScanMonths();

  const handleViewReport = async (monthStr: string) => {
    if (!user) return;
    setReportLoading(true);

    // Check if report already compiled
    const existing = profile?.monthlyReports?.find((r) => r.month === monthStr);
    if (existing) {
      setSelectedReport(existing);
      setReportLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scans, month: monthStr }),
      });
      if (!res.ok) throw new Error("Report generation failed");
      const report: MonthlyReport = await res.json();

      if (profile) {
        const updatedReports = [...(profile.monthlyReports || []), report];
        const updatedProfile = { ...profile, monthlyReports: updatedReports };
        await saveUserProfile(user.uid, updatedProfile);
        setProfile(updatedProfile);
        setSelectedReport(report);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to generate report. Please try again.");
    } finally {
      setReportLoading(false);
    }
  };

  const formatMonthName = (monthStr: string) => {
    const [year, month] = monthStr.split("-");
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  };

  if (!user) return null;

  return (
    <div className="flex-1 flex flex-col p-6 pb-28">
      {/* Top Header */}
      <header className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 bg-white border border-slate-100 hover:bg-slate-50 rounded-xl text-slate-700 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h2 className="text-xl font-bold text-slate-800 font-outfit">My Eco Profile</h2>
        </div>

        <button
          onClick={logout}
          className="text-xs text-rose-500 font-semibold hover:text-rose-600 flex items-center gap-1 p-2 bg-rose-50 rounded-xl transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </header>

      {/* User Header Profile Card */}
      <section className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm flex flex-col items-center text-center mb-6">
        <div className="relative w-20 h-20 rounded-full overflow-hidden border-4 border-emerald-400 shadow-md mb-3">
          <img
            src={
              user.photoURL ||
              "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
            }
            alt="Avatar"
            className="w-full h-full object-cover"
          />
        </div>

        <h3 className="text-lg font-bold text-slate-800 font-outfit">
          {user.displayName || "Eco Friend"}
        </h3>
        <p className="text-xs text-slate-400 mb-4">{user.email}</p>

        {/* Gamified stats badges */}
        <div className="flex gap-2.5 mb-2.5">
          <span className="flex items-center gap-1 text-[10px] font-black text-white bg-slate-900 px-3 py-1 rounded-full shadow-sm">
            <Trophy className="w-3 h-3 text-amber-400" />
            {profile?.greenPoints || 0} Points
          </span>
          <span className="flex items-center gap-1 text-[10px] font-black text-slate-700 bg-orange-50 border border-orange-100 px-3 py-1 rounded-full">
            <Flame className="w-3 h-3 text-orange-500" />
            {profile?.streak || 0} Streak
          </span>
        </div>

        {/* Stats metrics row */}
        <div className="grid grid-cols-2 gap-4 w-full mt-4 pt-4 border-t border-slate-50">
          <div className="text-center">
            <span className="text-xl font-black text-slate-800 font-outfit block">
              {scanCount}
            </span>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
              Scans Logged
            </span>
          </div>

          <div className="text-center border-l border-slate-50">
            <span className="text-xl font-black text-slate-800 font-outfit block">
              {avgScore || "--"}
            </span>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
              Avg Eco Score
            </span>
          </div>
        </div>
      </section>

      {/* Monthly Target Goal Settings Card */}
      <section className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm mb-6 space-y-3">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <Target className="w-4 h-4 text-emerald-500" />
            Carbon Reduction Goal
          </h3>
          {!editingGoal ? (
            <button
              onClick={() => setEditingGoal(true)}
              className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100"
            >
              Adjust Limit
            </button>
          ) : (
            <div className="flex gap-1">
              <button
                onClick={handleGoalSave}
                className="text-[10px] font-bold text-white bg-slate-900 px-2.5 py-1 rounded-lg"
              >
                Save
              </button>
              <button
                onClick={() => {
                  setTempGoal(profile?.monthlyGoal || 50);
                  setEditingGoal(false);
                }}
                className="text-[10px] font-bold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-150"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {editingGoal ? (
          <div className="space-y-2 pt-1">
            <div className="flex justify-between text-xs font-bold text-slate-600">
              <span>Limit: {tempGoal} kg CO₂e / Month</span>
            </div>
            <input
              type="range"
              min="10"
              max="200"
              step="5"
              value={tempGoal}
              onChange={(e) => setTempGoal(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
            <p className="text-[9px] text-slate-400 leading-normal">
              Lowering your monthly limit encourages choosing carbon-friendly alternatives. Typical footprints are 40-70 kg CO₂e.
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-500 leading-relaxed pt-0.5">
            Your maximum allowed monthly carbon footprint is capped at{" "}
            <span className="font-bold text-slate-800">{profile?.monthlyGoal || 50} kg CO₂e</span>. Progress is tracked on your dashboard.
          </p>
        )}
      </section>

      {/* Monthly Sustainability Reports Drawer */}
      <section className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm mb-6 space-y-3">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
          <ClipboardList className="w-4 h-4 text-emerald-500" />
          Sustainability Reports
        </h3>

        {availableMonths.length === 0 ? (
          <p className="text-xs text-slate-400 py-2 leading-relaxed">
            No report data compiled yet. Complete scans to initialize available months.
          </p>
        ) : (
          <div className="space-y-2.5 pt-1">
            {availableMonths.map((mStr) => {
              const compiled = profile?.monthlyReports?.find((r) => r.month === mStr);
              return (
                <button
                  key={mStr}
                  onClick={() => handleViewReport(mStr)}
                  disabled={reportLoading}
                  className="w-full flex justify-between items-center p-3 rounded-2xl border border-slate-50 hover:bg-slate-50 hover:border-slate-100 transition-all text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-800 block">
                        {formatMonthName(mStr)}
                      </span>
                      <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider mt-0.5">
                        {compiled ? "Compiled Report" : "Awaiting compilation"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {compiled && (
                      <div className="w-6 h-6 rounded-full bg-emerald-500 text-white font-black text-[9px] flex items-center justify-center shrink-0">
                        {compiled.grade}
                      </div>
                    )}
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Monthly Report Detail Modal Card */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl border-t border-slate-100 shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto animate-slide-up">
            <button
              onClick={() => setSelectedReport(null)}
              className="absolute top-4 right-4 p-2 bg-slate-100 hover:bg-slate-200 rounded-full text-slate-700 transition-all"
            >
              <X className="w-4.5 h-4.5" />
            </button>

            <div className="flex items-center gap-2.5 mb-5">
              <ClipboardList className="w-5 h-5 text-emerald-500" />
              <h3 className="text-base font-black font-outfit text-slate-800">
                {formatMonthName(selectedReport.month)} Summary
              </h3>
            </div>

            {/* Aggregated dashboard stats for report */}
            <div className="grid grid-cols-3 gap-3 mb-6 text-center">
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
                  Grade Awarded
                </span>
                <span className="text-xl font-black font-outfit text-emerald-600 mt-1 block">
                  {selectedReport.grade}
                </span>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
                  Log Count
                </span>
                <span className="text-xl font-black font-outfit text-slate-800 mt-1 block">
                  {selectedReport.scansCount}
                </span>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
                  Emissions Sum
                </span>
                <span className="text-xl font-black font-outfit text-slate-800 mt-1 block">
                  {selectedReport.totalEmissions} kg
                </span>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex justify-between items-center py-2.5 border-b border-slate-100">
                <span className="text-slate-500 font-bold uppercase text-[9px] tracking-wider">
                  Top Emission Driver:
                </span>
                <span className="text-slate-800 font-black">{selectedReport.topCategory}</span>
              </div>

              {/* AI summary block */}
              <div className="bg-gradient-to-tr from-slate-900 to-slate-950 text-white rounded-2xl p-4 border border-slate-800 relative overflow-hidden">
                <div className="absolute top-[-30%] right-[-30%] w-36 h-36 rounded-full bg-emerald-500/10 blur-2xl" />
                <div className="flex items-center gap-1.5 mb-2.5 text-emerald-400">
                  <Sparkles className="w-4 h-4" />
                  <span className="text-[9px] font-black uppercase tracking-wider font-outfit">
                    Gemini AI Summary
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-200">
                  {selectedReport.aiSummary}
                </p>
              </div>
            </div>

            <button
              onClick={() => setSelectedReport(null)}
              className="w-full mt-6 bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-6 rounded-2xl transition-all shadow-md text-xs text-center"
            >
              Close Report
            </button>
          </div>
        </div>
      )}

      {/* Loading overlay for generating reports */}
      {reportLoading && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white rounded-3xl p-6 shadow-xl flex flex-col items-center justify-center text-center max-w-xs border border-slate-100">
            <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4" />
            <h4 className="text-sm font-bold text-slate-800">Generating Report</h4>
            <p className="text-[10px] text-slate-400 mt-1 leading-normal">
              Gemini AI is compiling your monthly performance summaries...
            </p>
          </div>
        </div>
      )}

      {/* Gamified Achievements Grid */}
      <section className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm space-y-4 mb-6">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
          <Award className="w-4 h-4 text-emerald-500" />
          Eco Badges Earned
        </h3>

        <div className="grid grid-cols-2 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`p-3 rounded-2xl border transition-all text-center flex flex-col items-center justify-between min-h-[120px] ${
                badge.unlocked
                  ? "bg-emerald-50/50 border-emerald-100 text-slate-800"
                  : "bg-slate-50/50 border-slate-100 text-slate-400"
              }`}
            >
              <div
                className={`text-2xl w-10 h-10 rounded-full flex items-center justify-center mb-1.5 ${
                  badge.unlocked ? "bg-white shadow-sm" : "grayscale opacity-50 bg-slate-100"
                }`}
              >
                {badge.icon}
              </div>

              <div>
                <h4 className="text-[11px] font-bold leading-tight">{badge.name}</h4>
                <p className="text-[9px] leading-snug mt-0.5 opacity-85">
                  {badge.unlocked ? badge.desc : badge.requirement}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Platform Integration Diagnostics Panel */}
      <section className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-slate-400" />
          Connection Status
        </h3>

        <div className="space-y-2.5 pt-1 text-xs">
          {/* Firebase Diagnostic */}
          <div className="flex justify-between items-center pb-2 border-b border-slate-50">
            <span className="text-slate-500 font-medium">Firebase Platform:</span>
            {isMock ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-100">
                <ShieldAlert className="w-3 h-3" />
                Local Storage Mode
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
                <ShieldCheck className="w-3 h-3" />
                Connected Cloud
              </span>
            )}
          </div>

          {/* Gemini AI Diagnostic */}
          <div className="flex justify-between items-center pb-2 border-b border-slate-50">
            <span className="text-slate-500 font-medium">Gemini Vision model:</span>
            {isMock ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-100">
                <Zap className="w-3 h-3" />
                Simulator AI
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
                <ShieldCheck className="w-3 h-3" />
                Live API Active
              </span>
            )}
          </div>

          {/* Guidelines info */}
          <div className="bg-slate-50 rounded-xl p-3 flex gap-2 items-start mt-2">
            <HelpCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p className="text-[10px] text-slate-500 leading-normal">
              To connect to a live Firebase cloud or use the production Gemini Vision model, fill in the correct API credentials inside the `.env.local` file in your project root.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
