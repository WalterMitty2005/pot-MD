/**
 * 读取当前窗口内用户高亮选中的文本。
 * 同时兼容 textarea/input 内部选区与普通 DOM（如 Markdown / 词典）选区。
 */
export function getWindowSelectedText() {
    const active = document.activeElement;
    if (
        active &&
        (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT') &&
        typeof active.selectionStart === 'number' &&
        typeof active.selectionEnd === 'number' &&
        active.selectionStart !== active.selectionEnd
    ) {
        const selected = active.value.slice(active.selectionStart, active.selectionEnd).trim();
        if (selected) {
            return selected;
        }
    }
    const sel = window.getSelection?.()?.toString?.()?.trim();
    return sel || '';
}
