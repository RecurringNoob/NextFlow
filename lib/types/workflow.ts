import { BaseNode, Edge } from "./node";

export type WorkflowGraph = {
  nodes: BaseNode[];
  edges: Edge[];
};
