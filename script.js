// =====================================================
// LASU STUDENT PORTAL  —  Supabase-backed
// =====================================================
const SESSION_KEY = "lasu_session";
const MATRIC = "230125013";

function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); }
  catch (e) { return null; }
}

function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function naira(n) {
  return "\u20A6" + Number(n || 0).toLocaleString("en-NG");
}

// GP (0-5) -> letter grade
function gradeFromGp(gp) {
  return { 5: "A", 4: "B", 3: "C", 2: "D", 1: "E", 0: "F" }[gp] || "-";
}
function gradeClass(gp) {
  if (gp >= 5) return "a";
  if (gp === 4) return "b";
  if (gp === 3) return "c";
  return "d";
}

// =====================================================
// LOGIN PAGE
// =====================================================
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const matric = document.getElementById("matric").value.trim();
    const password = document.getElementById("password").value.trim();
    const errorEl = document.getElementById("loginError");
    const btn = loginForm.querySelector("button[type=submit]");

    errorEl.textContent = "";
    if (!matric || !password) {
      errorEl.textContent = "Please enter both your matric number and password.";
      return;
    }

    btn.disabled = true;
    btn.textContent = "Signing in...";
    try {
      const { data, error } = await sb.rpc("lasu_login", { p_matric: matric, p_password: password });
      if (error) throw error;
      if (!data || data.length === 0) {
        errorEl.textContent = "Invalid credentials. This portal is restricted to a single registered student.";
        return;
      }
      localStorage.setItem(SESSION_KEY, JSON.stringify({ matric: data[0].matric, name: data[0].name }));
      window.location.href = "dashboard.html";
    } catch (err) {
      errorEl.textContent = "Could not reach the server. Please try again.";
      console.error(err);
    } finally {
      btn.disabled = false;
      btn.textContent = "Sign In";
    }
  });
}

// =====================================================
// DASHBOARD PAGE
// =====================================================
const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
  const session = getSession();
  if (!session) window.location.href = "index.html";

  const $ = (id) => document.getElementById(id);
  const setText = (id, val) => { const el = $(id); if (el) el.textContent = val; };

  // ---------- Logout ----------
  logoutBtn.addEventListener("click", function () {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = "index.html";
  });

  // ---------- Sidebar navigation ----------
  const links = document.querySelectorAll(".nav-link");
  const views = document.querySelectorAll(".view");
  links.forEach((link) => {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      const target = link.getAttribute("data-view");
      links.forEach((l) => l.classList.remove("active"));
      views.forEach((v) => v.classList.remove("active"));
      link.classList.add("active");
      const view = $(target);
      if (view) view.classList.add("active");
    });
  });

  // ---------- Profile / avatar ----------
  function renderAvatar(src) {
    const img = src || window.LASU_LOGO || "assets/lasu-logo.jpeg";
    const p = $("profileAvatar"); if (p) p.src = img;
    const t = $("topAvatar"); if (t) t.src = img;
  }

  async function loadProfile() {
    const { data, error } = await sb.rpc("lasu_get_profile", { p_matric: MATRIC });
    if (error || !data || !data.length) { console.error(error); return; }
    const p = data[0];
    setText("welcomeName", p.name);
    setText("overviewName", p.name);
    setText("pfName", p.name);
    setText("pfMatric", p.matric);
    setText("pfDiscipline", p.discipline);
    setText("pfFaculty", p.faculty);
    setText("pfDept", p.department);
    setText("pfUnit", p.unit);
    setText("pfLevel", p.level + " Level");
    setText("pfEntry", p.year_of_entry);
    setText("pfEmail", p.matric + "@students.lasu.edu.ng");
    setText("statCgpa", p.cgpa != null ? Number(p.cgpa).toFixed(2) : "—");
    setText("statLevel", p.level);
    renderAvatar(p.avatar);
  }

  const avatarInput = $("avatarInput");
  if (avatarInput) {
    avatarInput.addEventListener("change", function () {
      const file = avatarInput.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) { alert("Please choose an image file."); return; }
      const reader = new FileReader();
      reader.onload = async function (ev) {
        const dataUrl = ev.target.result;
        renderAvatar(dataUrl);
        const { error } = await sb.rpc("lasu_set_avatar", { p_matric: MATRIC, p_avatar: dataUrl });
        if (error) { alert("Could not save picture."); console.error(error); }
      };
      reader.readAsDataURL(file);
    });
  }

  // ---------- Overview stats ----------
  async function refreshStats() {
    const [{ count: cCount }, { count: aCount }] = await Promise.all([
      sb.from("lasu_courses").select("*", { count: "exact", head: true }),
      sb.from("lasu_assignments").select("*", { count: "exact", head: true }).eq("status", "Pending")
    ]);
    setText("statCourses", cCount ?? 0);
    setText("statAssignments", aCount ?? 0);
  }

  // =========================================================
  // COURSES
  // =========================================================
  const courseForm = $("courseForm");
  function statusTag(status) {
    if (status === "Pending") return "warn";
    return "ok"; // Registered / Completed
  }

  async function renderCourses() {
    const { data } = await sb.from("lasu_courses").select("*").order("level").order("code");
    const body = $("coursesBody");
    body.innerHTML = "";
    const rows = data || [];
    rows.forEach((c) => {
      const tr = document.createElement("tr");
      tr.innerHTML =
        `<td>${escapeHtml(c.level || "-")}</td>` +
        `<td>${escapeHtml(c.code)}</td><td>${escapeHtml(c.title)}</td><td>${escapeHtml(c.units)}</td>` +
        `<td><span class="tag ${statusTag(c.status)}">${escapeHtml(c.status)}</span></td>` +
        `<td class="actions"><button class="btn-mini" data-edit="${c.id}">Edit</button>` +
        `<button class="btn-mini danger" data-del="${c.id}">Delete</button></td>`;
      body.appendChild(tr);
    });
    $("coursesEmpty").hidden = rows.length > 0;
    refreshStats();
  }

  if (courseForm) {
    courseForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      const cid = $("courseId").value;
      const payload = {
        level: $("courseLevel").value,
        code: $("courseCode").value.trim(),
        title: $("courseTitle").value.trim(),
        units: Number($("courseUnits").value),
        status: $("courseStatus").value
      };
      if (cid) await sb.from("lasu_courses").update(payload).eq("id", cid);
      else await sb.from("lasu_courses").insert(payload);
      resetCourseForm();
      renderCourses();
    });
    $("courseCancelBtn").addEventListener("click", resetCourseForm);
    $("coursesBody").addEventListener("click", async function (e) {
      const editId = e.target.getAttribute("data-edit");
      const delId = e.target.getAttribute("data-del");
      if (editId) {
        const { data } = await sb.from("lasu_courses").select("*").eq("id", editId).single();
        if (!data) return;
        $("courseId").value = data.id;
        $("courseLevel").value = data.level || "400";
        $("courseCode").value = data.code;
        $("courseTitle").value = data.title;
        $("courseUnits").value = data.units;
        $("courseStatus").value = data.status;
        $("courseSubmitBtn").textContent = "Save Changes";
        $("courseCancelBtn").hidden = false;
      } else if (delId && confirm("Delete this course?")) {
        await sb.from("lasu_courses").delete().eq("id", delId);
        renderCourses();
      }
    });
  }
  function resetCourseForm() {
    courseForm.reset(); $("courseId").value = "";
    $("courseSubmitBtn").textContent = "Add Course"; $("courseCancelBtn").hidden = true;
  }

  // =========================================================
  // MATERIALS
  // =========================================================
  const materialForm = $("materialForm");
  async function renderMaterials() {
    const { data } = await sb.from("lasu_materials").select("*").order("created_at");
    const list = $("materialsList");
    list.innerHTML = "";
    const rows = data || [];
    rows.forEach((m) => {
      const card = document.createElement("div");
      card.className = "item-card";
      const linkHtml = m.link
        ? `<a class="link" href="${escapeHtml(m.link)}" target="_blank" rel="noopener">Open resource</a>`
        : `<span class="muted-sm">No link</span>`;
      card.innerHTML =
        `<div class="item-head"><span class="chip">${escapeHtml(m.course)}</span></div>` +
        `<h3>${escapeHtml(m.title)}</h3><p>${linkHtml}</p>` +
        `<div class="actions"><button class="btn-mini" data-edit="${m.id}">Edit</button>` +
        `<button class="btn-mini danger" data-del="${m.id}">Delete</button></div>`;
      list.appendChild(card);
    });
    $("materialsEmpty").hidden = rows.length > 0;
  }
  if (materialForm) {
    materialForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      const mid = $("materialId").value;
      const payload = {
        title: $("materialTitle").value.trim(),
        course: $("materialCourse").value.trim(),
        link: $("materialLink").value.trim()
      };
      if (mid) await sb.from("lasu_materials").update(payload).eq("id", mid);
      else await sb.from("lasu_materials").insert(payload);
      resetMaterialForm();
      renderMaterials();
    });
    $("materialCancelBtn").addEventListener("click", resetMaterialForm);
    $("materialsList").addEventListener("click", async function (e) {
      const editId = e.target.getAttribute("data-edit");
      const delId = e.target.getAttribute("data-del");
      if (editId) {
        const { data } = await sb.from("lasu_materials").select("*").eq("id", editId).single();
        if (!data) return;
        $("materialId").value = data.id;
        $("materialTitle").value = data.title;
        $("materialCourse").value = data.course;
        $("materialLink").value = data.link || "";
        $("materialSubmitBtn").textContent = "Save Changes";
        $("materialCancelBtn").hidden = false;
      } else if (delId && confirm("Delete this material?")) {
        await sb.from("lasu_materials").delete().eq("id", delId);
        renderMaterials();
      }
    });
  }
  function resetMaterialForm() {
    materialForm.reset(); $("materialId").value = "";
    $("materialSubmitBtn").textContent = "Add Material"; $("materialCancelBtn").hidden = true;
  }

  // =========================================================
  // EXAM QUESTIONS
  // =========================================================
  const examForm = $("examForm");
  async function renderExams() {
    const { data } = await sb.from("lasu_exams").select("*").order("level").order("course");
    const list = $("examsList");
    list.innerHTML = "";
    const rows = data || [];
    rows.forEach((x) => {
      const card = document.createElement("div");
      card.className = "item-card";
      const lvl = x.level ? `<span class="chip alt">${escapeHtml(x.level)}L</span>` : "";
      card.innerHTML =
        `<div class="item-head"><span class="chip">${escapeHtml(x.course)}</span>${lvl}</div>` +
        `<h3>${escapeHtml(x.title)}</h3><p class="q-body">${escapeHtml(x.body)}</p>` +
        `<div class="actions"><button class="btn-mini" data-edit="${x.id}">Edit</button>` +
        `<button class="btn-mini danger" data-del="${x.id}">Delete</button></div>`;
      list.appendChild(card);
    });
    $("examsEmpty").hidden = rows.length > 0;
  }
  if (examForm) {
    examForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      const xid = $("examId").value;
      const payload = {
        level: $("examLevel").value,
        course: $("examCourse").value.trim(),
        title: $("examTitle").value.trim(),
        body: $("examBody").value.trim()
      };
      if (xid) await sb.from("lasu_exams").update(payload).eq("id", xid);
      else await sb.from("lasu_exams").insert(payload);
      resetExamForm();
      renderExams();
    });
    $("examCancelBtn").addEventListener("click", resetExamForm);
    $("examsList").addEventListener("click", async function (e) {
      const editId = e.target.getAttribute("data-edit");
      const delId = e.target.getAttribute("data-del");
      if (editId) {
        const { data } = await sb.from("lasu_exams").select("*").eq("id", editId).single();
        if (!data) return;
        $("examId").value = data.id;
        $("examLevel").value = data.level || "400";
        $("examCourse").value = data.course;
        $("examTitle").value = data.title;
        $("examBody").value = data.body || "";
        $("examSubmitBtn").textContent = "Save Changes";
        $("examCancelBtn").hidden = false;
      } else if (delId && confirm("Delete this exam question?")) {
        await sb.from("lasu_exams").delete().eq("id", delId);
        renderExams();
      }
    });
  }
  function resetExamForm() {
    examForm.reset(); $("examId").value = "";
    $("examSubmitBtn").textContent = "Add Question"; $("examCancelBtn").hidden = true;
  }

  // =========================================================
  // ASSIGNMENTS
  // =========================================================
  const assignmentForm = $("assignmentForm");
  async function renderAssignments() {
    const { data } = await sb.from("lasu_assignments").select("*").order("due");
    const body = $("assignmentsBody");
    body.innerHTML = "";
    const rows = data || [];
    rows.forEach((a) => {
      const tag = a.status === "Submitted" ? "ok" : "warn";
      const tr = document.createElement("tr");
      tr.innerHTML =
        `<td>${escapeHtml(a.title)}</td><td>${escapeHtml(a.course)}</td><td>${escapeHtml(a.due || "")}</td>` +
        `<td><span class="tag ${tag}">${escapeHtml(a.status)}</span></td>` +
        `<td class="actions"><button class="btn-mini" data-edit="${a.id}">Edit</button>` +
        `<button class="btn-mini danger" data-del="${a.id}">Delete</button></td>`;
      body.appendChild(tr);
    });
    $("assignmentsEmpty").hidden = rows.length > 0;
    refreshStats();
  }
  if (assignmentForm) {
    assignmentForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      const aid = $("assignmentId").value;
      const payload = {
        title: $("assignmentTitle").value.trim(),
        course: $("assignmentCourse").value.trim(),
        due: $("assignmentDue").value,
        status: $("assignmentStatus").value
      };
      if (aid) await sb.from("lasu_assignments").update(payload).eq("id", aid);
      else await sb.from("lasu_assignments").insert(payload);
      resetAssignmentForm();
      renderAssignments();
    });
    $("assignmentCancelBtn").addEventListener("click", resetAssignmentForm);
    $("assignmentsBody").addEventListener("click", async function (e) {
      const editId = e.target.getAttribute("data-edit");
      const delId = e.target.getAttribute("data-del");
      if (editId) {
        const { data } = await sb.from("lasu_assignments").select("*").eq("id", editId).single();
        if (!data) return;
        $("assignmentId").value = data.id;
        $("assignmentTitle").value = data.title;
        $("assignmentCourse").value = data.course;
        $("assignmentDue").value = data.due || "";
        $("assignmentStatus").value = data.status;
        $("assignmentSubmitBtn").textContent = "Save Changes";
        $("assignmentCancelBtn").hidden = false;
      } else if (delId && confirm("Delete this assignment?")) {
        await sb.from("lasu_assignments").delete().eq("id", delId);
        renderAssignments();
      }
    });
  }
  function resetAssignmentForm() {
    assignmentForm.reset(); $("assignmentId").value = "";
    $("assignmentSubmitBtn").textContent = "Add Assignment"; $("assignmentCancelBtn").hidden = true;
  }

  // =========================================================
  // RESULTS (read-only, from transcript)
  // =========================================================
  async function renderResults() {
    const container = $("resultsContainer");
    const [{ data: rows }, { data: sums }] = await Promise.all([
      sb.from("lasu_results").select("*").order("sort_order").order("code"),
      sb.from("lasu_result_summary").select("*").order("sort_order")
    ]);
    container.innerHTML = "";
    if (!rows || !rows.length) { $("resultsEmpty").hidden = false; return; }
    $("resultsEmpty").hidden = true;

    const summaries = {};
    (sums || []).forEach((s) => { summaries[s.sort_order] = s; });

    // group by sort_order
    const groups = {};
    rows.forEach((r) => { (groups[r.sort_order] = groups[r.sort_order] || []).push(r); });

    Object.keys(groups).sort((a, b) => a - b).forEach((key) => {
      const items = groups[key];
      const first = items[0];
      const sum = summaries[key];
      const panel = document.createElement("div");
      panel.className = "panel";
      let html =
        `<h2>${escapeHtml(first.level)} Level · ${escapeHtml(first.semester)} <span class="session-sub">(${escapeHtml(first.session)})</span></h2>` +
        `<table class="data-table"><thead><tr><th>Code</th><th>Unit</th><th>Status</th><th>GP</th><th>Grade</th><th>Credit Pt</th></tr></thead><tbody>`;
      items.forEach((r) => {
        html += `<tr><td>${escapeHtml(r.code)}</td><td>${escapeHtml(r.units)}</td>` +
          `<td>${escapeHtml(r.status)}</td><td>${escapeHtml(r.gp)}</td>` +
          `<td><span class="grade ${gradeClass(r.gp)}">${gradeFromGp(r.gp)}</span></td>` +
          `<td>${escapeHtml(r.credit_point)}</td></tr>`;
      });
      html += `</tbody></table>`;
      if (sum) {
        html += `<p class="panel-note">TNU: <strong>${sum.tnu}</strong> · TCP: <strong>${sum.tcp}</strong> · ` +
          `GPA: <strong>${Number(sum.gpa).toFixed(2)}</strong> · CGPA: <strong>${Number(sum.cgpa).toFixed(2)}</strong> · ` +
          `<span class="tag ok">${escapeHtml(sum.standing)}</span></p>`;
      }
      panel.innerHTML = html;
      container.appendChild(panel);
    });
  }

  // =========================================================
  // FEES
  // =========================================================
  async function renderFees() {
    const { data } = await sb.from("lasu_fees").select("*").order("sort_order");
    const body = $("feesBody");
    body.innerHTML = "";
    const rows = data || [];
    let billed = 0, paid = 0;
    rows.forEach((f) => {
      billed += Number(f.amount);
      if (f.status === "Paid") paid += Number(f.amount);
      const tag = f.status === "Paid" ? "ok" : "warn";
      const toggle = f.status === "Paid" ? "Mark Pending" : "Mark Paid";
      const tr = document.createElement("tr");
      tr.innerHTML =
        `<td>${escapeHtml(f.session)}</td><td>${escapeHtml(f.level || "-")}</td>` +
        `<td>${escapeHtml(f.description)}</td><td>${naira(f.amount)}</td>` +
        `<td><span class="tag ${tag}">${escapeHtml(f.status)}</span></td>` +
        `<td class="actions"><button class="btn-mini" data-toggle="${f.id}" data-status="${f.status}">${toggle}</button></td>`;
      body.appendChild(tr);
    });
    $("feesEmpty").hidden = rows.length > 0;
    $("feesTotal").textContent = naira(billed);
    $("feesPaid").textContent = naira(paid);
    $("feesOutstanding").textContent = naira(billed - paid);
  }

  const feesBody = $("feesBody");
  if (feesBody) {
    feesBody.addEventListener("click", async function (e) {
      const toggleId = e.target.getAttribute("data-toggle");
      if (!toggleId) return;
      const newStatus = e.target.getAttribute("data-status") === "Paid" ? "Pending" : "Paid";
      await sb.from("lasu_fees").update({ status: newStatus }).eq("id", toggleId);
      renderFees();
    });
  }

  // =========================================================
  // CHANGE PASSWORD
  // =========================================================
  const passwordForm = $("passwordForm");
  if (passwordForm) {
    passwordForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      const cur = $("currentPassword").value;
      const nw = $("newPassword").value;
      const cf = $("confirmPassword").value;
      const msg = $("passwordMsg");
      msg.className = "form-msg";

      if (nw.length < 4) { msg.textContent = "New password must be at least 4 characters."; msg.classList.add("error"); return; }
      if (nw !== cf) { msg.textContent = "New passwords do not match."; msg.classList.add("error"); return; }

      const { data, error } = await sb.rpc("lasu_change_password", { p_matric: MATRIC, p_old: cur, p_new: nw });
      if (error) { msg.textContent = "Server error. Try again."; msg.classList.add("error"); return; }
      if (data === true) {
        passwordForm.reset();
        msg.textContent = "Password updated successfully.";
        msg.classList.add("success");
      } else {
        msg.textContent = "Current password is incorrect.";
        msg.classList.add("error");
      }
    });
  }

  // ---------- Initial load ----------
  loadProfile();
  renderCourses();
  renderMaterials();
  renderExams();
  renderAssignments();
  renderResults();
  renderFees();
}
