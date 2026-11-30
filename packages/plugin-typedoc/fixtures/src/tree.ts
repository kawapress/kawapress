/** A node of a tree. */
export interface TreeNode {
  /** Text of the node. */
  label: string
  /** Calls back with the node itself. */
  visit: (node: TreeNode) => void
}

/**
 * Walks a tree.
 * @category Loading
 */
export function walk(tree: TreeNode): void {
  tree.visit(tree)
}
