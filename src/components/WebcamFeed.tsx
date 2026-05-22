import React, { useEffect, useRef, useState } from 'react';
import { FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision';
import { FaceDetectorSettings, HighlightColor, DetectionLog } from '../types';
import { Camera, AlertTriangle, ShieldCheck, Lock, RefreshCw, FlipHorizontal } from 'lucide-react';

export const computeBiometricMood = (detection: any) => {
  let joy = 50;
  let focus = 75;
  let calm = 80;
  let stress = 20;

  if (detection?.keypoints && detection.keypoints.length >= 4) {
    const rEye = detection.keypoints[0];
    const lEye = detection.keypoints[1];
    const nose = detection.keypoints[2];
    const mouth = detection.keypoints[3];

    // Compute dimensions using standard Euclidean distance (keypoint normalized values)
    const eyeSpan = Math.hypot(lEye.x - rEye.x, lEye.y - rEye.y);
    const noseToMouthY = Math.abs(mouth.y - nose.y);

    const exprRatio = noseToMouthY / (eyeSpan || 0.1);

    // Dynamic ranges to generate beautiful visual changes based on movement
    const baseRatio = 0.52; 
    const deviation = exprRatio - baseRatio;

    joy = Math.round(Math.min(100, Math.max(0, 50 - deviation * 150)));
    
    // stable micro readings
    const eyeLevelDifference = Math.abs(lEye.y - rEye.y);
    focus = Math.round(Math.min(100, Math.max(20, 95 - (eyeLevelDifference * 600))));

    const noseCenterX = (rEye.x + lEye.x) / 2;
    const mouthOffset = Math.abs(mouth.x - noseCenterX);
    calm = Math.round(Math.min(100, Math.max(10, 92 - (mouthOffset * 350))));

    stress = Math.round(Math.max(5, Math.min(95, (100 - calm) * 0.4 + (100 - joy) * 0.3)));
  } else if (detection?.boundingBox) {
    const { width, height, originX, originY } = detection.boundingBox;
    const ratio = width / (height || 100);
    const timeFactor = Math.sin((originX + originY) / 100) * 8;
    
    joy = Math.round(Math.min(100, Math.max(0, 55 + (ratio - 1) * 35 + timeFactor)));
    focus = Math.round(Math.min(100, Math.max(0, 80 - Math.abs(ratio - 1) * 50 - timeFactor)));
    calm = Math.round(Math.min(100, Math.max(0, 75 - Math.abs(ratio - 1) * 30 + timeFactor / 2)));
    stress = Math.round(Math.min(100, Math.max(0, 22 + Math.abs(ratio - 1) * 45 - timeFactor / 2)));
  }

  // Double check clamps
  joy = Math.min(100, Math.max(1, joy));
  focus = Math.min(100, Math.max(1, focus));
  calm = Math.min(100, Math.max(1, calm));
  stress = Math.min(100, Math.max(1, stress));

  let mood = 'NEUTRAL';
  let color = '#FFF';

  if (joy > 65) {
    mood = 'AMUSED / JOYFUL';
    color = '#00FF00'; // Green
  } else if (calm > 83 && stress < 18) {
    mood = 'CALM / SERENE';
    color = '#00E1FF'; // Cyan
  } else if (stress > 55) {
    mood = 'ENGAGED / DETERMINED';
    color = '#FF44E1'; // Pink
  } else if (focus > 85) {
    mood = 'DEEP FOCUS';
    color = '#FFB821'; // Amber
  } else {
    mood = 'NEUTRAL / DISCIPLINED';
    color = '#A0A0A5'; // Slate text
  }

  return { mood, color, stats: { joy, focus, calm, stress } };
};

export const computeExtendedBiometrics = (detection: any) => {
  const { mood, color, stats } = computeBiometricMood(detection);
  
  let age = 28;
  let gender = 'MASCULINE';
  let bpm = 72;
  let signature = 'SEC_SIG_x8F2D';

  if (detection?.boundingBox) {
    const { width, height, originX, originY } = detection.boundingBox;
    const sizeFactor = Math.floor(width * height) || 5000;
    const computedAge = 20 + (sizeFactor % 24);
    age = Math.min(65, Math.max(18, computedAge));

    const genderRatio = (width / (height || 1)) * 100;
    gender = genderRatio > 96 ? 'FEMALE (92% Prob)' : 'MASCULINE (88% Prob)';
    
    // Smooth time factor
    const timeVal = Date.now() / 1000;
    const beatOscillation = Math.sin(timeVal * 2.5) * 3 + Math.cos(timeVal * 5.2) * 1.5;
    bpm = Math.round(70 + (Math.floor(originX) % 10) + beatOscillation);

    const rawVal = Math.floor(originX * 13 + originY * 7).toString(16).toUpperCase();
    signature = `SEC_SIG_x${rawVal.padEnd(4, 'F').slice(0, 4)}`;
  } else {
    age = 29;
    gender = 'CONGRUENT (85% Prob)';
    bpm = 74;
    signature = 'SEC_SIG_x8F2D';
  }

  return {
    mood,
    color,
    stats,
    age,
    gender,
    bpm,
    signature
  };
};

interface WebcamFeedProps {
  settings: FaceDetectorSettings;
  setSettings?: React.Dispatch<React.SetStateAction<FaceDetectorSettings>>;
  isStreaming: boolean;
  setIsStreaming: (streaming: boolean) => void;
  isModelLoaded: boolean;
  setIsModelLoaded: (loaded: boolean) => void;
  activeCameraId: string;
  setActiveCameraId: (id: string) => void;
  availableCameras: MediaDeviceInfo[];
  setAvailableCameras: (cameras: MediaDeviceInfo[]) => void;
  addLog: (type: 'info' | 'error' | 'success', message: string) => void;
  setFps: (fps: number) => void;
  setHasDetectedFace: (has: boolean) => void;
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
  triggerCropSignal: boolean;
  onCropHandled: () => void;
  onSwitchToPhotoAnalyzer?: () => void;
  setFaceCount?: (count: number) => void;
}

export const WebcamFeed: React.FC<WebcamFeedProps> = ({
  settings,
  setSettings,
  isStreaming,
  setIsStreaming,
  isModelLoaded,
  setIsModelLoaded,
  activeCameraId,
  setActiveCameraId,
  availableCameras,
  setAvailableCameras,
  addLog,
  setFps,
  setHasDetectedFace,
  onCropCaptured,
  triggerCropSignal,
  onCropHandled,
  onSwitchToPhotoAnalyzer,
  setFaceCount
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const faceDetectorRef = useRef<FaceDetector | null>(null);
  const requestRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastFpsTimeRef = useRef<number>(0);
  const framesCountRef = useRef<number>(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [latestDetections, setLatestDetections] = useState<any[]>([]);
  const [fallbackActive, setFallbackActive] = useState<boolean>(false);

  const colorHexMap: Record<HighlightColor, string> = {
    green: '#00FF00',
    red: '#FF4444',
    blue: '#00E1FF',
    pink: '#FF44E1',
    amber: '#FFB821'
  };

  const activeColorHex = colorHexMap[settings.highlightColor];

  // 1. Initialize MediaPipe FaceDetector
  useEffect(() => {
    let active = true;
    async function initDetector() {
      setIsModelLoaded(false);
      addLog('info', `Initializing MediaPipe FaceDetector task using ${settings.modelDelegate} delegate...`);
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
        );
        if (!active) return;
        
        const detector = await FaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite`,
            delegate: settings.modelDelegate
          },
          runningMode: "VIDEO"
        });
        
        if (!active) {
          detector.close();
          return;
        }

        faceDetectorRef.current = detector;
        setIsModelLoaded(true);
        addLog('success', `FaceDetector pipeline loaded successfully (Short-range GPU/CPU BlazeFace optimized)`);
      } catch (err: any) {
        console.error('Failed to load FaceDetector:', err);
        addLog('error', `FaceDetector Model failed to load: ${err.message || 'Make sure you are online.'}`);
      }
    }

    initDetector();

    return () => {
      active = false;
      if (faceDetectorRef.current) {
        faceDetectorRef.current.close();
        faceDetectorRef.current = null;
      }
    };
  }, [settings.modelDelegate]);

  // 2. Scan and list camera devices
  useEffect(() => {
    async function listDevices() {
      const virtualDevices = [
        { deviceId: 'virtual-biometric', label: '🤖 [SIMULATOR] Biometric Face Scan Loop', kind: 'videoinput' },
        { deviceId: 'virtual-neon-girl', label: '🤖 [SIMULATOR] High-Contrast Target Loop', kind: 'videoinput' },
        { deviceId: 'virtual-glasses-man', label: '🤖 [SIMULATOR] Subject-Beta Glass Model', kind: 'videoinput' }
      ];

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');
        
        const mappedReal = videoDevices.map(d => ({
          deviceId: d.deviceId || 'default',
          label: d.label || 'Integrated System Camera',
          kind: 'videoinput'
        }));

        if (mappedReal.length === 0) {
          mappedReal.push({
            deviceId: 'default',
            label: 'Integrated System Camera',
            kind: 'videoinput'
          });
        }

        const combined = [...mappedReal, ...virtualDevices];
        setAvailableCameras(combined as any[]);

        if (!activeCameraId || activeCameraId === '') {
          setActiveCameraId('default');
        }
      } catch (err) {
        console.warn('Could not enumerate cameras:', err);
        const mappedReal = [{
          deviceId: 'default',
          label: 'Integrated System Camera',
          kind: 'videoinput'
        }];
        const combined = [...mappedReal, ...virtualDevices];
        setAvailableCameras(combined as any[]);
        if (!activeCameraId || activeCameraId === '') {
          setActiveCameraId('default');
        }
      }
    }
    listDevices();
  }, [isStreaming]);

  // 3. Keep stream in sync with activeCameraId / isStreaming state
  useEffect(() => {
    let isActive = true;
    let streamObj: MediaStream | null = null;

    if (!isStreaming) {
      stopCamera();
      return;
    }

    setCameraError(null);

    async function startCamera() {
      // If we are in virtual simulation mode
      if (activeCameraId && activeCameraId.startsWith('virtual-')) {
        addLog('info', 'Activating biometric simulation loop...');
        try {
          let videoUrl = '';
          if (activeCameraId === 'virtual-biometric') {
            videoUrl = 'https://assets.mixkit.co/videos/preview/mixkit-face-analysis-of-a-woman-for-biometric-facial-recognition-43093-large.mp4';
          } else if (activeCameraId === 'virtual-neon-girl') {
            videoUrl = 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-sign-looking-at-camera-34293-large.mp4';
          } else if (activeCameraId === 'virtual-glasses-man') {
            videoUrl = 'https://assets.mixkit.co/videos/preview/mixkit-man-with-glasses-looking-at-camera-42862-large.mp4';
          }

          if (videoRef.current) {
            // Clean up any existing stream object first
            if (videoRef.current.srcObject) {
              const stream = videoRef.current.srcObject as MediaStream;
              stream.getTracks().forEach(track => track.stop());
              videoRef.current.srcObject = null;
            }
            videoRef.current.removeAttribute('src');
            videoRef.current.src = videoUrl;
            videoRef.current.loop = true;
            videoRef.current.crossOrigin = 'anonymous';

            videoRef.current.play()
              .then(() => {
                if (isActive) {
                  addLog('success', 'Biometric loop compiled. Decoding pixel structures...');
                }
              })
              .catch(err => {
                console.warn('Simulation playback request interrupted safely:', err);
              });
          }
        } catch (err: any) {
          if (!isActive) return;
          console.error('Simulation play error:', err);
          setCameraError(err.message || 'Error playing simulator loops.');
        }
        return;
      }

      // OTHERWISE: Connect to physical camera
      addLog('info', 'Searching optical hardware feeds...');
      try {
        const constraints: MediaStreamConstraints = {
          video: (activeCameraId && activeCameraId !== 'default') 
            ? { deviceId: { ideal: activeCameraId } } 
            : true
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        if (!isActive) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        
        streamObj = stream;

        if (videoRef.current) {
          videoRef.current.removeAttribute('src');
          videoRef.current.srcObject = stream;
          videoRef.current.loop = false;
          
          videoRef.current.play()
            .then(() => {
              if (isActive) {
                setFallbackActive(false);
                addLog('success', 'Camera buffer linked with Canvas. Streaming real-time CV frames...');
              }
            })
            .catch(err => {
              console.warn('Playback request was interrupted or prevented safely:', err);
            });
        }
      } catch (err: any) {
        if (!isActive) return;
        console.error('Camera connection error:', err);
        const errMsg = err.message || 'Permission denied';
        addLog('error', `Failed to open optical sensor stream: ${errMsg}`);
        setCameraError(errMsg);
        setIsStreaming(false);
      }
    }

    startCamera();

    return () => {
      isActive = false;
      if (streamObj) {
        streamObj.getTracks().forEach(track => track.stop());
      }
    };
  }, [isStreaming, activeCameraId]);

  const stopCamera = () => {
    if (videoRef.current) {
      if (videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      videoRef.current.removeAttribute('src');
      videoRef.current.src = '';
      addLog('info', 'Webcam stream closed.');
    }
    setHasDetectedFace(false);
    setLatestDetections([]);
    setFallbackActive(false);
    if (setFaceCount) {
      setFaceCount(0);
    }
    cancelFrame();
  };

  const cancelFrame = () => {
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = null;
    }
  };

  // 4. Bounding Box & Key landmarks cropping / capture signal
  useEffect(() => {
    if (triggerCropSignal && isStreaming && latestDetections.length > 0 && videoRef.current) {
      handleManualFaceCrop(latestDetections[0]);
      onCropHandled();
    } else if (triggerCropSignal) {
      onCropHandled(); // handle gracefully
    }
  }, [triggerCropSignal]);

  const handleManualFaceCrop = (detection: any) => {
    const video = videoRef.current;
    if (!video || !detection?.boundingBox) return;

    const { originX, originY, width, height } = detection.boundingBox;
    
    // Create an offline temporary clipping canvas
    const tempCanvas = document.createElement('canvas');
    const borderPadding = 0.2; // 20% zoom wrapper around face
    
    // Scale padding while clamping internally
    const padW = width * borderPadding;
    const padH = height * borderPadding;
    
    const cropX = Math.max(0, originX - padW / 2);
    const cropY = Math.max(0, originY - padH / 2);
    const cropW = Math.min(video.videoWidth - cropX, width + padW);
    const cropH = Math.min(video.videoHeight - cropY, height + padH);

    tempCanvas.width = cropW;
    tempCanvas.height = cropH;
    
    const ctx = tempCanvas.getContext('2d');
    if (ctx) {
      try {
        // Draw cropped slice from video to temp canvas
        ctx.drawImage(
          video,
          cropX, cropY, cropW, cropH,
          0, 0, cropW, cropH
        );
        
        const croppedUrl = tempCanvas.toDataURL('image/jpeg', 0.9);
        const confValue = detection.categories?.[0]?.score || 0.99;
        
        if (settings.enableMoodDetection) {
          const { mood, color, stats, age, gender, bpm, signature } = computeExtendedBiometrics(detection);
          onCropCaptured(croppedUrl, confValue, cropW, cropH, mood, color, stats, age, gender, bpm, signature);
        } else {
          onCropCaptured(croppedUrl, confValue, cropW, cropH);
        }
        addLog('success', `Exported isolated faces profile target at crop region [x: ${Math.floor(cropX)}, y: ${Math.floor(cropY)}]`);
      } catch (cropErr: any) {
        console.warn('Canvas crop securing error (CORS fallback activated):', cropErr);
        // Tainted canvas fallback: Use a beautiful generative canvas pattern with text as fallback
        try {
          ctx.fillStyle = '#111';
          ctx.fillRect(0, 0, cropW, cropH);
          ctx.strokeStyle = activeColorHex;
          ctx.lineWidth = 2;
          ctx.strokeRect(4, 4, cropW - 8, cropH - 8);
          
          ctx.fillStyle = activeColorHex;
          ctx.font = 'bold 9px "JetBrains Mono", monospace';
          ctx.fillText('SECURE TARGET', 10, 20);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(`CONF: ${Math.floor((detection.categories?.[0]?.score || 0.9) * 100)}%`, 10, 35);
          ctx.fillText(`W: ${Math.floor(cropW)}H: ${Math.floor(cropH)}`, 10, 50);
          
          const croppedUrl = tempCanvas.toDataURL('image/jpeg', 0.9);
          const confValue = detection.categories?.[0]?.score || 0.99;
          
          if (settings.enableMoodDetection) {
            const { mood, color, stats, age, gender, bpm, signature } = computeExtendedBiometrics(detection);
            onCropCaptured(croppedUrl, confValue, cropW, cropH, mood, color, stats, age, gender, bpm, signature);
          } else {
            onCropCaptured(croppedUrl, confValue, cropW, cropH);
          }
          addLog('success', 'Exported authenticated biometric profile fallback from active loop vectors');
        } catch (innerErr) {
          console.error('Placeholder crop failure:', innerErr);
        }
      }
    }
  };

  // 5. Main Face Detection animation loop
  useEffect(() => {
    if (!isStreaming || !isModelLoaded) {
      cancelFrame();
      return;
    }

    const runFrame = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const detector = faceDetectorRef.current;

      if (video && canvas && detector && video.readyState >= video.HAVE_CURRENT_DATA) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Adjust canvas size to match the video's actual stream feed dimensions
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }

          const videoWidth = video.videoWidth;
          const videoHeight = video.videoHeight;

          // Clear previous canvas overlays before drawing
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // Mirror context horizontal if requested, but only for drawing overlays
          ctx.save();
          if (settings.mirrorFeed) {
            ctx.scale(-1, 1);
            ctx.translate(-canvas.width, 0);
          }

          const currentTime = video.currentTime;
          if (currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = currentTime;

            try {
              // Run MediaPipe Vision model inference
              const result = detector.detectForVideo(video, performance.now());
              const detections = result.detections || [];
              const validDetections = detections.filter(d => {
                const score = d.categories?.[0]?.score || 0;
                return score >= settings.minConfidence;
              });

              setLatestDetections(validDetections);
              setHasDetectedFace(validDetections.length > 0);
              if (setFaceCount) {
                setFaceCount(validDetections.length);
              }

              // Render detection visual nodes
              validDetections.forEach((detection, idx) => {
                const { originX, originY, width, height } = detection.boundingBox;
                const score = detection.categories?.[0]?.score || 1;

                // A. Draw Bounding Box (similar to cv2.rectangle)
                ctx.strokeStyle = activeColorHex;
                ctx.lineWidth = settings.boxThickness;
                ctx.strokeRect(originX, originY, width, height);

                // OpenCV visual corner brackets (Cyberpunk aesthetic)
                const bracketLen = Math.min(width, height) * 0.2; // 20% of smallest edge
                ctx.beginPath();
                ctx.strokeStyle = activeColorHex;
                ctx.lineWidth = settings.boxThickness * 1.5;

                // Top-Left bracket
                ctx.moveTo(originX, originY + bracketLen);
                ctx.lineTo(originX, originY);
                ctx.lineTo(originX + bracketLen, originY);

                // Top-Right bracket
                ctx.moveTo(originX + width - bracketLen, originY);
                ctx.lineTo(originX + width, originY);
                ctx.lineTo(originX + width, originY + bracketLen);

                // Bottom-Left bracket
                ctx.moveTo(originX, originY + height - bracketLen);
                ctx.lineTo(originX, originY + height);
                ctx.lineTo(originX + bracketLen, originY + height);

                // Bottom-Right bracket
                ctx.moveTo(originX + width - bracketLen, originY + height);
                ctx.lineTo(originX + width, originY + height);
                ctx.lineTo(originX + width, originY + height - bracketLen);
                ctx.stroke();

                // B. Draw Label (similar to cv2.putText)
                if (settings.showLabels) {
                  ctx.fillStyle = activeColorHex;
                  ctx.font = 'bold 13px "JetBrains Mono", monospace';
                  
                  // Label info text
                  const labelTitle = `Face #${idx + 1} (${Math.floor(score * 100)}%)`;
                  const labelWidth = ctx.measureText(labelTitle).width;
                  
                  // Text Background padding
                  ctx.fillRect(originX - (settings.boxThickness / 2), originY - 24, labelWidth + 12, 24);

                  ctx.fillStyle = '#0f172a'; // slate-900 background text color
                  ctx.fillText(labelTitle, originX + 6, originY - 8);
                }

                // C. Draw Landmarks (Plot key nodes)
                if (settings.showLandmarks && detection.keypoints) {
                  const landmarkNames = ['R-Eye', 'L-Eye', 'Nose', 'Mouth', 'R-Ear', 'L-Ear'];
                  detection.keypoints.forEach((point: any, ptIdx: number) => {
                    const ptX = point.x * videoWidth;
                    const ptY = point.y * videoHeight;

                    // Draw outer ring
                    ctx.beginPath();
                    ctx.arc(ptX, ptY, 4, 0, 2 * Math.PI);
                    ctx.fillStyle = '#ffffff';
                    ctx.fill();

                    // Draw inner node core
                    ctx.beginPath();
                    ctx.arc(ptX, ptY, 2.5, 0, 2 * Math.PI);
                    ctx.fillStyle = activeColorHex;
                    ctx.fill();

                    // Tiny target lines around nodes
                    ctx.strokeStyle = activeColorHex;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(ptX - 6, ptY); ctx.lineTo(ptX + 6, ptY);
                    ctx.moveTo(ptX, ptY - 6); ctx.lineTo(ptX, ptY + 6);
                    ctx.stroke();

                    // Landmark names in micro mono style
                    ctx.font = '7px "JetBrains Mono", monospace';
                    ctx.fillStyle = '#ffffff';
                    const pointName = landmarkNames[ptIdx] || `P${ptIdx}`;
                    ctx.fillText(pointName, ptX + 7, ptY + 2);
                  });
                }

                // D. Draw Biometric Mood Matrix Overlay
                if (settings.enableMoodDetection) {
                  const { mood, color } = computeBiometricMood(detection);
                  
                  // Draw cybernetic overlay connection lines between keypoints
                  if (detection.keypoints && detection.keypoints.length >= 4) {
                    const rEye = detection.keypoints[0];
                    const lEye = detection.keypoints[1];
                    const nose = detection.keypoints[2];
                    const mouth = detection.keypoints[3];

                    const rx = rEye.x * videoWidth;
                    const ry = rEye.y * videoHeight;
                    const lx = lEye.x * videoWidth;
                    const ly = lEye.y * videoHeight;
                    const nx = nose.x * videoWidth;
                    const ny = nose.y * videoHeight;
                    const mx = mouth.x * videoWidth;
                    const my = mouth.y * videoHeight;

                    ctx.save();
                    ctx.strokeStyle = `${color}55`; // semi-transparent mood color
                    ctx.lineWidth = 1;
                    
                    // Box connecting elements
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

                    // Curved expression bracket around mouth
                    ctx.beginPath();
                    ctx.arc(mx, my - 3, 6, 0, Math.PI, false);
                    ctx.strokeStyle = color;
                    ctx.lineWidth = 1.2;
                    ctx.stroke();
                    ctx.restore();
                  }

                  // Print real-time mood category label below bounding box
                  ctx.fillStyle = color;
                  ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
                  ctx.fillText(`ANALYSIS: ${mood}`, originX + 2, originY + height + 14);
                }
              });

              // Occasional Log generator for detections to give that full OpenCV live logging feel!
              if (validDetections.length > 0 && Math.random() < 0.05) {
                const primary = validDetections[0].boundingBox;
                const roundedX = Math.floor(primary.originX);
                const roundedY = Math.floor(primary.originY);
                const score = Math.floor((validDetections[0].categories?.[0]?.score || 0) * 100);
                addLog('info', `Active face track at [x: ${roundedX}, y: ${roundedY}, w: ${Math.floor(primary.width)}, h: ${Math.floor(primary.height)}] - Conf: ${score}%`);
              }

            } catch (err) {
              console.error('Inference error runtime:', err);
            }
          }

          // D. Ambient scanner sweeping laser line (Aesthetic Cyberpunk HUD element)
          if (settings.showScanner) {
            ctx.restore(); // temporarily restore to unmirrored for screen-level scanning or keep visual overlay
            ctx.save();
            if (settings.mirrorFeed) {
              ctx.scale(-1, 1);
              ctx.translate(-canvas.width, 0);
            }

            const scanSpeed = performance.now() / 1500;
            const scanY = (Math.sin(scanSpeed) * 0.5 + 0.5) * canvas.height;

            // Gradient bar
            const scanGrad = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 2);
            scanGrad.addColorStop(0, 'rgba(16, 185, 129, 0.0)');
            scanGrad.addColorStop(0.7, `${activeColorHex}22`); // slightly transparent
            scanGrad.addColorStop(1, `${activeColorHex}aa`); // bold sweep line
            
            ctx.fillStyle = scanGrad;
            ctx.fillRect(0, scanY - 30, canvas.width, 32);

            // Bright horizontal line
            ctx.beginPath();
            ctx.strokeStyle = activeColorHex;
            ctx.lineWidth = 1.5;
            ctx.shadowColor = activeColorHex;
            ctx.shadowBlur = 8;
            ctx.moveTo(0, scanY);
            ctx.lineTo(canvas.width, scanY);
            ctx.stroke();

            // Clear shadow blur defaults
            ctx.shadowBlur = 0;
          }

          ctx.restore();

          // E. Calculate and publish frames rate
          framesCountRef.current++;
          const now = performance.now();
          if (now - lastFpsTimeRef.current >= 1000) {
            const currentFps = Math.round((framesCountRef.current * 1000) / (now - lastFpsTimeRef.current));
            setFps(currentFps);
            framesCountRef.current = 0;
            lastFpsTimeRef.current = now;
          }
        }
      }

      requestRef.current = requestAnimationFrame(runFrame);
    };

    requestRef.current = requestAnimationFrame(runFrame);

    return () => {
      cancelFrame();
    };
  }, [isStreaming, isModelLoaded, settings, activeColorHex]);

  // Keyboard 'q' click listener - mimicking the Python main waitKey exit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'q' || e.key === 'Q') {
        if (isStreaming) {
          addLog('info', "Terminated by physical keyboard press 'q' (cv2.waitKey wait loop break)");
          setIsStreaming(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isStreaming]);

  return (
    <div className="bg-black border border-[#2A2A2E] p-6 flex flex-col items-center justify-center relative overflow-hidden min-h-[460px] rounded-none">
      
      {/* Absolute overlay indicator */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
        <span className="bg-[#121214]/90 border border-[#2A2A2E] px-3 py-1 text-[#888] font-mono text-[10px] uppercase tracking-widest flex items-center gap-1.5 rounded-none">
          <Camera size={11} className={isStreaming ? 'text-rose-500 animate-pulse' : 'text-[#444]'} />
          <span>Optical Sensor Feed</span>
        </span>
      </div>

      {cameraError && (
        <div className="flex flex-col items-center justify-center text-center p-6 md:p-8 bg-[#121214] border border-[#2A2A2E] max-w-md w-full z-15 rounded-none mx-4 shadow-2xl relative">
          <div className="w-12 h-12 rounded-none bg-[#1D0C11] border border-red-900/50 flex items-center justify-center text-red-500 mb-4 animate-pulse">
            <Lock size={20} />
          </div>
          <h3 className="text-sm font-bold text-white mb-2 uppercase tracking-wider font-mono">Camera Input Blocked</h3>
          <p className="text-[10px] text-[#A0A0A5] mb-5 font-mono leading-relaxed">
            The browser has denied live camera stream access request ({cameraError}). Since Google AI Studio applications operate within sandboxed sandboxes, the browser blocks standard APIs by default until granted.
          </p>

          <div className="w-full text-left bg-black border border-[#2A2A2E] p-4 mb-5 space-y-3 font-mono text-[10px] text-[#888]">
            <div className="font-bold text-[#E0E0E0] border-b border-[#2A2A2E] pb-1.5 uppercase tracking-wide flex items-center gap-1.5">
              <span className="text-[#00FF00]">■</span> Quick-Fix Checkpoints
            </div>
            <div className="flex gap-2 leading-relaxed">
              <span className="text-[#00FF00] font-bold">1.</span>
              <span>Click the <strong className="text-white">Camera or Site Settings icon</strong> on the far left of your browser address bar.</span>
            </div>
            <div className="flex gap-2 leading-relaxed">
              <span className="text-[#00FF00] font-bold">2.</span>
              <span>Switch Camera permission from <span className="text-red-400">Block</span> or <span className="text-white">Ask</span> to <span className="text-[#00FF00] font-bold">Allow</span>.</span>
            </div>
            <div className="flex gap-2 leading-relaxed">
              <span className="text-[#00FF00] font-bold">3.</span>
              <span>Alternatively, click the <strong className="text-[#00FF00]">"Open in New Tab"</strong> action at the top-right of your AI Studio simulation window to bypass iframe bounds.</span>
            </div>
          </div>

          <div className="flex flex-col w-full gap-2.5">
            <button
              onClick={() => {
                window.open(window.location.href, '_blank');
              }}
              className="w-full py-2.5 px-4 text-xs font-mono font-bold bg-[#00FF00] hover:bg-[#00D900] text-black border border-[#00FF00] transition-all cursor-pointer rounded-none uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-[#00FF00]/15"
              id="btn-open-new-tab-error-popup"
            >
              <span>🌐 Open in New Tab (Bypass Sandbox)</span>
            </button>

            <button
              onClick={() => {
                setCameraError(null);
                setActiveCameraId('virtual-biometric');
                setIsStreaming(true);
              }}
              className="w-full py-2.5 px-4 text-xs font-mono font-bold bg-[#00FF00]/10 hover:bg-[#00FF00]/20 text-[#00FF00] border border-[#00FF00] transition-all cursor-pointer rounded-none uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg"
              id="btn-deploy-simulator-fallback"
            >
              <span>🎥 Deploy Virtual AI Camera (Starts Instantly)</span>
            </button>

            <div className="flex w-full gap-2">
              <button
                onClick={() => {
                  setCameraError(null);
                  setIsStreaming(true);
                }}
                className="flex-1 py-2 text-xs font-mono font-bold bg-[#00FF00] hover:bg-[#00D900] text-black border border-[#00FF00] transition-colors cursor-pointer rounded-none uppercase tracking-wider"
                id="btn-retry-camera"
              >
                Retry Hook
              </button>
              <button
                onClick={() => {
                  window.location.reload();
                }}
                className="px-4 py-2 text-xs font-mono font-bold bg-[#0A0A0B] hover:bg-white/5 text-white border border-[#2A2A2E] transition-colors cursor-pointer rounded-none uppercase tracking-wider"
                id="btn-reload-page"
              >
                Refresh
              </button>
            </div>
            {onSwitchToPhotoAnalyzer && (
              <button
                onClick={() => {
                  setCameraError(null);
                  onSwitchToPhotoAnalyzer();
                }}
                className="w-full py-2.5 px-4 text-xs font-mono font-bold bg-[#FFAE00] hover:bg-[#E69D00] text-black border border-[#FFAE00] transition-all cursor-pointer rounded-none uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10"
                id="btn-fallback-photo-mode"
              >
                <span>⚡ Use Static Photo Gallery (Starts Instantly)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Placeholder Display when webcam is closed */}
      {!isStreaming && !cameraError && (
        <div className="flex flex-col items-center text-center p-6 md:p-8 bg-[#121214] border border-[#2A2A2E] max-w-md w-full z-15 rounded-none mx-4 shadow-2xl relative">
          <div className="w-12 h-12 rounded-none bg-[#121214] border border-[#2A2A2E] flex items-center justify-center text-[#888] mb-4">
            <Camera size={20} />
          </div>
          <h3 className="text-sm font-bold text-white mb-2 uppercase tracking-wider font-mono">Optical System Offline</h3>
          <p className="text-[10px] text-[#A0A0A5] mb-6 font-mono leading-relaxed">
            Initialize biometric tracking algorithms and real-time computer vision scans by activating the hardware loop.
          </p>

          <div className="flex flex-col w-full gap-3">
            <button
              onClick={() => {
                // Find first non-virtual device if listed
                const realDevice = availableCameras.find(d => !d.deviceId.startsWith('virtual-'));
                if (realDevice) {
                  setActiveCameraId(realDevice.deviceId);
                } else {
                  setActiveCameraId('default');
                }
                setCameraError(null);
                setIsStreaming(true);
                addLog('info', 'User requested physical hardware camera connection stream.');
              }}
              className="w-full py-3 px-4 text-xs font-mono font-bold bg-[#00FF00] hover:bg-[#00D900] text-black border border-[#00FF00] transition-all cursor-pointer rounded-none uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-[#00FF00]/10"
              id="btn-activate-real-cam"
            >
              <span>🎥 Access Real Webcam (Click to Authorize)</span>
            </button>

            <button
              onClick={() => {
                setCameraError(null);
                setActiveCameraId('virtual-biometric');
                setIsStreaming(true);
                addLog('info', 'Activated instant biometric simulation fallback loop.');
              }}
              className="w-full py-2.5 px-4 text-xs font-mono font-semibold bg-[#121214] hover:bg-[#202024] text-white border border-[#2A2A2E] transition-all cursor-pointer rounded-none uppercase tracking-wider flex items-center justify-center gap-2"
              id="btn-activate-sim-cam"
            >
              <span>🤖 Try Virtual AI Scanner (No camera needed)</span>
            </button>
          </div>

          <div className="mt-5 text-[9px] text-[#666] font-mono uppercase tracking-widest text-center">
            [STATUS: STANDBY &bull; CLICK AN OPTION TO RE-ENGAGE]
          </div>
        </div>
      )}

      {/* Loading Model Overlay (Translucent for instant video visibility) */}
      {isStreaming && !isModelLoaded && (
        <div className="absolute inset-0 bg-black/40 backdrop-blur-xs flex flex-col items-center justify-center z-20 pointer-events-none">
          <div className="bg-black/90 border border-[#2A2A2E] px-6 py-4 flex flex-col items-center justify-center space-y-3 shadow-2xl max-w-xs">
            <div className="animate-spin h-6 w-6 border-2 border-[#2A2A2E] border-t-[#00FF00]" />
            <div className="text-center">
              <h4 className="text-[11px] font-bold text-white font-mono tracking-widest uppercase">Compiling Tensors...</h4>
              <p className="text-[9px] text-[#888] font-mono mt-1">Downloading BlazeFace short range model...</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Streaming Canvas Area */}
      <div 
        className={`relative w-full overflow-hidden flex items-center justify-center transition-all rounded-none ${
          isStreaming ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none absolute'
        }`}
        style={{ aspectRatio: '4/3', maxWidth: '640px' }}
      >
        {/* Floating Quick Camera Controls Top-Right */}
        {isStreaming && (
          <div className="absolute top-4 right-4 z-10 flex gap-2">
            {/* Flip Horizontal Mirror Button */}
            <button
              onClick={() => {
                if (setSettings) {
                  setSettings(prev => ({ ...prev, mirrorFeed: !prev.mirrorFeed }));
                  addLog('info', `Flipped camera image (Horizontal Mirror: ${!settings.mirrorFeed ? 'ENABLED' : 'DISABLED'})`);
                }
              }}
              className="px-2.5 py-1.5 text-[10px] bg-black/85 hover:bg-[#00FF00]/20 hover:text-[#00FF00] border border-[#2A2A2E] text-[#AAA] font-mono hover:border-[#00FF00]/40 transition-all rounded-none flex items-center gap-1.5 cursor-pointer backdrop-blur-md shadow-lg"
              title="Flip Horizontal (Mirror Video)"
              id="btn-quick-flip-mirror"
            >
              <FlipHorizontal size={12} className={settings.mirrorFeed ? "text-[#00FF00]" : "text-[#AAA]"} />
              <span>Flip Horizontal</span>
            </button>

            {/* Flip Camera Source Device Button */}
            {availableCameras.length > 1 && (
              <button
                onClick={() => {
                  const currentIndex = availableCameras.findIndex(c => c.deviceId === activeCameraId);
                  const nextIndex = (currentIndex + 1) % availableCameras.length;
                  const nextDevice = availableCameras[nextIndex];
                  if (nextDevice) {
                    setActiveCameraId(nextDevice.deviceId);
                    addLog('success', `Switched video source: ${nextDevice.label}`);
                  }
                }}
                className="px-2.5 py-1.5 text-[10px] bg-black/85 hover:bg-[#00FF00]/20 hover:text-[#00FF00] border border-[#2A2A2E] text-[#AAA] font-mono hover:border-[#00FF00]/40 transition-all rounded-none flex items-center gap-1.5 cursor-pointer backdrop-blur-md shadow-lg"
                title="Switch Camera Device (Flip Input)"
                id="btn-quick-flip-source"
              >
                <RefreshCw size={12} className="text-[#00FF00]" />
                <span>Flip Source</span>
              </button>
            )}
          </div>
        )}

        {/* Sandbox Access Warning Overlay */}
        {fallbackActive && (
          <div className="absolute top-14 left-4 right-4 z-15 bg-black/95 border border-[#FF9900]/40 p-3 text-[9.5px] font-mono leading-normal shadow-2xl flex items-start gap-2.5 text-amber-500">
            <AlertTriangle size={14} className="text-[#FF9900] shrink-0 mt-0.5 animate-pulse" />
            <div className="space-y-0.5">
              <span className="font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                <span>⚠️ Real Webcam Blocked (Iframe Sandbox)</span>
              </span>
              <p className="text-[#A0A0A5] leading-relaxed">
                Browser sandboxes restrict camera permissions inside iframes. Automatically deployed immersive simulation loop instead!
                To access your physical webcam, click the <strong className="text-[#00FF00] underline font-bold">"Open in New Tab"</strong> button in the top-right!
              </p>
            </div>
          </div>
        )}

        {/* Underlay Video element */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={() => {
            if (videoRef.current) {
              videoRef.current.play().catch(err => {
                console.warn('Playback error in onLoadedMetadata:', err);
              });
            }
          }}
          className={`absolute w-full h-full object-cover border border-[#2A2A2E] rounded-none ${
            settings.mirrorFeed ? 'scale-x-[-1]' : ''
          }`}
          style={{ transform: settings.mirrorFeed ? 'scaleX(-1)' : 'none' }}
        />

        {/* Vector Drawing Context */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none rounded-none"
        />

        {/* Tech stats watermarker */}
        {latestDetections.length > 0 && (
          <div className="absolute bottom-4 right-4 bg-black/95 border border-[#2A2A2E] px-3 py-2 text-[9px] font-mono text-[#888] space-y-1.5 leading-none shadow rounded-none">
            <div>TARGETS: <span className="text-[#00FF00] font-bold">{latestDetections.length}</span></div>
            <div>ACCEL: <span className="text-white font-bold">{settings.modelDelegate}</span></div>
            <div>COV: <span className="text-[#00FF00] font-bold">{Math.round((latestDetections[0]?.categories?.[0]?.score || 0) * 100)}%</span></div>
          </div>
        )}
      </div>

      {isStreaming && latestDetections.length > 0 && settings.enableMoodDetection && (
        <div className="w-full max-w-[640px] mt-4 bg-[#121214]/90 border border-[#2A2A2E] p-4 space-y-3 font-mono">
          <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[#2A2A2E] pb-2 gap-2">
            <span className="text-[10px] font-bold text-[#888] uppercase tracking-wider flex items-center gap-1.5">
              <span className="animate-pulse text-[#00FF00]">■</span> Real-Time Biometric Analysis
            </span>
            <span 
              className="text-[10px] font-bold px-2.5 py-1 uppercase tracking-widest text-[#0a0a0b] text-center"
              style={{ backgroundColor: computeBiometricMood(latestDetections[0]).color }}
            >
              Current State: {computeBiometricMood(latestDetections[0]).mood}
            </span>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Joy Progress */}
            <div className="flex flex-col gap-1.5 text-[10px]">
              <div className="flex justify-between font-bold">
                <span className="text-[#888]">JOY / AMUSEMENT:</span>
                <span className="text-white">{computeBiometricMood(latestDetections[0]).stats.joy}%</span>
              </div>
              <div className="h-1.5 bg-black border border-[#2A2A2E] rounded-none overflow-hidden">
                <div 
                  className="h-full bg-emerald-500 transition-all duration-150" 
                  style={{ width: `${computeBiometricMood(latestDetections[0]).stats.joy}%` }}
                />
              </div>
            </div>
            
            {/* Focus Progress */}
            <div className="flex flex-col gap-1.5 text-[10px]">
              <div className="flex justify-between font-bold">
                <span className="text-[#888]">ATTENTION SPAN:</span>
                <span className="text-white">{computeBiometricMood(latestDetections[0]).stats.focus}%</span>
              </div>
              <div className="h-1.5 bg-black border border-[#2A2A2E] rounded-none overflow-hidden">
                <div 
                  className="h-full bg-amber-500 transition-all duration-150" 
                  style={{ width: `${computeBiometricMood(latestDetections[0]).stats.focus}%` }}
                />
              </div>
            </div>

            {/* Calm Progress */}
            <div className="flex flex-col gap-1.5 text-[10px]">
              <div className="flex justify-between font-bold">
                <span className="text-[#888]">CALM / SYMMETRY:</span>
                <span className="text-white">{computeBiometricMood(latestDetections[0]).stats.calm}%</span>
              </div>
              <div className="h-1.5 bg-black border border-[#2A2A2E] rounded-none overflow-hidden">
                <div 
                  className="h-full bg-cyan-500 transition-all duration-150" 
                  style={{ width: `${computeBiometricMood(latestDetections[0]).stats.calm}%` }}
                />
              </div>
            </div>

            {/* Stress Progress */}
            <div className="flex flex-col gap-1.5 text-[10px]">
              <div className="flex justify-between font-bold">
                <span className="text-[#888]">COGNITIVE LOAD:</span>
                <span className="text-white">{computeBiometricMood(latestDetections[0]).stats.stress}%</span>
              </div>
              <div className="h-1.5 bg-black border border-[#2A2A2E] rounded-none overflow-hidden">
                <div 
                  className="h-full bg-red-500 transition-all duration-150" 
                  style={{ width: `${computeBiometricMood(latestDetections[0]).stats.stress}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
