const express = require("express");
const fs = require("fs");
const cors = require("cors");

const app = express();
const PORT = 5000;
const DB_FILE = "db.json";

app.use(cors());
app.use(express.json());

// --- CORE FIX: HELPER FUNCTIONS ---

// Load todos: Reads the file and RETURNS ONLY the 'todos' ARRAY.
function loadTodos() {
  try {
    const data = fs.readFileSync(DB_FILE, "utf-8");
    const db = JSON.parse(data);
    return db.todos || []; // Returns the array, or an empty array if missing
  } catch (error) {
    console.error("Error loading todos:", error.message);
    return [];
  }
}

// Save todos: Accepts the 'todos' ARRAY and WRAPS it in the { "todos": [] } structure before saving.
function saveTodos(todosArray) {
  const dbObject = { todos: todosArray };
  fs.writeFileSync(DB_FILE, JSON.stringify(dbObject, null, 2));
}

// --- API ROUTES ---

// Get all todos (READ)
app.get("/todos", (req, res) => {
  res.json(loadTodos()); // Returns the array of todos
});

// Create todo (CREATE)
app.post("/todos", (req, res) => {
  const todosArray = loadTodos(); // Load the array
  // Assign a unique ID and default 'completed' status
  const newTodo = { id: Date.now(), completed: false, ...req.body };
  todosArray.push(newTodo);
  saveTodos(todosArray); // Save the updated array
  res.status(201).json(newTodo);
});

// Update todo (UPDATE)
app.put("/todos/:id", (req, res) => {
  const todosArray = loadTodos();
  const id = Number(req.params.id);

  const index = todosArray.findIndex((t) => t.id === id);
  if (index === -1) return res.status(404).json({ error: "Not found" });

  // Keep the original 'id' and merge the new body data
  const updatedTodo = { ...todosArray[index], ...req.body, id: id };
  todosArray[index] = updatedTodo;

  saveTodos(todosArray);
  res.json(updatedTodo);
});

// Delete todo (DELETE)
app.delete("/todos/:id", (req, res) => {
  const id = Number(req.params.id);
  let todosArray = loadTodos();
  const initialLength = todosArray.length;
  todosArray = todosArray.filter((t) => t.id !== id);

  if (todosArray.length === initialLength)
    return res.status(404).json({ error: "Not found" });

  saveTodos(todosArray);
  res.status(204).end(); // 204 No Content is correct for a successful deletion
});

// --- START SERVER ---

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});