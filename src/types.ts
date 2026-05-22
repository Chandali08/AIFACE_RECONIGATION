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
}
