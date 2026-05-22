import React, { useState, useRef, useEffect } from 'react';
import { Upload, Image as ImageIcon, Sparkles, HelpCircle } from 'lucide-react';
import { FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision';
import { FaceDetectorSettings, HighlightColor, DetectionLog } from '../types';
import { computeBiometricMood, computeExtendedBiometrics } from './WebcamFeed';

interface ImageUploadProps {
  settings: FaceDetectorSettings;
  addLog: (type: 'info' | 'error' | 'success', msg: string) => void;
  onCropCaptured: (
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
  ) => void;
  setFaceCount?: (count: number) => void;
}

const PRESET_IMAGES = [
  {
    name: "Group Photo Studio",
    url: "https://images.unsplash.com/photo-1543132220-4bf3ec646fea?auto=format&fit=crop&q=80&w=640",
    id: "preset-group"
  },
  {
    name: "Corporate Team Portrait",
    url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=640",
    id: "preset-female"
  },
  {
    name: "Casual Selfies",
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=640",
    id: "preset-male"
  }
];

export const ImageUpload: React.FC<ImageUploadProps> = ({
  settings,
  addLog,
  onCropCaptured,
  setFaceCount
}) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [detectionsCount, setDetectionsCount] = useState<number | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const colorHexMap: Record<HighlightColor, string> = {
    green: '#00FF00',
    red: '#FF4444',
    blue: '#00E1FF',
    pink: '#FF44E1',
    amber: '#FFB821'
  };

  const activeColorHex = colorHexMap[settings.highlightColor];

  // Run face detection on the selectedImage whenever it or settings change
  useEffect(() => {
    if (!selectedImage) return;
    
    // Tiny delay to ensure image element has fully loaded into DOM
    const handleImageLoad = async () => {
      const img = imgRef.current;
      const canvas = canvasRef.current;
      if (!img || !canvas) return;

      setIsProcessing(true);
      addLog('info', 'Initializing static image analytics pipeline...');
      
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
        );
        const imageDetector = await FaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite`,
            delegate: settings.modelDelegate
          },
          runningMode: "IMAGE"
        });

        const result = imageDetector.detect(img);
        const detections = result.detections || [];
        const validDetections = detections.filter(d => {
          const score = d.categories?.[0]?.score || 0;
          return score >= settings.minConfidence;
        });

        setDetectionsCount(validDetections.length);
        if (setFaceCount) {
          setFaceCount(validDetections.length);
        }
        addLog('success', `Found ${validDetections.length} target faces in static image!`);

        // Draw boundaries onto the canvas
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          
          validDetections.forEach((det, idx) => {
            const { originX, originY, width, height } = det.boundingBox;
            const score = det.categories?.[0]?.score || 1;

            // Bounding box
            ctx.strokeStyle = activeColorHex;
            ctx.lineWidth = settings.boxThickness * (canvas.width / 600); // adjust thickness with resolution
            ctx.strokeRect(originX, originY, width, height);

            // Tech brackets
            const bracketLen = Math.min(width, height) * 0.2;
            ctx.beginPath();
            ctx.strokeStyle = activeColorHex;
            ctx.lineWidth = settings.boxThickness * 1.5 * (canvas.width / 600);
            
            ctx.moveTo(originX, originY + bracketLen);
            ctx.lineTo(originX, originY);
            ctx.lineTo(originX + bracketLen, originY);

            ctx.moveTo(originX + width - bracketLen, originY);
            ctx.lineTo(originX + width, originY);
            ctx.lineTo(originX + width, originY + bracketLen);

            ctx.moveTo(originX, originY + height - bracketLen);
            ctx.lineTo(originX, originY + height);
            ctx.lineTo(originX + bracketLen, originY + height);

            ctx.moveTo(originX + width - bracketLen, originY + height);
            ctx.lineTo(originX + width, originY + height);
            ctx.lineTo(originX + width, originY + height - bracketLen);
            ctx.stroke();

            // Landmark Nodes
            if (settings.showLandmarks && det.keypoints) {
              det.keypoints.forEach((point: any) => {
                const ptX = point.x * canvas.width;
                const ptY = point.y * canvas.height;

                ctx.beginPath();
                ctx.arc(ptX, ptY, 4 * (canvas.width / 600) + 1, 0, 2 * Math.PI);
                ctx.fillStyle = '#ffffff';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(ptX, ptY, 2.5 * (canvas.width / 600) + 1, 0, 2 * Math.PI);
                ctx.fillStyle = activeColorHex;
                ctx.fill();
              });
            }

            // Biometric Mood Wireframe Overlays
            if (settings.enableMoodDetection && det.keypoints && det.keypoints.length >= 4) {
              const { mood, color } = computeBiometricMood(det);
              const rEye = det.keypoints[0];
              const lEye = det.keypoints[1];
              const nose = det.keypoints[2];
              const mouth = det.keypoints[3];

              const rx = rEye.x * canvas.width;
              const ry = rEye.y * canvas.height;
              const lx = lEye.x * canvas.width;
              const ly = lEye.y * canvas.height;
              const nx = nose.x * canvas.width;
              const ny = nose.y * canvas.height;
              const mx = mouth.x * canvas.width;
              const my = mouth.y * canvas.height;

              ctx.save();
              ctx.strokeStyle = `${color}66`;
              ctx.lineWidth = 1 * (canvas.width / 600);
              
              ctx.beginPath();
              ctx.moveTo(rx, ry);
              ctx.lineTo(lx, ly);
              ctx.lineTo(nx, ny);
              ctx.closePath();
              ctx.stroke();

              ctx.beginPath();
              ctx.moveTo(nx, ny);
              ctx.lineTo(mx, my);
              ctx.stroke();

              // Mouth arc
              ctx.beginPath();
              ctx.arc(mx, my - 3 * (canvas.width / 600), 6 * (canvas.width / 600), 0, Math.PI, false);
              ctx.strokeStyle = color;
              ctx.lineWidth = 1.2 * (canvas.width / 600);
              ctx.stroke();
              ctx.restore();

              // Label under face bounding box
              ctx.fillStyle = color;
              const offsetSize = Math.max(9, Math.floor(10 * (canvas.width / 600)));
              ctx.font = `bold ${offsetSize}px "JetBrains Mono", monospace`;
              ctx.fillText(`ANALYSIS: ${mood}`, originX, originY + height + offsetSize + 4);
            }

            // Labels text text
            if (settings.showLabels) {
              ctx.fillStyle = activeColorHex;
              const fontSize = Math.max(12, Math.floor(13 * (canvas.width / 600)));
              ctx.font = `bold ${fontSize}px "JetBrains Mono", monospace`;
              const label = `Face #${idx + 1} (${Math.floor(score * 100)}%)`;
              const textWidth = ctx.measureText(label).width;

              ctx.fillRect(originX, originY - fontSize - 10, textWidth + 12, fontSize + 10);
              ctx.fillStyle = '#0a0a0b';
              ctx.fillText(label, originX + 6, originY - 8);
            }

            // Auto capturer on upload
            if (idx < 5) {
              // Extract facial crop of static uploaded image
              const tempCanvas = document.createElement('canvas');
              const padW = width * 0.2;
              const padH = height * 0.2;
              const cropX = Math.max(0, originX - padW / 2);
              const cropY = Math.max(0, originY - padH / 2);
              const cropW = Math.min(canvas.width - cropX, width + padW);
              const cropH = Math.min(canvas.height - cropY, height + padH);

              tempCanvas.width = cropW;
              tempCanvas.height = cropH;
              const tempCtx = tempCanvas.getContext('2d');
              if (tempCtx) {
                tempCtx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
                
                if (settings.enableMoodDetection) {
                  const { mood, color: mColor, stats: mStats, age, gender, bpm, signature } = computeExtendedBiometrics(det);
                  onCropCaptured(tempCanvas.toDataURL('image/jpeg', 0.9), score, cropW, cropH, mood, mColor, mStats, age, gender, bpm, signature);
                } else {
                  onCropCaptured(tempCanvas.toDataURL('image/jpeg', 0.9), score, cropW, cropH);
                }
              }
            }
          });
        }

        imageDetector.close();
      } catch (err: any) {
        addLog('error', `Static image processing error: ${err.message || 'Model weights loading failure.'}`);
      } finally {
        setIsProcessing(false);
      }
    };

    if (imgRef.current && imgRef.current.complete) {
      handleImageLoad();
    } else {
      const currentImg = imgRef.current;
      if (currentImg) {
        currentImg.onload = handleImageLoad;
      }
    }
  }, [selectedImage, settings.minConfidence, settings.showLandmarks, settings.showLabels, settings.highlightColor, settings.boxThickness]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        setSelectedImage(reader.result as string);
        setDetectionsCount(null);
        if (setFaceCount) {
          setFaceCount(0);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        setSelectedImage(reader.result as string);
        setDetectionsCount(null);
        if (setFaceCount) {
          setFaceCount(0);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const loadPreset = (url: string) => {
    setSelectedImage(url);
    setDetectionsCount(null);
    if (setFaceCount) {
      setFaceCount(0);
    }
  };

  return (
    <div className="bg-[#121214] border border-[#2A2A2E] p-6 flex flex-col gap-6 text-[#DDD] rounded-none">
      
      {/* Upload Drag & Drop Area */}
      {!selectedImage ? (
        <div 
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="h-64 border-2 border-dashed border-[#2A2A2E] hover:border-neutral-700 bg-black flex flex-col items-center justify-center p-6 text-center transition-colors cursor-pointer group rounded-none"
          onClick={() => document.getElementById('static-img-input')?.click()}
        >
          <input
            type="file"
            id="static-img-input"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <div className="p-3 bg-[#121214] border border-[#2A2A2E] text-[#555] mb-3 group-hover:text-[#00FF00] group-hover:border-[#00FF00] transition-all rounded-none">
            <Upload size={22} />
          </div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider font-mono">Upload Custom Target Photo</h4>
          <p className="text-[10px] text-[#666] max-w-xs mt-1 leading-relaxed font-mono">
            Drag and drop portrait files or click to navigate device files. Fully offline server-less face inference.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="relative border border-[#2A2A2E] bg-black overflow-hidden flex items-center justify-center min-h-64 rounded-none">
            
            {/* The Image underlay */}
            <img
              ref={imgRef}
              src={selectedImage}
              alt="Uploaded face source"
              className="max-h-96 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
            
            {/* The canvas overlay */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 max-h-96 w-full mx-auto object-contain pointer-events-none"
            />

            {/* Processing and Status indicators */}
            {isProcessing && (
              <div className="absolute inset-0 bg-[#0A0A0B]/85 flex flex-col items-center justify-center">
                <div className="animate-spin h-6 w-6 border-2 border-[#2A2A2E] border-t-[#00FF00] mb-2" />
                <span className="text-[10px] font-mono text-[#888]">Processing static tensors...</span>
              </div>
            )}

            {detectionsCount !== null && !isProcessing && (
              <div className="absolute top-3 right-3 bg-[#0A0A0B] border border-[#2A2A2E] px-2.5 py-1 text-[10px] font-mono text-white rounded-none shadow">
                FOUND: <span className="text-[#00FF00] font-bold">{detectionsCount}</span>
              </div>
            )}
          </div>

          <div className="flex justify-between gap-3">
            <button
              onClick={() => { 
                setSelectedImage(null); 
                setDetectionsCount(null); 
                if (setFaceCount) {
                  setFaceCount(0);
                }
              }}
              className="text-xs px-4 py-2 hover:bg-red-950/20 font-mono font-bold uppercase uppercase tracking-wider text-red-400 rounded-none border border-red-950/50 transition-all cursor-pointer bg-black"
              id="btn-clear-uploaded-image"
            >
              Discard Media
            </button>
            
            <label
              onClick={() => document.getElementById('static-img-input')?.click()}
              className="text-xs px-4 py-2 bg-[#00FF00] hover:bg-[#00D900] font-mono font-bold uppercase tracking-wider text-black rounded-none border border-[#00FF00] transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Upload size={12} />
              <span>Capture Another Photo</span>
            </label>
          </div>
        </div>
      )}

      {/* Preset Library Grid */}
      <div className="flex flex-col gap-2 font-mono">
        <span className="text-[9px] font-bold text-[#666] uppercase tracking-wider flex items-center gap-1.5 border-b border-[#2A2A2E] pb-1.5">
          <Sparkles size={11} className="text-[#00FF00]" />
          <span>Preset Target Gallery</span>
        </span>
        <div className="grid grid-cols-3 gap-3">
          {PRESET_IMAGES.map((preset) => (
            <button
              key={preset.id}
              onClick={() => loadPreset(preset.url)}
              className="flex flex-col bg-black border border-[#2A2A2E] hover:border-neutral-500 duration-150 p-2 text-left group cursor-pointer rounded-none"
              id={preset.id}
            >
              <img
                src={preset.url}
                alt={preset.name}
                className="w-full h-16 object-cover border border-[#2A2A2E]"
                referrerPolicy="no-referrer"
              />
              <span className="text-[9px] text-[#666] truncate font-bold block mt-1.5 group-hover:text-white uppercase tracking-tighter">
                {preset.name}
              </span>
            </button>
          ))}
        </div>
      </div>

    </div>
  );
};
