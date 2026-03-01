"use client";

import { memo, useState } from "react";
import { Handle, Position, NodeProps } from "reactflow";

interface ConceptNodeData {
  label: string;
  category: string;
  confidence: number;
  retrievability: number;
  size: number;
  color: string;
  is_weak?: boolean;
  is_isolated?: boolean;
  is_decaying?: boolean;
}

/* Design System Colors */
const COLORS = {
  highMastery: "#22C55E",
  mediumConfidence: "#F59E0B",
  lowConfidence: "#EF4444",
  primary: "#2563EB",
  secondary: "#14B8A6",
};

export const ConceptNode = memo(({ data }: NodeProps<ConceptNodeData>) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const nodeSize = Math.max(40, Math.min(80, data.size));
  const opacity = 0.4 + data.retrievability * 0.6;
  const isWeak = data.is_weak;
  const isIsolated = data.is_isolated;
  const isDecaying = data.is_decaying;

  // Ring color based on weak status or retrievability using design system colors
  const ringColor = isWeak
    ? COLORS.lowConfidence
    : data.retrievability > 0.6
    ? COLORS.highMastery
    : data.retrievability > 0.3
    ? COLORS.mediumConfidence
    : COLORS.lowConfidence;

  // Confidence dot color using design system
  const confidenceColor = 
    data.confidence > 0.7
      ? COLORS.highMastery
      : data.confidence > 0.4
      ? COLORS.mediumConfidence
      : COLORS.lowConfidence;

  return (
    <>
      <Handle type="target" position={Position.Top} className="opacity-0" />
      <div
        className={`relative flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-110 ${
          isDecaying ? "animate-pulse" : ""
        }`}
        style={{
          width: nodeSize,
          height: nodeSize,
        }}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        {/* Confidence Tooltip */}
        {showTooltip && (
          <div 
            className="absolute -top-12 left-1/2 -translate-x-1/2 z-50 px-3 py-2 text-sm bg-card border border-border rounded-[10px] shadow-soft whitespace-nowrap animate-scale-in"
            style={{ backgroundColor: '#1E293B' }}
          >
            <div className="flex flex-col gap-1">
              <span className="font-medium text-foreground">{data.label}</span>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Confidence:</span>
                <span style={{ color: confidenceColor }} className="font-semibold">
                  {(data.confidence * 100).toFixed(0)}%
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Retrievability:</span>
                <span style={{ color: ringColor }} className="font-semibold">
                  {(data.retrievability * 100).toFixed(0)}%
                </span>
              </div>
            </div>
            {/* Tooltip arrow */}
            <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-border" />
          </div>
        )}

        {/* Weak node warning glow */}
        {isWeak && (
          <div
            className="absolute inset-[-4px] rounded-full animate-pulse"
            style={{
              background: `radial-gradient(circle, ${COLORS.lowConfidence}4D 0%, transparent 70%)`,
            }}
          />
        )}

        {/* Outer ring (retrievability / weak indicator) */}
        <div
          className="absolute inset-0 rounded-full transition-all duration-200"
          style={{
            border: isIsolated
              ? `2px dashed ${ringColor}`
              : `2px solid ${ringColor}`,
            borderWidth: isWeak ? 3 : 2,
            opacity: isWeak ? 1 : opacity,
          }}
        />

        {/* Inner node */}
        <div
          className="rounded-full flex items-center justify-center transition-all duration-200"
          style={{
            width: nodeSize - 8,
            height: nodeSize - 8,
            backgroundColor: data.color,
            opacity: isWeak ? Math.max(0.7, opacity) : opacity,
            boxShadow: isWeak
              ? `0 0 15px ${COLORS.lowConfidence}80`
              : `0 0 ${data.confidence * 20}px ${data.color}40`,
          }}
        />

        {/* Label */}
        <div
          className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-center"
          style={{ opacity: Math.max(0.6, opacity) }}
        >
          <span
            className={`text-[10px] font-medium bg-background/80 px-1.5 py-0.5 rounded-[4px] ${
              isWeak ? "text-mastery-low font-bold" : "text-foreground"
            }`}
          >
            {data.label}
            {isIsolated ? " ⚠" : ""}
          </span>
        </div>

        {/* Confidence dot */}
        <div
          className="absolute -top-1 -right-1 w-3 h-3 rounded-full border border-background transition-all duration-200"
          style={{
            backgroundColor: confidenceColor,
          }}
        />

        {/* Decaying indicator */}
        {isDecaying && (
          <div
            className="absolute -top-1 -left-1 w-3 h-3 rounded-full border border-background animate-bounce"
            style={{ backgroundColor: COLORS.mediumConfidence }}
            title="Rapidly decaying"
          />
        )}
      </div>
      <Handle type="source" position={Position.Bottom} className="opacity-0" />
    </>
  );
});

ConceptNode.displayName = "ConceptNode";
