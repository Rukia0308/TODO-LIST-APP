
"use strict";
const API_BASE_URL = "http://localhost:5000";

const todoForm = document.getElementById("todo-form");
const formTitle = document.getElementById("form-title");
const titleInput = document.getElementById("title");
const descriptionInput = document.getElementById("description");
const dueDateInput = document.getElementById("due-date");
const dueTimeInput = document.getElementById("due-time");
const submitBtn = document.getElementById("submit-btn");
const cancelBtn = document.getElementById("cancel-btn");
const formFeedback = document.getElementById("form-feedback");

const todoList = document.getElementById("todo-list");
const loadingIndicator = document.getElementById("loading-indicator");
const emptyMessage = document.getElementById("empty-msg");

const deleteModal = document.getElementById("delete-modal");
const confirmDeleteBtn = document.getElementById("confirm-delete-btn");
const cancelDeleteBtn = document.getElementById("cancel-delete-btn");

const notificationToast = document.getElementById("notification-toast");

let todos = [];
let editingTodoId = null;
let dueDateCheckInterval = null;
let todoIdToDelete = null;

// Utility Functions

function isISODateString(str) {
  // Basic ISO 8601 date-time format check
  return typeof str === "string" && /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/.test(str);
}

function parseDueDateTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  // Combine date and time (local) and convert to ISO string
  // Construct a Date object using local time, then convert to ISO string
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);
  if (
    !year || !month || !day ||
    hour === undefined || minute === undefined ||
    Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day) ||
    Number.isNaN(hour) || Number.isNaN(minute)
  ) return null;
  const localDate = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (isNaN(localDate.getTime())) return null;
  return localDate.toISOString();
}

function formatLocalDateTime(isoString) {
  if (!isoString) return "";
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return "";
    // Format: YYYY-MM-DD HH:mm (24h)
    const options = {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    };
    return date.toLocaleString(undefined, options);
  } catch {
    return "";
  }
}

function isOverdue(todo) {
  if (todo.completed) return false;
  try {
    const now = new Date();
    const due = new Date(todo.dueDate);
    if (isNaN(due.getTime())) return false;
    return due < now;
  } catch {
    return false;
  }
}

function showLoading(isLoading) {
  loadingIndicator.classList.toggle("hidden", !isLoading);
}

function showEmptyMessage(show) {
  emptyMessage.classList.toggle("hidden", !show);
}

function resetForm() {
  todoForm.reset();
  formFeedback.textContent = "";
  clearValidationErrors();
  editingTodoId = null;
  formTitle.textContent = "Add New To-Do";
  submitBtn.textContent = "Add To-Do";
  submitBtn.disabled = false;
  cancelBtn.classList.add("hidden");
}

function clearValidationErrors() {
  titleInput.setAttribute("aria-invalid", "false");
  dueDateInput.setAttribute("aria-invalid", "false");
  dueTimeInput.setAttribute("aria-invalid", "false");
  document.getElementById("title-error").textContent = "";
  document.getElementById("due-date-error").textContent = "";
  document.getElementById("due-time-error").textContent = "";
}

function validateForm() {
  let valid = true;
  clearValidationErrors();

  const title = titleInput.value.trim();
  if (!title) {
    valid = false;
    titleInput.setAttribute("aria-invalid", "true");
    document.getElementById("title-error").textContent = "Title is required.";
  } else if (title.length > 100) {
    valid = false;
    titleInput.setAttribute("aria-invalid", "true");
    document.getElementById("title-error").textContent = "Title must be at most 100 characters.";
  }

  const dueDateVal = dueDateInput.value;
  if (!dueDateVal) {
    valid = false;
    dueDateInput.setAttribute("aria-invalid", "true");
    document.getElementById("due-date-error").textContent = "Due date is required.";
  }

  const dueTimeVal = dueTimeInput.value;
  if (!dueTimeVal) {
    valid = false;
    dueTimeInput.setAttribute("aria-invalid", "true");
    document.getElementById("due-time-error").textContent = "Due time is required.";
  }

  const dueDateTime = parseDueDateTime(dueDateVal, dueTimeVal);
  if (!dueDateTime) {
    valid = false;
    dueDateInput.setAttribute("aria-invalid", "true");
    dueTimeInput.setAttribute("aria-invalid", "true");
    document.getElementById("due-date-error").textContent = "Invalid due date or time.";
    document.getElementById("due-time-error").textContent = "Invalid due date or time.";
  }

  return valid;
}

function showFormFeedback(message, isError = false) {
  formFeedback.textContent = message;
  formFeedback.style.color = isError ? "#d6336c" : "#198754";
}

// API Calls

async function fetchTodos() {
  showLoading(true);
  try {
    const response = await fetch(`${API_BASE_URL}/todos`);
    if (!response.ok) throw new Error(`Failed to fetch to-dos: ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Invalid data returned from API");
    todos = data;
    renderTodos();
  } catch (error) {
    showFormFeedback(`Error loading to-dos: ${error.message}`, true);
  } finally {
    showLoading(false);
  }
}

async function createTodo(todo) {
  submitBtn.disabled = true;
  showFormFeedback("Saving...");
  try {
    const response = await fetch(`${API_BASE_URL}/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(todo)
    });
    if (!response.ok) throw new Error(`Failed to save to-do: ${response.status}`);
    const newTodo = await response.json();
    todos.push(newTodo);
    renderTodos();
    resetForm();
    showFormFeedback("To-do added successfully.");
  } catch (error) {
    showFormFeedback(`Error adding to-do: ${error.message}`, true);
  } finally {
    submitBtn.disabled = false;
  }
}

async function updateTodo(id, updatedTodo) {
  submitBtn.disabled = true;
  showFormFeedback("Updating...");
  try {
    const response = await fetch(`${API_BASE_URL}/todos/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedTodo)
    });
    if (!response.ok) throw new Error(`Failed to update to-do: ${response.status}`);
    const updated = await response.json();
    const index = todos.findIndex((t) => t.id === id);
    if (index !== -1) {
      todos[index] = updated;
      renderTodos();
      resetForm();
      showFormFeedback("To-do updated successfully.");
    }
  } catch (error) {
    showFormFeedback(`Error updating to-do: ${error.message}`, true);
  } finally {
    submitBtn.disabled = false;
  }
}

async function deleteTodo(id) {
  try {
    const response = await fetch(`${API_BASE_URL}/todos/${id}`, {
      method: "DELETE"
    });
    if (!response.ok) throw new Error(`Failed to delete to-do: ${response.status}`);
    todos = todos.filter((t) => t.id !== id);
    renderTodos();
    showFormFeedback("To-do deleted successfully.");
  } catch (error) {
    showFormFeedback(`Error deleting to-do: ${error.message}`, true);
  }
}

// DOM Rendering

function renderTodos() {
  todoList.innerHTML = "";
  if (todos.length === 0) {
    showEmptyMessage(true);
    return;
  }
  showEmptyMessage(false);
  const now = new Date();

  todos.forEach((todo) => {
    const li = document.createElement("li");
    li.classList.add("todo-item");
    if (todo.completed) {
      li.classList.add("completed");
    } else if (isOverdue(todo)) {
      li.classList.add("overdue");
    }
    li.setAttribute("data-id", todo.id);
    li.setAttribute("tabindex", "0");

    // Header with title and completion toggle
    const headerDiv = document.createElement("div");
    headerDiv.className = "todo-header";

    const titleH3 = document.createElement("h3");
    titleH3.className = "todo-title";
    titleH3.textContent = todo.title;
    headerDiv.appendChild(titleH3);

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "toggle-btn";
    toggleBtn.setAttribute("aria-pressed", todo.completed);
    toggleBtn.title = todo.completed ? "Mark as Incomplete" : "Mark as Complete";
    toggleBtn.textContent = todo.completed ? "Undo" : "Complete";
    toggleBtn.addEventListener("click", () => toggleCompletion(todo.id));
    headerDiv.appendChild(toggleBtn);

    li.appendChild(headerDiv);

    // Description if present
    if (todo.description && todo.description.trim() !== "") {
      const descP = document.createElement("p");
      descP.className = "todo-description";
      descP.textContent = todo.description;
      li.appendChild(descP);
    }

    // Due date/time
    const dueP = document.createElement("p");
    dueP.className = "todo-due";
    dueP.textContent = `Due: ${formatLocalDateTime(todo.dueDate)}`;
    li.appendChild(dueP);

    // Actions: Edit and Delete
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "todo-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "edit-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => startEditTodo(todo.id));
    actionsDiv.appendChild(editBtn);

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => confirmDeleteTodo(todo.id));
    actionsDiv.appendChild(deleteBtn);

    li.appendChild(actionsDiv);

    todoList.appendChild(li);
  });
}

// Event Handlers

todoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validateForm()) {
    return;
  }

  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();
  const dueDateVal = dueDateInput.value;
  const dueTimeVal = dueTimeInput.value;
  const dueDateISO = parseDueDateTime(dueDateVal, dueTimeVal);
  if (!dueDateISO) {
    showFormFeedback("Invalid due date or time.", true);
    return;
  }

  const todoPayload = {
    title,
    description,
    dueDate: dueDateISO,
    completed: false
  };

  if (editingTodoId === null) {
    await createTodo(todoPayload);
  } else {
    // preserve completed status
    const existingTodo = todos.find((t) => t.id === editingTodoId);
    if (!existingTodo) {
      showFormFeedback("To-do to update was not found.", true);
      resetForm();
      return;
    }
    todoPayload.completed = existingTodo.completed;
    await updateTodo(editingTodoId, todoPayload);
  }
});

cancelBtn.addEventListener("click", (event) => {
  event.preventDefault();
  resetForm();
  cancelBtn.classList.add("hidden");
});

function startEditTodo(id) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  editingTodoId = id;
  formTitle.textContent = "Edit To-Do";
  submitBtn.textContent = "Update To-Do";
  cancelBtn.classList.remove("hidden");

  titleInput.value = todo.title;
  descriptionInput.value = todo.description || "";

  // Convert ISO string to local date & time values
  const dueDateObj = new Date(todo.dueDate);
  if (!isNaN(dueDateObj.getTime())) {
    // Format YYYY-MM-DD
    const year = dueDateObj.getFullYear();
    const month = (dueDateObj.getMonth() + 1).toString().padStart(2, "0");
    const day = dueDateObj.getDate().toString().padStart(2, "0");
    dueDateInput.value = `${year}-${month}-${day}`;

    // Format HH:mm (24h)
    const hour = dueDateObj.getHours().toString().padStart(2, "0");
    const minute = dueDateObj.getMinutes().toString().padStart(2, "0");
    dueTimeInput.value = `${hour}:${minute}`;
  } else {
    dueDateInput.value = "";
    dueTimeInput.value = "";
  }
  formFeedback.textContent = "";
  clearValidationErrors();
}

function confirmDeleteTodo(id) {
  todoIdToDelete = id;
  deleteModal.classList.remove("hidden");
  confirmDeleteBtn.focus();
}

confirmDeleteBtn.addEventListener("click", async () => {
  if (todoIdToDelete === null) return;
  await deleteTodo(todoIdToDelete);
  todoIdToDelete = null;
  deleteModal.classList.add("hidden");
});

cancelDeleteBtn.addEventListener("click", () => {
  todoIdToDelete = null;
  deleteModal.classList.add("hidden");
});

async function toggleCompletion(id) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;
  const updatedTodo = { ...todo, completed: !todo.completed };
  submitBtn.disabled = true;
  showFormFeedback("Updating...");
  try {
    const response = await fetch(`${API_BASE_URL}/todos/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedTodo)
    });
    if (!response.ok) throw new Error(`Failed to update to-do: ${response.status}`);
    const updated = await response.json();
    const index = todos.findIndex((t) => t.id === id);
    if (index !== -1) {
      todos[index] = updated;
      renderTodos();
      showFormFeedback("To-do status updated.");
    }
  } catch (error) {
    showFormFeedback(`Error updating to-do: ${error.message}`, true);
  } finally {
    submitBtn.disabled = false;
  }
}

// Due date notifications

function startDueDateCheck() {
  if (dueDateCheckInterval !== null) return;

  dueDateCheckInterval = setInterval(() => {
    const now = new Date();
    todos.forEach((todo) => {
      if (
        !todo.completed &&
        todo.dueDate &&
        !todo._notified &&
        new Date(todo.dueDate) <= now
      ) {
        showNotification(`Task due: "${todo.title}"`);
        todo._notified = true; // Mark as notified in local state to prevent repeated alerts
      }
    });
  }, 30000); // Check every 30 seconds
}

function showNotification(message) {
  notificationToast.textContent = message;
  notificationToast.classList.remove("hidden");
  setTimeout(() => {
    notificationToast.classList.add("hidden");
    notificationToast.textContent = "";
  }, 5000);
}

// Initialization

function hideCancelButtonInitially() {
  cancelBtn.classList.add("hidden");
}

async function init() {
  hideCancelButtonInitially();
  await fetchTodos();
  startDueDateCheck();
}

window.addEventListener("load", init);
