import { prisma } from "./prisma";

// We'll establish a simple graph structure for Phase 1 mapping
const PRODUCT_MARKETING_GRAPH_JSON = { nodes: [], edges: [] };

export async function seedSampleWorkflow(userId: string) {
  return prisma.workflow.upsert({
    where:  { userId_name: { userId, name: "Product Marketing Kit Generator" } },
    update: {},
    create: {
      userId,
      name:        "Product Marketing Kit Generator",
      description: "Demonstrates all 6 node types with parallel execution and convergence",
      graph:       PRODUCT_MARKETING_GRAPH_JSON,
    },
  });
}
