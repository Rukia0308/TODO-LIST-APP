const express = require("express");
const fs = require("fs");
const cors = require("cors");

const app = express();
const PORT = 5000;
const DB_FILE = "db.json";

app.use(cors());
app.use(express.json());

// Load todos
function loadTodos() {
  const data = fs.readFileSync(DB_FILE, "utf-8");
  return JSON.parse(data);
}

// Save todos
function saveTodos(todos) {
  fs.writeFileSync(DB_FILE, JSON.stringify(todos, null, 2));
}

// Get all todos
app.get("/todos", (req, res) => {
  res.json(loadTodos());
});

// Create todo
app.post("/todos", (req, res) => {
  const todos = loadTodos();
  const newTodo = { id: Date.now(), ...req.body };
  todos.push(newTodo);
  saveTodos(todos);
  res.json(newTodo);
});

// Update todo
app.put("/todos/:id", (req, res) => {
  const todos = loadTodos();
  const id = Number(req.params.id);

  const index = todos.findIndex((t) => t.id === id);
  if (index === -1) return res.status(404).json({ error: "Not found" });

  todos[index] = { ...todos[index], ...req.body };
  saveTodos(todos);
  res.json(todos[index]);
});

// Delete todo
app.delete("/todos/:id", (req, res) => {
  let todos = loadTodos();
  const id = Number(req.params.id);

  todos = todos.filter((t) => t.id !== id);
  saveTodos(todos);
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
