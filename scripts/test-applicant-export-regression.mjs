import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve as pathResolve } from 'node:path';
import { existsSync } from 'node:fs';
import { extractListRows } from '../src/utils/extractListRows.js';
import { isChunkLoadError, retryStaleChunk } from '../src/utils/chunkRecovery.js';

// Test the real mapper/PDF data builder and export orchestration without a browser.
// The PDF renderer/font loader/toast UI are mocked, not a real PDF integration test.
let saved = '', failure = false, success = 0, errors = 0;
globalThis.__pdfTest = { save(name) { if (failure) throw Error('test download error'); saved = name; }, success() { success++; }, error() { errors++; } };
const virtual = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
const hook = registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'jspdf') return virtual(`export default class { internal = {pageSize:{getWidth:()=>595,getHeight:()=>842}}; setFont(){} setFontSize(){} setTextColor(){} text(){} line(){} addPage(){} setDrawColor(){} setLineWidth(){} rect(){} setFillColor(){} getTextWidth(s){return String(s).length*4} splitTextToSize(s){return [String(s)]} save(name){globalThis.__pdfTest.save(name)} }`);
  if (specifier === '@/lib/export/pdfFonts') return virtual(`export async function registerPdfFonts(){return {latin:'DejaVu',arabic:'Amiri-Regular'}}`);
  if (specifier === 'sonner') return virtual(`export const toast = {success:()=>globalThis.__pdfTest.success(),error:()=>globalThis.__pdfTest.error()}`);
  if (specifier.startsWith('@/')) { const p=pathResolve('src',specifier.slice(2)); return next(pathToFileURL(existsSync(p)?p:p+'.js').href,context); }
  if (specifier === './applicantFormPdf') return next('./applicantFormPdf.js',context);
  return next(specifier,context);
}});
const { mapApplicantProfile } = await import('../src/features/applicants/utils/applicantProfile.mapper.js');
const { buildApplicantFormData } = await import('../src/features/applicants/utils/applicantFormPdf.js');
const { exportApplicantProfile } = await import('../src/features/applicants/utils/applicantExport.js');
const rows = [{id:1,name:'HR'}];
for (const response of [rows,{data:rows},{data:{data:rows}},{data:{positions:rows}},{positions:rows},{data:{0:rows[0]}}]) assert.deepEqual(extractListRows(response,['positions']),rows);
for (const response of [null,undefined,{},false,'not a list',{meta:{links:rows}},{data:{message:'invalid'}}]) assert.deepEqual(extractListRows(response),[]);
const cycle={}; cycle.data=cycle; assert.deepEqual(extractListRows(cycle),[]);
const raw={id:9,applicant_code:'A9',first_name:'Test',last_name:'Applicant',skills:{data:[null,{name:'Microsoft Word',level:'good'}]},languages:{data:[{language:'English',level:'good'}]},educations:{data:[{degree:'BSc',institution:'University'}]},experiences:{data:[{job_title:'Developer'}]},courses:{data:[{name:'Course'}]}};
const mapped=mapApplicantProfile(raw); assert.equal(mapped.qualifications.skills.length,1); assert.equal(mapped.qualifications.languages.length,1);
const preferredRaw={...raw,preferred_name:'Preferred Test'}; const preferredMapped=mapApplicantProfile(preferredRaw); assert.equal(preferredMapped.name,'Preferred Test'); assert.equal(preferredMapped.basic.fullName,'Test Applicant'); assert.equal(buildApplicantFormData(preferredMapped,preferredRaw).name,'Test Applicant');
const form=buildApplicantFormData(mapped,raw); assert.equal(form.name,'Test Applicant'); assert.equal(form.education[0][0],'BSc'); assert.equal(form.courses[0][0],'Course'); assert.equal(form.experience[0][1],'Developer'); assert.equal(form.office[0][1],true);
const blank=buildApplicantFormData(mapApplicantProfile({id:1,skills:{bad:true}}),{id:1,skills:{bad:true},languages:null}); assert.deepEqual(blank.education,[]);
const opts={applicant:mapped,rawData:raw,t:(_key,text)=>text,i18n:{language:'en'},employees:{data:{employees:rows}}};
await exportApplicantProfile(opts); assert.equal(saved,'applicant-profile-A9.pdf'); assert.equal(success,1);
failure=true; const oldError=console.error; console.error=()=>{}; try { await exportApplicantProfile(opts); } finally {console.error=oldError;} assert.equal(errors,1);
const cache=new Map(); let reloads=0; const browser={navigator:{onLine:true},location:{pathname:'/employees',reload(){reloads++;}},sessionStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)}};
const chunkError=Error("The requested module './useEmployeesHeaderQuery.js-CtQqR_K0.js' does not provide an export named 'b'");
assert.equal(isChunkLoadError(chunkError),true); assert.equal(retryStaleChunk(chunkError,browser),true); assert.equal(retryStaleChunk(chunkError,browser),false); assert.equal(retryStaleChunk(Error('filter is not a function'),browser),false); assert.equal(reloads,1);
hook.deregister();
console.log('PASS: response shapes, applicant data/qualification mapping, mocked export success and failure, one-time chunk recovery.');
