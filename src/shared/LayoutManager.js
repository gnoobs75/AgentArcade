// LayoutManager - Universal drag-and-drop panel positioning with localStorage persistence
// Press Z to enter edit mode, drag panels, Z again to save and exit

export class LayoutManager {
    constructor(storageKey, options = {}) {
        this.storageKey = storageKey;
        this.selectors = options.selectors || [];
        this.panels = new Map();
        this.isEditMode = false;
        this.dragTarget = null;
        this.dragOffset = { x: 0, y: 0 };

        // Callbacks
        this.onEditModeChange = options.onEditModeChange || null;
        this.onLayoutSaved = options.onLayoutSaved || null;

        // Edit mode visual style
        this.editModeClass = options.editModeClass || 'layout-edit-mode';
        this.draggableClass = options.draggableClass || 'layout-draggable';

        // Initialize
        this.injectStyles();
        this.setupPanels();
        this.loadLayout();
        this.setupKeyboardListener();
    }

    injectStyles() {
        if (document.getElementById('layout-manager-styles')) return;

        const style = document.createElement('style');
        style.id = 'layout-manager-styles';
        style.textContent = `
            .${this.editModeClass} {
                cursor: move !important;
            }

            .${this.editModeClass} .${this.draggableClass} {
                outline: 2px dashed #00ffff !important;
                outline-offset: 2px;
                transition: outline-color 0.2s;
            }

            .${this.editModeClass} .${this.draggableClass}:hover {
                outline-color: #ffff00 !important;
                cursor: grab !important;
            }

            .${this.editModeClass} .${this.draggableClass}:active {
                cursor: grabbing !important;
                outline-color: #00ff00 !important;
            }

            .layout-edit-banner {
                position: fixed;
                top: 10px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(0, 0, 0, 0.9);
                border: 2px solid #00ffff;
                color: #00ffff;
                padding: 10px 20px;
                font-family: 'Press Start 2P', monospace;
                font-size: 12px;
                z-index: 100000;
                text-align: center;
                pointer-events: none;
                animation: pulse-border 1s infinite;
            }

            @keyframes pulse-border {
                0%, 100% { border-color: #00ffff; }
                50% { border-color: #ffff00; }
            }

            .layout-edit-banner span {
                color: #ffff00;
            }
        `;
        document.head.appendChild(style);
    }

    setupPanels() {
        this.selectors.forEach(selector => {
            const element = document.querySelector(selector);
            if (element) {
                // Generate a unique ID for this panel
                const panelId = selector.replace(/[^a-zA-Z0-9]/g, '-');
                element.dataset.panelId = panelId;
                this.panels.set(panelId, element);
            }
        });
    }

    setupKeyboardListener() {
        document.addEventListener('keydown', (e) => {
            if (e.key.toLowerCase() === 'z' && !e.ctrlKey && !e.metaKey) {
                // Don't trigger if typing in an input
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

                e.preventDefault();
                this.toggle();
            } else if (e.key === 'Escape' && this.isEditMode) {
                this.exitEditMode();
            }
        });
    }

    toggle() {
        if (this.isEditMode) {
            this.exitEditMode();
        } else {
            this.enterEditMode();
        }
    }

    enterEditMode() {
        this.isEditMode = true;
        document.body.classList.add(this.editModeClass);

        // Add draggable class to all panels
        this.panels.forEach(panel => {
            panel.classList.add(this.draggableClass);
        });

        // Show edit banner
        this.showEditBanner();

        // Setup drag handlers
        this.setupDragHandlers();

        if (this.onEditModeChange) {
            this.onEditModeChange(true);
        }
    }

    exitEditMode() {
        this.isEditMode = false;
        document.body.classList.remove(this.editModeClass);

        // Remove draggable class
        this.panels.forEach(panel => {
            panel.classList.remove(this.draggableClass);
        });

        // Hide edit banner
        this.hideEditBanner();

        // Remove drag handlers
        this.removeDragHandlers();

        // Save layout
        this.saveLayout();

        if (this.onEditModeChange) {
            this.onEditModeChange(false);
        }
    }

    showEditBanner() {
        let banner = document.getElementById('layout-edit-banner');
        if (!banner) {
            banner = document.createElement('div');
            banner.id = 'layout-edit-banner';
            banner.className = 'layout-edit-banner';
            document.body.appendChild(banner);
        }
        banner.innerHTML = 'LAYOUT EDIT MODE - Drag panels to reposition<br><span>Press Z to save | ESC to cancel</span>';
        banner.style.display = 'block';
    }

    hideEditBanner() {
        const banner = document.getElementById('layout-edit-banner');
        if (banner) {
            banner.style.display = 'none';
        }
    }

    setupDragHandlers() {
        this.boundMouseDown = this.onMouseDown.bind(this);
        this.boundMouseMove = this.onMouseMove.bind(this);
        this.boundMouseUp = this.onMouseUp.bind(this);

        document.addEventListener('mousedown', this.boundMouseDown);
        document.addEventListener('mousemove', this.boundMouseMove);
        document.addEventListener('mouseup', this.boundMouseUp);
    }

    removeDragHandlers() {
        document.removeEventListener('mousedown', this.boundMouseDown);
        document.removeEventListener('mousemove', this.boundMouseMove);
        document.removeEventListener('mouseup', this.boundMouseUp);
    }

    onMouseDown(e) {
        if (!this.isEditMode) return;

        // Find if we clicked on a draggable panel
        let target = e.target;
        while (target && target !== document.body) {
            if (target.classList.contains(this.draggableClass)) {
                this.dragTarget = target;
                const rect = target.getBoundingClientRect();
                this.dragOffset.x = e.clientX - rect.left;
                this.dragOffset.y = e.clientY - rect.top;

                // Ensure the element has position: fixed for dragging
                if (getComputedStyle(target).position !== 'fixed') {
                    const rect = target.getBoundingClientRect();
                    target.style.position = 'fixed';
                    target.style.left = rect.left + 'px';
                    target.style.top = rect.top + 'px';
                    target.style.right = 'auto';
                    target.style.bottom = 'auto';
                    target.style.margin = '0';
                }

                e.preventDefault();
                return;
            }
            target = target.parentElement;
        }
    }

    onMouseMove(e) {
        if (!this.dragTarget) return;

        const newLeft = e.clientX - this.dragOffset.x;
        const newTop = e.clientY - this.dragOffset.y;

        // Keep within viewport bounds
        const rect = this.dragTarget.getBoundingClientRect();
        const maxLeft = window.innerWidth - rect.width;
        const maxTop = window.innerHeight - rect.height;

        this.dragTarget.style.left = Math.max(0, Math.min(newLeft, maxLeft)) + 'px';
        this.dragTarget.style.top = Math.max(0, Math.min(newTop, maxTop)) + 'px';
    }

    onMouseUp() {
        this.dragTarget = null;
    }

    saveLayout() {
        try {
            const positions = {};

            this.panels.forEach((panel, panelId) => {
                const rect = panel.getBoundingClientRect();
                const style = getComputedStyle(panel);

                positions[panelId] = {
                    left: parseInt(style.left) || rect.left,
                    top: parseInt(style.top) || rect.top,
                    // Store if it was positioned
                    positioned: style.position === 'fixed'
                };
            });

            localStorage.setItem(this.storageKey, JSON.stringify(positions));

            if (this.onLayoutSaved) {
                this.onLayoutSaved(positions);
            }

            return true;
        } catch (e) {
            console.warn('Failed to save layout:', e);
            return false;
        }
    }

    loadLayout() {
        try {
            const saved = localStorage.getItem(this.storageKey);
            if (!saved) return false;

            const positions = JSON.parse(saved);

            this.panels.forEach((panel, panelId) => {
                const pos = positions[panelId];
                if (pos && pos.positioned) {
                    panel.style.position = 'fixed';
                    panel.style.left = pos.left + 'px';
                    panel.style.top = pos.top + 'px';
                    panel.style.right = 'auto';
                    panel.style.bottom = 'auto';
                    panel.style.margin = '0';
                }
            });

            return true;
        } catch (e) {
            console.warn('Failed to load layout:', e);
            return false;
        }
    }

    resetLayout() {
        try {
            localStorage.removeItem(this.storageKey);

            // Remove inline positioning styles
            this.panels.forEach(panel => {
                panel.style.position = '';
                panel.style.left = '';
                panel.style.top = '';
                panel.style.right = '';
                panel.style.bottom = '';
                panel.style.margin = '';
            });

            return true;
        } catch (e) {
            console.warn('Failed to reset layout:', e);
            return false;
        }
    }

    // Dynamically add a panel
    addPanel(selector) {
        const element = document.querySelector(selector);
        if (element) {
            const panelId = selector.replace(/[^a-zA-Z0-9]/g, '-');
            element.dataset.panelId = panelId;
            this.panels.set(panelId, element);

            if (this.isEditMode) {
                element.classList.add(this.draggableClass);
            }
        }
    }

    // Remove a panel
    removePanel(selector) {
        const panelId = selector.replace(/[^a-zA-Z0-9]/g, '-');
        const element = this.panels.get(panelId);
        if (element) {
            element.classList.remove(this.draggableClass);
            this.panels.delete(panelId);
        }
    }
}
