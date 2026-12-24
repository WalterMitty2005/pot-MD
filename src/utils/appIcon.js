import { invoke } from '@tauri-apps/api/tauri';

export const DEFAULT_APP_ICON_STYLE = 'ceramic';

export const APP_ICON_VARIANTS = [
    {
        id: 'ceramic',
        nameKey: 'ceramic',
        src: 'icons/ceramic.svg',
    },
    {
        id: 'liquid_glass',
        nameKey: 'liquid_glass',
        src: 'icons/liquid_glass.svg',
    },
    {
        id: 'layered',
        nameKey: 'layered',
        src: 'icons/layered.svg',
    },
    {
        id: 'original',
        nameKey: 'original',
        src: 'icons/original.svg',
    },
];

export function getAppIconSrc(style) {
    const found = APP_ICON_VARIANTS.find((v) => v.id === style);
    return found ? found.src : 'icons/ceramic.svg';
}

export async function applyNativeAppIcon(style) {
    try {
        await invoke('set_app_icon', { style: style || DEFAULT_APP_ICON_STYLE });
    } catch {
        // 浏览器预览环境无 Tauri IPC 时静默忽略
    }
}
