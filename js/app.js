/* ============================================================================
   EMPLOYEE MANAGEMENT SYSTEM - app.js
   Pure front-end CRUD using Local Storage (no backend / no database)
   ============================================================================ */

// ------------------------- GLOBAL STATE -------------------------
const STORAGE_KEY = "employeeManagementData";

let employees = [];          // master array of employee objects
let editingId = null;        // holds ID of employee currently being edited (null = create mode)
let pendingDeleteId = null;   // holds ID of employee awaiting delete confirmation

// ------------------------- DOM REFERENCES -------------------------
const form = document.getElementById("employeeForm");
const nameInput = document.getElementById("empName");
const emailInput = document.getElementById("empEmail");
const deptInput = document.getElementById("empDept");
const salaryInput = document.getElementById("empSalary");
const employeeIdInput = document.getElementById("employeeId");

const submitBtn = document.getElementById("submitBtn");
const resetBtn = document.getElementById("resetBtn");
const formTitle = document.getElementById("formTitle");

const tableBody = document.getElementById("employeeTableBody");
const searchInput = document.getElementById("searchInput");
const deptFilter = document.getElementById("deptFilter");
const sortSelect = document.getElementById("sortSelect");

const emptyState = document.getElementById("emptyState");
const noResultsState = document.getElementById("noResultsState");

const deleteModalEl = document.getElementById("deleteModal");
const deleteModal = new bootstrap.Modal(deleteModalEl);
const deleteEmployeeName = document.getElementById("deleteEmployeeName");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

const exportBtn = document.getElementById("exportBtn");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeIcon = document.getElementById("themeIcon");

const statTotal = document.getElementById("statTotal");
const statDepartments = document.getElementById("statDepartments");
const statPayroll = document.getElementById("statPayroll");

const DEPARTMENTS = ["Engineering", "Human Resources", "Sales", "Marketing", "Finance", "Operations"];

// ============================================================================
// INITIALIZATION
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  loadEmployees();
  populateDeptFilterOptions();
  applyStoredTheme();
  displayEmployees();

  form.addEventListener("submit", handleFormSubmit);
  resetBtn.addEventListener("click", resetForm);
  searchInput.addEventListener("input", searchEmployees);
  deptFilter.addEventListener("change", displayEmployees);
  sortSelect.addEventListener("change", displayEmployees);
  confirmDeleteBtn.addEventListener("click", confirmDelete);
  exportBtn.addEventListener("click", exportToCSV);
  themeToggleBtn.addEventListener("click", toggleTheme);
});

// ============================================================================
// LOCAL STORAGE HELPERS
// ============================================================================

/**
 * loadEmployees()
 * Retrieves employee data from Local Storage into the `employees` array.
 * If nothing exists yet, starts with an empty array.
 */
function loadEmployees() {
  const raw = localStorage.getItem(STORAGE_KEY);
  employees = raw ? JSON.parse(raw) : [];
}

/**
 * saveToLocalStorage()
 * Persists the current `employees` array to Local Storage.
 */
function saveToLocalStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(employees));
}

// ============================================================================
// FORM VALIDATION
// ============================================================================

/**
 * validateForm()
 * Validates Name, Email, Department, Salary fields.
 * Applies Bootstrap's is-invalid class + shows inline feedback.
 * Returns true if the form is valid, false otherwise.
 */
function validateForm() {
  let isValid = true;

  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const dept = deptInput.value;
  const salary = salaryInput.value.trim();

  // Name required
  if (!name) {
    markInvalid(nameInput);
    isValid = false;
  } else {
    markValid(nameInput);
  }

  // Email required + format check
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailPattern.test(email)) {
    markInvalid(emailInput);
    isValid = false;
  } else {
    markValid(emailInput);
  }

  // Department required
  if (!dept) {
    markInvalid(deptInput);
    isValid = false;
  } else {
    markValid(deptInput);
  }

  // Salary must be a positive number
  const salaryNum = parseFloat(salary);
  if (salary === "" || isNaN(salaryNum) || salaryNum <= 0) {
    markInvalid(salaryInput);
    isValid = false;
  } else {
    markValid(salaryInput);
  }

  return isValid;
}

function markInvalid(el) {
  el.classList.add("is-invalid");
}

function markValid(el) {
  el.classList.remove("is-invalid");
}

// ============================================================================
// CREATE / UPDATE (form submit handler)
// ============================================================================

/**
 * handleFormSubmit()
 * Routes to either saveEmployee() (create) or updateEmployee() (edit)
 * depending on whether we are currently in edit mode.
 */
function handleFormSubmit(e) {
  e.preventDefault();

  if (!validateForm()) {
    showToast("Please fix the highlighted fields.", "error");
    return;
  }

  if (editingId) {
    updateEmployee(editingId);
  } else {
    saveEmployee();
  }
}

/**
 * saveEmployee()
 * Creates a new employee object, assigns a unique ID,
 * pushes it into the array, saves to Local Storage, refreshes the table.
 */
function saveEmployee() {
  const newEmployee = {
    id: generateId(),
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    department: deptInput.value,
    salary: parseFloat(salaryInput.value),
  };

  employees.push(newEmployee);
  saveToLocalStorage();
  displayEmployees();
  resetForm();
  showToast("Employee added successfully.", "success");
}

/**
 * generateId()
 * Creates a unique ID for a new employee (timestamp + random suffix).
 */
function generateId() {
  return "emp_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
}

// ============================================================================
// READ / DISPLAY
// ============================================================================

/**
 * displayEmployees()
 * Renders the employee table based on current search term, department
 * filter, and sort selection. Also refreshes the stats strip.
 */
function displayEmployees() {
  let list = [...employees];

  // Apply search filter
  const term = searchInput.value.trim().toLowerCase();
  if (term) {
    list = list.filter(
      (emp) =>
        emp.name.toLowerCase().includes(term) ||
        emp.email.toLowerCase().includes(term) ||
        emp.department.toLowerCase().includes(term)
    );
  }

  // Apply department filter (bonus feature)
  const deptValue = deptFilter.value;
  if (deptValue) {
    list = list.filter((emp) => emp.department === deptValue);
  }

  // Apply sort (bonus feature)
  const sortValue = sortSelect.value;
  if (sortValue === "name-asc") list.sort((a, b) => a.name.localeCompare(b.name));
  if (sortValue === "name-desc") list.sort((a, b) => b.name.localeCompare(a.name));
  if (sortValue === "salary-asc") list.sort((a, b) => a.salary - b.salary);
  if (sortValue === "salary-desc") list.sort((a, b) => b.salary - a.salary);

  renderTable(list);
  updateStats();
}

/**
 * renderTable()
 * Builds and injects table rows for the given employee list.
 * Handles empty state vs. "no results" state.
 */
function renderTable(list) {
  tableBody.innerHTML = "";

  if (employees.length === 0) {
    emptyState.classList.remove("d-none");
    noResultsState.classList.add("d-none");
    return;
  }
  emptyState.classList.add("d-none");

  if (list.length === 0) {
    noResultsState.classList.remove("d-none");
    return;
  }
  noResultsState.classList.add("d-none");

  list.forEach((emp) => {
    const deptSlug = emp.department.replace(/\s+/g, "");
    const deptClass = "dept-" + deptSlug;
    const avatarClass = "avatar-" + deptSlug;
    const initials = getInitials(emp.name);
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>
        <div class="emp-cell">
          <div class="emp-avatar ${avatarClass}">${initials}</div>
          <div>
            <div class="emp-name">${escapeHtml(emp.name)}</div>
            <div class="emp-email">${escapeHtml(emp.email)}</div>
          </div>
        </div>
      </td>
      <td><span class="dept-badge ${deptClass}">${escapeHtml(emp.department)}</span></td>
      <td class="salary-cell">Rs. ${formatNumber(emp.salary)}</td>
      <td class="text-end">
        <button class="action-btn edit-btn" title="Edit" onclick="editEmployee('${emp.id}')">
          <i class="bi bi-pencil-square"></i>
        </button>
        <button class="action-btn delete-btn" title="Delete" onclick="deleteEmployee('${emp.id}')">
          <i class="bi bi-trash3"></i>
        </button>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

/**
 * getInitials(name)
 * Extracts up to two initials from an employee's full name for the
 * avatar circle (e.g. "Momina Irfan" -> "MI").
 */
function getInitials(name) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0] ? parts[0][0] : "";
  const second = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + second).toUpperCase();
}

/**
 * escapeHtml()
 * Basic sanitation to prevent injected HTML from user-entered fields.
 */
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatNumber(num) {
  return Number(num).toLocaleString("en-PK", { maximumFractionDigits: 0 });
}

/**
 * populateDeptFilterOptions()
 * Fills the department filter dropdown with the fixed department list.
 */
function populateDeptFilterOptions() {
  DEPARTMENTS.forEach((dept) => {
    const opt = document.createElement("option");
    opt.value = dept;
    opt.textContent = dept;
    deptFilter.appendChild(opt);
  });
}

/**
 * updateStats()
 * Refreshes the stat strip: total employees, distinct departments,
 * total payroll, and average salary.
 */
function updateStats() {
  const total = employees.length;
  const distinctDepts = new Set(employees.map((e) => e.department)).size;
  const totalPayroll = employees.reduce((sum, e) => sum + e.salary, 0);

  statTotal.textContent = total;
  statDepartments.textContent = distinctDepts;
  statPayroll.textContent = "Rs. " + formatNumber(totalPayroll);
}

// ============================================================================
// UPDATE
// ============================================================================

/**
 * editEmployee(id)
 * Populates the form with the selected employee's data and switches
 * the form into "edit mode".
 */
function editEmployee(id) {
  const emp = employees.find((e) => e.id === id);
  if (!emp) return;

  editingId = id;
  employeeIdInput.value = emp.id;
  nameInput.value = emp.name;
  emailInput.value = emp.email;
  deptInput.value = emp.department;
  salaryInput.value = emp.salary;

  formTitle.innerHTML = '<i class="bi bi-pencil-square"></i> Edit Employee';
  submitBtn.innerHTML = '<i class="bi bi-check2-circle"></i> Update Employee';

  // Scroll form into view on smaller screens
  document.querySelector(".panel-card").scrollIntoView({ behavior: "smooth", block: "start" });
}

/**
 * updateEmployee(id)
 * Saves changes made to an existing employee back into the array
 * and Local Storage, then refreshes the table.
 */
function updateEmployee(id) {
  const index = employees.findIndex((e) => e.id === id);
  if (index === -1) return;

  employees[index] = {
    id,
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    department: deptInput.value,
    salary: parseFloat(salaryInput.value),
  };

  saveToLocalStorage();
  displayEmployees();
  resetForm();
  showToast("Employee updated successfully.", "success");
}

// ============================================================================
// DELETE
// ============================================================================

/**
 * deleteEmployee(id)
 * Opens the confirmation modal before deleting an employee.
 */
function deleteEmployee(id) {
  const emp = employees.find((e) => e.id === id);
  if (!emp) return;

  pendingDeleteId = id;
  deleteEmployeeName.textContent = emp.name;
  deleteModal.show();
}

/**
 * confirmDelete()
 * Called when the user confirms deletion in the modal.
 * Removes the employee from the array, updates Local Storage, refreshes table.
 */
function confirmDelete() {
  if (!pendingDeleteId) return;

  employees = employees.filter((e) => e.id !== pendingDeleteId);
  saveToLocalStorage();
  displayEmployees();

  // If the deleted employee was mid-edit, reset the form
  if (editingId === pendingDeleteId) {
    resetForm();
  }

  pendingDeleteId = null;
  deleteModal.hide();
  showToast("Employee deleted.", "success");
}

// ============================================================================
// SEARCH
// ============================================================================

/**
 * searchEmployees()
 * Triggered on every keystroke in the search box; re-renders the
 * filtered table in real time.
 */
function searchEmployees() {
  displayEmployees();
}

// ============================================================================
// RESET FORM
// ============================================================================

/**
 * resetForm()
 * Clears all form fields, exits edit mode, and resets validation state.
 */
function resetForm() {
  form.reset();
  employeeIdInput.value = "";
  editingId = null;

  [nameInput, emailInput, deptInput, salaryInput].forEach(markValid);

  formTitle.innerHTML = '<i class="bi bi-person-plus-fill"></i> Add Employee';
  submitBtn.innerHTML = '<i class="bi bi-check2-circle"></i> Save Employee';
}

// ============================================================================
// BONUS: EXPORT TO CSV
// ============================================================================
function exportToCSV() {
  if (employees.length === 0) {
    showToast("No employees to export.", "error");
    return;
  }

  const header = ["Name", "Email", "Department", "Salary"];
  const rows = employees.map((e) => [e.name, e.email, e.department, e.salary]);

  let csvContent = header.join(",") + "\n";
  rows.forEach((row) => {
    csvContent += row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(",") + "\n";
  });

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "employees.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast("Employee data exported.", "success");
}

// ============================================================================
// BONUS: DARK MODE
// ============================================================================
function applyStoredTheme() {
  const stored = localStorage.getItem("emTheme") || "light";
  setTheme(stored);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  setTheme(next);
  localStorage.setItem("emTheme", next);
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  if (theme === "dark") {
    themeIcon.className = "bi bi-sun-fill";
  } else {
    themeIcon.className = "bi bi-moon-stars-fill";
  }
}

// ============================================================================
// BONUS: TOAST NOTIFICATIONS
// ============================================================================
function showToast(message, type = "success") {
  const toastEl = document.getElementById("appToast");
  const toastMessage = document.getElementById("toastMessage");

  toastMessage.textContent = message;
  toastEl.classList.remove("text-bg-success", "text-bg-danger");
  toastEl.classList.add(type === "error" ? "text-bg-danger" : "text-bg-success");

  const toast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 2500 });
  toast.show();
}