"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getScans, ScanItem } from "@/lib/scans";
import {
  ArrowLeft,
  Search,
  Filter,
  ArrowUpDown,
  Calendar,
  Sparkles,
  ChevronRight,
  Leaf,
  Trash2,
} from "lucide-react";

export default function HistoryPage() {
  const { user } = useAuth();
  const [allScans, setAllScans] = useState<ScanItem[]>([]);
  const [filteredScans, setFilteredScans] = useState<ScanItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filtering States
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"date_desc" | "date_asc" | "score_desc" | "score_asc">("date_desc");

  // Get categories from scans
  const categories = ["All", ...Array.from(new Set(allScans.map((s) => s.category)))];

  useEffect(() => {
    if (user) {
      getScans(user.uid).then((items) => {
        setAllScans(items);
        setFilteredScans(items);
        setLoading(false);
      });
    }
  }, [user]);

  // Apply filters and sorting
  useEffect(() => {
    let result = [...allScans];

    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (s) =>
          s.productName.toLowerCase().includes(q) ||
          s.brand.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
      );
    }

    // 2. Category Filter
    if (selectedCategory !== "All") {
      result = result.filter((s) => s.category === selectedCategory);
    }

    // 3. Sorting
    result.sort((a, b) => {
      if (sortBy === "date_desc") return b.timestamp - a.timestamp;
      if (sortBy === "date_asc") return a.timestamp - b.timestamp;
      if (sortBy === "score_desc") return b.carbonScore.total - a.carbonScore.total;
      if (sortBy === "score_asc") return a.carbonScore.total - b.carbonScore.total;
      return 0;
    });

    setFilteredScans(result);
  }, [searchQuery, selectedCategory, sortBy, allScans]);

  const clearHistory = () => {
    if (!user) return;
    if (confirm("Are you sure you want to clear your local scan history? This action cannot be undone.")) {
      localStorage.removeItem(`scans_${user.uid}`);
      setAllScans([]);
      setFilteredScans([]);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-slate-50 p-6">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500 font-medium">Loading history...</p>
      </div>
    );
  }

  // Get score color
  const getScoreBgColor = (score: number) => {
    if (score >= 80) return "bg-emerald-500";
    if (score >= 60) return "bg-amber-500";
    return "bg-rose-500";
  };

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
          <h2 className="text-xl font-bold text-slate-800 font-outfit">Scan History</h2>
        </div>

        {allScans.length > 0 && (
          <button
            onClick={clearHistory}
            className="text-xs text-rose-500 font-semibold hover:text-rose-600 flex items-center gap-1 p-2 bg-rose-50 rounded-xl"
            title="Clear History"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </header>

      {allScans.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-100 rounded-3xl p-6 text-center text-slate-400 bg-white min-h-[300px]">
          <div className="p-4 bg-slate-50 rounded-full text-slate-300 mb-3">
            <Calendar className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-600">No scanned items found</p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs leading-normal">
            Items you scan or upload will be stored here in your personal carbon logger.
          </p>
          <Link
            href="/scan"
            className="mt-6 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2.5 px-6 rounded-xl transition-all shadow-md text-xs"
          >
            Analyze First Product
          </Link>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 space-y-4">
          
          {/* Search Input Bar */}
          <div className="relative">
            <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search products, brands, ingredients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-100 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-300 shadow-sm transition-all"
            />
          </div>

          {/* Category Pill Filters */}
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar -mx-6 px-6">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`text-[10px] font-bold uppercase tracking-wider py-1.5 px-4 rounded-full transition-all shrink-0 border ${
                  selectedCategory === cat
                    ? "bg-slate-900 text-white border-slate-950"
                    : "bg-white text-slate-500 border-slate-100 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Sorter Selection Dropdown */}
          <div className="flex justify-between items-center text-xs text-slate-400 font-bold px-1">
            <span>Showing {filteredScans.length} products</span>
            <div className="flex items-center gap-1.5 cursor-pointer text-slate-600">
              <ArrowUpDown className="w-3.5 h-3.5" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent font-bold text-xs focus:outline-none cursor-pointer"
              >
                <option value="date_desc">Latest Scans</option>
                <option value="date_asc">Oldest Scans</option>
                <option value="score_desc">Highest Eco Score</option>
                <option value="score_asc">Lowest Eco Score</option>
              </select>
            </div>
          </div>

          {/* Scan Cards List */}
          {filteredScans.length === 0 ? (
            <div className="text-center py-12 text-slate-400 font-medium text-xs">
              No products match your filters
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto no-scrollbar flex-1 pb-4">
              {filteredScans.map((scan) => (
                <Link
                  key={scan.id}
                  href={`/product/${scan.id}`}
                  className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-slate-100 hover:shadow-md hover:border-slate-200 transition-all shadow-sm"
                >
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                    <img
                      src={scan.imageUrl}
                      alt={scan.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">
                      {scan.brand}
                    </span>
                    <h4 className="text-xs font-black text-slate-800 truncate leading-snug">
                      {scan.productName}
                    </h4>
                    <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">
                      {new Date(scan.timestamp).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Circular Score Badge */}
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col items-end">
                      <span className="text-[9px] text-slate-400 font-bold uppercase leading-none">
                        Eco Score
                      </span>
                      <span className="text-xs font-black text-slate-700 mt-0.5">
                        {scan.carbonScore.total}/100
                      </span>
                    </div>
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0 ${getScoreBgColor(
                        scan.carbonScore.total
                      )}`}
                    >
                      {scan.carbonScore.total}
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
