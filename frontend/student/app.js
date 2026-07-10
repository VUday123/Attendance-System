const user = requireRole('student');
if (user) document.getElementById('userName').textContent = `${user.name} (Student)`;

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
  });
});

function badge(status) {
  if (!status) return '<span class="muted">-</span>';
  return `<span class="badge badge-${status}">${status}</span>`;
}

async function loadProfile() {
  try {
    const profile = await apiRequest('/student/profile');
    document.getElementById('profileInfo').textContent =
      `Roll No: ${profile.roll_no || 'N/A'}  ·  Class: ${profile.class_name ? profile.class_name + (profile.section ? ' - ' + profile.section : '') : 'Not assigned yet'}`;
  } catch (err) {
    document.getElementById('profileInfo').textContent = 'Could not load profile.';
  }
}

async function loadAttendance() {
  try {
    const data = await apiRequest('/student/attendance');
    const s = data.summary;
    document.getElementById('attendancePercent').textContent = s.attendance_percent != null ? s.attendance_percent + '%' : '-';
    document.getElementById('presentDays').textContent = s.present_count || 0;
    document.getElementById('totalDays').textContent = s.total_marked || 0;

    const tbody = document.querySelector('#attendanceTable tbody');
    tbody.innerHTML = data.records
      .map((r) => `<tr><td>${r.date.slice(0, 10)}</td><td>${badge(r.status)}</td></tr>`)
      .join('') || '<tr><td colspan="2" class="muted">No attendance records yet.</td></tr>';
  } catch (err) {
    console.error(err);
  }
}

async function loadMarks() {
  try {
    const marks = await apiRequest('/student/marks');
    const tbody = document.querySelector('#marksTable tbody');
    const summaryTbody = document.querySelector('#subjectSummaryTable tbody');

    if (!marks || marks.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="muted">No marks recorded yet.</td></tr>';
      summaryTbody.innerHTML = '<tr><td colspan="4" class="muted">No summary available until marks are added.</td></tr>';
      document.getElementById('averagePercentage').textContent = '-';
      document.getElementById('subjectsCount').textContent = '0';
      return;
    }

    tbody.innerHTML = marks
      .map((m) => {
        const pct = ((m.marks_obtained / m.max_marks) * 100).toFixed(1);
        return `<tr><td>${m.subject}</td><td>${m.exam_type}</td><td>${m.marks_obtained} / ${m.max_marks}</td><td>${pct}%</td></tr>`;
      })
      .join('');

    const subjectMap = {};
    marks.forEach((m) => {
      const pct = Number(((m.marks_obtained / m.max_marks) * 100).toFixed(1));
      if (!subjectMap[m.subject]) {
        subjectMap[m.subject] = { count: 0, totalPct: 0, best: pct, bestExam: m.exam_type, bestMarks: `${m.marks_obtained} / ${m.max_marks}` };
      }
      const subjectData = subjectMap[m.subject];
      subjectData.count += 1;
      subjectData.totalPct += pct;
      if (pct > subjectData.best) {
        subjectData.best = pct;
        subjectData.bestExam = m.exam_type;
        subjectData.bestMarks = `${m.marks_obtained} / ${m.max_marks}`;
      }
    });

    const summaryRows = Object.entries(subjectMap).map(([subject, data]) => {
      const avgPct = (data.totalPct / data.count).toFixed(1);
      return `<tr><td>${subject}</td><td>${avgPct}%</td><td>${data.bestExam}</td><td>${data.bestMarks}</td></tr>`;
    });

    summaryTbody.innerHTML = summaryRows.join('');
    const overallAverage = (
      marks.reduce((sum, m) => sum + Number(((m.marks_obtained / m.max_marks) * 100).toFixed(1)), 0) / marks.length
    ).toFixed(1);
    document.getElementById('averagePercentage').textContent = `${overallAverage}%`;
    document.getElementById('subjectsCount').textContent = Object.keys(subjectMap).length;
  } catch (err) {
    console.error(err);
  }
}

loadProfile();
loadAttendance();
loadMarks();
