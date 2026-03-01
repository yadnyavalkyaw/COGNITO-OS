"use client";

import dynamic from "next/dynamic";
import { GraphSkeleton } from "@/components/ui/skeleton";

/**
 * Lazy-loaded Knowledge Graph Component
 * 
 * Benefits:
 *  - Reduces initial bundle size
 *  - ReactFlow is only loaded when the graph page is visited
 *  - Improves initial page load performance
 */
export const LazyKnowledgeGraph = dynamic(
  () => import("./knowledge-graph-view").then(mod => ({ default: mod.KnowledgeGraphView })),
  {
    loading: () => <GraphSkeleton />,
    ssr: false, // ReactFlow doesn't work well with SSR
  }
);

/**
 * Export a smaller preview version of the graph for dashboard
 */
export const LazyGraphPreview = dynamic(
  () => import("./knowledge-graph-view").then(mod => ({ default: mod.KnowledgeGraphView })),
  {
    loading: () => (
      <div className="h-64 glass rounded-xl flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading preview...</div>
      </div>
    ),
    ssr: false,
  }
);
