import { useTranslation } from 'react-i18next';

import StructurePersonCard from './StructurePersonCard';

function Connector() {
  return <div aria-hidden="true" className="h-4 w-px shrink-0 bg-slate-300" />;
}

function PeopleLevel({ people, role }) {
  if (!people.length) return null;

  return (
    <div className="flex w-full min-w-0 flex-wrap items-start justify-center gap-x-2 gap-y-3 pt-1">
      {people.map((person) => (
        <StructurePersonCard
          key={person.id}
          person={person}
          variant={role}
          roleTranslationPrefix="structure.research.roles"
          className="!w-[180px] max-w-full"
        />
      ))}
    </div>
  );
}

function Employees({ employees }) {
  if (!employees.length) return null;

  return (
    <div data-org-scroll="" className="w-full min-w-0 max-h-[360px] overflow-y-auto overflow-x-hidden overscroll-contain rounded-lg border border-slate-200 bg-white/80 p-2">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,135px),1fr))] justify-items-center gap-x-2 gap-y-3">
        {employees.map((employee) => (
          <StructurePersonCard
            key={employee.id}
            person={employee}
            variant="employee"
            roleTranslationPrefix="structure.research.roles"
            className="!w-full min-w-0 max-w-[165px]"
          />
        ))}
      </div>
    </div>
  );
}

function SupervisorGroup({ group, hasTeamLeaders }) {
  const supervisors = group.supervisors ?? [];
  const employees = group.employees ?? [];

  return (
    <div className="flex w-full min-w-0 flex-col items-center">
      {hasTeamLeaders && <Connector />}

      {supervisors.length > 0 && (
        <PeopleLevel people={supervisors} role="supervisor" />
      )}

      {supervisors.length > 0 && employees.length > 0 && <Connector />}

      <Employees employees={employees} />
    </div>
  );
}

function TeamGroup({ team }) {
  const teamLeaders = team.team_leaders ?? [];
  const supervisorGroups = team.supervisor_groups ?? [];

  return (
    <div className="flex w-full min-w-0 flex-col items-center rounded-lg border border-slate-200/80 bg-white/60 px-2 pb-3 pt-1">
      {teamLeaders.length > 0 && (
        <PeopleLevel people={teamLeaders} role="team_leader" />
      )}

      <div className="flex w-full min-w-0 flex-col items-center gap-3">
        {supervisorGroups.map((group) => (
          <SupervisorGroup
            key={group.id}
            group={group}
            hasTeamLeaders={teamLeaders.length > 0}
          />
        ))}
      </div>
    </div>
  );
}

export default function StructureResearchSections({ sections, renderSectionManager }) {
  const { t } = useTranslation();

  const labels = {
    medical_writing: 'Technical (Medical Writing)',
    technical_administrative: 'Administrative',
  };

  return (
    <div className="grid w-full min-w-0 grid-cols-2 items-start gap-3">
      {sections.map((section) => (
        <div key={section.id} className="flex w-full min-w-0 flex-col items-center">
          <div className="relative flex h-4 w-full justify-center">
            <div className="absolute inset-x-0 top-0 h-px bg-slate-300" />
            <div className="h-full w-px bg-slate-300" />
          </div>

          <section className="w-full min-w-0 rounded-xl border border-violet-200 bg-violet-50/50 p-2.5">
            <h3 className="rounded-xl border border-violet-200 bg-white px-2 py-2 text-center text-sm font-bold text-violet-800">
              {t(`structure.research.sections.${section.id}`, {
                defaultValue: labels[section.id],
              })}
            </h3>

            {(section.section_managers ?? []).length > 0 && (
              <div className="flex w-full min-w-0 flex-col items-center">
                <Connector />
                <div className="flex w-full min-w-0 flex-wrap items-start justify-center gap-4">
                  {section.section_managers.map((manager) => (
                    <div key={manager.id} className="w-full min-w-0">
                      {renderSectionManager ? (
                        renderSectionManager(manager)
                      ) : (
                        <StructurePersonCard person={manager} variant="manager" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(section.team_groups ?? []).length ? (
              <div className="flex w-full min-w-0 flex-col items-center">
                {section.team_groups.map((team) => (
                  <div key={team.id} className="flex w-full min-w-0 flex-col items-center">
                    <Connector />
                    <TeamGroup team={team} />
                  </div>
                ))}
              </div>
            ) : !(section.section_managers ?? []).length ? (
              <p className="px-3 py-8 text-center text-xs text-slate-500">
                {t('structure.research.emptySection', {
                  defaultValue: 'No employees in this section.',
                })}
              </p>
            ) : null}
          </section>
        </div>
      ))}
    </div>
  );
}
