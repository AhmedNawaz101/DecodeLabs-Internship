/* =========================================
   PERSONAL PRODUCTIVITY DASHBOARD - LOGIC
   Async API Integration (Full Stack)
   ========================================= */

class TaskManager {
    constructor() {
        this.tasks = [];
        this.currentFilter = 'all';
    }

    async init() {
        this.tasks = await TaskAPI.getTasks();
        this.tasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    async addTask(text) {
        if (!text || text.trim().length === 0) throw new Error('Task text cannot be empty');
        const task = await TaskAPI.createTask(text.trim());
        this.tasks.unshift(task);
        return task;
    }

    /**
     * Sync toggle to server after optimistic local update.
     * @param {string|number} id
     * @param {boolean} newCompleted - Desired state (already applied locally)
     * @param {boolean} previousCompleted - State to restore on failure
     */
    async toggleTaskOptimistic(id, newCompleted, previousCompleted) {
        const taskIndex = this.tasks.findIndex(t => t.id === id || String(t.id) === String(id));
        if (taskIndex === -1) return null;

        const task = this.tasks[taskIndex];

        try {
            const updatedTask = await TaskAPI.updateTask(task.id, newCompleted);
            this.tasks[taskIndex] = updatedTask;
            return updatedTask;
        } catch (error) {
            this.tasks[taskIndex].completed = previousCompleted;
            throw error;
        }
    }

    /**
     * Optimistic delete: remove locally, sync to server, restore on failure.
     */
    async deleteTaskOptimistic(id) {
        const index = this.tasks.findIndex(t => t.id === id || String(t.id) === String(id));
        if (index === -1) return false;

        const removedTask = this.tasks[index];
        this.tasks.splice(index, 1);

        try {
            await TaskAPI.deleteTask(removedTask.id);
            return true;
        } catch (error) {
            this.tasks.splice(index, 0, removedTask);
            throw error;
        }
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
        this.isLoading = false;
        this.backendUnavailable = false;
        this.toastTimers = new WeakMap();
        this.elements = {
            form: document.getElementById('taskForm'),
            input: document.getElementById('taskInput'),
            container: document.getElementById('taskContainer'),
            emptyState: document.getElementById('emptyState'),
            loadingState: document.getElementById('loadingState'),
            fallbackState: document.getElementById('fallbackState'),
            fallbackMessage: document.getElementById('fallbackMessage'),
            retryButton: document.getElementById('retryButton'),
            toastContainer: document.getElementById('toastContainer'),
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
        this.elements.retryButton.addEventListener('click', () => this.loadTasksFromServer());

        await this.loadTasksFromServer();
    }

    async loadTasksFromServer() {
        this.setLoading(true);
        this.hideFallback();

        try {
            await this.taskManager.init();
            this.backendUnavailable = false;
            this.render();
        } catch (error) {
            console.error('Failed to fetch initial tasks:', error);
            this.taskManager.tasks = [];
            this.backendUnavailable = true;
            this.showFallback(error);
            this.render();
        } finally {
            this.setLoading(false);
        }
    }

    setLoading(isLoading) {
        this.isLoading = isLoading;
        this.elements.loadingState.hidden = !isLoading;
        this.elements.form.querySelector('button').disabled = isLoading || this.backendUnavailable;
    }

    showFallback(error) {
        const message = error instanceof ApiError
            ? error.message
            : 'An unexpected error occurred. Please try again.';
        this.elements.fallbackMessage.textContent = message;
        this.elements.fallbackState.hidden = false;
        this.elements.emptyState.hidden = true;
    }

    hideFallback() {
        this.elements.fallbackState.hidden = true;
    }

    showToast(message, { type = 'error', duration = 5000 } = {}) {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

        const text = document.createElement('p');
        text.className = 'toast-message';
        text.textContent = message;

        const dismissBtn = document.createElement('button');
        dismissBtn.type = 'button';
        dismissBtn.className = 'toast-dismiss';
        dismissBtn.textContent = 'Dismiss';
        dismissBtn.setAttribute('aria-label', 'Dismiss notification');
        dismissBtn.addEventListener('click', () => this.removeToast(toast));

        toast.append(text, dismissBtn);
        this.elements.toastContainer.appendChild(toast);

        if (duration > 0) {
            const timerId = setTimeout(() => this.removeToast(toast), duration);
            this.toastTimers.set(toast, timerId);
        }
    }

    removeToast(toast) {
        const timerId = this.toastTimers.get(toast);
        if (timerId) {
            clearTimeout(timerId);
            this.toastTimers.delete(toast);
        }
        toast.remove();
    }

    showError(message) {
        this.showToast(message, { type: 'error' });
    }

    showSuccess(message) {
        this.showToast(message, { type: 'success', duration: 3000 });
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
        btn.textContent = 'Adding...';
        btn.disabled = true;

        try {
            await this.taskManager.addTask(text);
            this.elements.input.value = '';
            this.elements.input.focus();
            this.render();
            this.showSuccess(`Task "${text}" added`);
            this.announceToScreenReader(`Task "${text}" added successfully`);
        } catch (error) {
            this.showError(this.formatError(error));
        } finally {
            btn.textContent = originalBtnText;
            btn.disabled = this.isLoading || this.backendUnavailable;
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
        const newCompleted = checkboxEl.checked;
        const task = this.taskManager.tasks.find(t => String(t.id) === String(id));
        if (!task) return;

        const previousCompleted = task.completed;

        // Optimistic UI: update model and DOM before the network round-trip
        task.completed = newCompleted;
        this.syncTaskItemInDom(id);
        this.updateSummary();
        checkboxEl.disabled = true;

        try {
            const updatedTask = await this.taskManager.toggleTaskOptimistic(id, newCompleted, previousCompleted);
            this.syncTaskItemInDom(id);
            if (updatedTask) {
                const status = updatedTask.completed ? 'marked as complete' : 'marked as pending';
                this.announceToScreenReader(`Task "${updatedTask.title}" ${status}`);
            }
        } catch (error) {
            checkboxEl.checked = previousCompleted;
            this.syncTaskItemInDom(id);
            this.updateSummary();
            this.showError('Failed to update task: ' + this.formatError(error));
        } finally {
            checkboxEl.disabled = false;
        }
    }

    async handleDeleteTask(id, deleteBtnEl) {
        const task = this.taskManager.tasks.find(t => String(t.id) === String(id));
        if (!task || !confirm(`Delete "${task.title || task.text}"?`)) return;

        deleteBtnEl.disabled = true;

        const deletePromise = this.taskManager.deleteTaskOptimistic(id);
        this.render();

        try {
            await deletePromise;
            this.showSuccess('Task deleted');
            this.announceToScreenReader('Task deleted');
        } catch (error) {
            this.render();
            this.showError('Failed to delete task: ' + this.formatError(error));
        }
    }

    render() {
        this.renderTasks();
        this.updateSummary();
    }

    renderTasks() {
        const filteredTasks = this.taskManager.getFilteredTasks();

        this.elements.container.replaceChildren();

        if (this.backendUnavailable) {
            this.elements.emptyState.hidden = true;
            return;
        }

        if (filteredTasks.length === 0) {
            this.elements.emptyState.hidden = false;
            return;
        }

        this.elements.emptyState.hidden = true;
        filteredTasks.forEach(task => {
            this.elements.container.appendChild(this.createTaskElement(task));
        });
    }

    syncTaskItemInDom(id) {
        const task = this.taskManager.tasks.find(t => String(t.id) === String(id));
        const filteredTasks = this.taskManager.getFilteredTasks();
        const isVisible = filteredTasks.some(t => String(t.id) === String(id));
        const li = this.elements.container.querySelector(`[data-task-id="${id}"]`);

        if (!task || !isVisible) {
            if (li) li.remove();
            this.elements.emptyState.hidden = filteredTasks.length > 0 || this.backendUnavailable;
            return;
        }

        if (!li) {
            this.renderTasks();
            return;
        }

        const titleText = task.title || task.text || 'Untitled Task';
        li.classList.toggle('completed', task.completed);

        const checkbox = li.querySelector('.task-checkbox');
        if (checkbox) {
            checkbox.checked = task.completed;
            checkbox.setAttribute(
                'aria-label',
                `Mark ${titleText} as ${task.completed ? 'pending' : 'complete'}`
            );
        }
    }

    createTaskElement(task) {
        const li = document.createElement('li');
        li.className = `task-item ${task.completed ? 'completed' : ''}`;
        li.setAttribute('role', 'listitem');
        li.setAttribute('data-task-id', task.id);

        const titleText = task.title || task.text || 'Untitled Task';
        const createdDate = new Date(task.createdAt).toLocaleDateString();

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'task-checkbox';
        checkbox.checked = task.completed;
        checkbox.setAttribute('aria-label', `Mark ${titleText} as ${task.completed ? 'pending' : 'complete'}`);
        checkbox.dataset.taskId = task.id;
        checkbox.addEventListener('change', (e) => this.handleToggleTask(task.id, e.target));

        const content = document.createElement('div');
        content.className = 'task-content';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'task-text';
        titleSpan.textContent = titleText;

        const metaSpan = document.createElement('span');
        metaSpan.className = 'task-meta';
        metaSpan.textContent = `Created: ${createdDate}`;

        content.append(titleSpan, metaSpan);

        const actions = document.createElement('div');
        actions.className = 'task-actions';

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn btn-delete';
        deleteBtn.type = 'button';
        deleteBtn.textContent = 'Delete';
        deleteBtn.setAttribute('aria-label', `Delete ${titleText}`);
        deleteBtn.dataset.deleteId = task.id;
        deleteBtn.addEventListener('click', (e) => this.handleDeleteTask(task.id, e.target));

        actions.appendChild(deleteBtn);
        li.append(checkbox, content, actions);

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

    formatError(error) {
        if (error instanceof ApiError) {
            return error.message;
        }
        return error.message || 'Unknown error';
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
}

document.addEventListener('DOMContentLoaded', () => {
    const taskManager = new TaskManager();
    const uiManager = new UIManager(taskManager);
    window.app = { taskManager, uiManager, API_BASE_URL };
});
