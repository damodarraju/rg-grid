import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import type { CoreRow } from "../../plugins/types";
import {
  TREE_LOADING_META_KEY,
  TREE_PARENT_ID_META_KEY,
  type TreeConfig,
  type TreePluginApi,
  type TreeRowId,
} from "./types";

type UseTreeModelArgs<T> = {
  rows: CoreRow<T>[];
  config?: TreeConfig<T>;
};

type UseTreeModelResult<T> = TreePluginApi & {
  flattenedRows: CoreRow<T>[];
  transformRows: (rows: CoreRow<T>[]) => CoreRow<T>[];
};

type MutableTreeNode<T> = {
  id: TreeRowId;
  original: T;
  parentId?: TreeRowId;
  depth: number;
  children: MutableTreeNode<T>[];
  expanded: boolean;
  loading?: boolean;
  baseMeta: Record<string, unknown>;
  order: number;
};

type BuiltTree<T> = {
  roots: MutableTreeNode<T>[];
  orderedNodes: MutableTreeNode<T>[];
  rowLookup: Map<string, T>;
};

type BuildTreeResult<T> = {
  flattenedRows: CoreRow<T>[];
  rowLookup: Map<string, T>;
  nodeIds: TreeRowId[];
  parentById: Map<string, string | undefined>;
};

type BuildTreeArgs<T> = {
  rows: CoreRow<T>[];
  config: TreeConfig<T>;
  expansionState: Map<string, boolean>;
  lazyChildrenByParent: Map<string, readonly T[]>;
  loadingState: Set<string>;
};

const isTreeRowId = (value: unknown): value is TreeRowId =>
  typeof value === "string" || typeof value === "number";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const hasTreeConfig = <T,>(
  config: TreeConfig<T> | undefined,
): config is TreeConfig<T> => {
  if (!config) return false;
  const hasNestedModel =
    typeof config.childrenKey === "string" && config.childrenKey.trim().length > 0;
  const hasFlatModel = typeof config.getParentId === "function";
  return hasNestedModel || hasFlatModel;
};

const resolveNestedChildren = <T,>(row: T, childrenKey: string): T[] => {
  const path = childrenKey.split(".").filter(Boolean);
  if (path.length === 0) return [];

  let cursor: unknown = row;
  for (const segment of path) {
    if (!isRecord(cursor)) return [];
    cursor = cursor[segment];
  }

  if (!Array.isArray(cursor)) return [];
  return cursor.filter((entry): entry is T => entry !== null && entry !== undefined);
};

const resolveFallbackId = (fallback: TreeRowId): TreeRowId => {
  if (isTreeRowId(fallback)) return fallback;
  return String(fallback);
};

const createUniqueIdResolver = () => {
  const countsByBaseKey = new Map<string, number>();

  return (candidate: TreeRowId | undefined, fallback: string): TreeRowId => {
    const baseId = candidate ?? fallback;
    const safeBaseId = resolveFallbackId(baseId);
    const baseKey = String(safeBaseId);
    const count = countsByBaseKey.get(baseKey) ?? 0;
    countsByBaseKey.set(baseKey, count + 1);

    if (count === 0) return safeBaseId;
    return `${baseKey}__dup${count}`;
  };
};

const resolveCandidateId = <T,>(
  row: T,
  config: TreeConfig<T>,
  fallback: TreeRowId,
): TreeRowId | undefined => {
  if (typeof config.getId === "function") {
    const value = config.getId(row);
    if (isTreeRowId(value)) return value;
  }

  if (isRecord(row)) {
    const idCandidate = row.id;
    if (isTreeRowId(idCandidate)) return idCandidate;
    const keyCandidate = row.key;
    if (isTreeRowId(keyCandidate)) return keyCandidate;
  }

  if (isTreeRowId(fallback)) return fallback;
  return undefined;
};

const resolveExpanded = (
  id: TreeRowId,
  expansionState: Map<string, boolean>,
  defaultExpanded: boolean,
): boolean => {
  const key = String(id);
  const expanded = expansionState.get(key);
  if (typeof expanded === "boolean") return expanded;
  return defaultExpanded;
};

const buildFlatTree = <T,>({
  rows,
  config,
  expansionState,
  lazyChildrenByParent,
  loadingState,
}: BuildTreeArgs<T>): BuiltTree<T> => {
  const resolveUniqueId = createUniqueIdResolver();
  const defaultExpanded = config.defaultExpanded ?? false;

  const orderedNodes: MutableTreeNode<T>[] = [];
  const nodeByKey = new Map<string, MutableTreeNode<T>>();
  const rowLookup = new Map<string, T>();

  rows.forEach((row, index) => {
    const fallback = String(row.id);
    const candidateId = resolveCandidateId(row.original, config, row.id);
    const id = resolveUniqueId(candidateId, fallback || `row-${index}`);
    const key = String(id);
    const parentIdCandidate = config.getParentId?.(row.original);
    const parentId = isTreeRowId(parentIdCandidate) ? parentIdCandidate : undefined;

    const node: MutableTreeNode<T> = {
      id,
      original: row.original,
      parentId,
      depth: 0,
      children: [],
      expanded: resolveExpanded(id, expansionState, defaultExpanded),
      loading: loadingState.has(key),
      baseMeta: { ...row.meta },
      order: index,
    };

    orderedNodes.push(node);
    nodeByKey.set(key, node);
    rowLookup.set(key, row.original);
  });

  let syntheticIndex = rows.length;
  lazyChildrenByParent.forEach((children, parentKey) => {
    const parentNode = nodeByKey.get(parentKey);
    if (!parentNode) return;

    children.forEach((child, childIndex) => {
      const fallback = `${parentKey}::lazy-${childIndex}`;
      const candidateId = resolveCandidateId(child, config, fallback);
      const id = resolveUniqueId(candidateId, fallback);
      const key = String(id);
      const configuredParentId = config.getParentId?.(child);
      const parentId = isTreeRowId(configuredParentId)
        ? configuredParentId
        : parentNode.id;

      const node: MutableTreeNode<T> = {
        id,
        original: child,
        parentId,
        depth: 0,
        children: [],
        expanded: resolveExpanded(id, expansionState, defaultExpanded),
        loading: loadingState.has(key),
        baseMeta: { index: syntheticIndex },
        order: syntheticIndex,
      };

      syntheticIndex += 1;
      orderedNodes.push(node);
      nodeByKey.set(key, node);
      rowLookup.set(key, child);
    });
  });

  const roots: MutableTreeNode<T>[] = [];
  orderedNodes.forEach((node) => {
    if (!isTreeRowId(node.parentId)) {
      roots.push(node);
      return;
    }

    const parent = nodeByKey.get(String(node.parentId));
    if (!parent || String(parent.id) === String(node.id)) {
      roots.push(node);
      return;
    }

    parent.children.push(node);
  });

  return {
    roots,
    orderedNodes,
    rowLookup,
  };
};

const buildNestedTree = <T,>({
  rows,
  config,
  expansionState,
  lazyChildrenByParent,
  loadingState,
}: BuildTreeArgs<T>): BuiltTree<T> => {
  const resolveUniqueId = createUniqueIdResolver();
  const defaultExpanded = config.defaultExpanded ?? false;
  const childrenKey = config.childrenKey?.trim() ?? "";

  const orderedNodes: MutableTreeNode<T>[] = [];
  const rowLookup = new Map<string, T>();
  let syntheticIndex = rows.length;

  const buildNode = (
    original: T,
    fallbackId: string,
    parentId: TreeRowId | undefined,
    baseMeta: Record<string, unknown>,
    ancestorRefs: Set<object>,
  ): MutableTreeNode<T> | null => {
    if (isRecord(original) && ancestorRefs.has(original)) {
      return null;
    }

    const candidateId = resolveCandidateId(original, config, fallbackId);
    const id = resolveUniqueId(candidateId, fallbackId);
    const key = String(id);

    const node: MutableTreeNode<T> = {
      id,
      original,
      parentId,
      depth: 0,
      children: [],
      expanded: resolveExpanded(id, expansionState, defaultExpanded),
      loading: loadingState.has(key),
      baseMeta: { ...baseMeta },
      order: orderedNodes.length,
    };

    orderedNodes.push(node);
    rowLookup.set(key, original);

    const nextAncestors = new Set(ancestorRefs);
    if (isRecord(original)) {
      nextAncestors.add(original);
    }

    const staticChildren = childrenKey
      ? resolveNestedChildren(original, childrenKey)
      : [];
    const lazyChildren = lazyChildrenByParent.get(key) ?? [];
    const children = [...staticChildren, ...lazyChildren];

    children.forEach((child, childIndex) => {
      const childNode = buildNode(
        child,
        `${key}::${childIndex}`,
        id,
        { index: syntheticIndex },
        nextAncestors,
      );
      syntheticIndex += 1;
      if (!childNode) return;
      node.children.push(childNode);
    });

    return node;
  };

  const roots: MutableTreeNode<T>[] = [];
  rows.forEach((row, index) => {
    const rootNode = buildNode(
      row.original,
      String(row.id) || `root-${index}`,
      undefined,
      row.meta,
      new Set<object>(),
    );
    if (!rootNode) return;
    roots.push(rootNode);
  });

  return {
    roots,
    orderedNodes,
    rowLookup,
  };
};

const flattenTree = <T,>(
  roots: MutableTreeNode<T>[],
  orderedNodes: MutableTreeNode<T>[],
): CoreRow<T>[] => {
  const flattenedRows: CoreRow<T>[] = [];
  const visited = new Set<string>();

  const visitNode = (
    node: MutableTreeNode<T>,
    depth: number,
    ancestry: Set<string>,
    isVisible: boolean,
  ): void => {
    const key = String(node.id);
    if (visited.has(key)) return;
    if (ancestry.has(key)) return;

    visited.add(key);
    node.depth = depth;

    const hasChildren = node.children.length > 0;
    if (isVisible) {
      const meta: Record<string, unknown> = {
        ...node.baseMeta,
        depth,
        hasChildren,
        expanded: node.expanded,
      };

      if (node.parentId !== undefined) {
        meta[TREE_PARENT_ID_META_KEY] = node.parentId;
      }
      if (node.loading) {
        meta[TREE_LOADING_META_KEY] = true;
      }

      flattenedRows.push({
        id: node.id,
        original: node.original,
        meta,
      });
    }

    if (!hasChildren) return;

    const nextAncestry = new Set(ancestry);
    nextAncestry.add(key);
    node.children.forEach((child) => {
      visitNode(child, depth + 1, nextAncestry, isVisible && node.expanded);
    });
  };

  roots.forEach((root) => {
    visitNode(root, 0, new Set<string>(), true);
  });

  orderedNodes.forEach((node) => {
    if (visited.has(String(node.id))) return;
    visitNode(node, 0, new Set<string>(), true);
  });

  return flattenedRows;
};

const buildTreeRows = <T,>({
  rows,
  config,
  expansionState,
  lazyChildrenByParent,
  loadingState,
}: BuildTreeArgs<T>): BuildTreeResult<T> => {
  const builtTree =
    typeof config.childrenKey === "string" && config.childrenKey.trim().length > 0
      ? buildNestedTree({
          rows,
          config,
          expansionState,
          lazyChildrenByParent,
          loadingState,
        })
      : buildFlatTree({
          rows,
          config,
          expansionState,
          lazyChildrenByParent,
          loadingState,
        });

  return {
    flattenedRows: flattenTree(builtTree.roots, builtTree.orderedNodes),
    rowLookup: builtTree.rowLookup,
    nodeIds: builtTree.orderedNodes.map((node) => node.id),
    parentById: new Map(
      builtTree.orderedNodes.map((node) => [
        String(node.id),
        node.parentId === undefined ? undefined : String(node.parentId),
      ]),
    ),
  };
};

export const useTreeModel = <T,>({
  rows,
  config,
}: UseTreeModelArgs<T>): UseTreeModelResult<T> => {
  const [version, bumpVersion] = useReducer((value: number) => value + 1, 0);

  const expansionStateRef = useRef(new Map<string, boolean>());
  const lazyChildrenByParentRef = useRef(new Map<string, readonly T[]>());
  const loadingStateRef = useRef(new Set<string>());
  const loadedNodeIdsRef = useRef(new Set<string>());
  const inFlightRequestsRef = useRef(new Map<string, Promise<void>>());
  const rowLookupRef = useRef(new Map<string, T>());
  const nodeIdsRef = useRef<TreeRowId[]>([]);
  const parentByIdRef = useRef(new Map<string, string | undefined>());
  const isMountedRef = useRef(true);

  const defaultExpanded = config?.defaultExpanded ?? false;
  const isTreeEnabled = hasTreeConfig(config);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshModel = useCallback(() => {
    if (!isMountedRef.current) return;
    bumpVersion();
  }, []);

  const transformRows = useCallback(
    (inputRows: CoreRow<T>[]) => {
      if (!isTreeEnabled || !config) {
        rowLookupRef.current = new Map<string, T>();
        nodeIdsRef.current = [];
        parentByIdRef.current = new Map<string, string | undefined>();
        return inputRows;
      }

      const built = buildTreeRows({
        rows: inputRows,
        config,
        expansionState: expansionStateRef.current,
        lazyChildrenByParent: lazyChildrenByParentRef.current,
        loadingState: loadingStateRef.current,
      });

      rowLookupRef.current = built.rowLookup;
      nodeIdsRef.current = built.nodeIds;
      parentByIdRef.current = built.parentById;
      return built.flattenedRows;
    },
    [config, isTreeEnabled],
  );

  const loadChildren = useCallback(
    (id: TreeRowId) => {
      if (!isTreeEnabled || !config?.lazyLoadChildren) return;

      const key = String(id);
      if (loadedNodeIdsRef.current.has(key)) return;
      if (inFlightRequestsRef.current.has(key)) return;

      const row = rowLookupRef.current.get(key);
      if (row === undefined) return;

      loadingStateRef.current.add(key);
      refreshModel();

      const request = Promise.resolve(config.lazyLoadChildren(row))
        .then((children) => {
          lazyChildrenByParentRef.current.set(key, [...children]);
          loadedNodeIdsRef.current.add(key);
        })
        .catch(() => {
          // Keep model stable for callers; consumers can retry by toggling again.
        })
        .finally(() => {
          loadingStateRef.current.delete(key);
          inFlightRequestsRef.current.delete(key);
          refreshModel();
        });

      inFlightRequestsRef.current.set(key, request);
    },
    [config, isTreeEnabled, refreshModel],
  );

  const isExpanded = useCallback(
    (id: TreeRowId) => {
      const key = String(id);
      const expanded = expansionStateRef.current.get(key);
      if (typeof expanded === "boolean") return expanded;
      return defaultExpanded;
    },
    [defaultExpanded],
  );

  const toggleNode = useCallback(
    (id: TreeRowId) => {
      if (!isTreeEnabled) return;

      const key = String(id);
      const nextExpanded = !isExpanded(id);
      if (nextExpanded) {
        if (config?.expansionMode === "single") {
          const keepExpanded = new Set<string>([key]);
          const visitedParents = new Set<string>();
          let parentKey = parentByIdRef.current.get(key);
          while (
            typeof parentKey === "string" &&
            parentKey.length > 0 &&
            !visitedParents.has(parentKey)
          ) {
            keepExpanded.add(parentKey);
            visitedParents.add(parentKey);
            parentKey = parentByIdRef.current.get(parentKey);
          }

          nodeIdsRef.current.forEach((nodeId) => {
            const nodeKey = String(nodeId);
            expansionStateRef.current.set(nodeKey, keepExpanded.has(nodeKey));
          });
        } else {
          expansionStateRef.current.set(key, true);
        }
        loadChildren(id);
      } else {
        expansionStateRef.current.set(key, false);
      }
      refreshModel();
    },
    [config?.expansionMode, isExpanded, isTreeEnabled, loadChildren, refreshModel],
  );

  const expandAll = useCallback(() => {
    if (!isTreeEnabled) return;

    nodeIdsRef.current.forEach((id) => {
      const key = String(id);
      expansionStateRef.current.set(key, true);
      loadChildren(id);
    });
    refreshModel();
  }, [isTreeEnabled, loadChildren, refreshModel]);

  const collapseAll = useCallback(() => {
    if (!isTreeEnabled) return;

    nodeIdsRef.current.forEach((id) => {
      expansionStateRef.current.set(String(id), false);
    });
    refreshModel();
  }, [isTreeEnabled, refreshModel]);

  const flattenedRows = useMemo(() => {
    // Version bumps are used to recompute flattened rows when expansion state changes.
    void version;
    return transformRows(rows);
  }, [rows, transformRows, version]);

  return useMemo(
    () => ({
      flattenedRows,
      transformRows,
      toggleNode,
      expandAll,
      collapseAll,
      isExpanded,
    }),
    [collapseAll, expandAll, flattenedRows, isExpanded, toggleNode, transformRows],
  );
};
