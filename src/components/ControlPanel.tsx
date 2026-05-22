import React from 'react';
import { 
  Sliders, 
  Eye, 
  Cpu, 
  Video, 
  VideoOff, 
  Camera, 
  Palette,
  RefreshCw,
  HelpCircle,
  Activity,
  FlipHorizontal
} from 'lucide-react';
import { FaceDetectorSettings, HighlightColor } from '../types';

interface ControlPanelProps {
  settings: FaceDetectorSettings;
  setSettings: React.Dispatch<React.SetStateAction<FaceDetectorSettings>>;
  isStreaming: boolean;
  isModelLoaded: boolean;
  onToggleStream: () => void;
  onTriggerCapture: () => void;
  hasDetectedFace: boolean;
  fps: number;
  availableCameras: MediaDeviceInfo[];
  activeCameraId: string;
  setActiveCameraId: (id: string) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  settings,
  setSettings,
  isStreaming,
  isModelLoaded,
  onToggleStream,
  onTriggerCapture,
  hasDetectedFace,
  fps,
  availableCameras,
  activeCameraId,
  setActiveCameraId
}) => {
  const colors: { value: HighlightColor; hex: string; bg: string; name: string }[] = [
    { value: 'green', hex: 'text-emerald-500', bg: 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500', name: 'OpenCV Green' },
    { value: 'red', hex: 'text-red-500', bg: 'bg-red-500/20 hover:bg-red-500/30 border-red-500', name: 'Laser Red' },
    { value: 'blue', hex: 'text-cyan-500', bg: 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-500', name: 'Cyber Blue' },
    { value: 'pink', hex: 'text-fuchsia-500', bg: 'bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border-fuchsia-500', name: 'Neon Violet' },
    { value: 'amber', hex: 'text-amber-500', bg: 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500', name: 'Warning Gold' }
  ];

  const updateSetting = <K extends keyof FaceDetectorSettings>(key: K, value: FaceDetectorSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="bg-[#121214] border border-[#2A2A2E] p-5 flex flex-col gap-5 select-none text-[#DDD] rounded-none">
      
      {/* Real-time Telemetry / Stats */}
      <div className="bg-[#0A0A0B] border border-[#2A2A2E] p-4 flex items-center justify-between rounded-none font-mono">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#121214] border border-[#2A2A2E] text-[#00FF00] flex items-center justify-center">
            <Activity size={16} className="animate-pulse" />
          </div>
          <div>
            <span className="text-[9px] text-[#666] block uppercase tracking-wider font-mono">Detector Status</span>
            <span className="text-xs font-bold tracking-tight text-white">
              {isModelLoaded ? (
                <span className="text-[#00FF00] flex items-center gap-1.5 font-mono">
                  ● ACTIVE <span className="text-[10px] text-[#666] font-normal">({settings.modelDelegate})</span>
                </span>
              ) : (
                <span className="text-[#666] animate-pulse font-mono">● STANDBY</span>
              )}
            </span>
          </div>
        </div>
        <div className="text-right font-mono">
          <span className="text-[9px] text-[#666] block uppercase tracking-wider">Inference Rate</span>
          <span className="text-sm font-bold text-white">{isStreaming && isModelLoaded ? `${fps} FPS` : '0 FPS'}</span>
        </div>
      </div>

      {/* Main Webcam Actions */}
      <div className="flex flex-col gap-2">
        <button
          onClick={onToggleStream}
          className={`w-full py-2.5 px-4 font-mono font-bold text-xs uppercase tracking-widest transition-all outline-none border cursor-pointer rounded-none ${
            isStreaming
              ? 'bg-[#1D0C11] hover:bg-[#2D0F19] border-red-900 text-red-400'
              : 'bg-[#00FF00] hover:bg-[#00D900] border-[#00FF00] text-black shadow-md shadow-[#00FF00]/5'
          }`}
          id="btn-toggle-stream"
        >
          {isStreaming ? (
            <div className="flex items-center justify-center gap-2">
              <VideoOff size={14} />
              <span>Release Stream (q)</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <Video size={14} />
              <span>Boot Webcam Feed</span>
            </div>
          )}
        </button>

        {isStreaming && (
          <div className="flex gap-2 w-full">
            <button
              onClick={onTriggerCapture}
              disabled={!hasDetectedFace}
              className="flex-1 py-2 px-3 rounded-none border border-[#2A2A2E] bg-[#0A0A0B] hover:bg-white/5 text-white text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              id="btn-trigger-capture"
            >
              <Camera size={13} className="text-[#00FF00]" />
              <span>Capture Face</span>
            </button>
            <button
              onClick={() => {
                setSettings(prev => ({ ...prev, mirrorFeed: !prev.mirrorFeed }));
              }}
              className="py-2 px-3 rounded-none border border-[#2A2A2E] bg-[#0A0A0B] hover:bg-[#00FF00]/10 hover:text-[#00FF00] hover:border-[#00FF00]/20 text-white text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              id="btn-panel-flip-mirror"
              title="Flip / Mirror Horizontal Feed"
            >
              <FlipHorizontal size={13} className={settings.mirrorFeed ? "text-[#00FF00]" : "text-[#888]"} />
              <span>Flip</span>
            </button>
          </div>
        )}
      </div>

      <hr className="border-[#2A2A2E]" />

      {/* Devices select dropdown */}
      {availableCameras.length > 1 && (
        <div className="flex flex-col gap-1.5 font-mono">
          <label className="text-[9px] font-bold text-[#666] uppercase tracking-wider flex items-center gap-1.5">
            <Video size={11} className="text-[#666]" />
            <span>Optical Input Hub</span>
          </label>
          <select
            value={activeCameraId}
            onChange={(e) => setActiveCameraId(e.target.value)}
            className="bg-[#0A0A0B] border border-[#2A2A2E] text-[#888] rounded-none p-2 outline-none text-xs transition-colors cursor-pointer hover:border-neutral-700 focus:border-neutral-600 focus:text-white"
            id="camera-select"
          >
            {availableCameras.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || `Camera ${device.deviceId.slice(0, 5)}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Sliders: Haar Cascade Simulation */}
      <div className="flex flex-col gap-4">
        <h3 className="text-[10px] font-bold text-[#888] font-mono uppercase tracking-widest flex items-center gap-1.5 border-b border-[#2A2A2E] pb-1.5">
          <Sliders size={12} className="text-[#00FF00]" />
          <span>Cascade Parameters</span>
        </h3>

        {/* Confidence Threshold */}
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between items-center text-xs font-mono text-[#AAA]">
            <span className="flex items-center gap-1">
              <span>Confidence Threshold</span>
              <HelpCircle size={11} className="text-[#555] cursor-help" title="Confidence limit to draw a face boundary (0.1 - 1.0)" />
            </span>
            <span className="text-[#00FF00] font-bold">{(settings.minConfidence * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="0.10"
            max="0.95"
            step="0.05"
            value={settings.minConfidence}
            onChange={(e) => updateSetting('minConfidence', parseFloat(e.target.value))}
            className="w-full accent-[#00FF00] h-1 bg-[#0A0A0B] rounded-none appearance-none cursor-pointer"
            id="input-min-confidence"
          />
          <span className="text-[9px] text-[#555] font-mono flex justify-between">
            <span>0.10 [GENEROUS]</span>
            <span>0.95 [STRICT]</span>
          </span>
        </div>

        {/* Bounding Box Thickness */}
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between items-center text-xs font-mono text-[#AAA]">
            <span>Reticle Line Width</span>
            <span className="text-white font-bold">{settings.boxThickness}px</span>
          </div>
          <input
            type="range"
            min="1"
            max="6"
            step="1"
            value={settings.boxThickness}
            onChange={(e) => updateSetting('boxThickness', parseInt(e.target.value))}
            className="w-full accent-[#00FF00] h-1 bg-[#0A0A0B] rounded-none appearance-none cursor-pointer"
            id="input-box-thickness"
          />
        </div>
      </div>

      <hr className="border-[#2A2A2E]" />

      {/* Styling preferences */}
      <div className="flex flex-col gap-4">
        <h3 className="text-[10px] font-bold text-[#888] font-mono uppercase tracking-widest flex items-center gap-1.5 border-b border-[#2A2A2E] pb-1.5">
          <Palette size={12} className="text-[#00FF00]" />
          <span>HUD Graphic Styles</span>
        </h3>

        {/* Highlight Colors (Bounding box styling) */}
        <div className="flex flex-col gap-2 font-mono">
          <span className="text-[9px] uppercase tracking-wider text-[#666]">Reticle Color Presets</span>
          <div className="grid grid-cols-5 gap-1">
            {colors.map((color) => {
              const borderStyle = settings.highlightColor === color.value 
                ? 'border-[#00FF00] bg-white/10 font-black text-[#00FF00]' 
                : 'border-[#2A2A2E] text-[#555] hover:text-[#AAA]';
              return (
                <button
                  key={color.value}
                  onClick={() => updateSetting('highlightColor', color.value)}
                  className={`py-1 text-[9px] uppercase border cursor-pointer flex flex-col items-center justify-center transition-all rounded-none font-bold ${borderStyle}`}
                  title={color.name}
                  id={`btn-color-${color.value}`}
                >
                  <span>{color.value.slice(0, 3)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hardware acceleration toggle */}
        <div className="flex flex-col gap-2 font-mono">
          <span className="text-[9px] uppercase tracking-wider text-[#666]">GPU Engine Acceleration</span>
          <div className="grid grid-cols-2 gap-0 border border-[#2A2A2E] bg-[#0A0A0B] p-0.5">
            {(['GPU', 'CPU'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => updateSetting('modelDelegate', mode)}
                className={`flex items-center justify-center gap-1.5 py-1 text-xs font-bold font-mono rounded-none cursor-pointer transition-all ${
                  settings.modelDelegate === mode
                    ? 'bg-[#121214] text-[#00FF00] border border-[#2A2A2E]'
                    : 'text-[#666] hover:text-[#AAA]'
                }`}
                id={`btn-delegate-${mode}`}
              >
                <Cpu size={11} />
                <span>{mode}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Graphics Checklist */}
        <div className="space-y-3 bg-[#0A0A0B] p-3 border border-[#2A2A2E] text-[10px] text-[#AAA] select-none rounded-none font-mono">
          {/* Show landmarks */}
          <label className="flex items-center gap-2 cursor-pointer hover:text-white transition-colors">
            <input
              type="checkbox"
              checked={settings.showLandmarks}
              onChange={(e) => updateSetting('showLandmarks', e.target.checked)}
              className="accent-[#00FF00] w-3.5 h-3.5 rounded-none border border-[#2A2A2E]"
              id="chk-landmarks"
            />
            <span className="flex items-center gap-1">
              <Eye size={11} className="text-[#555]" /> Plot Spatial Landmarks
            </span>
          </label>

          {/* Show labels */}
          <label className="flex items-center gap-2 cursor-pointer hover:text-white transition-colors">
            <input
              type="checkbox"
              checked={settings.showLabels}
              onChange={(e) => updateSetting('showLabels', e.target.checked)}
              className="accent-[#00FF00] w-3.5 h-3.5 rounded-none border border-[#2A2A2E]"
              id="chk-labels"
            />
            <span>
              <span className="text-[#FFB821] font-bold mr-1">cv2</span>Print Label Overlay
            </span>
          </label>

          {/* Show scanner sweeping line */}
          <label className="flex items-center gap-2 cursor-pointer hover:text-white transition-colors">
            <input
              type="checkbox"
              checked={settings.showScanner}
              onChange={(e) => updateSetting('showScanner', e.target.checked)}
              className="accent-[#00FF00] w-3.5 h-3.5 rounded-none border border-[#2A2A2E]"
              id="chk-scanner"
            />
            <span className="flex items-center gap-1">
              <RefreshCw size={11} className="text-[#555] animate-spin-slow" /> Ambient Scan sweep HUD
            </span>
          </label>

          {/* Mirror Video feed */}
          <label className="flex items-center gap-2 cursor-pointer hover:text-white transition-colors">
            <input
              type="checkbox"
              checked={settings.mirrorFeed}
              onChange={(e) => updateSetting('mirrorFeed', e.target.checked)}
              className="accent-[#00FF00] w-3.5 h-3.5 rounded-none border border-[#2A2A2E]"
              id="chk-mirror"
            />
            <span>
              ↔ Mirror Video Feed horizontal
            </span>
          </label>

          {/* Biometric Mood Feature */}
          <label className="flex items-center gap-2 cursor-pointer hover:text-[#00FF00] transition-colors border-t border-[#1C1C1F] pt-2 mt-1">
            <input
              type="checkbox"
              checked={settings.enableMoodDetection}
              onChange={(e) => updateSetting('enableMoodDetection', e.target.checked)}
              className="accent-[#00FF00] w-3.5 h-3.5 rounded-none border border-[#2A2A2E]"
              id="chk-mood-detection"
            />
            <span className="flex items-center gap-1.5 font-bold text-white">
              <span className="text-[#00FF00] font-bold">🧠</span> Biometric Mood Profiler
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
