import React, { useEffect, useState } from 'react';
import { useSocket, Gate } from '../context/SocketContext';
import { Smartphone, QrCode, AlertCircle, Compass, Headphones, Volume2, Globe, Sparkles } from 'lucide-react';

export const MobileAppMockup: React.FC = () => {
  const { gates, notifications, status } = useSocket();
  const [lang, setLang] = useState<'EN' | 'HI' | 'TA'>('EN');
  const [accessibilityMode, setAccessibilityMode] = useState(false);
  const [voiceActive, setVoiceActive] = useState(true);

  // Default Assigned Gate: Gate A, but if Gate A is LOCKED or REROUTED, dynamically route to Gate B
  const [assignedGate, setAssignedGate] = useState<Gate | null>(null);

  // Translations
  const t = {
    EN: {
      appName: "Stadium Fan Connect",
      welcome: "Welcome, Vikas!",
      seat: "Seat: Block C - Row 12, Seat 45",
      gateText: "Assigned Gate Entrance:",
      queueTime: "Estimated Queue Wait Time:",
      routingText: "Dynamic Navigation Route:",
      statusText: "Stadium Safety Level:",
      normal: "Normal (Operations Clear)",
      warning: "Warning (Action Needed)",
      evacuation: "CRITICAL EVACUATION",
      notificationTitle: "Local Safety Broadcast",
      ttsAnnouncement: "Speech announcement active",
      highContrast: "Accessibility Contrast",
      voiceAssist: "Voice Alerts",
      routeDescriptionNormal: "Exit the parking lot and walk along East Boulevard to Gate A.",
      routeDescriptionRedirect: "Gate A is congested. Follow green LED arrows to Gate B. Flow is light.",
      routeDescriptionEvacuate: "Emergency evacuation! Exit stadium through nearest exit, Gate E/F. Avoid north wings."
    },
    HI: {
      appName: "स्टेडियम फैन कनेक्ट",
      welcome: "स्वागत है, विकास!",
      seat: "सीट: ब्लॉक सी - पंक्ति 12, सीट 45",
      gateText: "आवंटित गेट प्रवेश:",
      queueTime: "अनुमानित कतार प्रतीक्षा समय:",
      routingText: "गतिशील नेविगेशन मार्ग:",
      statusText: "स्टेडियम सुरक्षा स्तर:",
      normal: "सामान्य (संचालन स्पष्ट)",
      warning: "चेतावनी (कार्रवाई आवश्यक)",
      evacuation: "महत्वपूर्ण आपातकालीन निकासी",
      notificationTitle: "स्थानीय सुरक्षा प्रसारण",
      ttsAnnouncement: "भाषण घोषणा सक्रिय",
      highContrast: "एक्सेसिबिलिटी कंट्रास्ट",
      voiceAssist: "ध्वनि सचेत",
      routeDescriptionNormal: "पार्किंग स्थल से बाहर निकलें और ईस्ट बुलेवार्ड के साथ गेट ए तक चलें।",
      routeDescriptionRedirect: "गेट ए अवरुद्ध है। गेट बी के लिए हरे रंग के तीर का पालन करें।",
      routeDescriptionEvacuate: "आपातकालीन निकासी! निकटतम गेट ई/एफ से बाहर निकलें। उत्तर विंग से बचें।"
    },
    TA: {
      appName: "ஸ்டேடியம் ஃபேன் கனெக்ட்",
      welcome: "வரவேற்கிறோம், விகாஸ்!",
      seat: "இருக்கை: தொகுதி சி - வரிசை 12, இருக்கை 45",
      gateText: "ஒதுக்கப்பட்ட கேட் நுழைவு:",
      queueTime: "மதிப்பிடப்பட்ட வரிசை காத்திருப்பு நேரம்:",
      routingText: "மாறும் வழிசெலுத்தல் பாதை:",
      statusText: "ஸ்டேடியம் பாதுகாப்பு நிலை:",
      normal: "சாதாரண (செயல்பாடுகள் தெளிவு)",
      warning: "எச்சரிக்கை (நடவடிக்கை தேவை)",
      evacuation: "முக்கிய வெளியேற்றம்",
      notificationTitle: "உள்ளூர் பாதுகாப்பு ஒளிபரப்பு",
      ttsAnnouncement: "பேச்சு அறிவிப்பு செயலில் உள்ளது",
      highContrast: "அணுகல் மாறுபாடு",
      voiceAssist: "குரல் விழிப்பூட்டல்கள்",
      routeDescriptionNormal: "பார்க்கிங் பகுதியில் இருந்து வெளியேறி, கிழக்கு பவுல்வர்டு வழியாக கேட் ஏ-க்கு செல்லவும்.",
      routeDescriptionRedirect: "கேட் ஏ நெரிசலாக உள்ளது. கேட் பி-க்கு பச்சை நிற எல்.இ.டி அம்புகளைப் பின்தொடரவும்.",
      routeDescriptionEvacuate: "அவசர வெளியேற்றம்! அருகிலுள்ள கேட் ஈ/எஃப் வழியாக வெளியேறவும். வடக்கு பகுதிகளை தவிர்க்கவும்."
    }
  }[lang];

  // Dynamic gate assignment logic
  useEffect(() => {
    if (gates.length > 0) {
      const gateA = gates.find(g => g.id === 'gate_a');
      const gateB = gates.find(g => g.id === 'gate_b');
      
      // If Gate A is locked or rerouted, dynamically switch assignment to B
      if (gateA && (gateA.status === 'LOCKED' || gateA.status === 'REROUTED')) {
        setAssignedGate(gateB || null);
      } else {
        setAssignedGate(gateA || null);
      }
    }
  }, [gates]);

  // Speech Synthesis for Accessibility Voice Alerts
  useEffect(() => {
    if (notifications.length > 0 && voiceActive) {
      const latestNotif = notifications[0];
      if (latestNotif.severity === 'CRITICAL' || latestNotif.severity === 'HIGH') {
        const textToSpeak = `${latestNotif.title}. ${latestNotif.body}`;
        
        // Cancel active speeches first
        window.speechSynthesis?.cancel();
        
        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        
        // Select appropriate locale voice if available
        if (lang === 'HI') utterance.lang = 'hi-IN';
        else if (lang === 'TA') utterance.lang = 'ta-IN';
        else utterance.lang = 'en-US';

        window.speechSynthesis?.speak(utterance);
      }
    }
  }, [notifications, voiceActive, lang]);

  // Estimate wait time based on density
  const getQueueWaitTime = (density: number) => {
    if (density < 0.2) return "1-3 mins (Very Light)";
    if (density < 0.5) return "4-8 mins (Light)";
    if (density < 0.8) return "10-15 mins (Moderate)";
    return "20-25 mins (Heavy Delay)";
  };

  const getSystemStatusColor = () => {
    switch (status.system_status) {
      case 'NORMAL': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      case 'WARNING': return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      case 'EVACUATION': return 'text-rose-400 bg-rose-500/10 border-rose-500/20 border animate-pulse';
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-[580px] py-2">
      {/* Phone Case Frame */}
      <div className={`w-[290px] h-[550px] rounded-[40px] border-[8px] border-slate-800 bg-[#070b13] flex flex-col justify-between overflow-hidden shadow-2xl relative ${
        accessibilityMode ? 'border-amber-400/50 bg-[#000]' : ''
      }`}>
        
        {/* Dynamic Notch */}
        <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-28 h-4 bg-slate-800 rounded-b-xl z-20 flex justify-center items-center">
          <div className="w-3 h-3 rounded-full bg-black/60 mr-2" />
          <div className="w-1.5 h-1.5 rounded-full bg-black/80" />
        </div>

        {/* Dynamic Phone Header */}
        <div className="px-4 pt-6 pb-2 border-b border-white/5 bg-slate-950/40 flex justify-between items-center text-[10px] text-slate-400">
          <span className="font-semibold">14:20 🏟️</span>
          <span className="font-bold flex items-center gap-1">5G <Smartphone className="w-3 h-3" /></span>
        </div>

        {/* Content View */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-hide text-xs">
          {/* Main heading */}
          <div className="flex justify-between items-center">
            <div>
              <h4 className="font-bold text-white leading-tight">{t.appName}</h4>
              <p className="text-[10px] text-slate-400">{t.welcome}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <select 
                value={lang} 
                onChange={(e) => setLang(e.target.value as any)}
                className="bg-transparent text-[10px] border border-white/10 rounded px-1 py-0.5 text-slate-300 focus:outline-none"
              >
                <option value="EN">EN</option>
                <option value="HI">HI</option>
                <option value="TA">TA</option>
              </select>
            </div>
          </div>

          {/* Seat details */}
          <div className="bg-slate-950/50 rounded-xl p-2.5 border border-white/5 flex items-center justify-between text-[10px]">
            <span className="text-sky-400 font-semibold">{t.seat}</span>
          </div>

          {/* Digital Ticket QR Card */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 rounded-2xl p-4 border border-white/10 text-center shadow-lg space-y-2 flex flex-col items-center">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">{t.gateText}</p>
            <h5 className="text-base font-extrabold text-white">
              {assignedGate ? assignedGate.name : 'Computing...'}
            </h5>
            
            {/* Simulated Ticket QR */}
            <div className="bg-white p-2 rounded-lg inline-block shadow-inner relative group">
              <QrCode className="w-24 h-24 text-slate-900" />
              <div className="absolute inset-0 bg-emerald-500/10 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-lg transition">
                <Sparkles className="w-6 h-6 text-emerald-600 animate-spin" />
              </div>
            </div>

            <div className="text-[9px] text-slate-400">
              <p>{t.queueTime}</p>
              <p className="text-sky-400 font-bold text-xs mt-0.5">
                {assignedGate ? getQueueWaitTime(assignedGate.current_density) : 'Calculating...'}
              </p>
            </div>
          </div>

          {/* Safety Status widget */}
          <div className={`p-2.5 rounded-xl border flex items-center justify-between text-[10px] ${getSystemStatusColor()}`}>
            <span>{t.statusText}</span>
            <span className="font-bold uppercase">
              {status.system_status === 'NORMAL' ? t.normal : status.system_status === 'WARNING' ? t.warning : t.evacuation}
            </span>
          </div>

          {/* Dynamic Wayfinding Direction */}
          <div className="bg-slate-950/60 border border-white/5 rounded-xl p-3 space-y-1.5">
            <h6 className="text-[10px] font-bold text-sky-400 flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 animate-spin" /> {t.routingText}
            </h6>
            <p className="text-[10.5px] leading-relaxed text-slate-200">
              {status.system_status === 'EVACUATION' 
                ? t.routeDescriptionEvacuate 
                : assignedGate?.id === 'gate_b' 
                ? t.routeDescriptionRedirect 
                : t.routeDescriptionNormal
              }
            </p>
          </div>

          {/* Live Mobile Alerts Pushed */}
          {notifications.length > 0 && (
            <div className="bg-rose-950/30 border border-rose-500/30 rounded-xl p-3 space-y-1 animate-pulse">
              <h6 className="text-[10px] font-bold text-rose-400 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {t.notificationTitle} ({notifications[0].timestamp})
              </h6>
              <p className="text-[10px] text-slate-200 leading-normal">{notifications[0].body}</p>
            </div>
          )}
        </div>

        {/* Phone Footer - Controls Panel */}
        <div className="bg-slate-950/90 border-t border-white/5 p-3 space-y-2 text-[10px]">
          <div className="flex justify-between items-center text-slate-400">
            <button 
              onClick={() => setAccessibilityMode(!accessibilityMode)}
              className={`px-2 py-1 rounded border transition ${
                accessibilityMode ? 'bg-amber-400 border-amber-500 text-slate-900 font-bold' : 'border-white/10 hover:bg-slate-800'
              }`}
            >
              ♿ {t.highContrast}
            </button>
            <button 
              onClick={() => setVoiceActive(!voiceActive)}
              className={`px-2 py-1 rounded border transition flex items-center gap-1 ${
                voiceActive ? 'bg-sky-500/20 border-sky-400 text-sky-400 font-bold' : 'border-white/10 opacity-50 hover:bg-slate-800'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" /> {t.voiceAssist}
            </button>
          </div>
          <div className="text-center text-[9px] text-slate-500 flex justify-center items-center gap-1">
            <Headphones className="w-3 h-3 text-sky-400" /> {t.ttsAnnouncement}
          </div>
          {/* Home indicator bar */}
          <div className="w-24 h-1 bg-slate-700 rounded-full mx-auto mt-2" />
        </div>
      </div>
    </div>
  );
};
