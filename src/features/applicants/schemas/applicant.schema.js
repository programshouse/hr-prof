import { z } from 'zod';
import { requiredString, email, phone, optionalString } from '@/lib/zodUtils';

/* ---------------------------------------------
   DATE HELPERS
--------------------------------------------- */

const dateString = z.preprocess((val) => {
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return val;
}, requiredString);

const optionalDateString = z.preprocess((val) => {
  if (val == null || val === '') return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return val;
}, optionalString);

/* ---------------------------------------------
   NUMBER HELPERS
--------------------------------------------- */

const requiredIdMin1 = (label) =>
  z.preprocess(
    (v) => {
      if (v == null || v === '') return 0;
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    },
    z
      .number({
        invalid_type_error: `${label} is required`,
        required_error: `${label} is required`,
      })
      .int()
      .min(1, `${label} is required`)
  );

const requiredStringSelect = (label) =>
  z.preprocess(
    (v) => {
      if (v == null) return '';
      return String(v);
    },
    z.string().min(1, `${label} is required`)
  );

/* ---------------------------------------------
   EXPERIENCE
--------------------------------------------- */

const experienceSchema = z.object({
  job_title: optionalString,
  company_name: optionalString,
  work_setup: optionalString.nullable().optional(),

  start_date: z.preprocess((val) => {
    if (val == null || val === '') return '';
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return val;
  }, optionalString),

  end_date: z.preprocess((val) => {
    if (val == null || val === '') return '';
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return val;
  }, optionalString),

  salary: z.preprocess((v) => (v == null ? '' : v), optionalString),
  manager_name: z.preprocess((v) => (v == null ? '' : v), optionalString),
  manager_phone: z.preprocess((v) => (v == null ? '' : v), optionalString),
  okay_to_contact: z.boolean().optional(),
  key_responsibilities: z.preprocess((v) => (v == null ? '' : v), optionalString),
  is_current: z.coerce.number().optional(),

  manager_email: z.preprocess((val) => {
    if (val == null) return undefined;
    if (typeof val === 'string' && val.trim() === '') return undefined;
    return val;
  }, email.optional()),
});

/* ---------------------------------------------
   EDUCATION
--------------------------------------------- */

const educationSchema = z.object({
  degree_level: z.string().trim().min(1, "Degree level is required"),
  field_of_study: z.string().trim().min(1, "Field of study is required"),
  institution: z.string().trim().min(1, "Institution is required"),

  institution_country: z.preprocess((val) => {
    if (val === '' || val == null) return 0;
    return val;
  }, z.coerce.number().int().min(1, 'Institution country is required')),

  start_date: z.preprocess((val) => {
    if (val == null || val === '') return '';
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return val;
  }, optionalString),

  end_date: z.preprocess((val) => {
    if (val == null || val === '') return '';
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    return val;
  }, optionalString),

  education_attatchment: z.any().optional(),
});

/* ---------------------------------------------
   LANGUAGE / SKILL
--------------------------------------------- */

const languageSchema = z.object({
  language: z.string().trim().min(1, "Language is required"),
  level: z.string().trim().min(1, "Language level is required"),
});

const skillSchema = z.object({
  name: z.string().trim().min(1, "Skill name is required"),
  level: z.any().optional(),
});

/* ---------------------------------------------
   FULL APPLICANT SCHEMA
--------------------------------------------- */

export const applicantSchema = z
  .object({
    full_name_ar: requiredString,

    first_name: requiredString,
    middle_name: optionalString,
    last_name: requiredString,
    preferred_name: optionalString,
    national_id: requiredString,
    email: email,
    phone: phone,
    whatsapp_number: optionalString,
    birth_date: dateString,

    is_smoker: z.boolean().optional().default(false),
    has_chronic_disease: z.boolean().optional().default(false),
    chronic_diseases: optionalString.nullable(),

    country_id: requiredIdMin1('Country'),
    governorate_id: requiredIdMin1('Governorate'),

    city: optionalString,
    marital_status: optionalString,
    gender: requiredStringSelect('Gender'),
    military_service: optionalString,

    position_applied_for_id: z.coerce
      .number({ invalid_type_error: 'Position is required' })
      .int()
      .min(1, 'Position is required'),

    work_setup: optionalString,
    available_start_date: dateString.refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value, "Valid start date is required"),
    expected_salary: z.string().trim().min(1, "Expected salary is required").refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0, "Enter a valid salary"),
    how_did_you_hear_about_this_role: optionalString,

    experiences: z.array(experienceSchema).default([]),
    educations: z.array(educationSchema).min(1, "Add at least one education").default([]),
    skills: z.array(skillSchema).min(1, "Add at least one skill").default([]),
    languages: z.array(languageSchema).min(1, "Add at least one language").default([]),

    certification_attatchment: z.any().optional(),
    facebook_link: optionalString,
    linkedin_link: optionalString,
    github_link: optionalString,
    additional_link: optionalString,

    cv: z.any().refine((value) => {
      const file = typeof FileList !== 'undefined' && value instanceof FileList ? value[0] : value;
      return typeof File !== 'undefined' && file instanceof File && file.size > 0 && /\.(pdf|doc|docx)$/i.test(file.name);
    }, 'Upload a CV (PDF, DOC or DOCX)'),
    cover_letter: optionalString,

    consent_data_processing: z.boolean().optional(),
    consent_information_accurate: z.boolean().optional(),
    consent_reference_checks: z.boolean().optional(),
  })
  .passthrough()
  .superRefine((val, ctx) => {
    if (val.has_chronic_disease === true) {
      if (!val.chronic_diseases || val.chronic_diseases.trim() === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['chronic_diseases'],
          message: 'Please specify the chronic diseases.',
        });
      }
    }
  });

export const applicantFilterSchema = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
});