/**
 * Floating Text Toolbar Logic
 * Shows a toolbar when contenteditable or textareas are focused
 */

const TextToolbar = {
    toolbar: null,
    activeElement: null,

    init() {
        this.toolbar = document.getElementById('float-text-toolbar');
        if (!this.toolbar) return;

        this.attachEvents();
        this.makeDraggable();
    },

    attachEvents() {
        // Show toolbar on focus of contenteditable or certain textareas
        document.addEventListener('focusin', (e) => {
            const el = e.target;
            if (el.getAttribute('contenteditable') === 'true' || el.tagName === 'TEXTAREA') {
                this.show(el);
            }
        });

        // Hide toolbar when clicking outside
        document.addEventListener('mousedown', (e) => {
            if (this.toolbar && !this.toolbar.contains(e.target) &&
                this.activeElement && !this.activeElement.contains(e.target)) {
                // Keep it if we are clicking on another editable
                const targetEditable = e.target.closest('[contenteditable="true"], textarea');
                if (!targetEditable) {
                    this.hide();
                }
            }
        });

        // Formatting tools
        document.getElementById('t-bold').addEventListener('click', () => this.exec('bold'));
        document.getElementById('t-italic').addEventListener('click', () => this.exec('italic'));
        document.getElementById('t-underline').addEventListener('click', () => this.exec('underline'));

        // Color tools
        const textColorInput = document.getElementById('t-text-color');
        textColorInput.addEventListener('input', (e) => {
            this.exec('foreColor', e.target.value);
        });

        const bgColorInput = document.getElementById('t-bg-color');
        bgColorInput.addEventListener('input', (e) => {
            if (this.activeElement) {
                this.activeElement.style.backgroundColor = e.target.value;
                // Specifically for weekly view elements, we might want to save this
                if (window.Weekly) window.Weekly.saveData();
            }
        });

        document.getElementById('t-close').addEventListener('click', () => this.hide());
    },

    show(el) {
        this.activeElement = el;
        this.toolbar.classList.remove('hidden');
        this.position(el);

        // Update color inputs to match current state
        const style = window.getComputedStyle(el);
        const textColor = this.rgbToHex(style.color);
        const bgColor = this.rgbToHex(style.backgroundColor);

        document.getElementById('t-text-color').value = textColor;
        document.getElementById('t-bg-color').value = bgColor === '#00000000' ? '#ffffff' : bgColor;
    },

    hide() {
        if (this.toolbar) {
            this.toolbar.classList.add('hidden');
        }
        this.activeElement = null;
    },

    position(el) {
        const rect = el.getBoundingClientRect();
        const toolbarRect = this.toolbar.getBoundingClientRect();

        // Increase offset to 30px to avoid blocking text immediately above
        let top = rect.top - toolbarRect.height - 30;
        let left = rect.left + (rect.width / 2) - (toolbarRect.width / 2);

        // Boundary checks
        if (top < 10) top = rect.bottom + 20;
        if (left < 10) left = 10;
        if (left + toolbarRect.width > window.innerWidth - 10) {
            left = window.innerWidth - toolbarRect.width - 10;
        }

        // Only set initial position if not already being dragged or visible
        if (this.toolbar.classList.contains('hidden') || !this.toolbar.dataset.moved) {
            this.toolbar.style.top = `${top}px`;
            this.toolbar.style.left = `${left}px`;
            delete this.toolbar.dataset.moved;
        }
    },

    makeDraggable() {
        let isDragging = false;
        let startX, startY, initialLeft, initialTop;

        this.toolbar.addEventListener('mousedown', (e) => {
            if (e.target.closest('button, input')) return;
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            initialLeft = this.toolbar.offsetLeft;
            initialTop = this.toolbar.offsetTop;
            this.toolbar.style.cursor = 'grabbing';
            this.toolbar.dataset.moved = 'true';
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            this.toolbar.style.left = `${initialLeft + dx}px`;
            this.toolbar.style.top = `${initialTop + dy}px`;
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
            this.toolbar.style.cursor = 'default';
        });
        
        // Touch supports
        this.toolbar.addEventListener('touchstart', (e) => {
            if (e.target.closest('button, input')) return;
            isDragging = true;
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            initialLeft = this.toolbar.offsetLeft;
            initialTop = this.toolbar.offsetTop;
            this.toolbar.dataset.moved = 'true';
        });
        
        document.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            const dx = e.touches[0].clientX - startX;
            const dy = e.touches[0].clientY - startY;
            this.toolbar.style.left = `${initialLeft + dx}px`;
            this.toolbar.style.top = `${initialTop + dy}px`;
        });
        
        document.addEventListener('touchend', () => {
            isDragging = false;
        });
    },

    exec(command, value = null) {
        if (this.activeElement && this.activeElement.tagName === 'TEXTAREA') {
            if (command === 'foreColor') {
                this.activeElement.style.color = value;
            } else if (command === 'bold') {
                this.activeElement.style.fontWeight = this.activeElement.style.fontWeight === 'bold' ? 'normal' : 'bold';
            } else if (command === 'italic') {
                this.activeElement.style.fontStyle = this.activeElement.style.fontStyle === 'italic' ? 'normal' : 'italic';
            } else if (command === 'underline') {
                this.activeElement.style.textDecoration = this.activeElement.style.textDecoration === 'underline' ? 'none' : 'underline';
            }

            // For sticky notes, we need to save the state
            if (window.UI && window.UI.saveStickyNotes) {
                window.UI.saveStickyNotes();
            }
        } else {
            document.execCommand(command, false, value);
        }

        if (window.Weekly) window.Weekly.saveData();
    },

    rgbToHex(rgb) {
        if (rgb.startsWith('rgba(0, 0, 0, 0)')) return '#00000000';
        const vals = rgb.match(/\d+/g);
        if (!vals) return '#000000';
        return '#' + vals.slice(0, 3).map(x => {
            const hex = parseInt(x).toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }).join('');
    }
};

// Auto-init
document.addEventListener('DOMContentLoaded', () => {
    TextToolbar.init();
});
