const user = requireRole('teacher');
if (user) document.getElementById('userName').textContent = `${user.name} (Teacher)`;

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

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
    if (btn.dataset.tab === 'summary') loadSummary();
    if (btn.dataset.tab === 'marks') loadMarks();
    if (btn.dataset.tab === 'students') loadStudents();
  });
});

const classSelect = document.getElementById('classSelect');
const attendanceDate = document.getElementById('attendanceDate');
attendanceDate.value = new Date().toISOString().slice(0, 10);

let currentStudents = [];

async function loadClasses() {
  try {
    const classes = await apiRequest('/teacher/classes');
    if (classes.length === 0) {
      classSelect.innerHTML = '<option value="">No classes assigned to you yet</option>';
      return;
    }
    classSelect.innerHTML = classes
      .map((c) => `<option value="${c.id}">${c.name}${c.section ? ' - ' + c.section : ''} (${c.student_count} students)</option>`)
      .join('');
    await loadAttendanceTable();
    await loadStudents();
  } catch (err) {
    showError(err.message);
  }
}

classSelect.addEventListener('change', () => {
  loadAttendanceTable();
  loadSummary();
  loadMarks();
  loadStudents();
  hideTeacherStudentDetails();
});
attendanceDate.addEventListener('change', loadAttendanceTable);

async function loadAttendanceTable() {
  const classId = classSelect.value;
  if (!classId) return;
  try {
    const rows = await apiRequest(`/teacher/attendance/${classId}/${attendanceDate.value}`);
    currentStudents = rows;
    const tbody = document.querySelector('#attendanceTable tbody');
    tbody.innerHTML = rows
      .map(
        (r) => `
        <tr>
          <td>${r.roll_no || '-'}</td>
          <td>${r.name}</td>
          <td>
            <select class="status-select" data-student="${r.student_id}">
              <option value="present" ${r.status === 'present' ? 'selected' : ''}>Present</option>
              <option value="absent" ${r.status === 'absent' || !r.status ? 'selected' : ''}>Absent</option>
              <option value="late" ${r.status === 'late' ? 'selected' : ''}>Late</option>
            </select>
          </td>
        </tr>`
      )
      .join('');

    // also populate marks student dropdown
    document.getElementById('marksStudent').innerHTML = rows
      .map((r) => `<option value="${r.student_id}">${r.name}${r.roll_no ? ' (#' + r.roll_no + ')' : ''}</option>`)
      .join('');
  } catch (err) {
    showError(err.message);
  }
}

async function loadStudents() {
  const classId = classSelect.value;
  if (!classId) return;
  try {
    const students = await apiRequest(`/teacher/classes/${classId}/students`);
    const tbody = document.querySelector('#classStudentsTable tbody');
    tbody.innerHTML = students
      .map(
        (s) => `
        <tr>
          <td>${s.roll_no || '-'}</td>
          <td>${s.name}</td>
          <td>${s.email}</td>
          <td>
            <button class="btn-secondary btn-small" onclick="viewTeacherStudentDetails(${s.student_id})">View</button>
          </td>
        </tr>`
      )
      .join('') || '<tr><td colspan="4" class="muted">No students in this class yet.</td></tr>';
  } catch (err) {
    showError(err.message);
  }
}

function hideTeacherStudentDetails() {
  const section = document.getElementById('teacherStudentDetails');
  section.classList.add('hidden');
  document.getElementById('teacherStudentProfile').textContent = '';
  document.querySelector('#teacherStudentMarksTable tbody').innerHTML =
    '<tr><td colspan="4" class="muted">Pick a student to view marks.</td></tr>';
  document.querySelector('#teacherStudentAttendanceTable tbody').innerHTML =
    '<tr><td colspan="2" class="muted">Pick a student to view attendance.</td></tr>';
}

async function viewTeacherStudentDetails(studentId) {
  try {
    const details = await apiRequest(`/teacher/students/${studentId}/details`);
    const section = document.getElementById('teacherStudentDetails');
    section.classList.remove('hidden');

    document.getElementById('teacherStudentProfile').innerHTML = `
      <strong>${details.student.name}</strong> — ${details.student.email}<br />
      Class: ${details.student.class_name || 'Unassigned'} ${details.student.section ? ' - ' + details.student.section : ''}<br />
      Roll No.: ${details.student.roll_no || '-'}
    `;

    const marksBody = document.querySelector('#teacherStudentMarksTable tbody');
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

    const attendanceBody = document.querySelector('#teacherStudentAttendanceTable tbody');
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

document.getElementById('saveAttendanceBtn').addEventListener('click', async () => {
  const classId = classSelect.value;
  if (!classId) return showError('Select a class first.');

  const selects = document.querySelectorAll('#attendanceTable select.status-select');
  const records = Array.from(selects).map((sel) => ({
    studentId: Number(sel.dataset.student),
    status: sel.value,
  }));

  try {
    const result = await apiRequest('/teacher/attendance', {
      method: 'POST',
      body: { classId: Number(classId), date: attendanceDate.value, records },
    });
    showSuccess(result.message);
  } catch (err) {
    showError(err.message);
  }
});

async function loadSummary() {
  const classId = classSelect.value;
  if (!classId) return;
  try {
    const rows = await apiRequest(`/teacher/attendance/${classId}/summary`);
    const tbody = document.querySelector('#summaryTable tbody');
    tbody.innerHTML = rows
      .map(
        (r) => `
        <tr>
          <td>${r.roll_no || '-'}</td>
          <td>${r.name}</td>
          <td>${r.present_count}</td>
          <td>${r.total_marked}</td>
          <td>${r.attendance_percent != null ? r.attendance_percent + '%' : '-'}</td>
        </tr>`
      )
      .join('');
  } catch (err) {
    showError(err.message);
  }
}

document.getElementById('marksForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const classId = classSelect.value;
  if (!classId) return showError('Select a class first.');

  try {
    await apiRequest('/teacher/marks', {
      method: 'POST',
      body: {
        studentId: Number(document.getElementById('marksStudent').value),
        classId: Number(classId),
        subject: document.getElementById('marksSubject').value.trim(),
        examType: document.getElementById('marksExamType').value.trim(),
        marksObtained: Number(document.getElementById('marksObtained').value),
        maxMarks: Number(document.getElementById('marksMax').value),
      },
    });
    showSuccess('Mark saved.');
    document.getElementById('marksSubject').value = '';
    document.getElementById('marksExamType').value = '';
    document.getElementById('marksObtained').value = '';
    loadMarks();
  } catch (err) {
    showError(err.message);
  }
});

async function loadMarks() {
  const classId = classSelect.value;
  if (!classId) return;
  try {
    const rows = await apiRequest(`/teacher/marks/${classId}`);
    const tbody = document.querySelector('#marksTable tbody');
    tbody.innerHTML = rows
      .map(
        (m) => `
        <tr>
          <td>${m.name}</td>
          <td>${m.subject}</td>
          <td>${m.exam_type}</td>
          <td>${m.marks_obtained} / ${m.max_marks}</td>
        </tr>`
      )
      .join('');
  } catch (err) {
    showError(err.message);
  }
}

loadClasses();
