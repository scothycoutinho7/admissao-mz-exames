import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discipline, examPanels, panelFromQuery } from '../src/utils/examPanels.js';

const subjects = ['Física-I', 'Física II', 'Física', 'Química I', 'Matemática III']
    .map((name, i) => ({ name, id:i+1 }));
const course = { id: 9, university_id: 5, subjects: [subjects[0], subjects[3]] };
const selection = { course, courseId: '9', subjectId: '1', currentYear: 2026 };
const entry = (id, subject, type, year=2025, attrs={}) => ({
    id, subject_id: subject, subject: subjects[subject-1], university_id:5,
    exam_type:type, status:'published', total_questions:40, document_url:'/api/exams/'+id+'/document', year, title:'Prova', ...attrs
});
const cards = [
    entry(1,1,'admission'),entry(2,2,'admission'),entry(3,3,'practice',2004),
    entry(4,1,'mock'),entry(5,2,'mock'),entry(6,4,'admission'),entry(7,3,'practice',2000),
    entry(8,3,'practice',1999),entry(9,3,'practice',2030),entry(10,5,'practice'),
    entry(11,1,'admission',2020,{title:'Simulado AdmissãoMZ Física 04'})
];
function ids(rows){ return rows.map(e=>e.id); }
test('A disciplina do edital limita os exames anteriores',()=>{
    assert.deepEqual(ids(examPanels(cards,selection).past),[1]);
});
test('Treino abrange a mesma disciplina, de 2000 em diante, sem simulados',()=>{
    const result = examPanels(cards,selection).practice;
    assert.deepEqual(ids(result).sort((a,b) => a-b), [3,7]);
    assert.deepEqual(result.map(e => e.year), [2004,2000]);
});
test('Simulados não se misturam com treinos mesmo se a categoria antiga estiver errada',()=>{
    assert.deepEqual(ids(examPanels(cards,selection).mock),[4,11]);
});
test('Curso sem disciplina limita o conjunto às disciplinas do curso',()=>{
    const r=examPanels(cards,{...selection,subjectId:null});
    assert.deepEqual(ids(r.past),[1,6]);
    assert.deepEqual(ids(r.practice).sort((a,b)=>a-b),[3,7]);
});
test('Não mistura universidades, inactivos, catálogos, rascunhos nem IDs repetidos',()=>{
    const extra=[{university_id:7},{catalog_only:true},{status:'inactive'},{status:'draft'},{status:'review'}]
        .map((a,i)=>entry(i+41,1,'admission',2024,a));
    const r=examPanels([...extra,cards[0],cards[0]],selection);
    assert.deepEqual(ids(r.past),[1]);
    assert.deepEqual(ids(r.practice),[]);
});
test('Um curso em carregamento ou uma disciplina errada não abrem o catálogo completo',()=>{
    for(const change of [{course:null},{courseId:4},{subjectId:5}]){
        assert.deepEqual(examPanels(cards,{...selection,...change}),{past:[],mock:[],practice:[]});
    }
});
test('Sem filtro aparecem as disciplinas disponíveis com a data e as opções correctas',()=>{
    const r=examPanels(cards,{currentYear:2026});
    assert.deepEqual(ids(r.practice).sort((a,b)=>a-b),[3,7]);
    assert.deepEqual(ids(r.mock),[4,5,11]);
});
test('As variantes e acentos são normalizados sem confundir disciplinas compostas',()=>{
    for(const x of ['FÍSICA I','Fisica-2','Física III','Física 01'])assert.equal(discipline(x),'fisica');
    assert.notEqual(discipline('Educação Física'),discipline('Física I'));
    assert.equal(discipline('Matemática aplicada II'),'matematica aplicada');
});
test('Os links guardam o separador activo',()=>{
    assert.equal(panelFromQuery('treino'),'practice');
    assert.equal(panelFromQuery('simulados'),'mock');
    assert.equal(panelFromQuery('outra'),'past');
});
test('Sem questões não há treino e o ano 2000 é inclusivo',()=>{
    const r=examPanels([entry(31,3,'practice',2000,{total_questions:0}),entry(32,3,'practice',2000)],selection);
    assert.deepEqual(ids(r.practice),[32]);
});

test('Uma prova sem enunciado não pode dar erro 404 no treino',()=>{
    const r=examPanels([entry(31,3,'admission',2016,{document_url:null}),entry(32,3,'practice',2005,{document_url:''})],selection);
    assert.deepEqual(ids(r.practice),[]);
    assert.deepEqual(ids(r.past),[]);
});
test('Mesmo com o nome da escola primeiro, um simulado continua separado',()=>{
    const r=examPanels([entry(51,1,'admission',2024,{title:'UEM — Simulado de Física 2'})],selection);
    assert.deepEqual(ids(r.mock),[51]);
    assert.equal(r.past.length+r.practice.length,0);
});

test('Só provas antigas sem variante, mesmo com disciplina genérica e variante no título',()=>{
    const titles=['Exame de Física II 2008','Física-1','Física variante 03','Exame de Física 2019'];
    const rows=titles.map((title,i)=>entry(60+i,3,'admission',2019,{title}));
    rows.push(entry(64,3,'practice',2026),entry(65,1,'practice',2010,{title:'Física I 2010'}));
    assert.deepEqual(ids(examPanels(rows,selection).practice),[63]);
});
test('Um treino identificado sem variante serve a família inteira mesmo sem disciplina genérica no cadastro',()=>{
    const rows=[entry(66,1,'practice',2004,{title:'Treino UEM — Física 2004'})];
    const other={...selection,subjectId:2,course:{...course,subjects:[subjects[1]]}};
    for (const config of [other,selection]) {
        const result=examPanels(rows,config);
        assert.deepEqual(ids(result.practice),[66]);
        assert.deepEqual(ids(result.past),[]);
    }
    assert.deepEqual(examPanels(rows,{...selection,subjectId:4}).practice,[]);
});
