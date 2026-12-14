// A variante é uma parte do nome da disciplina, não do seu identificador.
const clean = value => String(value || "").normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();

export function discipline(name) {
    return clean(name).replace(/(?:\s+(?:parte |variante |nivel )?(?:i{1,3}|iv|v)|\s*0?[1-5])$/, "").trim();
}

export function panelFromQuery(value) {
    if (value === "treino") return "practice";
    if (value === "simulados") return "mock";
    return "past";
}

export function examPanels(exams, { courseId, course, subjectId, currentYear = new Date().getFullYear() } = {}) {
    const result = { past: [], mock: [], practice: [] };
    const university = Number(course?.university_id || course?.university?.id);
    if (courseId && (!course || Number(course.id) !== Number(courseId) || !university)) return result;
    const subjects = (course?.subjects || []).map(item => item.Subject || item.subject || item);
    const selected = Number(subjectId);
    const selectedSubjects = selected
        ? subjects.filter(s => Number(s.id) === selected)
        : subjects;
    if (courseId && !selectedSubjects.length) return result;

    const allowedIds = new Set(selectedSubjects.map(s => Number(s.id)));
    const allowedNames = new Set(selectedSubjects.map(s => discipline(s.name)).filter(Boolean));
    if (selected && !courseId) {
        allowedIds.add(selected);
        const name = exams.find(e => Number(e.subject_id) === selected)?.subject?.name;
        if (name) allowedNames.add(discipline(name));
    }
    const filtering = !!(selected || courseId);
    const seen = new Set();
    for (const exam of exams) {
        if (exam.status !== "published" || exam.catalog_only || !exam.id || seen.has(String(exam.id))) continue;
        if (courseId && Number(exam.university_id) !== university) continue;
        seen.add(String(exam.id));
        const exact = !filtering || allowedIds.has(Number(exam.subject_id));
        const title = clean(exam.title);
        // Alguns cartões antigos têm título de simulado e categoria de admissão.
        if (exam.exam_type === "mock" || /\bsimulados?\b/.test(title)) {
            if (exact) result.mock.push(exam);
            continue;
        }
        const admission = exam.exam_type === "admission";
        if (!admission && exam.exam_type !== "practice") continue;
        if (exact && admission) result.past.push(exam);

        const year = Number(exam.year);
        if (!Number.isInteger(year) || year < 2000 || year > currentYear || !(Number(exam.total_questions) > 0)) continue;
        if (!exam.document_url) continue;
        if (!exact && !allowedNames.has(discipline(exam.subject?.name))) continue;
        result.practice.push(exam);
    }
    result.practice.sort((a, b) => b.year - a.year ||
        String(a.subject?.name || "").localeCompare(b.subject?.name || "", "pt") || b.id - a.id);
    return result;
}
