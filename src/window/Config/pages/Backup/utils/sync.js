import { emit } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/tauri';
import { store } from '../../../../../utils/store';
import { resetHistorySchemaCache } from '../../../../../utils/history';

/**
 * 备份前强制将所有前端设置（主题色、字体大小、AI 问答会话与窗口几何、划词弹窗设置、自动翻译开关等）落盘到 config.json
 */
export async function flushBeforeBackup() {
    await store.save();
    await invoke('reload_store').catch(() => {});
}

/**
 * 恢复备份后立即重载前后端配置，并将全部设置广播给所有窗口实时生效
 */
export async function reloadAfterRestore() {
    await store.load();
    await invoke('reload_store').catch(() => {});
    resetHistorySchemaCache();

    try {
        const entries = await store.entries();
        for (const [key, value] of entries) {
            const eventKey = key.replaceAll('.', '_').replaceAll('@', ':');
            await emit(`${eventKey}_changed`, value);
        }
    } catch {
        // 忽略单个键广播失败，确保后续同步继续
    }

    // 同步后端运行时状态（全局热键、划词弹窗监听开关、插件列表）
    await invoke('register_shortcut_by_frontend', { shortcut: 'all' }).catch(() => {});
    const popupEnabled = await store.get('popup_enabled');
    if (typeof popupEnabled === 'boolean') {
        await invoke('popup_set_enabled', { enabled: popupEnabled }).catch(() => {});
    }
    await emit('reload_plugin_list', null).catch(() => {});
}
