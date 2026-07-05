/* ============================================================
   ASSIGNMENT REVIEW SYSTEM – app.js
   Data stored in localStorage under key: "ars_data"
   Schema:
   {
     professors: [ { id, name, passwordHash } ],
     assignments: [
       {
         id, studentId, studentName,
         title, body, submittedAt, updatedAt,
         feedback: { text, professorName, givenAt } | null
       }
     ]
   }
   ============================================================ */

// ─── CONSTANTS ──────────────────────────────────────────────
const STORAGE_KEY = 'ars_data';
const MAX_BODY_LENGTH = 2000;

// Default professor account (name: 교수님, password: prof1234)
const DEFAULT_PROFESSOR = { id: 'prof_1', name: '교수님', passwordHash: hashStr('prof1234') };

// ─── SIMPLE HASH (not cryptographic, client-side only) ──────
function hashStr(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return hash.toString(16);
}

// ─── STORAGE ────────────────────────────────────────────────
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : {};
    if (!data.professors) data.professors = [DEFAULT_PROFESSOR];
    if (!data.assignments) data.assignments = [];
    return data;
  } catch {
    return { professors: [DEFAULT_PROFESSOR], assignments: [] };
  }
}
function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ─── APP STATE ───────────────────────────────────────────────
const state = {
  view: 'landing',          // 'landing' | 'student-login' | 'student-main' | 'prof-login' | 'prof-list' | 'prof-detail'
  student: null,            // { studentId, name }
  professor: null,          // { id, name }
  selectedAssignmentId: null,
};

// ─── ROUTER ──────────────────────────────────────────────────
function navigate(view, extra = {}) {
  Object.assign(state, { view }, extra);
  render();
}

// ─── DATE FORMAT ─────────────────────────────────────────────
function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('ko-KR', { year:'numeric', month:'2-digit', day:'2-digit' })
    + ' ' + d.toLocaleTimeString('ko-KR', { hour:'2-digit', minute:'2-digit' });
}

// ─── TOAST ───────────────────────────────────────────────────
function showToast(message, type = 'info') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toast-out 0.4s ease forwards';
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}

// ─── RENDER HELPERS ──────────────────────────────────────────
function bgOrbs() {
  return `<div class="bg-orb bg-orb-1"></div><div class="bg-orb bg-orb-2"></div>`;
}

function toastMount() {
  return `<div id="toast-container" class="toast-container"></div>`;
}

// ─── VIEWS ───────────────────────────────────────────────────

/* LANDING --------------------------------------------------- */
function renderLanding() {
  return `
    ${bgOrbs()}
    ${toastMount()}
    <div class="page">
      <div class="landing-header">
        <div class="logo-badge">
          <span class="logo-icon">📋</span>
          과제 관리 시스템
        </div>
        <h1 class="landing-title">과제 검사 플랫폼</h1>
        <p class="landing-subtitle">학생 제출 · 교수자 피드백을 한 곳에서</p>
      </div>
      <div class="role-cards">
        <div class="role-card student" id="btn-student-role" tabindex="0" role="button">
          <div class="role-icon-wrap">🎓</div>
          <div class="role-title">학생</div>
          <div class="role-desc">학번과 이름으로 로그인하여<br/>과제를 제출하고 피드백을 확인하세요</div>
          <div class="role-arrow">학생으로 시작 →</div>
        </div>
        <div class="role-card professor" id="btn-prof-role" tabindex="0" role="button">
          <div class="role-icon-wrap">👨‍🏫</div>
          <div class="role-title">교수자</div>
          <div class="role-desc">이름과 비밀번호로 로그인하여<br/>학생 과제를 검토하고 피드백하세요</div>
          <div class="role-arrow">교수자로 시작 →</div>
        </div>
      </div>
    </div>`;
}

/* STUDENT LOGIN --------------------------------------------- */
function renderStudentLogin() {
  return `
    ${bgOrbs()}
    ${toastMount()}
    <div class="page">
      <div class="auth-card student-card">
        <div class="auth-header">
          <button class="back-btn" id="btn-back-landing">← 뒤로</button>
          <h2 class="auth-title">학생 로그인</h2>
          <p class="auth-subtitle">학번과 이름을 입력하여 시작하세요</p>
        </div>
        <form id="student-login-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="student-id-input">학번</label>
            <input class="form-input" id="student-id-input" type="text"
              placeholder="예: 20241234" maxlength="20" autocomplete="off" required />
            <div class="form-error-msg" id="err-student-id">학번을 입력해주세요</div>
          </div>
          <div class="form-group">
            <label class="form-label" for="student-name-input">이름</label>
            <input class="form-input" id="student-name-input" type="text"
              placeholder="본인 이름 입력" maxlength="20" autocomplete="off" required />
            <div class="form-error-msg" id="err-student-name">이름을 입력해주세요</div>
          </div>
          <button type="submit" class="btn btn-blue" id="btn-student-login">
            <span>🎓</span> 로그인하기
          </button>
        </form>
      </div>
    </div>`;
}

/* STUDENT MAIN ---------------------------------------------- */
function renderStudentMain() {
  const data = loadData();
  const { studentId, name } = state.student;
  const assignment = data.assignments.find(
    a => a.studentId === studentId && a.studentName === name
  );
  const charCount = assignment ? assignment.body.length : 0;
  const hasSubmitted = !!assignment;
  const hasFeedback = assignment && assignment.feedback;

  const charClass = charCount > MAX_BODY_LENGTH ? 'over'
    : charCount > MAX_BODY_LENGTH * 0.85 ? 'warning' : '';

  const statusBadge = !hasSubmitted ? `<span class="status-badge draft"><span class="status-dot"></span>미제출</span>`
    : hasFeedback ? `<span class="status-badge feedback"><span class="status-dot"></span>피드백 완료</span>`
    : `<span class="status-badge submitted"><span class="status-dot"></span>제출 완료</span>`;

  const feedbackHtml = hasFeedback
    ? `<div class="feedback-content">${escHtml(assignment.feedback.text)}</div>
       <div class="feedback-meta">💬 ${escHtml(assignment.feedback.professorName)} · ${formatDate(assignment.feedback.givenAt)}</div>`
    : `<div class="feedback-empty">
         <div class="feedback-empty-icon">⏳</div>
         아직 피드백이 없습니다.<br/>교수자가 검토 후 피드백을 남기면 여기에 표시됩니다.
       </div>`;

  return `
    ${bgOrbs()}
    ${toastMount()}
    <nav class="top-nav">
      <div class="nav-logo">
        <div class="nav-logo-icon">📋</div>
        <span class="nav-logo-text">과제 검사 시스템</span>
      </div>
      <div class="nav-user">
        <div class="nav-user-info">
          <div class="nav-user-name">${escHtml(name)}</div>
          <div class="nav-user-role">학번 ${escHtml(studentId)}</div>
        </div>
        <div class="nav-avatar blue">${escHtml(name[0])}</div>
        <button class="btn btn-ghost btn-sm" id="btn-student-logout">로그아웃</button>
      </div>
    </nav>
    <div class="main-content">
      <div class="content-header">
        <h1 class="content-title">내 과제</h1>
        <p class="content-subtitle">과제를 작성하고 제출하세요. 제출 후에도 수정이 가능합니다.</p>
      </div>

      <div class="assignment-card">
        <div class="assignment-card-header">
          <span class="assignment-card-title">✏️ 과제 작성</span>
          ${statusBadge}
        </div>
        <form id="assignment-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="assignment-title">제목</label>
            <input class="form-input" id="assignment-title" type="text"
              placeholder="과제 제목을 입력하세요"
              maxlength="100"
              value="${assignment ? escHtml(assignment.title) : ''}"
              ${hasFeedback ? '' : ''}
              required />
            <div class="form-error-msg" id="err-assignment-title">제목을 입력해주세요</div>
          </div>
          <div class="form-group">
            <label class="form-label" for="assignment-body">본문</label>
            <textarea class="form-input form-textarea" id="assignment-body"
              placeholder="과제 내용을 작성하세요 (최대 2,000자)"
              maxlength="${MAX_BODY_LENGTH}"
              required>${assignment ? escHtml(assignment.body) : ''}</textarea>
            <div class="char-count ${charClass}" id="char-count">${charCount} / ${MAX_BODY_LENGTH}</div>
            <div class="form-error-msg" id="err-assignment-body">본문을 입력해주세요</div>
          </div>
          <button type="submit" class="btn btn-blue" id="btn-submit-assignment">
            <span>${hasSubmitted ? '💾' : '📤'}</span>
            ${hasSubmitted ? '수정하여 다시 제출' : '과제 제출하기'}
          </button>
        </form>
      </div>

      <div class="feedback-section ${hasFeedback ? 'has-feedback' : ''}">
        <div class="feedback-label">💬 교수자 피드백</div>
        ${feedbackHtml}
      </div>
    </div>`;
}

/* PROFESSOR LOGIN ------------------------------------------- */
function renderProfLogin() {
  return `
    ${bgOrbs()}
    ${toastMount()}
    <div class="page">
      <div class="auth-card professor-card">
        <div class="auth-header">
          <button class="back-btn" id="btn-back-landing">← 뒤로</button>
          <h2 class="auth-title">교수자 로그인</h2>
          <p class="auth-subtitle">이름과 비밀번호를 입력하여 시작하세요</p>
        </div>
        <form id="prof-login-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="prof-name-input">이름</label>
            <input class="form-input purple" id="prof-name-input" type="text"
              placeholder="교수자 이름 입력" maxlength="20" autocomplete="off" required />
            <div class="form-error-msg" id="err-prof-name">이름을 입력해주세요</div>
          </div>
          <div class="form-group">
            <label class="form-label" for="prof-pw-input">비밀번호</label>
            <input class="form-input purple" id="prof-pw-input" type="password"
              placeholder="비밀번호 입력" autocomplete="current-password" required />
            <div class="form-error-msg" id="err-prof-pw">비밀번호를 입력해주세요</div>
          </div>
          <div class="form-error-msg" id="err-prof-auth" style="margin-bottom:12px;">
            이름 또는 비밀번호가 올바르지 않습니다
          </div>
          <button type="submit" class="btn btn-purple" id="btn-prof-login">
            <span>👨‍🏫</span> 로그인하기
          </button>
        </form>
        <p style="margin-top:20px;font-size:0.775rem;color:var(--text-muted);text-align:center;">
          기본 계정: 이름 <strong style="color:var(--text-secondary)">교수님</strong> / 비밀번호 <strong style="color:var(--text-secondary)">prof1234</strong>
        </p>
      </div>
    </div>`;
}

/* PROFESSOR LIST -------------------------------------------- */
function renderProfList() {
  const data = loadData();
  const { name } = state.professor;
  const assignments = data.assignments;
  const total = assignments.length;
  const withFeedback = assignments.filter(a => a.feedback).length;
  const pending = total - withFeedback;

  const listHtml = total === 0
    ? `<div class="empty-state">
         <div class="empty-state-icon">📭</div>
         <div class="empty-state-title">제출된 과제가 없습니다</div>
         <div class="empty-state-desc">학생들이 과제를 제출하면 여기에 표시됩니다</div>
       </div>`
    : assignments.map((a, i) => {
        const hasFb = !!a.feedback;
        return `
        <div class="submission-card ${hasFb ? 'has-feedback-card' : ''}"
             id="submission-${a.id}"
             data-id="${a.id}"
             tabindex="0" role="button"
             style="animation-delay:${i * 0.05}s">
          <div class="submission-avatar">${escHtml(a.studentName[0])}</div>
          <div class="submission-info">
            <div class="submission-student-name">${escHtml(a.studentName)}</div>
            <div class="submission-student-id">학번 ${escHtml(a.studentId)}</div>
          </div>
          <div class="submission-info" style="max-width:340px">
            <div class="submission-title">${escHtml(a.title || '(제목 없음)')}</div>
            <div class="submission-preview">${escHtml(a.body.substring(0, 80))}${a.body.length > 80 ? '...' : ''}</div>
          </div>
          <div class="submission-meta">
            <span class="status-badge ${hasFb ? 'submitted' : 'draft'}">
              <span class="status-dot"></span>${hasFb ? '피드백 완료' : '미검토'}
            </span>
            <span class="submission-date">${formatDate(a.updatedAt || a.submittedAt)}</span>
          </div>
        </div>`;
      }).join('');

  return `
    ${bgOrbs()}
    ${toastMount()}
    <nav class="top-nav">
      <div class="nav-logo">
        <div class="nav-logo-icon">📋</div>
        <span class="nav-logo-text">과제 검사 시스템</span>
      </div>
      <div class="nav-user">
        <div class="nav-user-info">
          <div class="nav-user-name">${escHtml(name)}</div>
          <div class="nav-user-role">교수자</div>
        </div>
        <div class="nav-avatar purple">${escHtml(name[0])}</div>
        <button class="btn btn-ghost btn-sm" id="btn-prof-logout">로그아웃</button>
      </div>
    </nav>
    <div class="main-content">
      <div class="content-header">
        <h1 class="content-title">제출된 과제 목록</h1>
        <p class="content-subtitle">클릭하여 과제를 읽고 피드백을 남기세요</p>
      </div>
      <div class="stats-bar">
        <div class="stat-pill">
          <div class="stat-pill-dot" style="background:var(--accent-blue)"></div>
          <span class="stat-pill-value">${total}</span>
          <span class="stat-pill-label">총 제출</span>
        </div>
        <div class="stat-pill">
          <div class="stat-pill-dot" style="background:var(--accent-amber)"></div>
          <span class="stat-pill-value">${pending}</span>
          <span class="stat-pill-label">미검토</span>
        </div>
        <div class="stat-pill">
          <div class="stat-pill-dot" style="background:var(--accent-green)"></div>
          <span class="stat-pill-value">${withFeedback}</span>
          <span class="stat-pill-label">피드백 완료</span>
        </div>
      </div>
      <div class="submissions-grid">${listHtml}</div>
    </div>`;
}

/* PROFESSOR DETAIL ------------------------------------------ */
function renderProfDetail() {
  const data = loadData();
  const assignment = data.assignments.find(a => a.id === state.selectedAssignmentId);
  if (!assignment) { navigate('prof-list'); return ''; }
  const hasFb = !!assignment.feedback;
  const { name } = state.professor;

  return `
    ${bgOrbs()}
    ${toastMount()}
    <nav class="top-nav">
      <div class="nav-logo">
        <div class="nav-logo-icon">📋</div>
        <span class="nav-logo-text">과제 검사 시스템</span>
      </div>
      <div class="nav-user">
        <div class="nav-user-info">
          <div class="nav-user-name">${escHtml(name)}</div>
          <div class="nav-user-role">교수자</div>
        </div>
        <div class="nav-avatar purple">${escHtml(name[0])}</div>
        <button class="btn btn-ghost btn-sm" id="btn-prof-logout">로그아웃</button>
      </div>
    </nav>
    <div class="main-content">
      <button class="btn btn-ghost btn-sm" id="btn-back-list" style="margin-bottom:20px;width:auto">
        ← 목록으로
      </button>
      <div class="detail-view">
        <div class="detail-header-card">
          <div class="detail-student-info">
            <div class="detail-avatar">${escHtml(assignment.studentName[0])}</div>
            <div>
              <div class="detail-student-name">${escHtml(assignment.studentName)}</div>
              <div class="detail-student-id">학번 ${escHtml(assignment.studentId)}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <span class="status-badge ${hasFb ? 'submitted' : 'draft'}">
              <span class="status-dot"></span>${hasFb ? '피드백 완료' : '미검토'}
            </span>
            <span style="font-size:0.8rem;color:var(--text-muted)">제출 ${formatDate(assignment.submittedAt)}</span>
          </div>
        </div>

        <div class="content-card">
          <div class="content-card-label">📄 과제 내용</div>
          <div class="content-card-title">${escHtml(assignment.title || '(제목 없음)')}</div>
          <div class="content-card-body">${escHtml(assignment.body)}</div>
        </div>

        <div class="feedback-form-card">
          <div class="feedback-form-header">
            <div class="feedback-form-icon">💬</div>
            <div class="feedback-form-title">피드백 작성</div>
          </div>
          <div class="form-group">
            <textarea class="form-input form-textarea purple" id="feedback-textarea"
              placeholder="학생에게 전달할 피드백을 입력하세요..."
              style="min-height:180px">${hasFb ? escHtml(assignment.feedback.text) : ''}</textarea>
          </div>
          <div class="btn-row">
            <button class="btn btn-blue btn-sm" id="btn-save-feedback">
              <span>${hasFb ? '✏️' : '✅'}</span> ${hasFb ? '피드백 수정' : '피드백 저장'}
            </button>
            ${hasFb ? `<button class="btn btn-danger btn-sm" id="btn-delete-feedback">🗑️ 피드백 삭제</button>` : ''}
          </div>
        </div>
      </div>
    </div>`;
}

// ─── RENDER ──────────────────────────────────────────────────
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function render() {
  const app = document.getElementById('app');
  switch (state.view) {
    case 'landing':       app.innerHTML = renderLanding(); break;
    case 'student-login': app.innerHTML = renderStudentLogin(); break;
    case 'student-main':  app.innerHTML = renderStudentMain(); break;
    case 'prof-login':    app.innerHTML = renderProfLogin(); break;
    case 'prof-list':     app.innerHTML = renderProfList(); break;
    case 'prof-detail':   app.innerHTML = renderProfDetail(); break;
    default:              app.innerHTML = renderLanding();
  }
  attachHandlers();
}

// ─── EVENT HANDLERS ──────────────────────────────────────────
function attachHandlers() {
  // Universal back button
  const backLanding = document.getElementById('btn-back-landing');
  if (backLanding) backLanding.addEventListener('click', () => navigate('landing'));

  // Role card clicks
  const btnStudent = document.getElementById('btn-student-role');
  const btnProf    = document.getElementById('btn-prof-role');
  if (btnStudent) {
    btnStudent.addEventListener('click', () => navigate('student-login'));
    btnStudent.addEventListener('keydown', e => e.key === 'Enter' && navigate('student-login'));
  }
  if (btnProf) {
    btnProf.addEventListener('click', () => navigate('prof-login'));
    btnProf.addEventListener('keydown', e => e.key === 'Enter' && navigate('prof-login'));
  }

  // Student login form
  const studentForm = document.getElementById('student-login-form');
  if (studentForm) {
    studentForm.addEventListener('submit', e => {
      e.preventDefault();
      const sid  = document.getElementById('student-id-input').value.trim();
      const sname= document.getElementById('student-name-input').value.trim();
      let valid = true;
      if (!sid)   { showErr('student-id-input','err-student-id');   valid = false; }
      else          hideErr('student-id-input','err-student-id');
      if (!sname) { showErr('student-name-input','err-student-name'); valid = false; }
      else          hideErr('student-name-input','err-student-name');
      if (!valid) return;
      navigate('student-main', { student: { studentId: sid, name: sname } });
    });
  }

  // Student logout
  const btnStudentLogout = document.getElementById('btn-student-logout');
  if (btnStudentLogout) btnStudentLogout.addEventListener('click', () => navigate('landing'));

  // Textarea char count
  const bodyArea = document.getElementById('assignment-body');
  if (bodyArea) {
    bodyArea.addEventListener('input', updateCharCount);
  }

  // Assignment form submit
  const assignForm = document.getElementById('assignment-form');
  if (assignForm) {
    assignForm.addEventListener('submit', e => {
      e.preventDefault();
      const title = document.getElementById('assignment-title').value.trim();
      const body  = document.getElementById('assignment-body').value.trim();
      let valid = true;
      if (!title) { showErr('assignment-title','err-assignment-title'); valid = false; }
      else          hideErr('assignment-title','err-assignment-title');
      if (!body)  { showErr('assignment-body','err-assignment-body');  valid = false; }
      else          hideErr('assignment-body','err-assignment-body');
      if (body.length > MAX_BODY_LENGTH) {
        showErr('assignment-body','err-assignment-body');
        document.getElementById('err-assignment-body').textContent = `본문은 ${MAX_BODY_LENGTH}자를 초과할 수 없습니다`;
        valid = false;
      }
      if (!valid) return;

      const data = loadData();
      const { studentId, name: studentName } = state.student;
      const existing = data.assignments.findIndex(
        a => a.studentId === studentId && a.studentName === studentName
      );
      const now = new Date().toISOString();

      if (existing >= 0) {
        data.assignments[existing].title = title;
        data.assignments[existing].body  = body;
        data.assignments[existing].updatedAt = now;
        showToast('과제가 수정되었습니다', 'success');
      } else {
        data.assignments.push({
          id: 'asgn_' + Date.now(),
          studentId, studentName,
          title, body,
          submittedAt: now,
          updatedAt: now,
          feedback: null,
        });
        showToast('과제가 제출되었습니다! 🎉', 'success');
      }
      saveData(data);
      navigate('student-main');
    });
  }

  // Prof login form
  const profForm = document.getElementById('prof-login-form');
  if (profForm) {
    profForm.addEventListener('submit', e => {
      e.preventDefault();
      const pname = document.getElementById('prof-name-input').value.trim();
      const ppw   = document.getElementById('prof-pw-input').value;
      let valid = true;
      if (!pname) { showErr('prof-name-input','err-prof-name'); valid = false; }
      else          hideErr('prof-name-input','err-prof-name');
      if (!ppw)   { showErr('prof-pw-input','err-prof-pw'); valid = false; }
      else          hideErr('prof-pw-input','err-prof-pw');
      if (!valid) return;

      const data = loadData();
      const found = data.professors.find(
        p => p.name === pname && p.passwordHash === hashStr(ppw)
      );
      if (!found) {
        document.getElementById('err-prof-auth').style.display = 'block';
        return;
      }
      document.getElementById('err-prof-auth').style.display = 'none';
      navigate('prof-list', { professor: { id: found.id, name: found.name } });
    });
  }

  // Prof logout
  const btnProfLogout = document.getElementById('btn-prof-logout');
  if (btnProfLogout) btnProfLogout.addEventListener('click', () => navigate('landing'));

  // Submission list click
  document.querySelectorAll('.submission-card').forEach(card => {
    const id = card.dataset.id;
    const openDetail = () => navigate('prof-detail', { selectedAssignmentId: id });
    card.addEventListener('click', openDetail);
    card.addEventListener('keydown', e => e.key === 'Enter' && openDetail());
  });

  // Back to list from detail
  const btnBackList = document.getElementById('btn-back-list');
  if (btnBackList) btnBackList.addEventListener('click', () => navigate('prof-list'));

  // Save feedback
  const btnSaveFb = document.getElementById('btn-save-feedback');
  if (btnSaveFb) {
    btnSaveFb.addEventListener('click', () => {
      const text = document.getElementById('feedback-textarea').value.trim();
      if (!text) { showToast('피드백 내용을 입력해주세요', 'error'); return; }
      const data = loadData();
      const idx  = data.assignments.findIndex(a => a.id === state.selectedAssignmentId);
      if (idx < 0) return;
      data.assignments[idx].feedback = {
        text,
        professorName: state.professor.name,
        givenAt: new Date().toISOString(),
      };
      saveData(data);
      showToast('피드백이 저장되었습니다 ✅', 'success');
      setTimeout(() => navigate('prof-detail'), 1200);
    });
  }

  // Delete feedback
  const btnDelFb = document.getElementById('btn-delete-feedback');
  if (btnDelFb) {
    btnDelFb.addEventListener('click', () => {
      if (!confirm('피드백을 삭제하시겠습니까?')) return;
      const data = loadData();
      const idx  = data.assignments.findIndex(a => a.id === state.selectedAssignmentId);
      if (idx < 0) return;
      data.assignments[idx].feedback = null;
      saveData(data);
      showToast('피드백이 삭제되었습니다', 'info');
      setTimeout(() => navigate('prof-detail'), 1200);
    });
  }
}

// ─── VALIDATION HELPERS ──────────────────────────────────────
function showErr(inputId, errId) {
  const input = document.getElementById(inputId);
  const err   = document.getElementById(errId);
  if (input) input.classList.add('form-input-error');
  if (err)   err.style.display = 'block';
}
function hideErr(inputId, errId) {
  const input = document.getElementById(inputId);
  const err   = document.getElementById(errId);
  if (input) input.classList.remove('form-input-error');
  if (err)   err.style.display = 'none';
}

function updateCharCount() {
  const area  = document.getElementById('assignment-body');
  const count = document.getElementById('char-count');
  if (!area || !count) return;
  const len = area.value.length;
  count.textContent = `${len} / ${MAX_BODY_LENGTH}`;
  count.className = 'char-count';
  if (len > MAX_BODY_LENGTH) count.classList.add('over');
  else if (len > MAX_BODY_LENGTH * 0.85) count.classList.add('warning');
}

// ─── INIT ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Ensure default professor exists in storage
  const data = loadData();
  if (!data.professors.find(p => p.id === DEFAULT_PROFESSOR.id)) {
    data.professors.push(DEFAULT_PROFESSOR);
    saveData(data);
  }
  render();
});
