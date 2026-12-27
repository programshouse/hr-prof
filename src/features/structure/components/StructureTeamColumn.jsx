import { useState } from 'react';
import { ChevronDown, ChevronUp, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';

import {
  getStructureRole,
  getStructureRoleStyle,
  sortStructureNodes,
} from '../utils/structureUtils';

import StructurePersonCard from './StructurePersonCard';
import StructureResearchSections from './StructureResearchSections';

export default function StructureTeamColumn({
  manager,
  node,
  variant,
  hideEmployees = false,
  depth = 0,
  path = '',
  ancestors = [],
  expansion = null,
}) {
  const { t } = useTranslation();
  const [localExpansion, setLocalExpansion] = useState(null);

  const person = node ?? manager;
  const personId = String(person?.id ?? '');

  const role = person?.structure_role
    ? getStructureRole(person)
    : variant || getStructureRole(person);

  const isCeo = role === 'ceo';
  const expanded = localExpansion && localExpansion.command === expansion
    ? localExpansion.expanded
    : !expansion || expansion.expanded || isCeo;

  const styles = getStructureRoleStyle(person);

  const rawChildren = Array.isArray(person?.children)
    ? person.children
    : Array.isArray(person?.employees)
      ? person.employees
      : [];

  const nextAncestors = [...ancestors, personId];

  const children = sortStructureNodes(
    rawChildren.filter(
      (child) =>
        child &&
        !nextAncestors.includes(String(child.id))
    )
  );

  const researchSections = Array.isArray(person?.research_sections)
    ? person.research_sections
    : [];

  const hasResearchSections = researchSections.length > 0;
  const branchCount = children.length + researchSections.length;

  const hasChildren =
    !hideEmployees && branchCount > 0;

  const currentPath = path || `node-${personId}`;

  /*
  |--------------------------------------------------------------------------
  | Separate Leadership And Direct Employees
  |--------------------------------------------------------------------------
  */

  const hasLeadershipBranch = (child) =>
    getStructureRole(child) !== 'employee' ||
    (child.children?.length ?? 0) > 0 ||
    (child.employees?.length ?? 0) > 0;

  const leaders = children.filter(hasLeadershipBranch);

  const employees = children.filter(
    (child) => !hasLeadershipBranch(child)
  );

  if (!person || ancestors.includes(personId)) {
    return null;
  }

  /*
  |--------------------------------------------------------------------------
  | Direct Employees Section
  |--------------------------------------------------------------------------
  */

  const renderDirectEmployees = () => {
    if (!employees.length) return null;

    return (
      <div className="flex w-full max-w-[650px] flex-col items-center">

        <div className="mb-2 flex items-center justify-center gap-1.5">

          <Users className="size-4 text-slate-400" />

          <span className="text-xs font-semibold text-slate-500">
            {t('structure.directEmployees', {
              defaultValue: 'Direct Employees',
            })}
            {' '}({employees.length})
          </span>

        </div>

        <div
          data-org-scroll={employees.length > 6 ? '' : undefined}
          className={cn(
            'w-full rounded-xl border border-slate-200/80 bg-white/70 p-2',
            employees.length > 6 &&
              'max-h-[360px] overflow-y-auto overflow-x-hidden overscroll-contain'
          )}
        >

          <div
            className={cn(
              'grid grid-cols-[repeat(auto-fit,minmax(min(100%,125px),1fr))] justify-items-center gap-x-2 gap-y-3'
            )}
          >

            {employees.map((employee, index) => (
              <StructurePersonCard
                key={`${currentPath}-employee-${employee.id}-${index}`}
                person={employee}
                variant="employee"
                className="!w-full min-w-0 max-w-[180px]"
              />
            ))}

          </div>

        </div>

      </div>
    );
  };

  /*
  |--------------------------------------------------------------------------
  | Leadership Branches Section
  |--------------------------------------------------------------------------
  */

  const renderLeadershipBranches = () => {
    if (!leaders.length) return null;

    const researchBranchCount = leaders.filter((child) => child.research_sections?.length > 0).length;
    const wideGrid = (depth === 0 || isCeo) && leaders.length > 1 && researchBranchCount > 0;
    const twoManagers = leaders.length === 2;
    const sideBySide = twoManagers && (!wideGrid || researchBranchCount === 1);

    return (
      <div className="w-full min-w-0">

        {isCeo && (
          <div className="mb-3 text-center">

            <span className="text-xs font-semibold text-slate-500">
              {t('structure.roles.department_manager', {
                defaultValue: 'Department Managers',
              })}
              {' '}({leaders.length})
            </span>

          </div>
        )}

        <div
          className={cn(
            'grid w-full min-w-0 items-start gap-x-4 gap-y-6',
            leaders.length === 1 ? 'grid-cols-1'
              : wideGrid ? 'grid-cols-4'
              : twoManagers ? 'grid-cols-2'
              : depth === 0 ? 'grid-cols-3'
              : 'grid-cols-1'
          )}
        >

          {leaders.map((child, index) => {
            const childPath =
              `${currentPath}-leader-${child.id}-${index}`;

            return (
              <div
                key={childPath}
                className={cn(
                  'relative flex w-full min-w-0 flex-col items-center',
                  wideGrid && child.research_sections?.length > 0 && (sideBySide ? 'col-span-3' : 'col-span-4'),
                  !wideGrid && child.research_sections?.length > 0 && 'col-span-full'
                )}
              >

                {/* Connector */}

                <div className="relative flex h-5 w-full justify-center">

                  {leaders.length > 1 && (
                    <div className={cn(
                      'absolute top-0 h-px bg-slate-300',
                      sideBySide
                        ? index === 0 ? 'start-1/2 -end-2' : '-start-2 end-1/2'
                        : 'inset-x-0'
                    )} />
                  )}

                  <div className="h-full w-px bg-slate-300" />

                </div>

                {/* Recursive Branch */}

                <div className="w-full min-w-0 rounded-xl border border-slate-200/70 bg-white/40 px-2 pb-3 pt-2">

                  <StructureTeamColumn
                    node={child}
                    depth={depth + 1}
                    path={childPath}
                    ancestors={nextAncestors}
                    expansion={expansion}
                  />

                </div>

              </div>
            );
          })}

        </div>

      </div>
    );
  };

  /*
  |--------------------------------------------------------------------------
  | Main Structure
  |--------------------------------------------------------------------------
  */

  return (
    <div className="relative flex w-full min-w-0 flex-col items-center">

      {/* Person Card */}

      <StructurePersonCard
        person={person}
        variant={role}
        className="max-w-full"
      />

      {/* Expand / Collapse */}

      {hasChildren && (
        <>

          <div
            className={cn(
              'h-3 w-px',
              styles.connector
            )}
          />

          <button
            type="button"
            aria-expanded={expanded}
            onClick={() =>
              setLocalExpansion({ command: expansion, expanded: !expanded })
            }
            title={
              expanded
                ? t('structure.collapse', {
                    defaultValue: 'Collapse',
                  })
                : t('structure.expand', {
                    defaultValue: 'Expand',
                  })
            }
            className={cn(
              'flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition hover:shadow-md',
              styles.card,
              styles.badge
            )}
          >

            <Users className="size-3.5" />

            <span>{branchCount}</span>

            {expanded ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}

          </button>

        </>
      )}

      {/* Children */}

      {hasChildren && expanded && (
        <div className="flex w-full min-w-0 flex-col items-center">

          <div className="h-5 w-px bg-slate-300" />

          {hasResearchSections && (
            <StructureResearchSections
              sections={researchSections}
              renderSectionManager={(sectionManager) => (
                <StructureTeamColumn
                  node={sectionManager}
                  depth={depth + 1}
                  path={`${currentPath}-section-manager-${sectionManager.id}`}
                  ancestors={nextAncestors}
                  expansion={expansion}
                />
              )}
            />
          )}

          {hasResearchSections && children.length > 0 && <div className="h-4" />}

          {isCeo ? (
            <>

              {/* CEO Direct Employees First */}

              {renderDirectEmployees()}

              {employees.length > 0 &&
                leaders.length > 0 && (
                  <div className="my-3 h-px w-full bg-slate-200" />
                )}

              {/* Department Managers */}

              {renderLeadershipBranches()}

            </>
          ) : (
            <>

              {/* Supervisors And Team Leaders */}

              {renderLeadershipBranches()}

              {employees.length > 0 &&
                leaders.length > 0 && (
                  <div className="h-4" />
                )}

              {/* Team Employees */}

              {renderDirectEmployees()}

            </>
          )}

        </div>
      )}

    </div>
  );
}