/* Contrato del paso de temporada compartido del banquillo (F1.5, 2026-12-16;
   docs/PENDIENTE-EMPLEADOS §E6 y docs/sistema empleados 03/12 prueba 10):
   STAFF.seasonPass es la única implementación del verano de los empleados
   (la usa el offseason real de packboot y el staffSeasonEnd de league.js).
   Lo que se fija aquí:
   · la investigación viva cruza el paso INTACTA bit a bit en los que siguen
     (carry íntegro: nodeId/leftWeeks/paid/weeklyCost/costTotal/startedEv);
   · ageSeason/seasonPass no tocan knowledge ni history (los aprendizajes
     nunca se oxidan);
   · la retirada y la salida libre «no renovar» borran al empleado y la
     entrada del informe conserva el emp vivo con su research accesible —
     la materia prima exacta de la noticia de muerte documentada (nodeId +
     paid, sin reembolso: la liga jamás reintegra lo consumido en trabajo);
   · la renovación automática es la misma tirada determinista de la vista
     previa (renewalYears por identidad+verano) con revalúo salaryOf;
   · los avisos 5/3/2/1 no borran ni tocan el árbol. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

declare global {
  interface Window {
    STAFFDEF: any;
    STAFFTREE: any;
    STAFF: any;
  }
}

function loadScript(rel: string) {
  const code = readFileSync(resolve(__dirname, '..', rel), 'utf8');
  (0, eval)(code);
}

beforeAll(() => {
  loadScript('public/js/staffdef.js');
  loadScript('public/js/stafftree.js');
  loadScript('public/js/staff.js');
});

function empleadoConArbol(role: string, nodeIdInvestigacion: string) {
  const emp = window.STAFF.genEmployee(role, 0.7);
  /* estado de árbol verosímil: una investigación a mitad con su contrato
     económico coherente (lo que el carry debe cruzar intacto) */
  const q = window.STAFF.researchQuote(emp, nodeIdInvestigacion, 1.2);
  if (q) {
    window.STAFF.startResearch(emp, nodeIdInvestigacion, 1.2, 11);
    emp.research.leftWeeks = Math.max(1, emp.research.totalWeeks - 2);
    emp.research.paid = Math.round(emp.research.weeklyCost * (emp.research.totalWeeks - emp.research.leftWeeks) * 10) / 10;
  }
  return emp;
}

const snapResearch = (r: any) => r && JSON.parse(JSON.stringify(r));

describe('seasonPass — carry íntegro del árbol', () => {
  it('la investigación viva cruza el paso intacta bit a bit en el que sigue', () => {
    const emp = empleadoConArbol('secretario', 'sec.mercado.fundamentos');
    expect(emp.research).toBeTruthy();
    const antes = snapResearch(emp.research);
    const staff2: Record<string, any> = { secretario: emp };
    emp.contractYears = 3; // lejos de la expiración: no hay renovación de por medio
    window.STAFF.seasonPass(staff2, 2001);
    expect(staff2.secretario).toBe(emp);
    expect(emp.research).toEqual(antes);
  });

  it('ageSeason no toca knowledge, research, history ni exclusiveChoices', () => {
    const emp = empleadoConArbol('fisioterapeuta', 'fisio.recuperacion.fundamentos');
    const knowledge = (emp.knowledge || []).slice();
    const research = snapResearch(emp.research);
    const historyLen = (emp.history || []).length;
    const exclusivas = (emp.exclusiveChoices || []).slice();
    const staff2: Record<string, any> = { fisioterapeuta: emp };
    window.STAFF.ageSeason(staff2);
    expect(emp.knowledge).toEqual(knowledge);
    expect(emp.research).toEqual(research);
    expect((emp.history || []).length).toBe(historyLen);
    expect(emp.exclusiveChoices).toEqual(exclusivas);
  });

  it('seasonPass tampoco toca knowledge ni history de los que continúan', () => {
    const emp = empleadoConArbol('ojeador', 'oje.red.fundamentos');
    emp.contractYears = 2;
    const knowledge = (emp.knowledge || []).slice();
    const historyLen = (emp.history || []).length;
    window.STAFF.seasonPass({ ojeador: emp }, 2001);
    expect(emp.knowledge).toEqual(knowledge);
    expect((emp.history || []).length).toBe(historyLen);
  });
});

describe('seasonPass — salidas con investigación documentable', () => {
  it('la retirada borra al empleado y conserva el research exacto en la entrada', () => {
    const emp = empleadoConArbol('secretario', 'sec.mercado.fundamentos');
    emp.retireAt = emp.age + 1; // tras el +1 del verano: yearsLeft 0, se retira
    const paid = emp.research.paid;
    const nodeId = emp.research.nodeId;
    const staff2: Record<string, any> = { secretario: emp };
    const res = window.STAFF.seasonPass(staff2, 2001);
    expect(staff2.secretario).toBeUndefined();
    expect(res.retired.length).toBe(1);
    expect(res.retired[0].role).toBe('secretario');
    /* la materia prima de la noticia de muerte documentada: el emp vivo
       conserva el research con nodeId y lo invertido exacto — jamás hay
       reembolso, la entrada no produce ni promete dinero */
    expect(res.retired[0].emp.research).toBeTruthy();
    expect(res.retired[0].emp.research.nodeId).toBe(nodeId);
    expect(res.retired[0].emp.research.paid).toBe(paid);
  });

  it('la salida libre por «no renovar» documenta igual y no hay revalúo', () => {
    const emp = empleadoConArbol('fisioterapeuta', 'fisio.recuperacion.fundamentos');
    emp.contractYears = 1;
    emp.noRenew = true;
    const salary = emp.salary;
    const nodeId = emp.research.nodeId;
    const staff2: Record<string, any> = { fisioterapeuta: emp };
    const res = window.STAFF.seasonPass(staff2, 2001);
    expect(staff2.fisioterapeuta).toBeUndefined();
    expect(res.exits.length).toBe(1);
    expect(res.exits[0].emp.research.nodeId).toBe(nodeId);
    expect(emp.salary).toBe(salary);
    expect(res.renewed.length).toBe(0);
  });

  it('el retirado no renueva aunque el contrato expire el mismo verano', () => {
    const emp = empleadoConArbol('secretario', 'sec.mercado.fundamentos');
    emp.retireAt = emp.age + 1;
    emp.contractYears = 1;
    const staff2: Record<string, any> = { secretario: emp };
    const res = window.STAFF.seasonPass(staff2, 2001);
    expect(res.retired.length).toBe(1);
    expect(res.renewed.length).toBe(0);
    expect(res.exits.length).toBe(0);
  });
});

describe('seasonPass — continuidad contractual', () => {
  it('la renovación automática es la tirada determinista de la vista previa con revalúo salaryOf', () => {
    const emp = window.STAFF.genEmployee('secretario', 0.7);
    emp.contractYears = 1;
    const esperadoYears = window.STAFF.renewalYears(emp, 2001);
    const staff2: Record<string, any> = { secretario: emp };
    const res = window.STAFF.seasonPass(staff2, 2001);
    expect(res.renewed.length).toBe(1);
    expect(emp.contractYears).toBe(esperadoYears);
    expect(esperadoYears).toBeGreaterThanOrEqual(2);
    expect(esperadoYears).toBeLessThanOrEqual(3);
    expect(emp.salary).toBe(window.STAFF.salaryOf(emp));
    expect(res.renewed[0].years).toBe(esperadoYears);
  });

  it('misma identidad y mismo verano: misma tirada — el determinismo es contrato', () => {
    const a = window.STAFF.genEmployee('secretario', 0.7);
    const b = JSON.parse(JSON.stringify(a));
    expect(window.STAFF.renewalYears(a, 2001)).toBe(window.STAFF.renewalYears(b, 2001));
  });

  it('los avisos 5/3/2/1 no borran al empleado ni tocan su investigación', () => {
    const emp = empleadoConArbol('ojeador', 'oje.red.fundamentos');
    emp.retireAt = emp.age + 3; // tras el +1: yearsLeft 2 — aviso de 2 años
    emp.contractYears = 4;
    const research = snapResearch(emp.research);
    const staff2: Record<string, any> = { ojeador: emp };
    const res = window.STAFF.seasonPass(staff2, 2001);
    expect(staff2.ojeador).toBe(emp);
    expect(res.warnings.length).toBe(1);
    expect(res.warnings[0].years).toBe(2);
    expect(emp.research).toEqual(research);
  });

  it('el contrato en curso decrece exactamente 1 y no revalúa el salario', () => {
    const emp = window.STAFF.genEmployee('secretario', 0.7);
    emp.contractYears = 3;
    const salary = emp.salary;
    window.STAFF.seasonPass({ secretario: emp }, 2001);
    expect(emp.contractYears).toBe(2);
    expect(emp.salary).toBe(salary);
  });
});
