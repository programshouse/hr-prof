import { extractListRows } from '@/utils/extractListRows';
// Applicant-only paper application form. Never used by the employee export.
import jsPDF from 'jspdf';
import { registerPdfFonts } from '@/lib/export/pdfFonts';

const ARABIC = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/;
const EMPTY = new Set(['', '-', '--', '—', '–', 'null', 'undefined']);

export function formValue(value) {
  if (value == null) return '';
  if (value instanceof Date) return Number.isNaN(+value) ? '' : value.toLocaleDateString('en-GB');
  if (Array.isArray(value)) return value.map(formValue).filter(Boolean).join(', ');
  if (typeof value === 'object') return pick(value.name_en, value.name, value.name_ar, value.title_en, value.title, value.label);
  const result = String(value).trim();
  return EMPTY.has(result) ? '' : result;
}
function pick(...values) {
  return values.map(formValue).find(Boolean) || '';
}
function bool(value) {
  if (value === true || value === 1 || /^(1|yes|true|نعم)$/i.test(formValue(value))) return true;
  if (value === false || value === 0 || /^(0|no|false|لا)$/i.test(formValue(value))) return false;
  return null;
}
function date(value, yearOnly = false) {
  if (value instanceof Date) return Number.isNaN(+value) ? '' : yearOnly ? String(value.getFullYear()) : value.toLocaleDateString('en-GB');
  const str = formValue(value);
  if (!str) return '';
  const match = str.match(/^(\d{4})(?:-(\d{2})-(\d{2}))?/);
  if (match) return yearOnly ? match[1] : match[2] ? `${match[3]}/${match[2]}/${match[1]}` : match[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  return yearOnly ? String(parsed.getFullYear()) : parsed.toLocaleDateString('en-GB');
}
function ageOn(birth, at) {
  if (!formValue(birth)) return '';
  const b = new Date(birth), a = new Date(at || Date.now());
  if (Number.isNaN(+b) || Number.isNaN(+a) || b > a) return '';
  let age = a.getFullYear() - b.getFullYear();
  if (a.getMonth() < b.getMonth() || (a.getMonth() === b.getMonth() && a.getDate() < b.getDate())) age--;
  return String(age);
}
function firstArray(...arrays) {
  return arrays.map(value => extractListRows(value).filter(item => item != null)).find(rows => rows.length) || [];
}
function human(value) { return formValue(value).replace(/_/g, ' '); }
function skillName(item) { return pick(item?.name, item?.skill, item); }
function skillLevel(item) { return pick(item?.level, item?.rate); }
function listWithLevels(items, nameOf, levelOf) {
  return items.map(item => [nameOf(item), levelOf(item)].filter(Boolean).join(' - ')).filter(Boolean).join('; ');
}

export function buildApplicantFormData(applicant, rawData, { companyName, today = new Date() } = {}) {
  const s = rawData?.data?.applicant ?? rawData?.data ?? rawData?.applicant ?? rawData ?? {};
  const b = applicant.basic || {}, c = applicant.contact || {}, r = applicant.role || {}, q = applicant.qualifications || {};
  const skills = firstArray(s.skills, q.skills);
  const languages = firstArray(s.languages, q.languages);
  const education = firstArray(s.educations, q.educations);
  const courses = firstArray(s.courses, s.training_courses, q.courses);
  const experience = firstArray(s.experiences, q.experiences);
  const appliedAt = pick(s.created_at, r.createdAt);
  const fullName = [s.first_name, s.middle_name, s.last_name].map(formValue).filter(Boolean).join(' ');
  const name = pick(fullName, b.fullName, applicant.name, s.full_name_ar);
  const explicitSkill = (key, pattern) => {
    const direct = bool(s[key]);
    if (direct !== null) return direct;
    return skills.some(item => pattern.test(skillName(item))) ? true : null;
  };
  const yesNo = (raw, mapped) => bool(raw ?? mapped);
  return {
    company: pick(s.company_name, s.company?.name_en, s.company?.name, s.company?.name_ar, companyName, 'Medical Islands'),
    date: date(appliedAt || today), code: pick(s.applicant_code, applicant.applicantCode, s.code, applicant.id),
    source: human(pick(s.how_did_you_hear_about_this_role, s.source, s.application_source)),
    name, age: pick(s.age, ageOn(pick(s.birth_date, b.birthDate), appliedAt || today)),
    address: pick(s.address, c.address), city: [pick(s.city, c.city), pick(s.governorate, c.governorate)].filter(Boolean).join(', '),
    marital: human(pick(s.marital_status, b.maritalStatus)), children: pick(s.children_count, s.number_of_children, s.children),
    nationality: pick(s.nationality, s.nationality_name), whatsapp: pick(s.whatsapp_number, c.whatsapp), phone: pick(s.phone, c.phone), email: pick(s.email, c.email),
    available: date(pick(s.available_start_date, r.availableStartDate)), salary: pick(s.expected_salary, r.expectedSalary), salaryType: human(pick(s.expected_salary_type, s.salary_type, s.salary_period)),
    position: pick(s.position_title_en, s.position_title_ar, s.position, s.position_applied_for, r.position, applicant.title),
    employment: human(pick(s.employment_type, r.employmentType)), military: human(pick(s.military_service, b.militaryService)),
    smoker: yesNo(s.is_smoker, rawData ? null : b.isSmoker), chronic: yesNo(s.has_chronic_disease, rawData ? null : b.hasChronicDisease), diseases: pick(s.chronic_diseases, b.chronicDiseases),
    relatives: pick(s.relatives_in_company, s.relatives_working_in_company, bool(s.has_relatives_in_company) === true ? 'Yes' : bool(s.has_relatives_in_company) === false ? 'No' : ''),
    office: [
      ['WORD', explicitSkill('microsoft_word', /\bword\b/i)], ['EXCEL', explicitSkill('microsoft_excel', /\bexcel\b/i)],
      ['POWERPOINT', explicitSkill('microsoft_powerpoint', /power\s*point/i)], ['OUTLOOK', explicitSkill('microsoft_outlook', /\boutlook\b/i)],
    ],
    english: pick(s.english_level, languages.find(item => /^(english|الإنجليزية|الانجليزية|انجليزي)$/i.test(formValue(item.language)))?.level),
    graphics: [['PHOTOSHOP', explicitSkill('photoshop', /photoshop/i)], ['ILLUSTRATOR', explicitSkill('illustrator', /illustrator/i)]],
    otherGraphics: pick(s.other_graphics, s.graphics_other),
    social: explicitSkill('social_marketing', /social\s*(media\s*)?marketing|digital marketing/i),
    scientific: explicitSkill('scientific_writing', /scientific writing/i), statistics: explicitSkill('statistics', /statistics|statistical/i), translation: explicitSkill('translation', /translation/i),
    education: education.map(item => [human(pick(item.degree_level, item.degree)), pick(item.college, item.faculty, item.field_of_study, item.major), pick(item.institution, item.university), date(pick(item.start_date, item.start_year), true), date(pick(item.end_date, item.graduation_year), true)]),
    courses: courses.map(item => [pick(item.course, item.course_name, item.name, item.title), pick(item.place, item.institution, item.provider), [pick(item.duration, item.course_duration), date(pick(item.date, item.start_date)), date(item.end_date)].filter(Boolean).join(' / ')]),
    experience: experience.map((item, i) => [String(i + 1), pick(item.job_title, item.title), pick(item.company_name, item.company, item.place), pick(item.address, item.company_address, item.location), date(item.start_date), bool(item.is_current) === true ? 'Present' : date(item.end_date), pick(item.starting_salary, item.start_salary), pick(item.ending_salary, item.end_salary, item.last_salary), pick(item.reason_for_leaving, item.reason_leaving, item.reason)]),
    conditions: [
      ['BRANCHES', bool(s.accept_branches ?? s.branches)], ['SHIFTS', bool(s.accept_shifts ?? s.shifts)], ['FRIDAY', bool(s.accept_friday ?? s.friday)], ['HOLIDAYS', bool(s.accept_holidays ?? s.holidays)], ['UNIFORM', bool(s.accept_uniform ?? s.uniform)],
    ],
    expectedTime: human(pick(s.expected_time_to_work, s.expected_work_duration)), laptop: bool(s.has_laptop ?? s.laptop),
    additional: [
      ['Preferred Name', pick(s.preferred_name, applicant.preferredName)], ['Full Name (Arabic)', pick(s.full_name_ar)],
      ['Gender', human(pick(s.gender, b.gender))], ['Date of Birth', date(pick(s.birth_date, b.birthDate))], ['National ID', pick(s.national_id, b.nationalId)], ['Country of Residence', pick(s.country, c.country)],
      ['Work Setup', human(pick(s.work_setup, r.workSetup))], ['Expected Salary Period', human(pick(s.expected_salary_type, s.salary_type, s.salary_period))], ['Application Status', human(pick(s.status, r.status, applicant.status))],
      ['Skills', listWithLevels(skills, skillName, skillLevel)], ['Languages', listWithLevels(languages, item => formValue(item.language), item => formValue(item.level))],
      ...education.map((item, i) => [`Education ${i + 1} - Additional Details`, [pick(item.field_of_study, item.major), pick(item.institution_country, item.country)].filter(Boolean).join(' / ')]),
      ...experience.map((item, i) => [`Employment ${i + 1} - Additional Details`, [pick(item.salary) && `Reported salary: ${formValue(item.salary)}`, human(pick(item.employment_type, item.work_setup)), pick(item.key_responsibilities, item.description)].filter(Boolean).join(' | ')]),
    ].filter(([, value]) => formValue(value)),
  };
}

// Point-based vector drawing, with a repeated form border and safe continuation pages.
export function drawApplicantForm(doc, form, { fonts = { latin: 'DejaVu', arabic: 'Amiri-Regular' }, additional = [], signatures = [] } = {}) {
  const pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight();
  const outer = 24, x = 41, right = pw - x, w = right - x, bottom = ph - 39;
  let y = 0, pages = 0;
  function font(value, size = 8.2, bold = false) {
    const ar = ARABIC.test(String(value));
    doc.setFont(ar ? fonts.arabic : fonts.latin, bold ? 'bold' : 'normal');
    doc.setFontSize(size + (ar ? 1 : 0));
    doc.setTextColor(20, 20, 20);
  }
  function text(value, tx, ty, size = 8.2, bold = false, align = 'left') {
    const v = formValue(value);
    if (!v) return;
    font(v, size, bold);
    doc.text(v, tx, ty, { align });
  }
  function wrap(value, width, size = 8.2, bold = false) {
    const v = formValue(value);
    if (!v) return [''];
    font(v, size, bold);
    return doc.splitTextToSize(v, Math.max(width, 8));
  }
  function line(x1, y1, x2, y2) { doc.line(x1, y1, x2, y2); }
  function page(continued = false) {
    if (pages++) doc.addPage();
    doc.setDrawColor(50, 50, 50); doc.setLineWidth(0.55);
    doc.rect(outer, outer, pw - outer * 2, ph - outer * 2);
    const heading = `${form.company} ... Human Resources Department`;
    font(heading, 10.3, true);
    const headingSize = Math.min(10.3, 10.3 * w / Math.max(doc.getTextWidth(heading), 1));
    text(heading, pw / 2, 42, headingSize, true, 'center');
    text(continued ? 'JOB APPLICATION FORM - CONTINUED' : 'JOB APPLICATION FORM', pw / 2, 55, 10.5, true, 'center');
    if (continued) {
      text(`Code: ${form.code}`, x, 68, 8);
      text(form.name, right, 68, 8, false, 'right');
      y = 77;
    } else y = 65;
  }
  function ensure(h) { if (y + h > bottom) page(true); }
  function section(title) {
    ensure(37);
    doc.setFillColor(245, 245, 245);
    doc.rect(x, y, w, 15, 'FD');
    text(title, pw / 2, y + 10.5, 9, true, 'center');
    y += 19;
  }
  // A ruled field row: labels sit to the left of the writing line, as on the reference.
  function fields(items, min = 15) {
    const total = items.reduce((sum, item) => sum + (item[2] || 1), 0);
    let left = x;
    const cells = items.map(([label, value, weight = 1]) => {
      const cw = w * weight / total;
      font(label, 7.7, true);
      const lw = label ? Math.min(doc.getTextWidth(label) + 5, cw * 0.70) : 0;
      const choices = value?.choices;
      const lines = choices ? [''] : wrap(value, cw - lw - 7, 8.2);
      const cell = { label, left, cw, lw, lines, choices };
      left += cw;
      return cell;
    });
    const maxLines = Math.max(...cells.map(c => c.lines.length), 1);
    for (let offset = 0; offset < maxLines; offset += 24) {
      const count = Math.min(24, maxLines - offset), h = Math.max(min, 5 + count * 10);
      ensure(h);
      for (const c of cells) {
        if (!offset) text(c.label, c.left, y + 10, 7.7, true);
        const start = c.left + c.lw, end = c.left + c.cw - 6;
        if (c.choices) {
          let bx = start;
          for (const [caption, checked] of c.choices) {
            const by = y + 4;
            doc.rect(bx, by, 6, 6);
            if (checked) { line(bx + 1, by + 3, bx + 2.5, by + 5); line(bx + 2.5, by + 5, bx + 5, by + 1); }
            text(caption, bx + 9, by + 5.7, 7.1);
            bx += 13 + doc.getTextWidth(caption);
          }
          continue;
        }
        for (let i = 0; i < count; i++) {
          const val = c.lines[offset + i] || '';
          text(val, ARABIC.test(val) ? end : start + 1, y + 10 + i * 10, 8.2, false, ARABIC.test(val) ? 'right' : 'left');
          line(start, y + 12 + i * 10, end, y + 12 + i * 10);
        }
      }
      y += h;
    }
  }
  function choiceRow(groups, min = 15) {
    // Each group contains [label, checked] choices. Unknown leaves boxes empty.
    let gx = x;
    const cellWidth = w / groups.length;
    const compact = groups.length >= 5;
    const labelSize = compact ? 7 : 7.5, optionSize = compact ? 6.5 : 7.1;
    const layouts = groups.map(([label, options]) => {
      let tx = 0, row = 0;
      font(label, labelSize, true); const labelWidth = doc.getTextWidth(label) + (label ? 4 : 0);
      const items = []; tx += labelWidth;
      for (const [caption, checked] of options) {
        font(caption, optionSize); const ow = (compact ? 12 : 16) + doc.getTextWidth(caption);
        if (tx + ow > cellWidth - 3 && tx > 0) { tx = 0; row++; }
        items.push({ caption, checked, tx, row }); tx += ow;
      }
      const layout = { label, gx, items, rows: row + 1 }; gx += cellWidth; return layout;
    });
    const h = Math.max(min, ...layouts.map(c => c.rows * 11 + 4)); ensure(h);
    for (const g of layouts) {
      text(g.label, g.gx, y + 9, labelSize, true);
      for (const item of g.items) {
        const bx = g.gx + item.tx, by = y + 3 + item.row * 11;
        doc.rect(bx, by, 6, 6);
        if (item.checked === true) { line(bx + 1, by + 3, bx + 2.5, by + 5); line(bx + 2.5, by + 5, bx + 5, by + 1); }
        text(item.caption, bx + 9, by + 5.7, optionSize);
      }
    }
    y += h;
  }
  const yn = v => [['YES', v === true], ['NO', v === false]];
  const opts = (values, actual) => values.map(([caption, aliases]) => [caption, aliases.includes(String(actual).toLowerCase().trim())]);
  function table(title, labels, ratios, rows, minimum, rowMin = 14) {
    const widths = ratios.map(r => w * r / ratios.reduce((a,b) => a+b, 0));
    const headerLines = labels.map((label, i) => wrap(label, widths[i] - 5, 7.1, true));
    const hh = Math.max(15, Math.max(...headerLines.map(a => a.length)) * 8.3 + 5);
    const header = () => {
      ensure(hh + rowMin);
      let left = x;
      // Draw outline-only cells: PDF text color can change the non-stroking fill state.
      // The white page stays visible behind every header, including continuation pages.
      labels.forEach((_, i) => {
        doc.rect(left, y, widths[i], hh, 'S');
        headerLines[i].forEach((v, j) => text(v, left + 2.5, y + 8 + j * 8.3, 7.1, true));
        left += widths[i];
      });
      y += hh;
    };
    ensure(19 + hh + rowMin); section(title); header();
    const data = [...rows]; while (data.length < minimum) data.push([]);
    for (const row of data) {
      const lines = widths.map((cw,i) => wrap(row[i], cw-6, 7.5));
      const max = Math.max(...lines.map(a => a.length), 1);
      for (let offset=0; offset<max; offset+=22) {
        const n = Math.min(22,max-offset), h = Math.max(rowMin, n*9+5);
        if (y+h>bottom) { page(true); section(`${title} (CONTINUED)`); header(); }
        let left = x;
        widths.forEach((cw,i) => {
          doc.rect(left,y,cw,h);
          lines[i].slice(offset,offset+n).forEach((v,j) => text(v, ARABIC.test(v)?left+cw-3:left+3,y+9+j*9,7.5,false,ARABIC.test(v)?'right':'left'));
          left+=cw;
        });
        y+=h;
      }
    }
    y+=7;
  }
  page();
  fields([['Date:',form.date,1],['Code:',form.code,0.8],['Source:',form.source,1.8]]);
  section('PERSONAL INFORMATION');
  fields([['FULL NAME:',form.name,3.4],['AGE:',form.age,0.9]]);
  fields([['ADDRESS:',form.address,2],['CITY:',form.city,1.25]]);
  fields([['MARITAL STATUS:',form.marital,1.5],['CHILDREN:',form.children,0.8],['NATIONALITY:',form.nationality,1.3]]);
  fields([['WHATSAPP:',form.whatsapp,1],['PHONE:',form.phone,1],['EMAIL:',form.email,1.9]]);
  fields([['DATE AVAILABLE:',form.available,1.3],['EXPECTED SALARY:',form.salary,1.35],['',{ choices: opts([['HOUR',['hour','hourly','per hour']],['MONTH',['month','monthly','per month']]],form.salaryType) },0.75]]);
  fields([['POSITION APPLIED FOR:',form.position]]);
  choiceRow([['EMPLOYMENT DESIRED:',opts([['FULL-TIME',['full time','full-time']],['PART-TIME',['part time','part-time']],['ONLINE',['online','remote']]],form.employment)]]);
  fields([['MILITARY SERVICE:',form.military]]);
  choiceRow([['Are You a Smoker?',yn(form.smoker)],['Do You Suffer from Chronic Diseases?',yn(form.chronic)]]);
  if (form.diseases && form.chronic !== false) fields([['DISEASES:',form.diseases]]);
  fields([['Do you have any relatives working in the company?',form.relatives]]);
  y+=3; section('SKILLS');
  choiceRow([['MICROSOFT OFFICE:',form.office]]);
  fields([['ENGLISH LEVEL:',human(form.english)],['OTHER GRAPHICS:',form.otherGraphics]]);
  choiceRow([['GRAPHICS:',form.graphics],['SOCIAL MARKETING:',yn(form.social)]]);
  choiceRow([['SCIENTIFIC WRITING:',yn(form.scientific)],['STATISTICS:',yn(form.statistics)],['TRANSLATION:',yn(form.translation)]]);
  y+=3;
  table('EDUCATION',['DEGREE','COLLEGE','UNIVERSITY','START YEAR','GRADUATION YEAR'],[1,1.2,1.4,0.85,1.1],form.education,2,13);
  table('COURSES',['COURSE','PLACE','DURATION & DATE'],[1.2,1.2,1.5],form.courses,3,13);
  table('PREVIOUS EMPLOYMENT',['','JOB TITLE','PLACE','ADDRESS','FROM','TO','STARTING SALARY','ENDING SALARY','REASON FOR LEAVING'],[0.25,1.15,0.92,0.85,0.95,0.95,0.83,0.83,1.1],form.experience.length ? Array.from({length:Math.max(5,form.experience.length)},(_,i)=>form.experience[i] || [String(i+1)]) : Array.from({length:5},(_,i)=>[String(i+1)]),5,15);
  choiceRow(form.conditions.map(([label,value])=>[label,yn(value)]));
  choiceRow([['EXPECTED TIME TO WORK WITH US:',opts([['6 mon',['6 months','6 month','6 mon','6m']],['1 y',['1 year','1 y','1y']],['2 y',['2 years','2 year','2 y','2y']]],form.expectedTime)],['LAPTOP:',yn(form.laptop)]]);
  ensure(73); section('DISCLAIMER');
  const disclaimer = 'I, the Applicant, certify that my answers are true and honest to the best of my knowledge. If this application leads to my eventual employment, I understand that any false or misleading information in my application or interview may result in my employment being terminated.';
  const dl = wrap(disclaimer,w,8.1); dl.forEach((v,i)=>text(v,x,y+9+i*10,8.1)); y+=dl.length*10+5;
  fields([['SIGNATURE:', '',1.3],['DATE:', '',1]]);
  // Preserve application information that has no corresponding field on the paper form.
  const extra = [...form.additional, ...additional].filter(([,v])=>formValue(v));
  const activeSignatures = signatures.filter(s=>formValue(s.name)||formValue(s.notes)||formValue(s.decision)||formValue(s.date)||formValue(s.signature));
  if (extra.length || activeSignatures.length) {
    page(true); section('ADDITIONAL APPLICANT INFORMATION');
    extra.forEach(([label,value])=>fields([[`${label}:`,value]],17));
    if (activeSignatures.length) {
      section('APPROVALS & SIGNATURES');
      for (const s of activeSignatures) {
        fields([[`${s.role}:`,s.name]]); fields([['Decision:',s.decision],['Date:',s.date]]);
        if (formValue(s.notes)) fields([['Notes:',s.notes]]);
        fields([['Signature:',s.signature]]);
      }
    }
  }
  return doc;
}

export async function exportApplicantFormPdf({ applicant, rawData, companyName, additional, signatures, fileName }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', compress: true });
  const fonts = await registerPdfFonts(doc);
  const form = buildApplicantFormData(applicant, rawData, { companyName });
  drawApplicantForm(doc, form, {
    fonts,
    additional: Array.isArray(additional) ? additional : [],
    signatures: Array.isArray(signatures) ? signatures : [],
  });
  doc.save(`${fileName}.pdf`);
}
