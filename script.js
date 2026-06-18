/* =========================================
   PERSONAL PRODUCTIVITY DASHBOARD - LOGIC
   Async API Integration (Full Stack)
   ========================================= */

const API_BASE_URL = 'http://127.0.0.1:8000';

const TaskAPI = {
    getTasks: async () => {
        const response = await fetch(`${API_BASE_URL}/tasks`);
        if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
        return await response.json();
    },
    createTask: async (title) => {
        const response = await fetch(`${API_BASE_URL}/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: title, completed: false })
        });
        if (!response.ok) {
            const err = await response.json();
            throw new Error(`API Error: ${err.message || response.statusText}`);
        }
        return await response.json();
    },
    updateTask: async (id, completed) => {
        const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ completed: completed })
        });
        if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
        return await response.json();
    },
    deleteTask: async (id) => {
        const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
            method: 'DELETE'
        });
        if (!response.ok) throw new Error(`HTTP error! Status: ${response.status}`);
        return true;
    }
};

class TaskManager {
    constructor() {
        this.tasks = [];
        this.currentFilter = 'all';
    }

    async init() {
        try {
            this.tasks = await TaskAPI.getTasks();
            // Sort by newest first just in case
            this.tasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        } catch (error) {
            console.error("Failed to fetch initial tasks:", error);
            this.tasks = [];
        }
    }

    async addTask(text) {
        if (!text || text.trim().length === 0) throw new Error('Task text cannot be empty');
        const task = await TaskAPI.createTask(text.trim());
        this.tasks.unshift(task);
        return task;
    }

    async toggleTask(id) {
        const taskIndex = this.tasks.findIndex(t => t.id === id || String(t.id) === String(id));
        if (taskIndex > -1) {
            const task = this.tasks[taskIndex];
            const updatedTask = await TaskAPI.updateTask(task.id, !task.completed);
            this.tasks[taskIndex] = updatedTask;
            return updatedTask;
        }
        return null;
    }

    async deleteTask(id) {
        const index = this.tasks.findIndex(t => t.id === id || String(t.id) === String(id));
        if (index > -1) {
            const task = this.tasks[index];
            await TaskAPI.deleteTask(task.id);
            this.tasks.splice(index, 1);
            return true;
        }
        return false;
    }

    getFilteredTasks() {
        switch (this.currentFilter) {
            case 'completed': return this.tasks.filter(t => t.completed);
            case 'pending': return this.tasks.filter(t => !t.completed);
            case 'all': default: return this.tasks;
        }
    }

    getStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.completed).length;
        const pending = total - completed;
        const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
        return { total, completed, pending, percentage };
    }

    setFilter(filter) {
        if (['all', 'completed', 'pending'].includes(filter)) {
            this.currentFilter = filter;
            return true;
        }
        return false;
    }
}

class UIManager {
    constructor(taskManager) {
        this.taskManager = taskManager;
        this.elements = {
            form: document.getElementById('taskForm'),
            input: document.getElementById('taskInput'),
            container: document.getElementById('taskContainer'),
            emptyState: document.getElementById('emptyState'),
            filters: document.querySelectorAll('[data-filter]'),
            totalTasks: document.getElementById('totalTasks'),
            completedTasks: document.getElementById('completedTasks'),
            pendingTasks: document.getElementById('pendingTasks'),
            progressBar: document.getElementById('progressBar'),
            progressPercentage: document.getElementById('progressPercentage'),
            taskCounter: document.getElementById('taskCounter'),
        };
        this.init();
    }

    async init() {
        this.elements.form.addEventListener('submit', (e) => this.handleAddTask(e));
        this.elements.filters.forEach(btn => {
            btn.addEventListener('click', (e) => this.handleFilterChange(e));
        });
        
        // Initial load from server
        this.elements.container.innerHTML = '<p style="padding: 1rem; text-align: center; color: var(--text-secondary);">Loading tasks from server...</p>';
        await this.taskManager.init();
        this.render();
    }

    async handleAddTask(e) {
        e.preventDefault();
        const text = this.elements.input.value.trim();
        if (!text) {
            this.showError('Please enter a task');
            return;
        }
        
        const btn = this.elements.form.querySelector('button');
        const originalBtnText = btn.textContent;
        btn.textContent = "Adding...";
        btn.disabled = true;

        try {
            await this.taskManager.addTask(text);
            this.elements.input.value = '';
            this.elements.input.focus();
            this.render();
            this.announceToScreenReader(`Task "${text}" added successfully`);
        } catch (error) {
            this.showError(error.message);
        } finally {
            btn.textContent = originalBtnText;
            btn.disabled = false;
        }
    }

    handleFilterChange(e) {
        const filter = e.target.getAttribute('data-filter');
        this.taskManager.setFilter(filter);
        this.elements.filters.forEach(btn => {
            const isActive = btn.getAttribute('data-filter') === filter;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', isActive);
        });
        this.render();
        this.announceToScreenReader(`Showing ${filter} tasks`);
    }

    async handleToggleTask(id, checkboxEl) {
        checkboxEl.disabled = true;
        try {
            const updatedTask = await this.taskManager.toggleTask(id);
            this.render();
            if (updatedTask) {
                const status = updatedTask.completed ? 'marked as complete' : 'marked as pending';
                this.announceToScreenReader(`Task "${updatedTask.title}" ${status}`);
            }
        } catch(e) {
            this.showError("Failed to update task: " + e.message);
            checkboxEl.checked = !checkboxEl.checked; // Revert visually
            checkboxEl.disabled = false;
        }
    }

    async handleDeleteTask(id, deleteBtnEl) {
        const task = this.taskManager.tasks.find(t => String(t.id) === String(id));
        if (task && confirm(`Delete "${task.title || task.text}"?`)) {
            deleteBtnEl.disabled = true;
            deleteBtnEl.textContent = "Deleting...";
            try {
                await this.taskManager.deleteTask(id);
                this.render();
                this.announceToScreenReader(`Task deleted`);
            } catch(e) {
                this.showError("Failed to delete task: " + e.message);
                deleteBtnEl.disabled = false;
                deleteBtnEl.textContent = "Delete";
            }
        }
    }

    render() {
        this.renderTasks();
        this.updateSummary();
    }

    renderTasks() {
        const filteredTasks = this.taskManager.getFilteredTasks();
        this.elements.container.innerHTML = '';
        if (filteredTasks.length === 0) {
            this.elements.emptyState.style.display = 'block';
            return;
        }
        this.elements.emptyState.style.display = 'none';
        filteredTasks.forEach(task => {
            const taskElement = this.createTaskElement(task);
            this.elements.container.appendChild(taskElement);
        });
    }

    createTaskElement(task) {
        const li = document.createElement('li');
        li.className = `task-item ${task.completed ? 'completed' : ''}`;
        li.setAttribute('role', 'listitem');
        li.setAttribute('data-task-id', task.id);
        
        // Support API schema (title) or old schema fallback (text)
        const titleText = task.title || task.text || "Untitled Task";
        const createdDate = new Date(task.createdAt).toLocaleDateString();

        li.innerHTML = `
            <input
                type="checkbox"
                class="task-checkbox"
                ${task.completed ? 'checked' : ''}
                aria-label="Mark ${this.escapeHtml(titleText)} as ${task.completed ? 'pending' : 'complete'}"
                data-task-id="${task.id}"
            >
            <div class="task-content">
                <span class="task-text">${this.escapeHtml(titleText)}</span>
                <span class="task-meta">Created: ${createdDate}</span>
            </div>
            <div class="task-actions">
                <button
                    class="btn btn-delete"
                    aria-label="Delete ${this.escapeHtml(titleText)}"
                    data-delete-id="${task.id}"
                >
                    Delete
                </button>
            </div>
        `;

        li.querySelector('.task-checkbox').addEventListener('change', (e) => {
            this.handleToggleTask(task.id, e.target);
        });
        li.querySelector('.btn-delete').addEventListener('click', (e) => {
            this.handleDeleteTask(task.id, e.target);
        });
        return li;
    }

    updateSummary() {
        const stats = this.taskManager.getStats();
        this.elements.totalTasks.textContent = stats.total;
        this.elements.completedTasks.textContent = stats.completed;
        this.elements.pendingTasks.textContent = stats.pending;
        this.elements.progressBar.value = stats.percentage;
        this.elements.progressPercentage.textContent = `${stats.percentage}%`;
        const message = `You have ${stats.total} total tasks, ${stats.completed} completed, ${stats.pending} pending. Progress: ${stats.percentage}%`;
        this.elements.taskCounter.textContent = message;
    }

    showError(message) {
        alert(message);
    }

    announceToScreenReader(message) {
        const announcement = document.createElement('div');
        announcement.className = 'sr-only';
        announcement.setAttribute('role', 'status');
        announcement.setAttribute('aria-live', 'polite');
        announcement.textContent = message;
        document.body.appendChild(announcement);
        setTimeout(() => announcement.remove(), 1000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const taskManager = new TaskManager();
    const uiManager = new UIManager(taskManager);
    window.app = { taskManager, uiManager };
});
