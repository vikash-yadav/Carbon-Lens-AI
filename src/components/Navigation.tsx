"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Scan, History, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function Navigation() {
  const pathname = usePathname();
  const { user } = useAuth();

  // If user is not logged in, don't show the navigation bar
  if (!user) return null;

  // Don't show bottom navigation on the scanner page itself to maximize camera viewport space
  if (pathname === "/scan") return null;

  const isActive = (path: string) => {
    if (path === "/" && pathname === "/") return true;
    if (path !== "/" && pathname?.startsWith(path)) return true;
    return false;
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 mx-auto max-w-md bg-white/90 backdrop-blur-md border-t border-slate-100 flex items-center justify-around py-3 px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.03)] rounded-t-2xl">
      <Link
        href="/"
        className={`flex flex-col items-center gap-1 transition-colors ${
          isActive("/") ? "text-emerald-600" : "text-slate-400 hover:text-slate-600"
        }`}
      >
        <Home className="w-5 h-5" />
        <span className="text-[10px] font-medium">Home</span>
      </Link>

      <Link
        href="/history"
        className={`flex flex-col items-center gap-1 transition-colors ${
          isActive("/history") ? "text-emerald-600" : "text-slate-400 hover:text-slate-600"
        }`}
      >
        <History className="w-5 h-5" />
        <span className="text-[10px] font-medium">History</span>
      </Link>

      {/* Floating Center Scan Button */}
      <div className="relative -top-5">
        <Link
          href="/scan"
          className="flex items-center justify-center w-14 h-14 bg-gradient-to-tr from-emerald-500 to-teal-600 text-white rounded-full shadow-[0_4px_15px_rgba(16,185,129,0.3)] hover:scale-105 active:scale-95 transition-all duration-200 border-4 border-white"
        >
          <Scan className="w-6 h-6" />
        </Link>
        <span className="absolute left-1/2 -translate-x-1/2 top-15 text-[10px] font-semibold text-slate-500 whitespace-nowrap">
          Scan
        </span>
      </div>

      <div className="w-12 h-6" aria-hidden="true" /> {/* Spacer for center button */}

      <Link
        href="/profile"
        className={`flex flex-col items-center gap-1 transition-colors ${
          isActive("/profile") ? "text-emerald-600" : "text-slate-400 hover:text-slate-600"
        }`}
      >
        <User className="w-5 h-5" />
        <span className="text-[10px] font-medium">Profile</span>
      </Link>
    </nav>
  );
}
