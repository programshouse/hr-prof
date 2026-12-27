import { resolveEmployeeDisplayName } from '@/lib/utils/employeeDisplayName';

export function getEmployeeDisplayName(person) {
  if (!person) return '';

  const name =
    resolveEmployeeDisplayName(person) ||
    person?.formatted_name ||
    person?.name ||
    '';

  if (typeof name === 'string' && name.trim()) {
    return name.trim();
  }

  if (person?.id != null) {
    return `#${person.id}`;
  }

  return '—';
}

export function getEmployeePosition(person) {
  const position =
    person?.position ??
    person?.position_name ??
    person?.job_title ??
    '';

  if (typeof position === 'string' && position.trim()) {
    return position.trim();
  }

  return '';
}

export function getEmployeeInitials(person) {
  const name = getEmployeeDisplayName(person);

  if (!name || name.startsWith('#')) return 'EM';

  const parts = name.split(/\s+/).filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] ?? ''}${
    parts[parts.length - 1][0] ?? ''
  }`.toUpperCase();
}

/*
|--------------------------------------------------------------------------
| Structure Role
|--------------------------------------------------------------------------
*/

export function getStructureRole(person) {
  if (!person) return 'employee';

  const validRoles = [
    'ceo',
    'manager',
    'supervisor',
    'team_leader',
    'employee',
  ];

  if (validRoles.includes(person.structure_role)) {
    return person.structure_role;
  }

  if (person.is_ceo) return 'ceo';

  if (
    person.manager_for_all_branches ||
    person.is_branch_manager ||
    person.is_department_manager
  ) {
    return 'manager';
  }

  if (person.is_supervisor) return 'supervisor';

  if (person.is_team_leader) return 'team_leader';

  return 'employee';
}

/*
|--------------------------------------------------------------------------
| Role Translation Key
|--------------------------------------------------------------------------
*/

export function getManagerRoleKey(person) {
  if (!person) return null;

  const role = getStructureRole(person);

  if (role === 'ceo') return 'ceo';

  if (role === 'supervisor') return 'supervisor';

  if (role === 'team_leader') return 'team_leader';

  if (person.manager_for_all_branches) {
    return 'manager_for_all_branches';
  }

  if (person.is_branch_manager) {
    return 'branch_manager';
  }

  if (person.is_department_manager) {
    return 'department_manager';
  }

  return role;
}

/*
|--------------------------------------------------------------------------
| Role Styles
|--------------------------------------------------------------------------
*/

export const STRUCTURE_ROLE_STYLES = {
  ceo: {
    card: 'border-violet-500 shadow-violet-100',
    avatar: 'bg-violet-100 text-violet-700',
    badge: 'bg-violet-100 text-violet-700',
    connector: 'bg-violet-300',
  },

  manager: {
    card: 'border-blue-300 shadow-blue-100',
    avatar: 'bg-blue-100 text-blue-700',
    badge: 'bg-blue-100 text-blue-700',
    connector: 'bg-blue-300',
  },

  supervisor: {
    card: 'border-emerald-300 shadow-emerald-100',
    avatar: 'bg-emerald-100 text-emerald-700',
    badge: 'bg-emerald-100 text-emerald-700',
    connector: 'bg-emerald-300',
  },

  team_leader: {
    card: 'border-amber-300 shadow-amber-100',
    avatar: 'bg-amber-100 text-amber-700',
    badge: 'bg-amber-100 text-amber-700',
    connector: 'bg-amber-300',
  },

  employee: {
    card: 'border-slate-200',
    avatar: 'bg-slate-100 text-slate-600',
    badge: 'bg-slate-100 text-slate-600',
    connector: 'bg-slate-300',
  },
};

export function getStructureRoleStyle(person) {
  return (
    STRUCTURE_ROLE_STYLES[getStructureRole(person)] ||
    STRUCTURE_ROLE_STYLES.employee
  );
}

/*
|--------------------------------------------------------------------------
| Sort Structure Nodes
|--------------------------------------------------------------------------
*/

export function sortStructureNodes(nodes = []) {
  const roleWeights = {
    ceo: 0,
    manager: 1,
    supervisor: 2,
    team_leader: 3,
    employee: 4,
  };

  return [...nodes].sort((a, b) => {
    const roleA = getStructureRole(a);
    const roleB = getStructureRole(b);

    const weightDiff =
      roleWeights[roleA] - roleWeights[roleB];

    if (weightDiff !== 0) return weightDiff;

    const countDiff =
      (b?.children?.length ?? b?.employees?.length ?? 0) -
      (a?.children?.length ?? a?.employees?.length ?? 0);

    if (countDiff !== 0) return countDiff;

    return getEmployeeDisplayName(a).localeCompare(
      getEmployeeDisplayName(b)
    );
  });
}

/*
|--------------------------------------------------------------------------
| Preserve Legacy Helpers
|--------------------------------------------------------------------------
*/

export function sortManagers(managers = []) {
  return sortStructureNodes(managers);
}

export function partitionManagers(managers = []) {
  const sorted = sortManagers(managers);

  return {
    ceos: sorted.filter((manager) => manager?.is_ceo),
    others: sorted.filter((manager) => !manager?.is_ceo),
    sorted,
  };
}

/*
|--------------------------------------------------------------------------
| Recursive Department Filter
|--------------------------------------------------------------------------
*/

export function filterHierarchyByDepartment(
  hierarchy = [],
  departmentId = 'all'
) {
  if (!Array.isArray(hierarchy)) return [];

  if (departmentId === 'all') {
    return hierarchy;
  }

  const selectedId = String(departmentId);

  const belongsToDepartment = (person) => {
    return (
      (
        person?.department_id != null &&
        String(person.department_id) === selectedId
      ) ||
      (
        person?.managed_department_id != null &&
        String(person.managed_department_id) === selectedId
      )
    );
  };

  function filterNode(node, visited = new Set(), includeDirectReport = false) {
    if (!node) return [];

    const nodeId = String(node.id);

    if (visited.has(nodeId)) return [];

    const nextVisited = new Set(visited);

    nextVisited.add(nodeId);

    const children = Array.isArray(node.children)
      ? node.children
      : [];

    const belongs = belongsToDepartment(node);
    // HR manager #377 (employee ID 1766): a direct report may be
    // assigned to another department but still belongs to his real team.
    // Keep the exception confined to the HR manager's own department view.
    const showActualHrReports = belongs && nodeId === '1766';

    const filteredChildren = children.flatMap((child) =>
      filterNode(
        child,
        nextVisited,
        showActualHrReports && String(child?.manager_id) === nodeId
      )
    );

    /*
    |--------------------------------------------------------------------------
    | Hide External CEO in Department View
    |--------------------------------------------------------------------------
    */

    if (getStructureRole(node) === 'ceo' && !belongs) {
      return filteredChildren;
    }

    /*
    |--------------------------------------------------------------------------
    | Remove Unrelated Branches
    |--------------------------------------------------------------------------
    */

    if (!belongs && !includeDirectReport && filteredChildren.length === 0) {
      return [];
    }

    /*
    |--------------------------------------------------------------------------
    | Preserve Required External Managers / Supervisors
    |--------------------------------------------------------------------------
    */

    return [
      {
        ...node,

        isExternalDepartmentManager: !belongs,

        children: filteredChildren,

        children_count: filteredChildren.length,
      },
    ];
  }

  return sortStructureNodes(
    hierarchy.flatMap((node) => filterNode(node))
  );
}

/*
|--------------------------------------------------------------------------
| Legacy Department Filter
|--------------------------------------------------------------------------
*/

export function filterManagersByDepartment(
  managers = [],
  departmentId = 'all'
) {
  if (departmentId === 'all') return managers;

  const selectedId = String(departmentId);

  const belongs = (person) =>
    person?.department_id != null &&
    String(person.department_id) === selectedId;

  return managers
    .map((manager) => {
      const employees = Array.isArray(manager.employees)
        ? manager.employees
        : [];

      const filteredEmployees = employees.filter(
        (employee) =>
          belongs(employee) &&
          String(employee.id) !== String(manager.id)
      );

      if (!belongs(manager) && !filteredEmployees.length) {
        return null;
      }

      return {
        ...manager,
        employees: filteredEmployees,
        isExternalDepartmentManager: !belongs(manager),
      };
    })
    .filter(Boolean);
}