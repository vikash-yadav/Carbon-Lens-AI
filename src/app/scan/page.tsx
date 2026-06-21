"use client";

import React, { useEffect, useRef, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { saveScan } from "@/lib/scans";
import { isFirebaseMock, storage } from "@/lib/firebase";
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import {
  Camera,
  Upload,
  ArrowLeft,
  X,
  Sparkles,
  RefreshCw,
  AlertCircle,
  FileImage,
} from "lucide-react";

type ScanState = "idle" | "camera_initializing" | "camera_active" | "capturing" | "analyzing" | "error";

function ScanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [scanState, setScanState] = useState<ScanState>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [loadingStep, setLoadingStep] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stop camera stream helper
  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  }, [stream]);

  // Initialize Camera
  const startCamera = async () => {
    setErrorMessage("");
    setScanState("camera_initializing");
    try {
      if (stream) stopCamera();

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 720 },
          height: { ideal: 1280 },
        },
        audio: false,
      });

      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setScanState("camera_active");
    } catch (err: any) {
      console.error("Camera access denied or failed:", err);
      setErrorMessage("Could not access your camera. Please check permissions or upload an image instead.");
      setScanState("error");
    }
  };

  // Process and analyze image
  const processImage = async (base64Image: string) => {
    if (!user) {
      setErrorMessage("You must be logged in to scan products.");
      setScanState("error");
      return;
    }

    setScanState("analyzing");
    setLoadingStep("Uploading image securely...");

    try {
      let finalImageUrl = "";

      // 1. Upload to Firebase Storage or use mock data URL
      if (!isFirebaseMock && storage) {
        const fileRef = ref(storage, `users/${user.uid}/scans/${Date.now()}.jpg`);
        const rawBase64 = base64Image.replace(/^data:image\/\w+;base64,/, "");
        await uploadString(fileRef, rawBase64, "base64", {
          contentType: "image/jpeg",
        });
        finalImageUrl = await getDownloadURL(fileRef);
      } else {
        finalImageUrl = base64Image;
      }

      setLoadingStep("Sending coordinates to Gemini AI...");

      // 2. Call the server action route `/api/analyze`
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image: base64Image,
          mimeType: "image/jpeg",
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Gemini vision failed to parse image");
      }

      const analysisResult = await response.json();

      setLoadingStep("Saving analysis to sustainability logs...");

      // 3. Save details to Firestore/local storage
      const savedItem = await saveScan(user.uid, {
        imageUrl: finalImageUrl,
        productName: analysisResult.productName || "Unknown Product",
        brand: analysisResult.brand || "Unknown Brand",
        category: analysisResult.category || "General",
        ingredients: analysisResult.ingredients || [],
        manufacturingLocation: analysisResult.manufacturingLocation || "Unknown",
        packagingType: analysisResult.packagingType || "Unknown Packaging",
        carbonScore: {
          total: Number(analysisResult.carbonScore?.total) || 50,
          ingredients: Number(analysisResult.carbonScore?.ingredients) || 50,
          manufacturing: Number(analysisResult.carbonScore?.manufacturing) || 50,
          packaging: Number(analysisResult.carbonScore?.packaging) || 50,
          transportation: Number(analysisResult.carbonScore?.transportation) || 50,
        },
        rawEmissions: {
          total_kg_co2e: Number(analysisResult.rawEmissions?.total_kg_co2e) || 0.5,
          ingredients_kg: Number(analysisResult.rawEmissions?.ingredients_kg) || 0.2,
          manufacturing_kg: Number(analysisResult.rawEmissions?.manufacturing_kg) || 0.1,
          packaging_kg: Number(analysisResult.rawEmissions?.packaging_kg) || 0.1,
          transportation_kg: Number(analysisResult.rawEmissions?.transportation_kg) || 0.1,
        },
        ecoTips: analysisResult.ecoTips || ["No eco tips available for this item."],
      });

      setLoadingStep("Redirecting...");
      stopCamera();

      // Redirect to product detailed analysis page
      router.push(`/product/${savedItem.id}`);
    } catch (err: any) {
      console.error("Analysis failed:", err);
      setErrorMessage(err.message || "Failed to analyze product. Please try again with a clearer image.");
      setScanState("error");
    }
  };

  // Capture photo from video stream
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");

      if (ctx) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 1136;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const base64Data = canvas.toDataURL("image/jpeg", 0.6);
        processImage(base64Data);
      }
    }
  };

  // Handle uploaded image file
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      processImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Check for uploaded file redirection from Home Dashboard
  useEffect(() => {
    const pendingScan = sessionStorage.getItem("pending_scan_image");
    if (pendingScan && searchParams.get("source") === "upload") {
      sessionStorage.removeItem("pending_scan_image");
      processImage(pendingScan);
    } else {
      startCamera();
    }

    return () => {
      stopCamera();
    };
  }, [searchParams]);

  return (
    <div className="flex-1 flex flex-col bg-slate-950 relative min-h-screen text-white">
      {/* Top Header */}
      <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between p-4 bg-gradient-to-b from-black/60 to-transparent">
        <button
          onClick={() => {
            stopCamera();
            router.push("/");
          }}
          className="p-2 bg-black/30 backdrop-blur-md rounded-full text-white hover:bg-black/50 transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-sm font-bold tracking-wider font-outfit uppercase">
          AI Carbon Scanner
        </span>
        <button
          onClick={() => {
            stopCamera();
            router.push("/");
          }}
          className="p-2 bg-black/30 backdrop-blur-md rounded-full text-white hover:bg-black/50 transition-all"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Hidden Canvas for capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Main Scanner Window */}
      <div className="flex-1 flex items-center justify-center relative overflow-hidden">
        {scanState === "camera_active" && (
          <div className="w-full h-full relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover absolute inset-0"
            />

            {/* Google Lens styled scanning target overlays */}
            <div className="absolute inset-0 border-[32px] border-slate-950/70 pointer-events-none flex items-center justify-center">
              <div className="w-[280px] h-[340px] border-2 border-white/60 rounded-3xl relative">
                {/* Laser lines */}
                <div className="absolute left-0 right-0 scanner-laser pointer-events-none" />
                {/* Camera guides */}
                <div className="absolute top-4 left-4 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
                <div className="absolute top-4 right-4 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
                <div className="absolute bottom-4 left-4 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
                <div className="absolute bottom-4 right-4 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />
              </div>
            </div>

            {/* Tap instruction */}
            <p className="absolute bottom-28 left-0 right-0 text-center text-xs font-semibold text-slate-200/90 pointer-events-none">
              Align product label or barcode in center
            </p>
          </div>
        )}

        {/* Camera loading state */}
        {scanState === "camera_initializing" && (
          <div className="flex flex-col items-center justify-center text-center p-6">
            <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-sm font-medium text-slate-400">Initializing device lens...</p>
          </div>
        )}

        {/* AI analyzing overlay */}
        {scanState === "analyzing" && (
          <div className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center text-center p-6 z-40">
            <div className="relative mb-6">
              <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center animate-pulse">
                <Sparkles className="w-10 h-10 text-emerald-400" />
              </div>
              <div className="absolute inset-0 border-2 border-emerald-500/30 rounded-full animate-ping" />
            </div>

            <h3 className="text-xl font-bold font-outfit text-white mb-2">Analyzing Product</h3>
            <p className="text-sm text-emerald-400 font-semibold animate-pulse-glow mb-4">
              {loadingStep}
            </p>
            <p className="text-xs text-slate-500 max-w-xs leading-normal">
              Gemini is matching packaging structures and ingredients to estimate carbon equivalents.
            </p>
          </div>
        )}

        {/* Error / Fallback Upload view */}
        {scanState === "error" && (
          <div className="flex flex-col items-center justify-center text-center p-6 max-w-sm">
            <div className="w-12 h-12 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-200 mb-2">Scan Failed</h3>
            <p className="text-xs text-slate-400 mb-6 leading-relaxed">
              {errorMessage}
            </p>

            <div className="w-full space-y-3">
              <button
                onClick={startCamera}
                className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 px-4 rounded-2xl transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                Retry Camera Setup
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 px-4 rounded-2xl transition-all shadow-md"
              >
                <Upload className="w-4 h-4" />
                Upload Photo from Device
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Camera Capture Bar Controls */}
      {scanState === "camera_active" && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-6 flex justify-between items-center z-30">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
          >
            <FileImage className="w-5 h-5" />
            <span className="text-[10px] font-bold uppercase">Gallery</span>
          </button>

          {/* Trigger capture */}
          <button
            onClick={capturePhoto}
            className="w-18 h-18 bg-white rounded-full flex items-center justify-center border-4 border-slate-600/40 hover:scale-105 active:scale-95 transition-all shadow-lg"
          >
            <div className="w-14 h-14 bg-emerald-50 rounded-full border-2 border-white flex items-center justify-center shadow-inner hover:bg-emerald-400 transition-colors" />
          </button>

          <button
            onClick={startCamera}
            className="flex flex-col items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
          >
            <RefreshCw className="w-5 h-5" />
            <span className="text-[10px] font-bold uppercase">Flip</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function ScanPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-slate-950 p-6 text-white">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-medium text-slate-400">Loading scanner...</p>
      </div>
    }>
      <ScanContent />
    </Suspense>
  );
}
