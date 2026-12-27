// Research has its own explicit hierarchy. The legacy tree remains the
// source of truth for every other department filter.
export function findResearchStructure(structures, departmentId) {
  if (!Array.isArray(structures)) return undefined;
  return structures.find(
    (item) => String(item.department_id) === String(departmentId)
  );
}

function uniqueNodes(nodes) {
  const seen = new Set();
  return nodes.filter((node) => {
    const id = String(node.id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function mergeResearchHierarchy(hierarchy, structures) {
  if (!Array.isArray(structures) || !structures.length) return hierarchy;
  const replacements = structures.filter(
    (item) => Array.isArray(item.hierarchy) && item.hierarchy.length
  );
  if (!replacements.length) return hierarchy;

  const researchIds = new Set(
    replacements.flatMap((item) => (item.employee_ids ?? []).map(String))
  );
  const hiddenResearchIds = new Set(
    replacements.flatMap((item) => (item.hidden_employee_ids ?? []).map(String))
  );
  const researchRoots = replacements.flatMap((item) => item.hierarchy);
  const managers = new Map();
  const ceoBranches = new Map();
  const rootManagers = [];

  function registerManager(manager) {
    managers.set(String(manager.id), manager);
    // Ordinary Research manager branches have explicit actual-manager
    // children in the new API. Remove their stale legacy copies too.
    for (const child of manager.children ?? []) {
      registerManager(child);
    }
    for (const section of manager.research_sections ?? []) {
      for (const sectionManager of section.section_managers ?? []) {
        registerManager(sectionManager);
      }
    }
  }

  for (const root of researchRoots) {
    if (root.structure_role === 'ceo') {
      const id = String(root.id);
      const branch = ceoBranches.get(id) ?? { ...root, children: [] };
      branch.children.push(...(root.children ?? []));
      ceoBranches.set(id, branch);
      for (const manager of root.children ?? []) {
        registerManager(manager);
      }
    } else {
      rootManagers.push(root);
      registerManager(root);
    }
  }

  // Remove Research staff from their former task-manager branches. Keep a
  // legacy Research node if it still supports non-Research descendants, so
  // a different department does not lose its reporting line.
  const otherChildrenByManager = new Map();
  function prune(node) {
    const id = String(node.id);
    const children = (node.children ?? []).flatMap(prune);
    // Administrative Research staff explicitly hidden by the backend must
    // not reappear through the old task-manager tree, even if they support
    // an external branch. Preserve their visible descendants.
    if (hiddenResearchIds.has(id)) return children;
    if (managers.has(id)) {
      const existing = otherChildrenByManager.get(id) ?? [];
      otherChildrenByManager.set(id, uniqueNodes([...existing, ...children]));
      return [];
    }
    if (researchIds.has(id) && children.length === 0) return [];
    return [{ ...node, children, children_count: children.length }];
  }

  function attachManager(manager) {
    const children = uniqueNodes([
      ...(manager.children ?? []).map(attachManager),
      ...(otherChildrenByManager.get(String(manager.id)) ?? []),
    ]);
    return {
      ...manager,
      children,
      children_count: children.length,
      ...(Array.isArray(manager.research_sections) ? {
        research_sections: manager.research_sections.map((section) => (
          Array.isArray(section.section_managers) ? {
            ...section,
            section_managers: section.section_managers.map(attachManager),
          } : section
        )),
      } : {}),
    };
  }

  const legacyRoots = hierarchy.flatMap(prune);
  const mergedRoots = legacyRoots.map((node) => {
    const branch = ceoBranches.get(String(node.id));
    if (!branch) return node;
    ceoBranches.delete(String(node.id));
    const children = [
      ...(node.children ?? []),
      ...uniqueNodes(branch.children).map(attachManager),
    ];
    return { ...node, children, children_count: children.length };
  });

  for (const branch of ceoBranches.values()) {
    const children = uniqueNodes(branch.children).map(attachManager);
    mergedRoots.push({ ...branch, children, children_count: children.length });
  }

  mergedRoots.push(...uniqueNodes(rootManagers).map(attachManager));
  return mergedRoots;
}
