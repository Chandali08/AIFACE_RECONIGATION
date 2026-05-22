import React, { useEffect, useRef } from 'react';
import { Terminal, Trash2 } from 'lucide-react';
import { DetectionLog } from '../types';

interface ConsoleLogsProps {
  logs: DetectionLog[];
  onClearLogs: () => void;
}

export const ConsoleLogs: React.FC<ConsoleLogsProps> = ({ logs, onClearLogs }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="bg-black border border-[#2A2A2E] overflow-hidden flex flex-col h-full font-mono text-[11px] rounded-none">
      {/* Header */}
      <div className="bg-[#121214] px-4 py-2.5 border-b border-[#2A2A2E] flex items-center justify-between text-slate-300">
        <div className="flex items-center gap-2">
          <Terminal size={12} className="text-[#00FF00] animate-pulse" />
          <span className="font-bold tracking-widest uppercase text-[10px] text-[#888]">OpenCV Console Log</span>
        </div>
        <button
          onClick={onClearLogs}
          className="text-[#666] hover:text-[#CCC] transition-colors p-1"
          title="Clear console output"
          id="btn-clear-logs"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {/* Log list */}
      <div 
        ref={containerRef}
        className="flex-1 p-3 overflow-y-auto space-y-1.5 h-48 select-text"
      >
        {logs.length === 0 ? (
          <div className="text-[#444] italic text-center py-6">
            Console quiet. Standby for detection frames ...
          </div>
        ) : (
          logs.map((log) => {
            let colorClass = 'text-slate-300';
            let prefix = '[INFO]';
            if (log.type === 'error') {
              colorClass = 'text-red-500 font-bold';
              prefix = '[ERROR]';
            } else if (log.type === 'success') {
              colorClass = 'text-[#00FF00] font-bold';
              prefix = '[SUCCESS]';
            }

            return (
              <div key={log.id} className={`${colorClass} leading-relaxed break-words whitespace-pre-wrap`}>
                <span className="text-[#444] mr-2">[{log.timestamp}]</span>
                <span className="font-bold mr-1.5">{prefix}</span>
                {log.message}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
