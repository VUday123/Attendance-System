const user = requireRole('admin');
if (user) document.getElementById('userName').textContent = `${user.name} (Admin)`;

const errorMsg = document.getElementById('errorMsg');
const successMsg = document.getElementById('successMsg');

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.style.display = 'block';
  successMsg.style.display = 'none';
  setTimeout(() => (errorMsg.style.display = 'none'), 4000);
}
function showSuccess(msg) {
  successMsg.textContent = msg;
  successMsg.style.display = 'block';
  errorMsg.style.display = 'none';
  setTimeout(() => (successMsg.style.display = 'none'), 4000);
}

/* ---------------- Tabs ---------------- */
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.add('hidden'));
    btn.classList.add('active');
    const tabId = `tab-${btn.dataset.tab}`;
    document.getElementById(tabId).classList.remove('hidden');
    if (btn.dataset.tab === 'marks') {
      loadMarks();
    }
  });
});

/* ---------------- Load data ---------------- */
let classesCache = [];
let teachersCache = [];

async function loadClasses() {
  classesCache = await apiRequest('/admin/classes');
  const tbody = document.querySelector('#classesTable tbody');
  tbody.innerHTML = classesCache
    .map(
      (c) => `
      <tr>
        <td>${c.name}</td>
        <td>${c.section || '-'}</td>
        <td>${c.teacher_name || '<span class="muted">Unassigned</span>'}</td>
        <td>${c.student_count}</td>
        <td><button class="btn-danger btn-small" onclick="deleteClass(${c.id})">Delete</button></td>
      </tr>`
    )
    .join('');

  // populate teacher-assign dropdown and student-class dropdown
  const classTeacherSelect = document.getElementById('classTeacher');
  const studentClassSelect = document.getElementById('studentClass');
  const classOptions = classesCache
    .map((c) => `<option value="${c.id}">${c.name}${c.section ? ' - ' + c.section : ''}</option>`)
    .join('');
  studentClassSelect.innerHTML = '<option value="">-- Assign later --</option>' + classOptions;
}

async function loadTeachers() {
  teachersCache = await apiRequest('/admin/users?role=teacher');
  const tbody = document.querySelector('#teachersTable tbody');
  tbody.innerHTML = teachersCache
    .map(
      (t) => `
      <tr>
        <td>${t.name}</td>
        <td>${t.email}</td>
        <td>${t.is_active ? 'Active' : 'Disabled'}</td>
        <td><button class="btn-danger btn-small" onclick="deleteUser(${t.id})">Delete</button></td>
      </tr>`
    )
    .join('');

  const classTeacherSelect = document.getElementById('classTeacher');
  classTeacherSelect.innerHTML =
    '<option value="">-- No teacher yet --</option>' +
    teachersCache.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');
}

async function loadStudents() {
  const students = await apiRequest('/admin/users?role=student');
  const tbody = document.querySelector('#studentsTable tbody');
  tbody.innerHTML = students
    .map(
      (s) => `
      <tr>
        <td>${s.name}</td>
        <td>${s.email}</td>
        <td>${s.class_name || '<span class="muted">Unassigned</span>'}</td>
        <td>${s.roll_no || '-'}</td>
        <td>
          <button class="btn-secondary btn-small" onclick="viewStudentDetails(${s.student_row_id})">View</button>
          <button class="btn-danger btn-small" onclick="deleteUser(${s.user_id})">Delete</button>
        </td>
      </tr>`
    )
    .join('');
  hideStudentDetails();
}

function hideStudentDetails() {
  const section = document.getElementById('studentDetailsSection');
  section.classList.add('hidden');
  document.getElementById('studentDetailProfile').textContent = '';
  document.querySelector('#studentDetailMarksTable tbody').innerHTML =
    '<tr><td colspan="4" class="muted">Pick a student to see marks.</td></tr>';
  document.querySelector('#studentDetailAttendanceTable tbody').innerHTML =
    '<tr><td colspan="2" class="muted">Pick a student to see attendance.</td></tr>';
}

async function viewStudentDetails(studentRowId) {
  try {
    const details = await apiRequest(`/admin/students/${studentRowId}/details`);
    const section = document.getElementById('studentDetailsSection');
    section.classList.remove('hidden');

    document.getElementById('studentDetailProfile').innerHTML = `
      <strong>${details.student.name}</strong> — ${details.student.email}<br />
      Class: ${details.student.class_name || 'Unassigned'} ${details.student.section ? ' - ' + details.student.section : ''}<br />
      Roll No.: ${details.student.roll_no || '-'}
    `;

    const marksBody = document.querySelector('#studentDetailMarksTable tbody');
    marksBody.innerHTML = details.marks.length
      ? details.marks
          .map(
            (m) => `
              <tr>
                <td>${m.subject}</td>
                <td>${m.exam_type}</td>
                <td>${m.marks_obtained} / ${m.max_marks}</td>
                <td>${new Date(m.updated_at).toLocaleDateString()}</td>
              </tr>`
          )
          .join('')
      : '<tr><td colspan="4" class="muted">No marks recorded for this student.</td></tr>';

    const attendanceBody = document.querySelector('#studentDetailAttendanceTable tbody');
    attendanceBody.innerHTML = details.attendance.length
      ? details.attendance
          .map(
            (a) => `
              <tr>
                <td>${new Date(a.date).toLocaleDateString()}</td>
                <td>${a.status}</td>
              </tr>`
          )
          .join('')
      : '<tr><td colspan="2" class="muted">No attendance records for this student.</td></tr>';
  } catch (err) {
    showError(err.message);
  }
}

async function refreshAll() {
  try {
    await loadTeachers(); // load teachers first so the class-teacher dropdown is ready
    await loadClasses();
    await loadStudents();
    await loadMarks();
  } catch (err) {
    showError(err.message);
  }
}

async function loadMarks() {
  try {
    const data = await apiRequest('/admin/marks');
    const tbody = document.querySelector('#marksTable tbody');
    tbody.innerHTML = data
      .map(
        (m) => `
          <tr>
            <td>${m.student_name}</td>
            <td>${m.roll_no || '-'}</td>
            <td>${m.class_name ? m.class_name + (m.section ? ' - ' + m.section : '') : '-'}</td>
            <td>${m.subject}</td>
            <td>${m.exam_type}</td>
            <td>${m.marks_obtained} / ${m.max_marks}</td>
            <td>${new Date(m.updated_at).toLocaleDateString()}</td>
          </tr>`
      )
      .join('') || '<tr><td colspan="7" class="muted">No marks recorded yet.</td></tr>';
  } catch (err) {
    showError(err.message);
  }
}

/* ---------------- Forms ---------------- */
document.getElementById('classForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiRequest('/admin/classes', {
      method: 'POST',
      body: {
        name: document.getElementById('className').value.trim(),
        section: document.getElementById('classSection').value.trim(),
        teacherId: document.getElementById('classTeacher').value || null,
      },
    });
    e.target.reset();
    showSuccess('Class created.');
    refreshAll();
  } catch (err) {
    showError(err.message);
  }
});

document.getElementById('teacherForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiRequest('/admin/users', {
      method: 'POST',
      body: {
        name: document.getElementById('teacherName').value.trim(),
        email: document.getElementById('teacherEmail').value.trim(),
        password: document.getElementById('teacherPassword').value,
        role: 'teacher',
      },
    });
    e.target.reset();
    showSuccess('Teacher account created.');
    refreshAll();
  } catch (err) {
    showError(err.message);
  }
});

document.getElementById('studentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await apiRequest('/admin/users', {
      method: 'POST',
      body: {
        name: document.getElementById('studentName').value.trim(),
        email: document.getElementById('studentEmail').value.trim(),
        password: document.getElementById('studentPassword').value,
        role: 'student',
        classId: document.getElementById('studentClass').value || null,
        rollNo: document.getElementById('studentRoll').value.trim() || null,
      },
    });
    e.target.reset();
    showSuccess('Student account created.');
    refreshAll();
  } catch (err) {
    showError(err.message);
  }
});

document.getElementById('generateMarksBtn').addEventListener('click', async () => {
  try {
    const result = await apiRequest('/admin/marks/generate-default', { method: 'POST' });
    showSuccess(`Generated default marks: ${result.insertedRows} subject entries added.`);
    loadMarks();
  } catch (err) {
    showError(err.message);
  }
});

async function deleteClass(id) {
  if (!confirm('Delete this class? Students will become unassigned.')) return;
  try {
    await apiRequest(`/admin/classes/${id}`, { method: 'DELETE' });
    showSuccess('Class deleted.');
    refreshAll();
  } catch (err) {
    showError(err.message);
  }
}

async function deleteUser(id) {
  if (!confirm('Delete this account? This cannot be undone.')) return;
  try {
    await apiRequest(`/admin/users/${id}`, { method: 'DELETE' });
    showSuccess('Account deleted.');
    refreshAll();
  } catch (err) {
    showError(err.message);
  }
}

refreshAll();
