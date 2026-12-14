<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../services/api.js";
import { examListCount } from "../utils/examListCount.js";

// =====================================================
// ESTADO
// =====================================================

const exams = ref([]);
const universities = ref([]);
const subjects = ref([]);

const loading = ref(false);
const loadingFormData = ref(false);
const saving = ref(false);
const publishing = ref(false);

const error = ref("");
const success = ref("");
const formError = ref("");

const search = ref("");
const selectedStatus = ref("");

const showModal = ref(false);
const isEditing = ref(false);
const editingId = ref(null);

// =====================================================
// FORMULÁRIO
// =====================================================

const form = ref({
    university_id: "",
    subject_id: "",
    title: "",
    year: new Date().getFullYear(),
    exam_type: "admission",
    duration_minutes: 60,
    total_marks: 20,
    total_questions: 0,
    status: "draft",
    description: ""
});

// =====================================================
// COMPUTED
// =====================================================

const filteredExams = computed(() => {
    const term = search.value.trim().toLowerCase();

    return exams.value.filter((exam) => {
        const matchesSearch =
            !term ||
            exam.title?.toLowerCase().includes(term) ||
            exam.university?.name?.toLowerCase().includes(term) ||
            exam.university?.short_name?.toLowerCase().includes(term) ||
            exam.subject?.name?.toLowerCase().includes(term);

        const matchesStatus =
            !selectedStatus.value ||
            exam.status === selectedStatus.value;

        return matchesSearch && matchesStatus;
    });
});

// Total do resultado do filtro actual (estado + pesquisa).
const filterStats = computed(() => {
    const list = filteredExams.value;

    return {
        exams: list.length,
        questions: list.reduce(
            (total, exam) =>
                total + examListCount(exam),
            0
        )
    };
});

const countByStatus = (status) =>
    exams.value.filter((exam) => exam.status === status).length;
// =====================================================
// FUNÇÕES AUXILIARES
// =====================================================

const getStatusLabel = (status) => {
    const labels = {
        draft: "Rascunho",
        processing: "Processando",
        review: "Em revisão",
        published: "Publicado",
        failed: "Falhou",
        inactive: "Inactivado"

    };

    return labels[status] || status || "Desconhecido";
};



const getStatusClass = (status) => {
    const classes = {
        draft: "status-draft",
        processing: "status-processing",
        review: "status-review",
        published: "status-published",
        failed: "status-failed",
        inactive: "status-inactive"
    };
    return classes[status] || "status-default";
};

const getExamTypeLabel = (type) => {
    const labels = {
        admission: "Admissão",
        mock: "Simulado",
        practice: "Treino"
    };

    return labels[type] || type || "-";
};

const getUniversityName = (exam) => {
    return (
        exam.university?.short_name ||
        exam.university?.name ||
        "Universidade não definida"
    );
};

const getSubjectName = (exam) => {
    return exam.subject?.name || "Disciplina não definida";
};

const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("pt-MZ", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
};

// =====================================================
// CARREGAR DADOS
// =====================================================

const loadExams = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get("/exams");

        exams.value = response.data.exams || [];
    } catch (err) {
        console.error("Erro ao carregar exames:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar os exames.";
    } finally {
        loading.value = false;
    }
};

const loadUniversities = async () => {
    try {
        const response = await api.get("/universities");

        universities.value = response.data.universities || [];
    } catch (err) {
        console.error("Erro ao carregar universidades:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as universidades.";
    }
};

const loadSubjects = async () => {
    try {
        const response = await api.get("/subjects");

        subjects.value = response.data.subjects || [];
    } catch (err) {
        console.error("Erro ao carregar disciplinas:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as disciplinas.";
    }
};

const loadFormData = async () => {
    loadingFormData.value = true;

    try {
        await Promise.all([
            loadUniversities(),
            loadSubjects()
        ]);
    } finally {
        loadingFormData.value = false;
    }
};

const loadAll = async () => {
    error.value = "";

    await Promise.all([
        loadExams(),
        loadFormData()
    ]);
};

// =====================================================
// FORMULÁRIO
// =====================================================

const resetForm = () => {
    form.value = {
        university_id: "",
        subject_id: "",
        title: "",
        year: new Date().getFullYear(),
        exam_type: "admission",
        duration_minutes: 60,
        total_marks: 20,
        total_questions: 0,
        status: "draft",
        description: ""
    };

    formError.value = "";
    editingId.value = null;
    isEditing.value = false;
};

const openCreateModal = () => {
    resetForm();

    showModal.value = true;
};

const openEditModal = (exam) => {
    isEditing.value = true;
    editingId.value = exam.id;

    form.value = {
        university_id: exam.university_id || exam.university?.id || "",
        subject_id: exam.subject_id || exam.subject?.id || "",
        title: exam.title || "",
        year: exam.year || new Date().getFullYear(),
        exam_type: exam.exam_type || "admission",
        duration_minutes: exam.duration_minutes || 60,
        total_marks: exam.total_marks || 20,
        total_questions: exam.total_questions || 0,
        status: exam.status || "draft",
        description: exam.description || ""
    };

    formError.value = "";
    showModal.value = true;
};

const closeModal = () => {
    if (saving.value) return;

    showModal.value = false;
    formError.value = "";
};

// =====================================================
// VALIDAÇÃO
// =====================================================

const validateForm = () => {
    if (!form.value.university_id) {
        formError.value = "Selecione a universidade.";
        return false;
    }

    if (!form.value.subject_id) {
        formError.value = "Selecione a disciplina.";
        return false;
    }

    if (!form.value.title.trim()) {
        formError.value = "Informe o título do exame.";
        return false;
    }

    if (!form.value.year) {
        formError.value = "Informe o ano do exame.";
        return false;
    }

    if (
        form.value.duration_minutes === "" ||
        Number(form.value.duration_minutes) <= 0
    ) {
        formError.value = "A duração deve ser superior a zero.";
        return false;
    }

    if (
        form.value.total_marks === "" ||
        Number(form.value.total_marks) <= 0
    ) {
        formError.value = "A cotação total deve ser superior a zero.";
        return false;
    }

    return true;
};

// =====================================================
// GUARDAR
// =====================================================

const saveExam = async () => {
    formError.value = "";
    success.value = "";

    if (!validateForm()) return;

    saving.value = true;

    try {
        const payload = {
            university_id: Number(form.value.university_id),
            subject_id: Number(form.value.subject_id),
            title: form.value.title.trim(),
            year: Number(form.value.year),
            exam_type: form.value.exam_type,
            duration_minutes: Number(form.value.duration_minutes),
            total_marks: Number(form.value.total_marks),
            total_questions: Number(form.value.total_questions || 0),
            status: form.value.status,
            description: form.value.description?.trim() || null
        };

        if (isEditing.value && editingId.value) {
            const response = await api.put(
                `/exams/${editingId.value}`,
                payload
            );

            success.value =
                response.data?.message ||
                "Exame atualizado com sucesso.";
        } else {
            const response = await api.post("/exams", payload);

            success.value =
                response.data?.message ||
                "Exame criado com sucesso.";
        }

        showModal.value = false;

        resetForm();

        await loadExams();

        setTimeout(() => {
            success.value = "";
        }, 3500);
    } catch (err) {
        console.error("Erro ao guardar exame:", err);

        formError.value =
            err.response?.data?.message ||
            "Não foi possível guardar o exame.";
    } finally {
        saving.value = false;
    }
};

// =====================================================
// ELIMINAR
// =====================================================

const eliminarExame = async(exam) =>{
    const confirmed = window.confirm(`Deseja realmente apagar esse exame?`)

    if(!confirmed) return
    error.value = "";
    success.value = "";
    try{
        const response = await api.delete(`/exams/${exam.id}`);
         success.value =
            response.data?.message ||
            "Exame inactivado com sucesso.";

        await loadExams();

        setTimeout(() => {
            success.value = "";
        }, 3500);

    }catch(err){
       console.error("Erro ao eliminar o exame:", err);
        error.value = err.response?.data?.message ||
            "Não foi possível inactivar o exame.";
        }
}

const deactivateExam = async (exam) => {
    const confirmed = window.confirm(
        `Deseja inactivar o exame "${exam.title}"? Ele deixará de aparecer para os estudantes, mas continuará guardado no sistema.`
    );

    if (!confirmed) return;

    error.value = "";
    success.value = "";

    try {
        const response = await api.patch(`/exams/${exam.id}/deactivate`);
        success.value =
            response.data?.message ||
            "Exame inactivado com sucesso.";

        await loadExams();

        setTimeout(() => {
            success.value = "";
        }, 3500);
    } catch (err) {
        console.error("Erro ao inactivar exame:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível inactivar o exame.";
    }
};

// =====================================================
// PUBLICAR
// =====================================================

const publishExam = async (exam) => {
    const confirmed = window.confirm(
        `Deseja publicar o exame "${exam.title}"?\n\nDepois de publicado, ele poderá ficar disponível para os estudantes.`
    );

    if (!confirmed) return;

    publishing.value = true;
    error.value = "";
    success.value = "";

    try {
        const response = await api.post(
            `/exams/${exam.id}/publish`
        );

        success.value =
            response.data?.message ||
            "Exame publicado com sucesso.";

        await loadExams();

        setTimeout(() => {
            success.value = "";
        }, 3500);
    } catch (err) {
        console.error("Erro ao publicar exame:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível publicar o exame.";
    } finally {
        publishing.value = false;
    }
};

// =====================================================
// LIMPAR FILTROS
// =====================================================

const clearFilters = () => {
    search.value = "";
    selectedStatus.value = "";
};

// =====================================================
// INICIALIZAÇÃO
// =====================================================

onMounted(() => {
    loadAll();
});
</script>

<template>
    <div class="exams-page">


    <!-- ========================================= -->
    <!-- CABEÇALHO -->
    <!-- ========================================= -->

    <div class="page-header">

        <div>
            <div class="eyebrow">
                <i class="bi bi-file-earmark-text"></i>
                Gestão académica
            </div>

            <h1>
                Exames
            </h1>

            <p>
                Crie, organize e publique os exames da plataforma.
            </p>
        </div>

        <button
            type="button"
            class="btn btn-primary btn-sm shadow-sm"
            @click="openCreateModal"
        >
            <i class="bi bi-plus-lg me-2"></i>
            Novo exame
        </button>

    </div>

    <!-- ========================================= -->
    <!-- ALERTAS -->
    <!-- ========================================= -->

    <div
        v-if="success"
        class="alert alert-success border-0 shadow-sm d-flex align-items-center gap-2"
    >
        <i class="bi bi-check-circle-fill"></i>
        <span>{{ success }}</span>

        <button
            type="button"
            class="btn-close ms-auto"
            @click="success = ''"
        ></button>
    </div>

    <div
        v-if="error"
        class="alert alert-danger border-0 shadow-sm d-flex align-items-center gap-2"
    >
        <i class="bi bi-exclamation-triangle-fill"></i>
        <span>{{ error }}</span>

        <button
            type="button"
            class="btn-close ms-auto"
            @click="error = ''"
        ></button>
    </div>

    <!-- ========================================= -->
    <!-- FILTROS -->
    <!-- ========================================= -->

    <div class="filter-card">

        <div class="filter-icon">
            <i class="bi bi-funnel"></i>
        </div>

        <div class="filter-search">
            <label>Pesquisar</label>

            <div class="input-group">
                <span class="input-group-text bg-white">
                    <i class="bi bi-search"></i>
                </span>

                <input
                    v-model="search"
                    type="text"
                    class="form-control"
                    placeholder="Título, universidade ou disciplina..."
                />
            </div>
        </div>

        <div class="filter-status">
            <label>Estado</label>

            <select
                v-model="selectedStatus"
                class="form-select"
            >
                <option value="">Todos os estados</option>

                <option value="draft">
                    Rascunho ({{ countByStatus("draft") }})
                </option>
                <option value="processing">
                    Processando ({{ countByStatus("processing") }})
                </option>
                <option value="review">
                    Em revisão ({{ countByStatus("review") }})
                </option>
                <option value="published">
                    Publicado ({{ countByStatus("published") }})
                </option>
                <option value="failed">
                    Falhou ({{ countByStatus("failed") }})
                </option>
                <option value="draft">Rascunho</option>
                <option value="processing">Processando</option>
                <option value="review">Em revisão</option>
                <option value="published">Publicado</option>
                <option value="failed">Falhou</option>
                <option value="inactive">Inactivados</option>

            </select>
        </div>

        <button
            v-if="search || selectedStatus"
            type="button"
            class="btn btn-outline-secondary clear-button"
            @click="clearFilters"
        >
            <i class="bi bi-x-lg me-1"></i>
            Limpar
        </button>

        <div class="filter-total">
            <span class="filter-total-number">
                {{ filterStats.exams }}
            </span>

            <span class="filter-total-label">
                {{ filterStats.exams === 1 ? "exame" : "exames" }}
                no filtro
            </span>

            <small>{{ filterStats.questions }} questões</small>
        </div>

    </div>

    <!-- ========================================= -->
    <!-- CARREGAMENTO -->
    <!-- ========================================= -->

    <div
        v-if="loading"
        class="loading-card"
    >
        <div class="spinner-border text-primary"></div>

        <p class="mb-0 mt-3">
            A carregar exames...
        </p>
    </div>

    <!-- ========================================= -->
    <!-- VAZIO -->
    <!-- ========================================= -->

    <div
        v-else-if="filteredExams.length === 0"
        class="empty-card"
    >
        <div class="empty-icon">
            <i class="bi bi-file-earmark-x"></i>
        </div>

        <h4>
            {{ search || selectedStatus
                ? "Nenhum exame encontrado"
                : "Ainda não existem exames"
            }}
        </h4>

        <p>
            {{
                search || selectedStatus
                    ? "Tente alterar os filtros utilizados."
                    : "Comece por criar o primeiro exame da plataforma."
            }}
        </p>

        <button
            v-if="!search && !selectedStatus"
            type="button"
            class="btn btn-primary"
            @click="openCreateModal"
        >
            <i class="bi bi-plus-lg me-2"></i>
            Criar primeiro exame
        </button>
    </div>

    <!-- ========================================= -->
    <!-- LISTA -->
    <!-- ========================================= -->
<div v-else class="exam-grid">
   <div
    v-for="exam in filteredExams"
    :key="exam.id"
    class="exam-grid-item">

            <div class="exam-card">

                <div class="exam-card-top">

                    <div class="exam-icon">
                        <i class="bi bi-file-earmark-text"></i>
                    </div>

                    <div class="exam-status">
                        <span
                            class="status-badge"
                            :class="getStatusClass(exam.status)"
                        >
                            <span class="status-dot"></span>
                            {{ getStatusLabel(exam.status) }}
                        </span>
                    </div>

                </div>

                <div class="exam-body">

                    <div class="exam-type">
                        {{ getExamTypeLabel(exam.exam_type) }}
                        <span>•</span>
                        {{ exam.year }}
                    </div>

                    <h3>
                        {{ exam.title }}
                    </h3>

                    <p
                        v-if="exam.description"
                        class="exam-description"
                    >
                        {{ exam.description }}
                    </p>

                    <div class="exam-meta">

                        <div class="meta-item">
                            <div class="meta-icon">
                                <i class="bi bi-building"></i>
                            </div>

                            <div>
                                <small>Universidade</small>
                                <strong>
                                    {{ getUniversityName(exam) }}
                                </strong>
                            </div>
                        </div>

                        <div class="meta-item">
                            <div class="meta-icon">
                                <i class="bi bi-book"></i>
                            </div>

                            <div>
                                <small>Disciplina</small>
                                <strong>
                                    {{ getSubjectName(exam) }}
                                </strong>
                            </div>
                        </div>

                    </div>

                    <div class="exam-stats">

                        <div>
                            <span>
                                <i class="bi bi-question-circle"></i>
                                {{ exam.status === "review" ? "Questões em revisão" : "Questões" }}
                            </span>

                            <strong>
                                {{ examListCount(exam) }}
                            </strong>
                        </div>

                        <div>
                            <span>
                                <i class="bi bi-clock"></i>
                                Duração
                            </span>

                            <strong>
                                {{
                                    exam.duration_minutes
                                        ? `${exam.duration_minutes} min`
                                        : "-"
                                }}
                            </strong>
                        </div>

                        <div>
                            <span>
                                <i class="bi bi-award"></i>
                                Cotação
                            </span>

                            <strong>
                                {{ exam.total_marks || 0 }}
                            </strong>
                        </div>

                    </div>

                </div>

                <div class="exam-footer">

                    <small class="text-muted">
                        Criado em {{ formatDate(exam.createdAt) }}
                    </small>

                    <div class="d-flex gap-2">

                        <!-- QUESTÕES -->
                        <button
                            type="button"
                            class="btn btn-outline-primary btn-sm"
                            title="Gerir questões"
                            @click="$router.push({
                                name: 'ExamQuestions',
                                params: { id: exam.id }
                            })"
                        >
                            <i class="bi bi-list-check"></i>
                        </button>

                        <!-- EDITAR -->
                        <button
                            type="button"
                            class="btn btn-outline-secondary btn-sm"
                            title="Editar exame"
                            @click="openEditModal(exam)"
                        >
                            <i class="bi bi-pencil"></i>
                        </button>

                        <!-- PUBLICAR -->
                        <button
                            v-if="exam.status === 'draft' || exam.status === 'review'"
                            type="button"
                            class="btn btn-outline-success btn-sm"
                            title="Publicar exame"
                            :disabled="publishing"
                            @click="publishExam(exam)"
                        >
                            <i class="bi bi-send"></i>
                        </button>

                        <!-- ELIMINAR -->
                      <!-- ELIMINAR -->
<button
    type="button"
    class="btn btn-outline-danger btn-sm"
    title="Eliminar exame"
    @click="eliminarExame(exam)"
>
    <i class="bi bi-trash"></i>
</button>

<!-- INACTIVAR -->
<button
    v-if="exam.status !== 'inactive'"
    type="button"
    class="btn btn-outline-warning btn-sm"
    title="Inactivar exame"
    @click="deactivateExam(exam)"
>
    <i class="bi bi-pause-circle"></i>
</button>
</div>

                    </div>

                </div>

            </div>

        </div>

    </div>

    <!-- ========================================= -->
    <!-- MODAL -->
    <!-- ========================================= -->

    <div
        v-if="showModal"
        class="modal-backdrop-custom"
        @click.self="closeModal"
    >

        <div class="exam-modal">

            <div class="modal-header-custom">

                <div>
                    <div class="modal-eyebrow">
                        <i class="bi bi-file-earmark-text"></i>
                        {{ isEditing ? "Editar exame" : "Novo exame" }}
                    </div>

                    <h2>
                        {{ isEditing
                            ? "Atualizar exame"
                            : "Criar novo exame"
                        }}
                    </h2>

                    <p>
                        Preencha os dados principais do exame.
                    </p>
                </div>

                <button
                    type="button"
                    class="modal-close"
                    @click="closeModal"
                >
                    <i class="bi bi-x-lg"></i>
                </button>

            </div>

            <div class="modal-body-custom">

                <div
                    v-if="loadingFormData"
                    class="form-loading"
                >
                    <div class="spinner-border text-primary"></div>

                    <span>
                        A carregar universidades e disciplinas...
                    </span>
                </div>

                <template v-else>

                    <div
                        v-if="formError"
                        class="alert alert-danger"
                    >
                        <i class="bi bi-exclamation-triangle me-2"></i>
                        {{ formError }}
                    </div>

                    <div class="row g-3">

                        <!-- UNIVERSIDADE -->

                        <div class="col-md-6">

                            <label class="form-label">
                                Universidade
                                <span>*</span>
                            </label>

                            <select
                                v-model="form.university_id"
                                class="form-select"
                            >
                                <option value="">
                                    Selecionar universidade
                                </option>

                                <option
                                    v-for="university in universities"
                                    :key="university.id"
                                    :value="university.id"
                                >
                                    {{
                                        university.short_name
                                            ? `${university.short_name} — ${university.name}`
                                            : university.name
                                    }}
                                </option>
                            </select>

                        </div>

                        <!-- DISCIPLINA -->

                        <div class="col-md-6">

                            <label class="form-label">
                                Disciplina
                                <span>*</span>
                            </label>

                            <select
                                v-model="form.subject_id"
                                class="form-select"
                            >
                                <option value="">
                                    Selecionar disciplina
                                </option>

                                <option
                                    v-for="subject in subjects"
                                    :key="subject.id"
                                    :value="subject.id"
                                >
                                    {{ subject.name }}
                                </option>
                            </select>

                        </div>

                        <!-- TÍTULO -->

                        <div class="col-12">

                            <label class="form-label">
                                Título do exame
                                <span>*</span>
                            </label>

                            <input
                                v-model="form.title"
                                type="text"
                                class="form-control"
                                placeholder="Ex.: Exame de Admissão de Matemática 2026"
                            />

                        </div>

                        <!-- ANO -->

                        <div class="col-md-4">

                            <label class="form-label">
                                Ano
                                <span>*</span>
                            </label>

                            <input
                                v-model.number="form.year"
                                type="number"
                                min="2000"
                                max="2100"
                                class="form-control"
                            />

                        </div>

                        <!-- TIPO -->

                        <div class="col-md-4">

                            <label class="form-label">
                                Tipo de exame
                            </label>

                            <select
                                v-model="form.exam_type"
                                class="form-select"
                            >
                                <option value="admission">
                                    Admissão
                                </option>

                                <option value="mock">
                                    Simulado
                                </option>

                                <option value="practice">
                                    Treino
                                </option>
                            </select>

                        </div>

                        <!-- DURAÇÃO -->

                        <div class="col-md-4">

                            <label class="form-label">
                                Duração (minutos)
                            </label>

                            <input
                                v-model.number="form.duration_minutes"
                                type="number"
                                min="1"
                                class="form-control"
                            />

                        </div>

                        <!-- COTAÇÃO -->

                        <div class="col-md-6">

                            <label class="form-label">
                                Cotação total
                            </label>

                            <input
                                v-model.number="form.total_marks"
                                type="number"
                                min="0"
                                step="0.01"
                                class="form-control"
                            />

                            <div class="form-help">
                                A soma das cotações das questões deverá
                                corresponder a este valor.
                            </div>

                        </div>

                        <!-- QUESTÕES -->

                        <div class="col-md-6">

                            <label class="form-label">
                                Número de questões
                            </label>

                            <input
                                v-model.number="form.total_questions"
                                type="number"
                                min="0"
                                class="form-control"
                                readonly
                            />

                            <div class="form-help">
                                Será atualizado quando adicionarmos as
                                questões ao exame.
                            </div>

                        </div>

                        <!-- DESCRIÇÃO -->

                        <div class="col-12">

                            <label class="form-label">
                                Descrição
                            </label>

                            <textarea
                                v-model="form.description"
                                rows="4"
                                class="form-control"
                                placeholder="Descrição ou instruções do exame..."
                            ></textarea>

                        </div>

                    </div>

                </template>

            </div>

            <div class="modal-footer-custom">

                <button
                    type="button"
                    class="btn btn-light border"
                    :disabled="saving"
                    @click="closeModal"
                >
                    Cancelar
                </button>

                <button
                    type="button"
                    class="btn btn-primary px-4"
                    :disabled="saving || loadingFormData"
                    @click="saveExam"
                >
                    <span
                        v-if="saving"
                        class="spinner-border spinner-border-sm me-2"
                    ></span>

                    <i
                        v-else
                        class="bi bi-check-lg me-2"
                    ></i>

                    {{
                        saving
                            ? "A guardar..."
                            : isEditing
                                ? "Atualizar exame"
                                : "Criar exame"
                    }}
                </button>

            </div>

        </div>

    </div>



</template>

<style scoped>
.exams-page {
    padding-bottom: 40px;
}

/* =========================================
   CABEÇALHO
========================================= */

.page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 24px;
    margin-bottom: 28px;
}

.eyebrow,
.modal-eyebrow {
    display: flex;
    align-items: center;
    gap: 7px;
    color: #0d6efd;
    font-size: 0.78rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    margin-bottom: 7px;
}

.page-header h1 {
    margin: 0;
    font-size: 2rem;
    font-weight: 800;
    color: #182230;
}

.page-header p {
    margin: 7px 0 0;
    color: #6c757d;
}

/* =========================================
   FILTROS
========================================= */

.filter-card {
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 18px;
    padding: 18px;
    display: flex;
    align-items: flex-end;
    gap: 16px;
    margin-bottom: 24px;
    box-shadow: 0 5px 20px rgba(0, 0, 0, 0.035);
}

.filter-icon {
    width: 44px;
    height: 44px;
    min-width: 44px;
    border-radius: 12px;
    background: #eef5ff;
    color: #0d6efd;
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.1rem;
}

.filter-search {
    flex: 1;
}

.filter-status {
    width: 220px;
}

.filter-card label {
    display: block;
    font-size: 0.8rem;
    font-weight: 700;
    margin-bottom: 6px;
    color: #495057;
}

.clear-button {
    height: 38px;
}

.filter-total {
    margin-left: auto;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
    padding: 6px 14px;
    border-radius: 12px;
    background: #f4f8fc;
    border: 1px solid #e2ebf4;
    min-width: 150px;
}

.filter-total-number {
    font-size: 1.15rem;
    font-weight: 800;
    color: #0d6efd;
    line-height: 1;
}

.filter-total-label {
    font-size: 0.72rem;
    font-weight: 700;
    color: #495057;
}

.filter-total small {
    font-size: 0.68rem;
    color: #6c757d;
}


/* =========================================
   LOADING / EMPTY
========================================= */

.loading-card,
.empty-card {
    background: #fff;
    border: 1px solid #e8edf3;
    border-radius: 20px;
    padding: 60px 20px;
    text-align: center;
}

.empty-icon {
    width: 76px;
    height: 76px;
    margin: 0 auto 18px;
    border-radius: 22px;
    background: #f1f5f9;
    color: #64748b;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
}

.empty-card h4 {
    font-weight: 800;
    color: #253143;
}

.empty-card p {
    color: #6c757d;
    margin-bottom: 22px;
}

/* =========================================
   EXAM CARD
========================================= */

.exam-card {
    height: 100%;
    background: #fff;
    border: 1px solid #e7ecf2;
    border-radius: 14px;

    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 4px 14px rgba(16, 24, 40, 0.045);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}


.exam-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 12px;
}

.exam-grid-item { min-width: 0; }

.exam-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 14px 34px rgba(16, 24, 40, 0.09);
}

.exam-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 13px 14px 0;
    padding: 10px 11px 0;

}

.exam-icon {
    width: 36px;
    height: 36px;
    border-radius: 11px;
    background: #eef5ff;
    color: #0d6efd;
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1rem;
}

.status-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 9px;
    border-radius: 50px;
    font-size: 0.68rem;
    font-weight: 700;
}

.status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: currentColor;
}

.status-draft {
    color: #6c757d;
    background: #f1f3f5;
}

.status-processing {
    color: #0d6efd;
    color: #2d607e;
    background: #eaf2ff;
}

.status-review {
    color: #b26a00;
    background: #fff3cd;
}

.status-published {
    color: #198754;
    background: #e9f7ef;
}

.status-failed {
    color: #dc3545;
    background: #fdebed;
}

.status-default {
    color: #495057;
    background: #f1f3f5;
}

.status-inactive {
    color: #7a4b2b;
    background: #fff1e5;
}

.exam-body {
    padding: 12px 14px 14px;
    padding: 10px 11px 11px;
}

.exam-type {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #0d6efd;
    color: #2d607e;
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.exam-body h3 {
    margin: 4px 0 6px;
    color: #182230;
    font-size: 0.98rem;
    font-weight: 800;
    line-height: 1.25;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}

.exam-description {
    color: #6c757d;
    font-size: 0.78rem;
    line-height: 1.4;
    margin-bottom: 10px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}

.exam-meta {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 10px;
}

.meta-item {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
}

.meta-icon {
    width: 28px;
    height: 28px;
    min-width: 28px;
    border-radius: 8px;
    background: #f5f7fa;
    color: #495057;
    display: flex;
    align-items: center;
    justify-content: center;
}

.meta-item small {
    display: block;
    color: #8a94a6;
    font-size: 0.62rem;
}

.meta-item strong {
    display: block;
    color: #303b4a;
    font-size: 0.72rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 170px;
}

.exam-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #edf0f3;
}

.exam-stats > div {
    text-align: center;
}

.exam-stats span {
    display: block;
    color: #8993a2;
    font-size: 0.62rem;
    margin-bottom: 2px;
}

.exam-stats strong {
    color: #263343;
    font-size: 0.82rem;
}

.exam-footer {

    padding: 10px 14px;
    padding: 8px 11px;
    border-top: 1px solid #edf0f3;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
}

.exam-footer .d-flex {
    flex-wrap: wrap;
    margin-left: auto;
}


.status-inactive { color: #7a4b2b; background: #fff1e5; }

@media (max-width: 575.98px) { .exam-grid { grid-template-columns: 1fr; } }


/* =========================================
   MODAL
========================================= */

.modal-backdrop-custom {
    position: fixed;
    inset: 0;
    z-index: 2000;
    background: rgba(15, 23, 42, 0.58);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    overflow-y: auto;
}

.exam-modal {
    width: min(900px, 100%);
    max-height: calc(100vh - 48px);
    overflow-y: auto;
    background: #fff;
    border-radius: 22px;
    box-shadow: 0 25px 80px rgba(0, 0, 0, 0.2);
}

.modal-header-custom {
    padding: 25px 28px 20px;
    border-bottom: 1px solid #edf0f3;
    display: flex;
    justify-content: space-between;
    gap: 20px;
}

.modal-header-custom h2 {
    margin: 0;
    color: #182230;
    font-size: 1.45rem;
    font-weight: 800;
}

.modal-header-custom p {
    margin: 5px 0 0;
    color: #6c757d;
    font-size: 0.88rem;
}

.modal-close {
    width: 38px;
    height: 38px;
    border: 0;
    border-radius: 11px;
    background: #f3f5f7;
    color: #495057;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.modal-close:hover {
    background: #e9ecef;
}

.modal-body-custom {
    padding: 25px 28px;
}

.modal-footer-custom {
    padding: 17px 28px;
    border-top: 1px solid #edf0f3;
    display: flex;
    justify-content: flex-end;
    gap: 10px;
}

.form-label {
    font-weight: 700;
    color: #374151;
    font-size: 0.85rem;
}

.form-label span {
    color: #dc3545;
}

.form-control,
.form-select {
    border-color: #dfe4ea;
    min-height: 42px;
    border-radius: 10px;
}

.form-control:focus,
.form-select:focus {
    border-color: #86b7fe;
    box-shadow: 0 0 0 0.2rem rgba(13, 110, 253, 0.1);
    box-shadow: 0 0 0 0.2rem rgba(45, 96, 126, 0.1);
}

.form-help {
    color: #8a94a6;
    font-size: 0.72rem;
    margin-top: 5px;
}

.form-loading {
    min-height: 250px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 12px;
    color: #6c757d;
}

/* =========================================
   RESPONSIVO
========================================= */

@media (max-width: 991px) {
    .page-header {
        align-items: flex-start;
        flex-direction: column;
    }

    .filter-card {
        flex-wrap: wrap;
    }

    .filter-search {
        width: calc(100% - 60px);
        flex: none;
    }

    .filter-status {
        width: 100%;
    }
}

@media (max-width: 575px) {
    .page-header h1 {
        font-size: 1.65rem;
    }

    .page-header .btn {
        width: 100%;
    }

    .filter-card {
        align-items: stretch;
    }

    .filter-icon {
        display: none;
    }

    .filter-search {
        width: 100%;
    }

    .exam-meta {
        grid-template-columns: 1fr;
    }

    .exam-footer {
        align-items: flex-start;
        flex-direction: column;
    }

    .exam-footer .d-flex {
        width: 100%;
        justify-content: flex-end;
    }

    .modal-backdrop-custom {
        padding: 10px;
    }

    .modal-header-custom,
    .modal-body-custom,
    .modal-footer-custom {
        padding-left: 18px;
        padding-right: 18px;
    }
}
</style>
