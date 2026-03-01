"use client";

import { useEffect, useMemo, useCallback } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  Node,
  Edge,
  MarkerType,
  ConnectionMode,
} from "reactflow";
import "reactflow/dist/style.css";
import { Network, Loader2, ShieldAlert } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCognitoStore } from "@/stores/cognito-store";
import { ConceptNode } from "./concept-node";

const nodeTypes = {
  concept: ConceptNode,
};

// Category colors for nodes - using design system palette
const categoryColors: Record<string, string> = {
  science: "#2563EB",      /* Primary */
  technology: "#14B8A6",   /* Secondary */
  mathematics: "#3B82F6",
  history: "#F59E0B",      /* Medium Confidence */
  philosophy: "#EC4899",
  language: "#22C55E",     /* High Mastery */
  art: "#EF4444",          /* Low Confidence */
  business: "#6B7280",
  health: "#22C55E",
  psychology: "#8B5CF6",
  engineering: "#06B6D4",
  general: "#6B7280",
};

export function KnowledgeGraphView() {
  const { graphData, graphLoading, fetchGraph } = useCognitoStore();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  useEffect(() => {
    if (!graphData) return;

    // Convert API data to React Flow nodes
    const flowNodes: Node[] = graphData.nodes.map((node, index) => {
      // Arrange in a force-directed-like layout using circular positioning
      const angle = (2 * Math.PI * index) / graphData.nodes.length;
      const radius = 300 + Math.random() * 200;
      const x = 500 + radius * Math.cos(angle) + (Math.random() - 0.5) * 100;
      const y = 400 + radius * Math.sin(angle) + (Math.random() - 0.5) * 100;

      return {
        id: node.id,
        type: "concept",
        position: { x, y },
        data: {
          label: node.label,
          category: node.category,
          confidence: node.confidence,
          retrievability: node.retrievability,
          size: node.size,
          color: categoryColors[node.category] || categoryColors.general,
          is_weak: (node as any).is_weak,
          is_isolated: (node as any).is_isolated,
          is_decaying: (node as any).is_decaying,
        },
      };
    });

    // Convert API data to React Flow edges
    const flowEdges: Edge[] = graphData.edges.map((edge, index) => ({
      id: `e-${index}`,
      source: edge.source,
      target: edge.target,
      label: edge.relation_type.replace(/_/g, " "),
      animated: edge.weight > 0.7,
      style: {
        stroke: `rgba(37, 99, 235, ${0.3 + edge.weight * 0.5})`, /* Primary color */
        strokeWidth: 1 + edge.weight * 2,
      },
      labelStyle: {
        fill: "rgba(248,250,252,0.5)", /* Soft white */
        fontSize: 10,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: "rgba(37, 99, 235, 0.5)", /* Primary color */
      },
    }));

    setNodes(flowNodes);
    setEdges(flowEdges);
  }, [graphData, setNodes, setEdges]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-h1 font-bold text-gradient">Knowledge Graph</h1>
          <p className="text-muted-foreground mt-1 text-body">
            Interactive visualization of your knowledge network
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            <Network className="w-3 h-3 mr-1" />
            {graphData?.total_concepts || 0} nodes
          </Badge>
          <Badge variant="outline">
            {graphData?.total_relations || 0} connections
          </Badge>
          {graphData?.weak_summary && graphData.weak_summary.total_weak > 0 && (
            <Badge variant="danger">
              <ShieldAlert className="w-3 h-3 mr-1" />
              {graphData.weak_summary.total_weak} weak
            </Badge>
          )}
        </div>
      </div>

      {/* Graph - Responsive height */}
      <Card className="glass overflow-hidden">
        <div className="h-[400px] sm:h-[500px] lg:h-[700px] w-full">
          {graphLoading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <span className="ml-3 text-muted-foreground">
                Loading knowledge graph...
              </span>
            </div>
          ) : nodes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full">
              <Network className="w-16 h-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Graph Data Yet</h3>
              <p className="text-muted-foreground text-sm">
                Ingest content to build your knowledge graph
              </p>
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              nodeTypes={nodeTypes}
              connectionMode={ConnectionMode.Loose}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              minZoom={0.1}
              maxZoom={2}
              attributionPosition="bottom-left"
            >
              <Background color="#334155" gap={20} size={1} />
              <Controls className="hidden sm:flex" />
              <MiniMap
                nodeColor={(node) => node.data?.color || "#6B7280"}
                maskColor="rgba(15, 23, 42, 0.8)"
                className="hidden lg:block"
              />
            </ReactFlow>
          )}
        </div>
      </Card>

      {/* Legend - Responsive layout */}
      <Card className="glass">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Graph Legend</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {Object.entries(categoryColors).map(([cat, color]) => (
              <div key={cat} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="text-xs capitalize text-muted-foreground">
                  {cat}
                </span>
              </div>
            ))}
            <div className="w-px h-4 bg-border mx-2 hidden sm:block" />
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full border-2 border-mastery-low" />
              <span className="text-xs text-muted-foreground">Weak Node</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full border-2 border-dashed border-mastery-medium" />
              <span className="text-xs text-muted-foreground">Isolated</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-mastery-medium animate-pulse" />
              <span className="text-xs text-muted-foreground">Decaying</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
