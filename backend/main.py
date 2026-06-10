from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone
from fastapi.responses import FileResponse
import json
import os
import uuid

app = FastAPI(title="Productivity Dashboard API")

# Configure CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, replace with your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_FILE = "tasks.json"

# --- Models ---
class TaskCreate(BaseModel):
    title: str = Field(..., max_length=255, description="The title of the task")
    description: Optional[str] = Field(None, description="Detailed description")
    completed: bool = Field(False, description="Whether the task is completed")

class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = None
    completed: Optional[bool] = None

class Task(TaskCreate):
    id: str
    createdAt: str
    updatedAt: str

# --- Data Persistence ---
def load_tasks() -> List[dict]:
    if not os.path.exists(DATA_FILE):
        return []
    try:
        with open(DATA_FILE, "r") as f:
            return json.load(f)
    except json.JSONDecodeError:
        return []

def save_tasks(tasks: List[dict]):
    with open(DATA_FILE, "w") as f:
        json.dump(tasks, f, indent=2)

# --- Endpoints ---

@app.get("/tasks", response_model=List[Task])
def get_tasks(completed: Optional[bool] = Query(None, description="Filter by completion status")):
    tasks = load_tasks()
    if completed is not None:
        tasks = [t for t in tasks if t.get("completed") == completed]
    return tasks

@app.get("/tasks/{task_id}", response_model=Task)
def get_task(task_id: str):
    tasks = load_tasks()
    for t in tasks:
        if t["id"] == task_id:
            return t
    raise HTTPException(status_code=404, detail="Task not found")

@app.post("/tasks", response_model=Task, status_code=201)
def create_task(task_in: TaskCreate):
    tasks = load_tasks()
    now = datetime.now(timezone.utc).isoformat()
    new_task = {
        "id": str(uuid.uuid4()),
        "title": task_in.title,
        "description": task_in.description,
        "completed": task_in.completed,
        "createdAt": now,
        "updatedAt": now
    }
    tasks.append(new_task)
    save_tasks(tasks)
    return new_task

@app.put("/tasks/{task_id}", response_model=Task)
def update_task(task_id: str, task_in: TaskUpdate):
    tasks = load_tasks()
    for idx, t in enumerate(tasks):
        if t["id"] == task_id:
            if task_in.title is not None:
                t["title"] = task_in.title
            if task_in.description is not None:
                t["description"] = task_in.description
            if task_in.completed is not None:
                t["completed"] = task_in.completed
            t["updatedAt"] = datetime.now(timezone.utc).isoformat()
            
            tasks[idx] = t
            save_tasks(tasks)
            return t
            
    raise HTTPException(status_code=404, detail="Task not found")

@app.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: str):
    tasks = load_tasks()
    for idx, t in enumerate(tasks):
        if t["id"] == task_id:
            tasks.pop(idx)
            save_tasks(tasks)
            return
            
    raise HTTPException(status_code=404, detail="Task not found")

# --- Static File Routes ---

@app.get("/")
def read_index():
    return FileResponse("../index.html")

@app.get("/styles.css")
def read_styles():
    return FileResponse("../styles.css")

@app.get("/script.js")
def read_script():
    return FileResponse("../script.js")
