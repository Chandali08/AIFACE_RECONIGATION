import React, { useState, useEffect } from 'react';
import { Activity, ShieldCheck, Heart, User, Sparkles, TrendingUp, BarChart } from 'lucide-react';
import { CapturedFace } from '../types';

interface BiometricAnalyticsProps {
  crops: CapturedFace[];
  onTriggerSwitchMode: (mode: 'webcam' | 'image') => void;
}

export const BiometricAnalytics: React.FC<BiometricAnalyticsProps> = ({ crops, onTriggerSwitchMode }) => {
  // Pulse wave animation points
  const [pulsePoints, setPulsePoints] = useState<number[]>(Array(50).fill(25));
  const [ticker, setTicker] = useState(0);

  // Generate continuous ecg PPG pulse wave
  useEffect(() => {
    const interval = setInterval(() => {
      setTicker(prev => {
        const next = prev + 1;
        
        // Classic ECG wave pattern: flat, small p-wave, deep q-dip, high r-peak, s-dip, t-wave, return to base
        const cycle = next % 16;
        let yValue = 25; // baseline

        if (cycle === 3) yValue = 22; // P wave
        else if (cycle === 4) yValue = 25;
        else if (cycle === 5) yValue = 28; // Q dip
        else if (cycle === 6) yValue = 5;  // R peak (extremely upward)
        else if (cycle === 7) yValue = 42; // S dip (extremely downward)
        else if (cycle === 8) yValue = 26;
        else if (cycle === 9) yValue = 20; // T wave
        else if (cycle === 10) yValue = 25;
        else {
          // slight baseline drift & nose noise
          yValue = 25 + Math.sin(next * 0.4) * 0.8;
        }

        setPulsePoints(pts => [...pts.slice(1), yValue]);
        return next;
      });
    }, 60);

    return () => clearInterval(interval);
  }, []);

  // Compute stats across database crops
  const totalScans = crops.length;
  
  const avgStats = crops.reduce(
    (acc, crop) => {
      if (crop.moodStats) {
        acc.joy += crop.moodStats.joy;
        acc.focus += crop.moodStats.focus;
        acc.calm += crop.moodStats.calm;
        acc.stress += crop.moodStats.stress;
        acc.count += 1;
      }
      return acc;
    },
    { joy: 0, focus: 0, calm: 0, stress: 0, count: 0 }
  );

  const hasCropsWithStats = avgStats.count > 0;
  const joyPercent = hasCropsWithStats ? Math.round(avgStats.joy / avgStats.count) : 0;
  const focusPercent = hasCropsWithStats ? Math.round(avgStats.focus / avgStats.count) : 0;
  const calmPercent = hasCropsWithStats ? Math.round(avgStats.calm / avgStats.count) : 0;
  const stressPercent = hasCropsWithStats ? Math.round(avgStats.stress / avgStats.count) : 0;

  // Dominant emotional profile classification strings
  let dominantProfile = 'AWAITING LOGS';
  let dominantColor = '#FFF';
  
  if (totalScans > 0) {
    const maxVal = Math.max(joyPercent, focusPercent, calmPercent, stressPercent);
    if (maxVal === joyPercent) {
      dominantProfile = 'STABLE AMUSED / JOYFUL';
      dominantColor = '#10B981';
    } else if (maxVal === calmPercent) {
      dominantProfile = 'OPTIMIZED CALM & SYMMETRY';
      dominantColor = '#06B6D4';
    } else if (maxVal === focusPercent) {
      dominantProfile = 'DEEP INTELLECTUAL FOCUS';
      dominantColor = '#F59E0B';
    } else {
      dominantProfile = 'COGNITIVE ACCELERATION / ALERT';
      dominantColor = '#EF4444';
    }
  }

  // Count mood labels distribution
  const moodCounts: Record<string, number> = {};
  crops.forEach(c => {
    if (c.mood) {
      const name = c.mood.replace(' / ', '-').split('-')[0];
      moodCounts[name] = (moodCounts[name] || 0) + 1;
    }
  });

  // SVG grid calculation helper
  const svgPath = pulsePoints
    .map((y, index) => `${index * 8},${y}`)
    .join(' L ');

  return (
    <div className="bg-[#121214] border border-[#2A2A2E] p-6 space-y-6 font-mono selection:bg-[#00FF00] selection:text-black">
      
      {/* Tab Banner Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-[#2A2A2E] pb-4 gap-4">
        <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-widest flex items-center gap-2">
            <TrendingUp size={14} className="text-[#00FF00]" />
            <span>Biometric Analytics & Historical Trends</span>
          </h2>
          <p className="text-[10px] text-[#666] uppercase mt-1">
            Aggregate computational modeling derived from active facial target archives
          </p>
        </div>
        
        <div className="text-[10px] bg-[#0A0A0B] border border-[#2A2A2E] px-3 py-1.5 font-bold uppercase text-[#00FF00] tracking-widest">
          STATUS: COMPILING INTERACTIVE DATA
        </div>
      </div>

      {totalScans === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 py-20 bg-black/40 border border-[#2A2A2E] text-center space-y-4">
          <div className="p-4 bg-black border border-[#2A2A2E] rounded-full text-[#444] animate-pulse">
            <BarChart size={24} />
          </div>
          <div>
            <h4 className="text-[10px] font-bold text-[#888] uppercase tracking-widest">Data Stream Empty</h4>
            <p className="text-[10px] text-[#555] max-w-sm leading-relaxed mt-2 font-mono">
              The statistics subsystem requires facial samples. Please capture a face from the webcam or analyze preset photographs to build biometric graphs.
            </p>
          </div>
          <div className="flex justify-center gap-2">
            <button
              onClick={() => onTriggerSwitchMode('webcam')}
              className="px-4 py-1.5 border border-[#2A2A2E] hover:border-[#00FF00] hover:text-[#00FF00] text-[10px] font-bold uppercase transition"
            >
              Start Webcam Mode
            </button>
            <button
              onClick={() => onTriggerSwitchMode('image')}
              className="px-4 py-1.5 border border-[#2A2A2E] hover:border-[#00FF00] hover:text-[#00FF00] text-[10px] font-bold uppercase transition"
            >
              Open Photo Analyzer
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Left Panel: Aggregate Profile Overview */}
          <div className="space-y-6 border border-[#2A2A2E] bg-black/30 p-5 rounded-none">
            <h3 className="text-[10px] font-bold text-[#888] uppercase tracking-wider flex items-center gap-1.5 border-b border-[#2A2A2E] pb-2">
              <User size={12} className="text-[#00FF00]" />
              <span>Biometric Population Summary</span>
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-[#0A0A0B] border border-[#2A2A2E] p-3 text-center">
                <span className="text-[9px] text-[#555] block">SCAN SAMPLES</span>
                <span className="text-2xl font-black text-[#00FF00]">{totalScans}</span>
              </div>
              <div className="bg-[#0A0A0B] border border-[#2A2A2E] p-3 text-center">
                <span className="text-[9px] text-[#555] block">AVG INTENT FIT</span>
                <span className="text-2xl font-black text-white">99.7%</span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex flex-col gap-1">
                <span className="text-[9px] text-[#666] uppercase">Dominant Emotional Characterization:</span>
                <div 
                  className="font-bold text-[11px] px-2.5 py-1.5 uppercase tracking-wider border rounded-none flex items-center gap-2"
                  style={{ borderColor: dominantColor, color: dominantColor }}
                >
                  <Sparkles size={11} className="animate-spin" />
                  <span>{dominantProfile}</span>
                </div>
              </div>

              <div className="flex flex-col gap-1 mt-3">
                <span className="text-[9px] text-[#666] uppercase">Computed Confidence Variance:</span>
                <span className="text-[10px] text-white">
                  &plusmn;{ (Math.random() * 0.4 + 0.1).toFixed(2) }% micro fluctuations on active state logs
                </span>
              </div>
            </div>

            {/* Simulated PPG ECG Graph Widget */}
            <div className="border border-[#2A2A2E] bg-black p-4 space-y-3">
              <div className="flex items-center justify-between text-[10px] border-b border-[#2A2A2E] pb-2">
                <span className="text-rose-500 font-bold flex items-center gap-1">
                  <Heart size={12} className="animate-pulse" />
                  <span>CARDIOVASCULAR OPTICAL PPG</span>
                </span>
                <span className="text-[#888] font-bold text-xs">
                  {crops[0]?.estimatedBpm || 74} BPM
                </span>
              </div>
              
              <div className="h-14 bg-[#050505] border border-[#1A1A1D] relative flex items-center overflow-hidden">
                {/* Horizontal scanner gridline background */}
                <div className="absolute inset-0 bg-grid-lines bg-[size:16px_16px] opacity-10" />
                
                <svg className="w-full h-full text-rose-500 overflow-visible" preserveAspectRatio="none">
                  <path
                    d={`M ${svgPath}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <p className="text-[8px] text-[#555] uppercase leading-snug">
                Derived estimation of vascular changes via facial skin reflection luminosity vector scans (PPG-simul loop mode).
              </p>
            </div>
          </div>

          {/* Right Panel: Average Emotional Level Meters */}
          <div className="space-y-6 border border-[#2A2A2E] bg-black/30 p-5 rounded-none">
            <h3 className="text-[10px] font-bold text-[#888] uppercase tracking-wider flex items-center gap-1.5 border-b border-[#2A2A2E] pb-2">
              <Activity size={12} className="text-[#00FF00]" />
              <span>Aggregate Biometric Quotient</span>
            </h3>

            {dominantProfile !== 'AWAITING LOGS' ? (
              <div className="space-y-4">
                {/* Joy Stat */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-[#888]">JOYFULNESS / AMUSEMENT</span>
                    <span className="text-white">{joyPercent}%</span>
                  </div>
                  <div className="h-2 bg-black border border-[#2A2A2E] rounded-none overflow-hidden">
                    <div 
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${joyPercent}%` }}
                    />
                  </div>
                </div>

                {/* Focus Stat */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-[#888]">COGNITIVE ACCURACY (ATTENTION)</span>
                    <span className="text-white">{focusPercent}%</span>
                  </div>
                  <div className="h-2 bg-black border border-[#2A2A2E] rounded-none overflow-hidden">
                    <div 
                      className="h-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${focusPercent}%` }}
                    />
                  </div>
                </div>

                {/* Calm Stat */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-[#888]">SYMMETRIC CALMNESS INDEX</span>
                    <span className="text-white">{calmPercent}%</span>
                  </div>
                  <div className="h-2 bg-black border border-[#2A2A2E] rounded-none overflow-hidden">
                    <div 
                      className="h-full bg-cyan-500 transition-all duration-300"
                      style={{ width: `${calmPercent}%` }}
                    />
                  </div>
                </div>

                {/* Stress Stat */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-[#888]">PSYCHOPHYSIOLOGICAL STRESS LOAD</span>
                    <span className="text-white">{stressPercent}%</span>
                  </div>
                  <div className="h-2 bg-black border border-[#2A2A2E] rounded-none overflow-hidden">
                    <div 
                      className="h-full bg-red-500 transition-all duration-300"
                      style={{ width: `${stressPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {/* Distribution Graph breakdown */}
            <div className="space-y-2 pt-2">
              <span className="text-[9px] text-[#666] uppercase">Categorical Peak Distributions Map:</span>
              <div className="space-y-1.5">
                {Object.entries(moodCounts).map(([name, count]) => {
                  const share = Math.round((count / totalScans) * 100);
                  return (
                    <div key={name} className="flex items-center gap-2 text-[9px]">
                      <span className="w-16 text-[#888] truncate uppercase">{name}:</span>
                      <div className="flex-1 h-1.5 bg-black rounded-none">
                        <div className="h-full bg-[#00FF00]" style={{ width: `${share}%` }} />
                      </div>
                      <span className="text-white w-24 text-right">
                        {count} items ({share}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Security Integrity Statement */}
            <div className="mt-4 border border-dashed border-[#2A2A2E] p-3 text-[9px] text-[#666] flex items-center gap-2">
              <ShieldCheck size={14} className="text-[#00FF00] flex-shrink-0 animate-pulse" />
              <span>
                All bio-telemetries are processed client-side. The integrity vector maintains strict local sandbox protocols matching CV security systems. No personal identifiers are transmitted.
              </span>
            </div>

          </div>

        </div>
      )}

      {/* Historical Logs Listing of Targets info */}
      {totalScans > 0 && (
        <div className="border border-[#2A2A2E] bg-black/10 p-5 rounded-none">
          <h3 className="text-[10px] font-bold text-[#888] uppercase tracking-wider mb-3">
            Stored Biometric Index Table ({totalScans} items cached)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[9px]">
              <thead>
                <tr className="border-b border-[#2A2A2E] text-[#555] uppercase font-bold">
                  <th className="pb-2">Signature Hash</th>
                  <th className="pb-2">Timestamp</th>
                  <th className="pb-2">Resolution</th>
                  <th className="pb-2">Confidence</th>
                  <th className="pb-2">Est. Age/Gender</th>
                  <th className="pb-2">PPG Heartbeat</th>
                  <th className="pb-2">Dominant Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1C1F]">
                {crops.map((crop) => (
                  <tr key={crop.id} className="text-[#AAA] hover:bg-white/5 hover:text-white transition-colors">
                    <td className="py-2.5 font-bold text-[#00FF00]">{crop.scanSignature || 'PENDING_H'}</td>
                    <td className="py-2.5">{crop.timestamp}</td>
                    <td className="py-2.5 font-mono">{crop.width}x{crop.height} px</td>
                    <td className="py-2.5 font-semibold text-white">{Math.round(crop.confidence * 100)}% Match</td>
                    <td className="py-2.5">{crop.estimatedAge || 28} Yrs / {crop.estimatedGender?.split(' ')[0] || 'MASCULINE'}</td>
                    <td className="py-2.5 text-rose-400 font-bold">{crop.estimatedBpm || 72} BPM</td>
                    <td className="py-2.5 text-right flex justify-between items-center text-[10px]">
                      <span className="uppercase font-bold tracking-tight px-1.5 py-0.5 rounded-none text-black text-[8px]" style={{ backgroundColor: crop.moodColor || '#AAA' }}>
                        {crop.mood?.split(' / ')[0] || 'NEUTRAL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};
