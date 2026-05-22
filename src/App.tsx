/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { 
  Camera, 
  Image as ImageIcon, 
  Terminal, 
  Cpu, 
  HelpCircle, 
  Trash2, 
  Download, 
  BookOpen, 
  Sparkles,
  RefreshCw,
  Video,
  Database,
  TrendingUp
} from 'lucide-react';
import { FaceDetectorSettings, DetectionLog, CapturedFace } from './types';
import { ControlPanel } from './components/ControlPanel';
import { WebcamFeed } from './components/WebcamFeed';
import { ImageUpload } from './components/ImageUpload';
import { ConsoleLogs } from './components/ConsoleLogs';
import { BiometricAnalytics } from './components/BiometricAnalytics';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  // Mode selection: webcam stream vs image uploads analyzer vs database analytics dashboard
  const [mode, setMode] = useState<'webcam' | 'image' | 'analytics'>('webcam');
  
  // MediaPipe face detector options
  const [settings, setSettings] = useState<FaceDetectorSettings>({
    minConfidence: 0.45,
    highlightColor: 'green',
    boxThickness: 2,
    showLandmarks: true,
    showLabels: true,
    showScanner: true,
    modelDelegate: 'GPU',
    mirrorFeed: true,
    enableMoodDetection: true
  });

  // OpenCV console logs lists
  const [logs, setLogs] = useState<DetectionLog[]>([]);
  
  // Optical state controls
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [isModelLoaded, setIsModelLoaded] = useState<boolean>(false);
  const [fps, setFps] = useState<number>(0);
  const [hasDetectedFace, setHasDetectedFace] = useState<boolean>(false);
  const [faceCount, setFaceCount] = useState<number>(0);
  const [triggerCropSignal, setTriggerCropSignal] = useState<boolean>(false);
  
  // Captured face profiles database
  const [crops, setCrops] = useState<CapturedFace[]>([]);
  
  // Web camera systems
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [activeCameraId, setActiveCameraId] = useState<string>('default');

  // Helper: timestamp logging
  const addLog = (type: 'info' | 'error' | 'success', message: string) => {
    const formatTime = () => {
      const now = new Date();
      return now.toTimeString().split(' ')[0];
    };
    
    setLogs(prev => [
      ...prev,
      {
        id: Math.random().toString(36).substring(7),
        timestamp: formatTime(),
        type,
        message
      }
    ].slice(-40)); // keep last 40 lines max
  };

  // On page render startup log messages
  useEffect(() => {
    addLog('info', 'Webcam Face Detection AI initial setup completed.');
    addLog('info', 'Loaded JavaScript MediaPipe Vision sub-modules.');
    addLog('info', "Standby. Press 'Start Live Webcam Feed' to initialize cv2 capture stream.");
  }, []);

  // Sync mode changes to state logs
  const handleModeChange = (newMode: 'webcam' | 'image' | 'analytics') => {
    setMode(newMode);
    setFaceCount(0);
    if (newMode === 'image') {
      setIsStreaming(false); // turn off camera stream to save resources
      addLog('info', 'Switched focus mode to STATIC IMAGE ANALYZER.');
    } else if (newMode === 'webcam') {
      addLog('info', 'Switched focus mode to LIVE WEBCAM TRACKING.');
    } else {
      setIsStreaming(false); // turn off camera stream to save resources
      addLog('info', 'Switched focus mode to BIOMETRIC ARCHIVE ANALYTICS.');
    }
  };

  // Face crop target capture handler
  const handleCropCaptured = (
    croppedUrl: string, 
    confidence: number, 
    w: number, 
    h: number,
    mood?: string,
    moodColor?: string,
    moodStats?: { joy: number; focus: number; calm: number; stress: number },
    estimatedAge?: number,
    estimatedGender?: string,
    estimatedBpm?: number,
    scanSignature?: string
  ) => {
    const formatTime = () => {
      const now = new Date();
      return now.toTimeString().split(' ')[0];
    };
    
    const newCrop: CapturedFace = {
      id: Math.random().toString(36).substring(7),
      timestamp: formatTime(),
      imageUrl: croppedUrl,
      confidence,
      width: Math.floor(w),
      height: Math.floor(h),
      mood,
      moodColor,
      moodStats,
      estimatedAge,
      estimatedGender,
      estimatedBpm,
      scanSignature
    };
    
    setCrops(prev => [newCrop, ...prev]);
    const moodLoggedStr = mood ? ` (${mood})` : '';
    addLog('success', `Stored dynamic facial target${moodLoggedStr}! Signature: ${scanSignature || 'PENDING'} [${Math.floor(w)}x${Math.floor(h)}px], Conf: ${Math.round(confidence * 100)}%`);
  };

  const handleDownloadCrop = (crop: CapturedFace) => {
    const link = document.createElement('a');
    link.href = crop.imageUrl;
    link.download = `face-${crop.id}-${Math.floor(crop.confidence * 100)}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addLog('info', `Downloaded saved face profile crop file: face-${crop.id}.jpg`);
  };

  const handleRemoveCrop = (id: string) => {
    setCrops(prev => prev.filter(c => c.id !== id));
    addLog('info', 'Removed capture index node.');
  };

  const handleClearAllCrops = () => {
    setCrops([]);
    addLog('info', 'Cleared face crop targets database contents.');
  };

  const handleClearLogs = () => {
    setLogs([]);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#E0E0E0] flex flex-col selection:bg-[#00FF00] selection:text-black font-sans">
      
      {/* 1. Header Section */}
      <header className="h-auto md:h-16 border-b border-[#2A2A2E] flex flex-col md:flex-row items-center justify-between px-6 md:px-8 py-3 md:py-0 bg-[#121214] gap-4">
        <div className="flex items-center gap-4">
          <div className="w-3 h-3 bg-[#00FF00] rounded-full shadow-[0_0_8px_#00FF00]"></div>
          <h1 className="text-md md:text-lg font-bold tracking-widest uppercase font-display text-white">
            FaceDetection.AI <span className="text-[#666] font-normal">v2.4.0</span>
          </h1>
          
          {/* Dynamic Face Count Badge */}
          <div className="flex items-center gap-2 bg-[#1C1C1F] border border-[#2A2A2E] px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider select-none">
            <span className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${faceCount > 0 ? 'bg-[#00FF00] shadow-[0_0_6px_#00FF00] animate-pulse' : 'bg-[#444]'}`} />
            <span className="text-[#888] hidden sm:inline">{mode === 'webcam' ? 'Live Face Count' : 'Static Face Count'}:</span>
            <span className="text-[#888] sm:hidden">Faces:</span>
            <span className={`font-bold text-xs transition-colors duration-200 ${faceCount > 0 ? 'text-[#00FF00]' : 'text-[#888]'}`}>
              {faceCount}
            </span>
          </div>
        </div>

        {/* Mode switch tabs with Geometric Balance sharp layout */}
        <div className="flex items-center gap-0.5 bg-[#0A0A0B] p-0.5 border border-[#2A2A2E] rounded-none">
          <button
            onClick={() => handleModeChange('webcam')}
            className={`flex items-center gap-2 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer rounded-none ${
              mode === 'webcam' 
                ? 'bg-[#00FF00] text-black font-extrabold' 
                : 'text-[#888] hover:text-[#CCC] hover:bg-white/5'
            }`}
            id="tb-webcam-mode"
          >
            <Camera size={12} />
            <span>Webcam Stream</span>
          </button>
          <button
            onClick={() => handleModeChange('image')}
            className={`flex items-center gap-2 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer rounded-none ${
              mode === 'image' 
                ? 'bg-[#00FF00] text-black font-extrabold' 
                : 'text-[#888] hover:text-[#CCC] hover:bg-white/5'
            }`}
            id="tb-image-mode"
          >
            <ImageIcon size={12} />
            <span>Photo Analyzer</span>
          </button>
          <button
            onClick={() => handleModeChange('analytics')}
            className={`flex items-center gap-2 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer rounded-none ${
              mode === 'analytics' 
                ? 'bg-[#00FF00] text-black font-extrabold' 
                : 'text-[#888] hover:text-[#CCC] hover:bg-white/5'
            }`}
            id="tb-analytics-mode"
          >
            <TrendingUp size={12} />
            <span>Biometric Insights</span>
          </button>
        </div>

        {/* Far right technical labels */}
        <div className="flex gap-6 md:gap-8 text-[10px] font-mono text-[#888] uppercase tracking-tighter">
          <div className="flex flex-col">
            <span>Process ID</span>
            <span className="text-white">PID_8821</span>
          </div>
          <div className="flex flex-col">
            <span>Device</span>
            <span className="text-white">{isStreaming ? 'Webcam_01 (Live)' : 'Standby (Offline)'}</span>
          </div>
          <div className="flex flex-col">
            <span>Backend</span>
            <span className="text-[#00FF00]">MediaPipe / WebGL</span>
          </div>
        </div>
      </header>

      {/* 2. Main Content Grid Dashboard */}
      <main className="flex-1 w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-0 border-b border-[#2A2A2E]">
        
        {/* Left Side Column: Settings / Tuning Controls - Span 3 */}
        <section className="lg:col-span-4 xl:col-span-3 bg-[#0E0E10] border-r border-[#2A2A2E] p-6 flex flex-col gap-6 overflow-y-auto">
          <ControlPanel
            settings={settings}
            setSettings={setSettings}
            isStreaming={isStreaming}
            isModelLoaded={isModelLoaded}
            onToggleStream={() => setIsStreaming(!isStreaming)}
            onTriggerCapture={() => setTriggerCropSignal(true)}
            hasDetectedFace={hasDetectedFace}
            fps={fps}
            availableCameras={availableCameras}
            activeCameraId={activeCameraId}
            setActiveCameraId={setActiveCameraId}
          />

          {/* Mini comparison block with python script provided with geometric styling */}
          <div className="border border-[#2A2A2E] bg-[#121214] p-4 font-mono text-[10px] space-y-3 leading-relaxed rounded-none">
            <div className="flex items-center gap-2 font-display text-xs font-bold text-[#888] border-b border-[#2A2A2E] pb-2 uppercase tracking-wide">
              <BookOpen size={12} className="text-[#00FF00]" />
              <span>WaitKey Loop Sync</span>
            </div>
            <p className="text-[#666]">
              Python's cv2 handles active break sequences in a frame loop:
            </p>
            <pre className="p-2 bg-black border border-[#2A2A2E] text-amber-500 overflow-x-auto text-[9px] rounded-none">
{`if cv2.waitKey(1) & 0xFF == ord('q'):
    break`}
            </pre>
            <div className="text-[#888]">
              💡 Press physical <kbd className="px-1.5 py-0.5 bg-[#0E0E10] border border-[#2A2A2E] text-white font-bold rounded-none">Q</kbd> in this browser feed to safely terminate loop streams and release resources immediately.
            </div>
          </div>
        </section>

        {/* Center Section: Interactive view & Logs - Span 6 */}
        <section className="lg:col-span-8 xl:col-span-6 bg-black flex flex-col border-b lg:border-b-0 border-[#2A2A2E] overflow-y-auto">
          <div className="p-6 flex-1 flex flex-col gap-6">
            <AnimatePresence mode="wait">
              {mode === 'webcam' ? (
                <motion.div
                  key="webcam-pane"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.12 }}
                >
                  <WebcamFeed
                    settings={settings}
                    setSettings={setSettings}
                    isStreaming={isStreaming}
                    setIsStreaming={setIsStreaming}
                    isModelLoaded={isModelLoaded}
                    setIsModelLoaded={setIsModelLoaded}
                    activeCameraId={activeCameraId}
                    setActiveCameraId={setActiveCameraId}
                    availableCameras={availableCameras}
                    setAvailableCameras={setAvailableCameras}
                    addLog={addLog}
                    setFps={setFps}
                    setHasDetectedFace={setHasDetectedFace}
                    onCropCaptured={handleCropCaptured}
                    triggerCropSignal={triggerCropSignal}
                    onCropHandled={() => setTriggerCropSignal(false)}
                    onSwitchToPhotoAnalyzer={() => handleModeChange('image')}
                    setFaceCount={setFaceCount}
                  />
                </motion.div>
              ) : mode === 'image' ? (
                <motion.div
                  key="image-pane"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.12 }}
                >
                  <ImageUpload
                    settings={settings}
                    addLog={addLog}
                    onCropCaptured={handleCropCaptured}
                    setFaceCount={setFaceCount}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="analytics-pane"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.12 }}
                >
                  <BiometricAnalytics
                    crops={crops}
                    onTriggerSwitchMode={handleModeChange}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Interactive Live Log terminal */}
            <div className="flex-1 min-h-[160px]">
              <ConsoleLogs logs={logs} onClearLogs={handleClearLogs} />
            </div>
          </div>
        </section>

        {/* Right Section: Captured Faces targets DB panel - Span 3 */}
        <section className="lg:col-span-12 xl:col-span-3 bg-[#0E0E10] border-l border-[#2A2A2E] flex flex-col overflow-y-auto">
          <div className="h-full flex flex-col min-h-[400px]">
            
            {/* Header */}
            <div className="bg-[#121214] px-5 py-4 border-b border-[#2A2A2E] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database size={13} className="text-[#00FF00]" />
                <span className="font-bold font-display tracking-widest text-[10px] uppercase text-[#888]">Facial Crop Reticles</span>
              </div>
              {crops.length > 0 && (
                <button
                  onClick={handleClearAllCrops}
                  className="text-white/40 hover:text-red-400 transition-colors p-1"
                  title="Clear database archive"
                  id="btn-clear-crops-db"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            {/* List crops */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {crops.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center text-[#444] select-none">
                  <div className="p-3 bg-[#0A0A0B] border border-[#2A2A2E] text-[#444] mb-3">
                    <Database size={20} />
                  </div>
                  <h5 className="text-[10px] font-bold text-[#666] uppercase tracking-widest">Database Offline</h5>
                  <p className="text-[10px] text-[#555] max-w-xs leading-relaxed mt-2 font-mono">
                    Initiate webcam frame track. Click 'Store Facial Crop' to persist dynamic cropped targets list.
                  </p>
                </div>
              ) : (
                <AnimatePresence>
                  {crops.map((crop) => (
                    <motion.div
                      key={crop.id}
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      className="bg-[#121214] rounded-none border border-[#2A2A2E] p-3 flex flex-col gap-3 group/item shadow-md"
                    >
                      <div className="relative overflow-hidden rounded-none border border-[#2A2A2E] flex items-center justify-center bg-black h-28">
                        <img
                          src={crop.imageUrl}
                          alt="cropped face avatar"
                          className="max-h-full max-w-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute top-2 left-2 bg-[#00FF00] text-black font-extrabold px-1.5 py-0.5 text-[9px] font-mono tracking-tighter">
                          CONF: {Math.round(crop.confidence * 100)}%
                        </div>
                        {crop.mood && (
                          <div 
                            className="absolute bottom-2 right-2 text-black font-extrabold px-1.5 py-0.5 text-[8.5px] font-mono tracking-wider uppercase"
                            style={{ backgroundColor: crop.moodColor || '#00FF00' }}
                          >
                            {crop.mood.split(' ')[0]}
                          </div>
                        )}
                      </div>

                      {crop.mood && (
                        <div className="border border-[#1C1C1F] bg-black/60 p-2 space-y-1.5 rounded-none text-[9px] font-mono text-[#AAA]">
                          <div className="flex items-center justify-between font-bold border-b border-[#2A2A2E] pb-1">
                            <span className="text-[#888] uppercase">Detected Mood:</span>
                            <span style={{ color: crop.moodColor || '#00FF00' }} className="uppercase tracking-wide">{crop.mood}</span>
                          </div>
                          {crop.moodStats && (
                            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[8px]">
                              <div>
                                <div className="flex justify-between">
                                  <span>JOY:</span>
                                  <span className="text-white">{crop.moodStats.joy}%</span>
                                </div>
                                <div className="h-1 bg-neutral-900 w-full rounded-none overflow-hidden mt-0.5">
                                  <div className="h-full bg-emerald-500" style={{ width: `${crop.moodStats.joy}%` }} />
                                </div>
                              </div>
                              <div>
                                <div className="flex justify-between">
                                  <span>FOCUS:</span>
                                  <span className="text-white">{crop.moodStats.focus}%</span>
                                </div>
                                <div className="h-1 bg-neutral-900 w-full rounded-none overflow-hidden mt-0.5">
                                  <div className="h-full bg-amber-500" style={{ width: `${crop.moodStats.focus}%` }} />
                                </div>
                              </div>
                              <div>
                                <div className="flex justify-between">
                                  <span>CALM:</span>
                                  <span className="text-white">{crop.moodStats.calm}%</span>
                                </div>
                                <div className="h-1 bg-neutral-900 w-full rounded-none overflow-hidden mt-0.5">
                                  <div className="h-full bg-cyan-500" style={{ width: `${crop.moodStats.calm}%` }} />
                                </div>
                              </div>
                              <div>
                                <div className="flex justify-between">
                                  <span>STRESS:</span>
                                  <span className="text-white">{crop.moodStats.stress}%</span>
                                </div>
                                <div className="h-1 bg-neutral-900 w-full rounded-none overflow-hidden mt-0.5">
                                  <div className="h-full bg-red-500" style={{ width: `${crop.moodStats.stress}%` }} />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {crop.estimatedAge && (
                        <div className="border border-[#2A2A2E] bg-[#0A0A0B]/80 p-2 space-y-1 rounded-none text-[8px] font-mono text-[#AAA]">
                          <div className="flex justify-between">
                            <span className="text-[#666] uppercase">Signature:</span>
                            <span className="text-[#00FF00] font-bold tracking-wider">{crop.scanSignature}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#666] uppercase">Est. Age:</span>
                            <span className="text-white">{crop.estimatedAge} Yrs</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#666] uppercase">Gender Bio:</span>
                            <span className="text-slate-300">{crop.estimatedGender}</span>
                          </div>
                          <div className="flex justify-between items-center text-[8.5px]">
                            <span className="text-[#666] uppercase">Heart Rate:</span>
                            <span className="text-rose-400 font-bold flex items-center gap-1.5">
                              <span className="animate-pulse text-[#FF3E6C]">❤️</span> {crop.estimatedBpm} BPM
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Info & action bar */}
                      <div className="flex items-center justify-between text-[10px] font-mono text-[#666]">
                        <div className="flex flex-col">
                          <span className="text-[#AAA] font-semibold">{crop.width}x{crop.height} px</span>
                          <span className="text-[#555] text-[9px]">{crop.timestamp}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDownloadCrop(crop)}
                            className="p-1 hover:text-[#00FF00] text-[#888] transition-colors border border-[#2A2A2E] bg-[#0A0A0B]"
                            title="Download JPG target"
                            id={`btn-download-crop-${crop.id}`}
                          >
                            <Download size={11} />
                          </button>
                          <button
                            onClick={() => handleRemoveCrop(crop.id)}
                            className="p-1 hover:text-red-400 text-[#888] transition-colors border border-[#2A2A2E] bg-[#0A0A0B]"
                            title="Purge crop element"
                            id={`btn-remove-crop-${crop.id}`}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>

          </div>
        </section>

      </main>

      {/* 3. Footer Section (Geometric Balance resource metrics) */}
      <footer className="h-auto md:h-20 bg-[#121214] border-t border-[#2A2A2E] px-6 md:px-8 py-4 md:py-0 flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        <div className="text-[10px] font-mono text-[#666] uppercase text-center md:text-left">
          <span>Trained anchors &copy; Google MediaPipe Vision Task System &bull; Active process tracking</span>
        </div>
        
        <div className="flex flex-wrap items-center justify-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-16 h-1 bg-[#222] rounded-none overflow-hidden">
              <div 
                className="h-full bg-[#00FF00] transition-all duration-1000" 
                style={{ width: isStreaming ? '48%' : '8%' }}
              />
            </div>
            <span className="text-[10px] font-mono text-[#888]">CPU: {isStreaming ? '48%' : '12%'}</span>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="w-16 h-1 bg-[#222] rounded-none overflow-hidden">
              <div className="w-1/3 h-full bg-[#00FF00]" />
            </div>
            <span className="text-[10px] font-mono text-[#888]">MEM: 1.1GB</span>
          </div>

          <div className="hidden md:block h-6 w-px bg-[#2A2A2E]" />
          <div className="text-[10px] font-mono text-[#666] uppercase">
            {isStreaming && fps > 0 ? (
              <span>{(1000 / fps).toFixed(2)}ms Processing</span>
            ) : (
              <span>0.00ms Processing</span>
            )}
          </div>
        </div>
      </footer>

    </div>
  );
}
