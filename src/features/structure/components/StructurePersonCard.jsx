import { MoreVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { cn } from '@/lib/utils';

import {
  getEmployeeDisplayName,
  getEmployeeInitials,
  getEmployeePosition,
  getManagerRoleKey,
  getStructureRole,
  STRUCTURE_ROLE_STYLES,
} from '../utils/structureUtils';

function PersonAvatar({
  person,
  variant = 'employee',
  size = 'md',
}) {
  const styles =
    STRUCTURE_ROLE_STYLES[variant] ||
    STRUCTURE_ROLE_STYLES.employee;

  const image =
    person?.image ||
    person?.avatar ||
    person?.photo ||
    person?.profile_image;

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-[10px]'
      : size === 'lg'
        ? 'h-11 w-11 text-sm'
        : 'h-11 w-11 text-xs';

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white font-semibold shadow-md',
        sizeClass,
        styles.avatar
      )}
    >
      {image ? (
        <img
          src={image}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        getEmployeeInitials(person)
      )}
    </div>
  );
}

export default function StructurePersonCard({
  person,
  variant,
  className,
  roleTranslationPrefix = 'structure.roles',
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const role =
    person?.structure_role
      ? getStructureRole(person)
      : variant || getStructureRole(person);

  const styles =
    STRUCTURE_ROLE_STYLES[role] ||
    STRUCTURE_ROLE_STYLES.employee;

  const isCeo = role === 'ceo';
  const isEmployee = role === 'employee';
  const isLeadership = !isEmployee;

  const roleKey =
    role === 'manager'
      ? getManagerRoleKey(person)
      : role;

  const roleLabels = {
    ceo: 'CEO',
    manager: 'Manager',
    supervisor: 'Supervisor',
    team_leader: 'Team Leader',
    employee: 'Employee',
  };

  const name = getEmployeeDisplayName(person);
  const position = getEmployeePosition(person);

  const handleViewProfile = () => {
    if (person?.id != null) {
      navigate(`/employees/${person.id}`);
    }
  };

  return (
    <div
      className={cn(
        'group relative shrink-0 bg-white text-center transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg',
        'rounded-2xl border shadow-sm',

        styles.card,

        isCeo &&
          'mt-6 w-[230px] border-2 px-5 pb-3 pt-7',

        role === 'manager' &&
          'mt-5 w-[210px] px-4 pb-3 pt-7',

        role === 'supervisor' &&
          'mt-5 w-[190px] px-3 pb-3 pt-7',

        role === 'team_leader' &&
          'mt-5 w-[180px] px-3 pb-3 pt-7',

        isEmployee &&
          'mt-4 w-[145px] px-2 pb-2.5 pt-5',

        className
      )}
    >
      {/* Profile Menu */}

      {person?.id != null && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="absolute end-1 top-1 h-7 w-7 p-0"
              aria-label={t('structure.viewProfile')}
            >
              <MoreVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleViewProfile}>
              {t('structure.viewProfile')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {/* Avatar */}

      <div
        className={cn(
          'absolute left-1/2 -translate-x-1/2',
          isLeadership ? '-top-5' : '-top-4'
        )}
      >
        <PersonAvatar
          person={person}
          variant={role}
          size={isLeadership ? 'lg' : 'sm'}
        />
      </div>

      {/* Employee Name */}

      <p
        title={name}
        className={cn(
          'break-words font-bold text-slate-900',
          isLeadership ? 'text-sm' : 'text-xs'
        )}
      >
        {name}
      </p>

      {/* Employee Code */}

      {person?.code != null && (
        <p className="mt-1 text-[10px] text-slate-400">
          #{person.code}
        </p>
      )}

      {/* Structure Role */}

      <div className="mt-1.5 flex justify-center">
        <span
          className={cn(
            'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold',
            styles.badge
          )}
        >
          {t(`${roleTranslationPrefix}.${roleKey}`, {
            defaultValue: roleLabels[role] || 'Employee',
          })}
        </span>
      </div>

      {/* Actual Job Position */}

      {position && (
        <p
          title={position}
          className="mt-1.5 break-words text-xs leading-relaxed text-slate-500"
        >
          {position}
        </p>
      )}

      {/* Department */}

      {person?.department_name && isLeadership && (
        <p className="mt-1 break-words text-[11px] font-medium text-slate-400">
          {person.department_name}
        </p>
      )}

      {/* External Department Manager */}

      {person?.isExternalDepartmentManager && (
        <div className="mt-2">
          <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] text-slate-500">
            {t('structure.externalDepartment', {
              defaultValue: 'External Department',
            })}
          </span>
        </div>
      )}
    </div>
  );
}