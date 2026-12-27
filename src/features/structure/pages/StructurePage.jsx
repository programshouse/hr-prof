import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Layers3, Maximize2, Minimize2, Network } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback/EmptyState';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { useStructureQuery } from '../hooks/useStructureQuery';
import StructureOrgChart from '../components/StructureOrgChart';
import { filterHierarchyByDepartment } from '../utils/structureUtils';
import { findResearchStructure, mergeResearchHierarchy } from '../utils/researchStructure';

const EMPTY_ARRAY = [];

const STRUCTURE_LEGEND = [
  { role: 'ceo', label: 'CEO', color: 'bg-violet-500' },
  { role: 'manager', label: 'Manager', color: 'bg-blue-500' },
  { role: 'supervisor', label: 'Supervisor', color: 'bg-emerald-500' },
  { role: 'team_leader', label: 'Team Leader', color: 'bg-amber-500' },
  { role: 'employee', label: 'Employee', color: 'bg-slate-400' },
];

export default function StructurePage() {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.dir() === 'rtl';
  const [departmentMenuOpen, setDepartmentMenuOpen] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [fullscreen, setFullscreen] = useState(false);
  const { data, isLoading, isError } = useStructureQuery();

  const hierarchy = data?.hierarchy ?? EMPTY_ARRAY;
  const departments = data?.departments ?? EMPTY_ARRAY;
  const researchStructures = data?.researchStructures ?? EMPTY_ARRAY;

  const activeDepartment =
    selectedDepartment === 'all' ||
    departments.some((department) => String(department.id) === selectedDepartment)
      ? selectedDepartment
      : 'all';

  const departmentFilters = useMemo(() => [
    { id: 'all', name: t('structure.allDepartments') },
    ...departments.map((department) => ({
      id: String(department.id),
      name: department.name || `#${department.id}`,
    })),
  ], [departments, t]);

  const departmentLabel = departmentFilters.find((department) => department.id === activeDepartment)?.name
    ?? t('structure.allDepartments');
  const fullscreenLabel = fullscreen
    ? t('structure.exitFullscreen', { defaultValue: isArabic ? 'خروج من ملء الشاشة' : 'Exit full screen' })
    : t('structure.fullscreen', { defaultValue: isArabic ? 'ملء الشاشة' : 'Full screen' });

  const researchStructure = findResearchStructure(researchStructures, activeDepartment);

  const filteredHierarchy = useMemo(() => {
    if (activeDepartment === 'all') {
      return mergeResearchHierarchy(hierarchy, researchStructures);
    }

    if (researchStructure) {
      return researchStructure.hierarchy ?? EMPTY_ARRAY;
    }

    return filterHierarchyByDepartment(hierarchy, activeDepartment);
  }, [hierarchy, activeDepartment, researchStructures, researchStructure]);

  const legend = researchStructure
    ? [STRUCTURE_LEGEND[0], STRUCTURE_LEGEND[1], STRUCTURE_LEGEND[3], STRUCTURE_LEGEND[2], STRUCTURE_LEGEND[4]]
    : STRUCTURE_LEGEND;

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen]);

  return (
    <div className={cn(
      'flex min-w-0 flex-col gap-3',
      fullscreen
        ? 'fixed inset-0 z-[49] h-dvh bg-background p-3 sm:p-4'
        : 'h-full min-h-[360px]'
    )}>
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
            <Network className="size-5" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 sm:text-xl">
            {t('structure.title')}
          </h1>
        </div>

        {!isLoading && !isError && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Popover open={departmentMenuOpen} onOpenChange={setDepartmentMenuOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`${t('structure.filterByDepartment')}: ${departmentLabel}`}
                  className="flex h-9 w-[220px] max-w-[65vw] min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition hover:border-violet-300 focus-visible:ring-2 focus-visible:ring-violet-400 sm:w-[260px]"
                >
                  <Layers3 className="size-4 shrink-0 text-violet-600" />
                  <span className="min-w-0 flex-1 truncate text-start">{departmentLabel}</span>
                  <ChevronDown className={cn('size-4 shrink-0 text-slate-400 transition-transform', departmentMenuOpen && 'rotate-180')} />
                </button>
              </PopoverTrigger>

              <PopoverContent
                dir={i18n.dir()}
                align="center"
                sideOffset={10}
                collisionPadding={12}
                className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border-slate-200 bg-white p-2 shadow-lg"
              >
                <Command
                  className="rounded-lg bg-white"
                  label={t('structure.filterByDepartment')}
                  filter={(value, search) => value.toLowerCase().includes(search.toLowerCase().trim()) ? 1 : 0}
                >
                  <div className="mb-1.5 rounded-lg border border-slate-200 bg-slate-50 [&_[data-slot=command-input-wrapper]]:border-b-0">
                    <CommandInput
                      placeholder={t('structure.searchDepartments', { defaultValue: isArabic ? 'ابحث عن قسم...' : 'Search departments...' })}
                    />
                  </div>
                  <CommandList className="max-h-[min(300px,45dvh)]">
                    <CommandEmpty>
                      {t('structure.noDepartmentsFound', { defaultValue: isArabic ? 'لا توجد أقسام مطابقة' : 'No departments found' })}
                    </CommandEmpty>
                    <CommandGroup className="space-y-0.5 p-0.5">
                      {departmentFilters.map((department) => {
                        const selected = department.id === activeDepartment;
                        return (
                          <CommandItem
                            key={department.id}
                            value={`${department.name} ${department.id}`}
                            onSelect={() => {
                              setSelectedDepartment(department.id);
                              setDepartmentMenuOpen(false);
                            }}
                            className={cn(
                              'min-h-9 cursor-pointer gap-2 rounded-md px-3 py-2 data-[selected=true]:bg-violet-50 data-[selected=true]:text-violet-700',
                              selected && 'bg-violet-50 font-semibold text-violet-700'
                            )}
                          >
                            <span className="min-w-0 flex-1 truncate">{department.name}</span>
                            <Check className={cn('size-4 shrink-0 text-violet-600', selected ? 'opacity-100' : 'opacity-0')} />
                          </CommandItem>
                        );
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            <button
              type="button"
              aria-pressed={fullscreen}
              aria-label={fullscreenLabel}
              title={fullscreenLabel}
              onClick={() => setFullscreen((previous) => !previous)}
              className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-sm transition hover:border-violet-300 hover:bg-violet-50 focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              <span className="hidden sm:inline">{fullscreenLabel}</span>
            </button>
          </div>
        )}
      </header>

      {isLoading ? (
        <div className="flex min-h-[250px] flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white">
          <p className="text-sm text-muted-foreground">{t('structure.loading')}</p>
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <EmptyState title={t('structure.errorTitle')} description={t('structure.errorDescription')} />
        </div>
      ) : filteredHierarchy.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <EmptyState
            title={t('structure.emptyTitle')}
            description={activeDepartment === 'all' ? t('structure.emptyDescription') : t('structure.emptyDepartment')}
          />
        </div>
      ) : (
        <StructureOrgChart
          key={activeDepartment}
          hierarchy={filteredHierarchy}
          isDepartmentView={activeDepartment !== 'all'}
          legend={legend}
          legendTranslationPrefix={researchStructure ? 'structure.research.roles' : 'structure.roles'}
        />
      )}
    </div>
  );
}
