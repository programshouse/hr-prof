/**
 * Resolve a display name from employee / applicant payloads (string or object).
 */
const normalizeNameValue = (value) => {
  if (typeof value === 'string') return value.trim();

  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') return item.trim();

        if (item && typeof item === 'object') {
          return (
            resolveEmployeeDisplayName(item)
          );
        }

        return '';
      })
      .filter(Boolean)
      .join(', ')
      .trim();
  }

  return '';
};

const ARABIC_SCRIPT_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

const hasArabicScript = (value) => {
  const text = normalizeNameValue(value);
  return text ? ARABIC_SCRIPT_RE.test(text) : false;
};

const firstMatchingName = (
  values,
  { requireArabic = false } = {}
) => {
  if (requireArabic) {
    for (const value of values) {
      const text = normalizeNameValue(value);

      if (text && hasArabicScript(text)) {
        return text;
      }
    }
  }

  for (const value of values) {
    const text = normalizeNameValue(value);

    if (text) {
      return text;
    }
  }

  return '';
};

// Preferred Name is the employee's display name in either UI language.
export function employeeNameSources(source) {
  if (!source || typeof source !== 'object') return [];
  return [source.employee?.applicant, source.applicant, source.employee, source, source.basic, source.personal_data?.applicant, source.personal_data, source.personalData?.applicant, source.personalData]
    .filter(record => record && typeof record === 'object');
}

export function getEmployeePreferredName(source) {
  for (const record of employeeNameSources(source)) {
    const preferred = normalizeNameValue(record.preferred_name) || normalizeNameValue(record.preferredName) || normalizeNameValue(record.employee_preferred_name) || normalizeNameValue(record.employeePreferredName);
    if (preferred) return preferred;
  }
  return '';
}

/** Preferred name, then first + last, then existing display name. */
export function getEmployeeNameFromParts(source, { preferArabic = false } = {}) {
  if (!source || typeof source !== 'object') return '';
  const preferred = getEmployeePreferredName(source);
  if (preferred) return preferred;
  const candidates = employeeNameSources(source);
  const display = normalizeNameValue(source.employee?.display_name) || normalizeNameValue(source.display_name) || normalizeNameValue(source.displayName) || normalizeNameValue(source.applicant?.display_name);
  const suffixes = preferArabic ? ['_ar', ''] : ['', '_ar'];
  for (const suffix of suffixes) {
    for (const record of candidates) {
      const first = normalizeNameValue(record[`first_name${suffix}`] ?? (suffix ? undefined : record.firstName));
      const last = normalizeNameValue(record[`last_name${suffix}`] ?? (suffix ? undefined : record.lastName));
      if (first && last) return `${first} ${last}`;
    }
  }
  return display;
}

export function resolveEmployeeDisplayName(source, { preferArabic = false } = {}) {
  if (!source) return '';
  if (typeof source === 'string' || Array.isArray(source)) return normalizeNameValue(source);
  const display = normalizeNameValue(source.employee?.display_name) || normalizeNameValue(source.display_name) || normalizeNameValue(source.displayName) || normalizeNameValue(source.applicant?.display_name);
  const fromParts = getEmployeeNameFromParts(source, { preferArabic });
  if (fromParts) return fromParts;
  if (display) return display;
  const employee = source.employee ?? source;
  const applicant = employee.applicant ?? source.applicant ?? employee;
  if (typeof applicant === 'string' || Array.isArray(applicant)) return normalizeNameValue(applicant);
  const common = [employee.employee_name, employee.employeeName, employee.employee_full_name, employee.employeeFullName, applicant.employee_name, employee.name_en, applicant.name_en,
    employee.name, applicant.name, employee.full_name, applicant.full_name, employee.formatted_name, employee.formattedName, source.employee_name, source.employeeName, source.employee_full_name, source.employeeFullName, source.name, source.full_name];
  const arabic = [employee.full_name_ar, applicant.full_name_ar, employee.name_ar, applicant.name_ar, employee.employee_name_ar, source.full_name_ar];
  return firstMatchingName(preferArabic ? [...arabic, ...common] : [...common, ...arabic], { requireArabic: preferArabic });
}

export function formatEmployeeSelectLabel(
  employee,
  { preferArabic = false } = {}
) {
  const source = employee?.employee ?? employee;

  const code =
    source?.employee_code ??
    source?.code ??
    employee?.employee_code ??
    employee?.code ??
    '';

  const name = resolveEmployeeDisplayName(
    employee,
    { preferArabic }
  );

  if (!name) {
    return code ? String(code) : '';
  }

  return code
    ? `${code} - ${name}`
    : name;
}

export function normalizeEmployeesForSelect(
  raw = [],
  { preferArabic = false } = {}
) {
  const list = Array.isArray(raw)
    ? raw
    : [];

  return list
    .map((employee) => {
      const id =
        employee?.employee_id ??
        employee?.id ??
        employee?.employeeId;

      if (id == null) {
        return null;
      }

      const code =
        employee?.employee_code ??
        employee?.code ??
        employee?.employeeCode ??
        '';

      const displayName =
        resolveEmployeeDisplayName(
          employee,
          { preferArabic }
        ) || 'Unknown';

      return {
        ...employee,
        employee_id: String(id),
        id: String(id),
        employee_code: String(code),
        code: String(code),
        employee_name: displayName,
        name: displayName,
      };
    })
    .filter(Boolean);
}

export function resolvePositionLabelById(
  positionId,
  positions = [],
  { preferArabic = false } = {}
) {
  if (
    positionId == null ||
    !Array.isArray(positions) ||
    positions.length === 0
  ) {
    return '';
  }

  const found = positions.find(
    (item) =>
      String(
        item.id ??
          item.position_id
      ) === String(positionId)
  );

  if (!found) {
    return '';
  }

  return preferArabic
    ? found.title_ar ||
        found.name_ar ||
        found.title_en ||
        found.name_en ||
        found.name ||
        ''
    : found.title_en ||
        found.name_en ||
        found.title_ar ||
        found.name_ar ||
        found.name ||
        '';
}

export function resolvePositionDisplayName(
  source,
  {
    preferArabic = false,
    positions = [],
  } = {}
) {
  if (!source) return '';

  const positionValue =
    typeof source === 'object' &&
    source.position != null
      ? source.position
      : source;

  const isPositionRecord =
    typeof source === 'object' &&
    source !== null &&
    source.position === undefined &&
    source.position_id === undefined &&
    source.position_name === undefined &&
    source.position_name_ar === undefined &&
    source.employee === undefined &&
    source.employee_code === undefined &&
    source.code === undefined &&
    source.full_name === undefined &&
    source.email === undefined;

  const positionId =
    source.position_id ??
    (typeof positionValue === 'object' && positionValue !== null
      ? positionValue.position_id ?? positionValue.id
      : null) ??
    source.employee?.position_id ??
    (isPositionRecord ? source.id : null);

  const catalogLabel =
    resolvePositionLabelById(
      positionId,
      positions,
      { preferArabic }
    );

  if (catalogLabel) {
    return String(catalogLabel).trim();
  }

  if (typeof positionValue === 'string') {
    const direct =
      positionValue.trim();

    if (direct && !preferArabic) {
      return direct;
    }
  }

  if (
    positionValue &&
    typeof positionValue === 'object'
  ) {
    const localized = preferArabic
      ? positionValue.title_ar ||
        positionValue.name_ar ||
        positionValue.position_name_ar ||
        positionValue.position_title_ar
      : positionValue.title_en ||
        positionValue.name_en ||
        positionValue.position_name ||
        positionValue.position_title_en;

    if (localized) {
      return String(localized).trim();
    }

    const fallback = preferArabic
      ? positionValue.title_en ||
        positionValue.name_en ||
        positionValue.name ||
        positionValue.title
      : positionValue.title_ar ||
        positionValue.name_ar ||
        positionValue.name ||
        positionValue.title;

    if (fallback) {
      return String(fallback).trim();
    }
  }

  const directName = preferArabic
    ? source.position_name_ar || ''
    : source.position_name ||
      source.position_name_ar ||
      '';

  if (directName) {
    return String(directName).trim();
  }

  if (
    preferArabic &&
    source.position_name
  ) {
    return String(
      source.position_name
    ).trim();
  }

  if (typeof positionValue === 'string') {
    return positionValue.trim();
  }

  return '';
}

function normalizeEmployeeActiveStatus(value) {
  return (
    value === 1 ||
    value === '1' ||
    value === true ||
    value === 'true'
  );
}

export function resolveLocalizedPayrollEmployee(
  employee,
  {
    preferArabic = false,
    listRow = null,
    positions = [],
  } = {}
) {
  if (!employee) return null;

  const preferredName = getEmployeePreferredName(employee) || getEmployeePreferredName(listRow);
  const name =
    preferredName ||
    getEmployeeNameFromParts(listRow, { preferArabic }) ||
    getEmployeeNameFromParts(employee, { preferArabic }) ||
    listRow?.name ||
    listRow?.full_name ||
    resolveEmployeeDisplayName(
      employee,
      { preferArabic }
    ) ||
    employee.name ||
    employee.full_name ||
    employee.employee_name ||
    '';

  const position =
    resolvePositionDisplayName(
      employee,
      {
        preferArabic,
        positions,
      }
    ) ||
    (typeof employee.position === 'string'
      ? employee.position.trim()
      : '') ||
    listRow?.position ||
    '';

  const activeValue =
    employee.is_active ??
    listRow?.is_active ??
    employee.active ??
    listRow?.active ??
    0;

  return {
    ...employee,

    id:
      employee.id ??
      listRow?.id ??
      null,

    applicant_id:
      employee.applicant_id ??
      listRow?.applicant_id ??
      null,

    code:
      employee.code ??
      employee.employee_code ??
      listRow?.code ??
      listRow?.employee_code ??
      '',

    name,
    display_name: name,
    ...(preferredName ? { preferred_name: preferredName } : {}),

    full_name: name,

    avatar:
      employee.avatar ??
      employee.image ??
      listRow?.avatar ??
      listRow?.image ??
      null,

    image:
      employee.image ??
      employee.avatar ??
      listRow?.image ??
      listRow?.avatar ??
      null,

    phone:
      employee.phone ??
      listRow?.phone ??
      '',

    position,

    department:
      employee.department ??
      listRow?.department ??
      '',

    shift:
      employee.shift ??
      listRow?.shift ??
      '',

    join_date:
      employee.join_date ??
      listRow?.join_date ??
      null,

    is_active:
      normalizeEmployeeActiveStatus(
        activeValue
      ),
  };
}

export function resolveDepartmentDisplayName(
  department,
  { preferArabic = false } = {}
) {
  if (!department) return '';

  if (typeof department === 'string') {
    return department;
  }

  if (preferArabic) {
    return (
      department.name_ar ||
      department.name_en ||
      department.name ||
      ''
    );
  }

  return (
    department.name_en ||
    department.name_ar ||
    department.name ||
    ''
  );
}

export function resolveEntityDisplayName(
  entity,
  { preferArabic = false } = {}
) {
  if (!entity) return '';

  if (typeof entity === 'string') {
    return entity;
  }

  const shortName = getEmployeeNameFromParts(entity, { preferArabic });
  if (shortName) return shortName;

  if (preferArabic) {
    return (
      entity.name_ar ||
      entity.name_en ||
      entity.name ||
      entity.title_ar ||
      entity.title_en ||
      entity.title ||
      ''
    );
  }

  return (
    entity.name_en ||
    entity.name_ar ||
    entity.name ||
    entity.title_en ||
    entity.title_ar ||
    entity.title ||
    ''
  );
}

export function resolveShiftDisplayName(
  shift,
  { preferArabic = false } = {}
) {
  if (!shift) return '';

  if (typeof shift === 'string') {
    return shift;
  }

  if (preferArabic) {
    return (
      shift.name_ar ||
      shift.name_en ||
      shift.name ||
      ''
    );
  }

  return (
    shift.name_en ||
    shift.name_ar ||
    shift.name ||
    ''
  );
}

import {
  translateHolidayType,
} from '../../utils/requestLabels.js';

const HOLIDAY_TYPE_PLACEHOLDERS =
  new Set([
    'type',
    'holiday_type',
  ]);

function sanitizeHolidayTypeValue(value) {
  if (value == null) return '';

  const normalized =
    String(value).trim();

  if (!normalized) return '';

  if (
    HOLIDAY_TYPE_PLACEHOLDERS.has(
      normalized.toLowerCase()
    )
  ) {
    return '';
  }

  return normalized;
}

export function resolveHolidayTypeValue(
  source
) {
  const candidates = [
    source?.type,
    source?.holiday_type,
    source?.leave_type,
    source?.leave_category,
    source?.holiday?.type,
    source?.holiday?.holiday_type,
    source?.holiday?.leave_type,
    source?.holiday?.leave_category,
  ];

  for (const candidate of candidates) {
    const resolved =
      sanitizeHolidayTypeValue(
        candidate
      );

    if (resolved) {
      return resolved;
    }
  }

  return '';
}

export function resolveHolidayTypeLabel(
  type,
  t
) {
  const resolvedType =
    sanitizeHolidayTypeValue(type);

  if (!resolvedType) {
    return '—';
  }

  return translateHolidayType(
    t,
    resolvedType
  );
}