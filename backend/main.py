from fastapi import FastAPI, HTTPException, Query, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database import engine, get_db
import models

# Create database tables
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Productivity Dashboard API")

# Configure CORS — list explicit frontend origins (never use "*" with credentials)
ALLOWED_ORIGINS = [
    "http://127.0.0.1:5500",   # VS Code Live Server
    "http://localhost:5500",
    "http://127.0.0.1:8000",   # FastAPI serving static files
    "http://localhost:8000",
    "null",                    # file:// protocol during local dev
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

# --- Pydantic Models ---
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
    createdAt: datetime = Field(validation_alias="created_at")
    updatedAt: datetime = Field(validation_alias="updated_at")
    
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

# --- Endpoints ---

@app.get("/tasks", response_model=List[Task])
def get_tasks(completed: Optional[bool] = Query(None, description="Filter by completion status"), db: Session = Depends(get_db)):
    query = db.query(models.Task)
    if completed is not None:
        query = query.filter(models.Task.completed == completed)
    return query.all()

@app.get("/tasks/{task_id}", response_model=Task)
def get_task(task_id: str, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@app.post("/tasks", response_model=Task, status_code=201)
def create_task(task_in: TaskCreate, db: Session = Depends(get_db)):
    new_task = models.Task(
        title=task_in.title,
        description=task_in.description,
        completed=task_in.completed,
    )
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    return new_task

@app.put("/tasks/{task_id}", response_model=Task)
def update_task(task_id: str, task_in: TaskUpdate, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    
    if task_in.title is not None:
        task.title = task_in.title
    if task_in.description is not None:
        task.description = task_in.description
    if task_in.completed is not None:
        task.completed = task_in.completed
        
    db.commit()
    db.refresh(task)
    return task

@app.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: str, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
        
    db.delete(task)
    db.commit()
    return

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

@app.get("/api.js")
def read_api():
    return FileResponse("../api.js")
