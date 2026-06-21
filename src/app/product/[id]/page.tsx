"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getScanById, ScanItem } from "@/lib/scans";
import { suggestAlternatives } from "@/lib/carbonEngine";
import { processSustainabilityReward } from "@/lib/profile";
import {
  ArrowLeft,
  Leaf,
  MapPin,
  Package,
  Layers,
  Truck,
  Flame,
  Award,
  ChevronRight,
  Info,
  CheckCircle2,
  Trophy,
  TrendingDown,
  Sparkles,
} from "lucide-react";

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [scan, setScan] = useState<ScanItem | null>(null);
  const [loading, setLoading] = useState(true);

  // Rewards tracking state
  const [pointsEarned, setPointsEarned] = useState<number | null>(null);
  const [newlyCompleted, setNewlyCompleted] = useState<string[]>([]);
  const [showToast, setShowToast] = useState(false);

  const scanId = params?.id as string;

  useEffect(() => {
    if (user && scanId) {
      getScanById(user.uid, scanId).then((item) => {
        setScan(item);
        setLoading(false);

        if (item) {
          // Process reward points for this scan!
          processSustainabilityReward(user.uid, item).then((res) => {
            if (res.pointsEarned > 0) {
              setPointsEarned(res.pointsEarned);
              setNewlyCompleted(res.completedChallenges);
              setShowToast(true);
              // Hide toast after 4 seconds
              setTimeout(() => {
                setShowToast(false);
              }, 4000);
            }
          });
        }
      });
    }
  }, [user, scanId]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-slate-50 p-6">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500 font-medium">Fetching carbon metrics...</p>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-slate-50 min-h-screen">
        <div className="w-12 h-12 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mb-4">
          <Info className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-slate-800 mb-1">Scan Not Found</h3>
        <p className="text-xs text-slate-500 mb-6 max-w-xs">
          The requested product details could not be found or you do not have permission to view them.
        </p>
        <Link
          href="/"
          className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2.5 px-6 rounded-xl transition-all shadow-md text-sm"
        >
          Return to Dashboard
        </Link>
      </div>
    );
  }

  // Determine Grade Letter based on score
  const getEcoGrade = (score: number) => {
    if (score >= 90) return { letter: "A", color: "text-emerald-500", bg: "bg-emerald-50", border: "border-emerald-200", text: "Exceptional Eco Rating" };
    if (score >= 75) return { letter: "B", color: "text-teal-500", bg: "bg-teal-50", border: "border-teal-200", text: "Low Carbon Footprint" };
    if (score >= 60) return { letter: "C", color: "text-amber-500", bg: "bg-amber-50", border: "border-amber-200", text: "Moderate Environmental Impact" };
    if (score >= 45) return { letter: "D", color: "text-orange-500", bg: "bg-orange-50", border: "border-orange-200", text: "High Carbon Footprint" };
    return { letter: "E", color: "text-rose-500", bg: "bg-rose-50", border: "border-rose-200", text: "Critical Carbon Intensity" };
  };

  const grade = getEcoGrade(scan.carbonScore.total);

  return (
    <div className="flex-1 flex flex-col bg-[#f8fafc] animate-slide-up relative">
      
      {/* Floating Reward Toast */}
      {showToast && pointsEarned && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 w-[340px] bg-slate-900 border border-slate-800 text-white rounded-2xl p-4 shadow-2xl flex items-center gap-3 animate-slide-up">
          <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-black font-outfit text-emerald-400">
              +{pointsEarned} Green Points Earned!
            </h4>
            <p className="text-[10px] text-slate-300 leading-snug mt-0.5">
              {newlyCompleted.length > 0
                ? `Completed Challenge: ${newlyCompleted.join(", ")}!`
                : "Your green choice is logged."}
            </p>
          </div>
        </div>
      )}

      {/* Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between p-4 bg-white/80 backdrop-blur-md border-b border-slate-100">
        <button
          onClick={() => router.push("/")}
          className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider font-outfit">
          Analysis Result
        </span>
        <div className="w-8 h-8" aria-hidden="true" /> {/* Balancing spacer */}
      </header>

      {/* Product Image Banner */}
      <section className="relative w-full h-[220px] bg-slate-900 overflow-hidden shadow-inner">
        <img
          src={scan.imageUrl}
          alt={scan.productName}
          className="w-full h-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
        
        {/* Floating Category Badge */}
        <div className="absolute top-4 right-4 bg-white/20 backdrop-blur-md border border-white/30 text-white text-[9px] font-extrabold uppercase tracking-wider py-1 px-3 rounded-full shadow-sm">
          {scan.category}
        </div>

        {/* Product Meta overlaid on bottom */}
        <div className="absolute bottom-4 left-4 right-4 text-white">
          <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
            {scan.brand}
          </span>
          <h1 className="text-2xl font-black font-outfit leading-tight truncate mt-0.5">
            {scan.productName}
          </h1>
        </div>
      </section>

      {/* Main Score & Grade Page Body */}
      <div className="p-5 space-y-6">
        
        {/* Core Eco Grade Card (Google Lens + Apple Health style widget) */}
        <section className={`rounded-3xl p-5 border ${grade.border} ${grade.bg} shadow-sm flex items-center gap-5`}>
          <div className="relative flex justify-center items-center shrink-0">
            <svg className="w-20 h-20">
              <circle
                className="text-slate-200/50"
                strokeWidth="8"
                stroke="currentColor"
                fill="transparent"
                r="32"
                cx="40"
                cy="40"
              />
              <circle
                className={`${grade.color} progress-ring-circle`}
                strokeWidth="8"
                strokeDasharray={`${2 * Math.PI * 32}`}
                strokeDashoffset={`${2 * Math.PI * 32 * (1 - scan.carbonScore.total / 100)}`}
                strokeLinecap="round"
                stroke="currentColor"
                fill="transparent"
                r="32"
                cx="40"
                cy="40"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className={`text-3xl font-black font-outfit leading-none ${grade.color}`}>
                {grade.letter}
              </span>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center w-full">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Eco Score: {scan.carbonScore.total} / 100
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-800 mt-0.5 leading-tight">
              {grade.text}
            </h3>
            <p className="text-[10px] text-slate-500 mt-1 leading-normal">
              Based on lifecycle analyses of source materials, transport distances, and manufacturing energy structures.
            </p>
          </div>
        </section>

        {/* Product Details Section */}
        <section className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.01)] space-y-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-slate-400" />
            Product Specifications
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex gap-2.5 items-start">
              <div className="p-1.5 bg-emerald-50 rounded-lg text-emerald-600 shrink-0 mt-0.5">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase">Manufactured</span>
                <p className="text-xs font-bold text-slate-800 mt-0.5">
                  {scan.manufacturingLocation}
                </p>
              </div>
            </div>

            <div className="flex gap-2.5 items-start">
              <div className="p-1.5 bg-teal-50 rounded-lg text-teal-600 shrink-0 mt-0.5">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase">Packaging</span>
                <p className="text-xs font-bold text-slate-800 mt-0.5 truncate" title={scan.packagingType}>
                  {scan.packagingType}
                </p>
              </div>
            </div>
          </div>

          {/* Carbon Footprint Raw Stats */}
          <div className="pt-3.5 border-t border-slate-50 flex justify-between items-center text-xs">
            <span className="text-slate-400 font-bold uppercase">Estimated CO₂e Footprint:</span>
            <span className="text-slate-800 font-black text-sm">
              {scan.rawEmissions?.total_kg_co2e ?? 0} kg
            </span>
          </div>

          {/* Ingredients list if visible */}
          {scan.ingredients && scan.ingredients.length > 0 && (
            <div className="pt-3 border-t border-slate-50">
              <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1.5">
                Ingredients Detected
              </span>
              <div className="flex flex-wrap gap-1.5">
                {scan.ingredients.map((ing, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-medium bg-slate-50 border border-slate-100 px-2 py-1 rounded-lg text-slate-600"
                  >
                    {ing}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Carbon Breakdown Metrics Card Grid (Apple Health Activity style) */}
        <section className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.01)] space-y-4">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            Impact Breakdown
          </h3>

          <div className="space-y-4">
            {/* Ingredients Impact */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-600 flex items-center gap-1">
                  <Leaf className="w-3.5 h-3.5 text-emerald-500" />
                  Ingredients Eco Impact
                </span>
                <span className="text-slate-800">{scan.carbonScore.ingredients} / 100</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${scan.carbonScore.ingredients}%` }}
                />
              </div>
            </div>

            {/* Manufacturing Impact */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-600 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-orange-500" />
                  Manufacturing Carbon Rating
                </span>
                <span className="text-slate-800">{scan.carbonScore.manufacturing} / 100</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-500 rounded-full transition-all duration-500"
                  style={{ width: `${scan.carbonScore.manufacturing}%` }}
                />
              </div>
            </div>

            {/* Packaging Recyclability */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-600 flex items-center gap-1">
                  <Package className="w-3.5 h-3.5 text-teal-500" />
                  Packaging Circularity
                </span>
                <span className="text-slate-800">{scan.carbonScore.packaging} / 100</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-500 rounded-full transition-all duration-500"
                  style={{ width: `${scan.carbonScore.packaging}%` }}
                />
              </div>
            </div>

            {/* Transportation Impact */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-600 flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-indigo-500" />
                  Shipping & Travel Footprint
                </span>
                <span className="text-slate-800">{scan.carbonScore.transportation} / 100</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                  style={{ width: `${scan.carbonScore.transportation}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Lower-Carbon & Local Alternatives */}
        <section className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.01)] space-y-4">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Eco-Friendly Alternatives
            </h3>
          </div>

          <div className="space-y-4">
            {suggestAlternatives(
              scan.productName,
              scan.category,
              scan.rawEmissions?.total_kg_co2e ?? 0.5,
              scan.carbonScore.total,
              scan.manufacturingLocation
            ).map((alt, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-all flex flex-col justify-between"
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                      {alt.brand}
                    </span>
                    <h4 className="text-xs font-extrabold text-slate-800 leading-tight">
                      {alt.productName}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {alt.isLocal ? (
                      <span className="text-[8px] font-bold text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full">
                        Local Sourced
                      </span>
                    ) : (
                      <span className="text-[8px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full">
                        Eco Package
                      </span>
                    )}
                    
                    <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center text-[10px] font-black text-white shadow-sm">
                      {alt.carbonScore}
                    </div>
                  </div>
                </div>

                <p className="text-[10px] text-slate-500 leading-normal mb-3">
                  {alt.whyBetter}
                </p>

                <div className="flex justify-between items-center pt-2.5 border-t border-slate-100 text-[10px]">
                  <div className="text-slate-400 font-bold uppercase">
                    Footprint: <span className="text-slate-700 font-black">{alt.emissions_kg} kg</span>
                  </div>

                  <div className="text-emerald-600 font-black flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-lg">
                    <TrendingDown className="w-3 h-3" />
                    Save {alt.co2Saved_kg} kg CO₂
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Eco Tips Section */}
        <section className="bg-emerald-50/50 border border-emerald-100 rounded-3xl p-5 space-y-3">
          <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-600" />
            AI Eco Recommendations
          </h3>

          <ul className="space-y-3">
            {scan.ecoTips.map((tip, idx) => (
              <li key={idx} className="flex gap-2.5 items-start">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-900 leading-normal font-medium">
                  {tip}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Bottom Actions */}
        <div className="pt-2">
          <button
            onClick={() => router.push("/")}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 px-6 rounded-2xl transition-all shadow-md text-sm text-center"
          >
            Back to Dashboard
          </button>
        </div>

      </div>
    </div>
  );
}
