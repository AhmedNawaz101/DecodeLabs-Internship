/* =========================================
   PERSONAL PRODUCTIVITY DASHBOARD - LOGIC
   Minimalistic State Management
   ========================================= */

/**
 * Task Manager State
 * Maintains the single source of truth for all tasks
 */
class TaskManager {
    constructor() {
        this.tasks = this.loadTasks();
        this.currentFilter = 'all';
    }

    /**
     * Load tasks from localStorage
     * Falls back to sample tasks if empty
     */
    loadTasks() {
        const stored = localStorage.getItem('tasks');
        if (stored) {
            return JSON.parse(stored);
        }
        // Sample tasks for demo
        return [
            { id: 1, text: 'Buy groceries', completed: false, createdAt: new Date().toISOString() },
            { id: 2, text: 'Complete project report', completed: true, createdAt: new Date().toISOString() },
            { id: 3, text: 'Call mom', completed: false, createdAt: new Date().toISOString() },
        ];
    }

    /**
     * Save tasks to localStorage
     */
    saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(this.tasks));
    }

    /**
     * Add a new task
     */
    addTask(text) {
        if (!text || text.trim().length === 0) {
            throw new Error('Task text cannot be empty');
        }

        const task = {
            id: Date.now(),
            text: text.trim(),
            completed: false,
            createdAt: new Date().toISOString(),
        };

        this.tasks.unshift(task);
        this.saveTasks();
        return task;
    }

    /**
     * Toggle task completion status
     */
    toggleTask(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            return task;
        }
        return null;
    }

    /**
     * Delete a task
     */
    deleteTask(id) {
        const index = this.tasks.findIndex(t => t.id === id);
        if (index > -1) {
            this.tasks.splice(index, 1);
            this.saveTasks();
            return true;
        }
        return false;
    }

    /**
     * Get filtered tasks based on current filter
     */
    getFilteredTasks() {
        switch (this.currentFilter) {
            case 'completed':
                return this.tasks.filter(t => t.completed);
            case 'pending':
                return this.tasks.filter(t => !t.completed);
            case 'all':
            default:
                return this.tasks;
        }
    }

    /**
     * Get stats for summary
     */
    getStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.completed).length;
        const pending = total - completed;
        const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

        return { total, completed, pending, percentage };
    }

    /**
     * Set filter and update view
     */
    setFilter(filter) {
        if (['all', 'completed', 'pending'].includes(filter)) {
            this.currentFilter = filter;
            return true;
        }
        return false;
    }
}

/**
 * UI Manager
 * Handles all DOM updates and user interactions
 */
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

    /**
     * Initialize event listeners
     */
    init() {
        this.elements.form.addEventListener('submit', (e) => this.handleAddTask(e));
        this.elements.filters.forEach(btn => {
            btn.addEventListener('click', (e) => this.handleFilterChange(e));
        });
        this.render();
    }

    /**
     * Handle task form submission
     */
    handleAddTask(e) {
        e.preventDefault();

        const text = this.elements.input.value.trim();

        if (!text) {
            this.showError('Please enter a task');
            return;
        }

        try {
            this.taskManager.addTask(text);
            this.elements.input.value = '';
            this.elements.input.focus();
            this.render();
            this.announceToScreenReader(`Task "${text}" added successfully`);
        } catch (error) {
            this.showError(error.message);
        }
    }

    /**
     * Handle filter button clicks
     */
    handleFilterChange(e) {
        const filter = e.target.getAttribute('data-filter');
        this.taskManager.setFilter(filter);

        // Update button states
        this.elements.filters.forEach(btn => {
            const isActive = btn.getAttribute('data-filter') === filter;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', isActive);
        });

        this.render();
        this.announceToScreenReader(`Showing ${filter} tasks`);
    }

    /**
     * Handle task checkbox toggle
     */
    handleToggleTask(id) {
        this.taskManager.toggleTask(id);
        this.render();
        const task = this.taskManager.tasks.find(t => t.id === id);
        if (task) {
            const status = task.completed ? 'marked as complete' : 'marked as pending';
            this.announceToScreenReader(`Task "${task.text}" ${status}`);
        }
    }

    /**
     * Handle task deletion
     */
    handleDeleteTask(id) {
        const task = this.taskManager.tasks.find(t => t.id === id);
        if (task && confirm(`Delete "${task.text}"?`)) {
            this.taskManager.deleteTask(id);
            this.render();
            this.announceToScreenReader(`Task "${task.text}" deleted`);
        }
    }

    /**
     * Render all tasks and update UI
     */
    render() {
        this.renderTasks();
        this.updateSummary();
    }

    /**
     * Render task list
     */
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

    /**
     * Create a single task element
     */
    createTaskElement(task) {
        const li = document.createElement('li');
        li.className = `task-item ${task.completed ? 'completed' : ''}`;
        li.setAttribute('role', 'listitem');
        li.setAttribute('data-task-id', task.id);

        const createdDate = new Date(task.createdAt).toLocaleDateString();

        li.innerHTML = `
            <input
                type="checkbox"
                class="task-checkbox"
                ${task.completed ? 'checked' : ''}
                aria-label="Mark ${task.text} as ${task.completed ? 'pending' : 'complete'}"
                data-task-id="${task.id}"
            >
            <div class="task-content">
                <span class="task-text">${this.escapeHtml(task.text)}</span>
                <span class="task-meta">Created: ${createdDate}</span>
            </div>
            <div class="task-actions">
                <button
                    class="btn btn-delete"
                    aria-label="Delete ${task.text}"
                    data-delete-id="${task.id}"
                >
                    Delete
                </button>
            </div>
        `;

        // Event listeners for checkbox and delete button
        li.querySelector('.task-checkbox').addEventListener('change', () => {
            this.handleToggleTask(task.id);
        });

        li.querySelector('.btn-delete').addEventListener('click', () => {
            this.handleDeleteTask(task.id);
        });

        return li;
    }

    /**
     * Update summary stats
     */
    updateSummary() {
        const stats = this.taskManager.getStats();

        this.elements.totalTasks.textContent = stats.total;
        this.elements.completedTasks.textContent = stats.completed;
        this.elements.pendingTasks.textContent = stats.pending;
        this.elements.progressBar.value = stats.percentage;
        this.elements.progressPercentage.textContent = `${stats.percentage}%`;

        // Update screen reader announcement
        const message = `You have ${stats.total} total tasks, ${stats.completed} completed, ${stats.pending} pending. Progress: ${stats.percentage}%`;
        this.elements.taskCounter.textContent = message;
    }

    /**
     * Show error message to user
     */
    showError(message) {
        alert(message); // Simple error handling; can be improved with custom toast
    }

    /**
     * Announce message to screen readers (for dynamic updates)
     */
    announceToScreenReader(message) {
        const announcement = document.createElement('div');
        announcement.className = 'sr-only';
        announcement.setAttribute('role', 'status');
        announcement.setAttribute('aria-live', 'polite');
        announcement.textContent = message;
        document.body.appendChild(announcement);

        // Remove after announcement
        setTimeout(() => announcement.remove(), 1000);
    }

    /**
     * Escape HTML to prevent XSS
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

/**
 * Initialize app on DOM ready
 */
document.addEventListener('DOMContentLoaded', () => {
    const taskManager = new TaskManager();
    const uiManager = new UIManager(taskManager);

    // Expose to global scope for debugging (optional)
    window.app = { taskManager, uiManager };
});
