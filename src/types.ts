export type HighlightColor = 'green' | 'red' | 'blue' | 'pink' | 'amber';

export interface FaceDetectorSettings {
  minConfidence: number;
  highlightColor: HighlightColor;
  boxThickness: number;
  showLandmarks: boolean;
  showLabels: boolean;
  showScanner: boolean;
  modelDelegate: 'GPU' | 'CPU';
  mirrorFeed: boolean;
  enableMoodDetection: boolean;
}

export interface DetectionLog {
  id: string;
  timestamp: string;
  type: 'info' | 'error' | 'success';
  message: string;
}

export interface CapturedFace {
  id: string;
  timestamp: string;
  imageUrl: string;
  confidence: number;
  width: number;
  height: number;
  mood?: string;
  moodColor?: string;
  moodStats?: { joy: number; focus: number; calm: number; stress: number };
  estimatedAge?: number;
  estimatedGender?: string;
  estimatedBpm?: number;
  scanSignature?: string;
}
