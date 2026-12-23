/**
 * Google Material Design 3 (Material You) 动态主题色引擎
 * - 内置 6 套官方调校的 M3 Light / Dark 双模式预设色板
 * - 支持任意自定义 Hex 种子色实时派生完整 M3 色彩角色并同步 NextUI 主色
 */

export const M3_THEME_PRESETS = [
    { id: 'google-blue', nameKey: 'blue', hex: '#0b57d0' },
    { id: 'm3-purple', nameKey: 'purple', hex: '#6750a4' },
    { id: 'emerald', nameKey: 'green', hex: '#146c2e' },
    { id: 'teal', nameKey: 'teal', hex: '#006874' },
    { id: 'terracotta', nameKey: 'orange', hex: '#9a4522' },
    { id: 'rose', nameKey: 'pink', hex: '#b3265d' },
];

export const DEFAULT_M3_SEED = '#0b57d0';

function hexToRgb(hex) {
    const clean = String(hex || DEFAULT_M3_SEED)
        .trim()
        .replace(/^#/, '');
    const full =
        clean.length === 3
            ? clean
                  .split('')
                  .map((c) => c + c)
                  .join('')
            : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) {
        return { r: 11, g: 87, b: 208 };
    }
    return {
        r: parseInt(full.slice(0, 2), 16),
        g: parseInt(full.slice(2, 4), 16),
        b: parseInt(full.slice(4, 6), 16),
    };
}

function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case rn:
                h = (gn - bn) / d + (gn < bn ? 6 : 0);
                break;
            case gn:
                h = (bn - rn) / d + 2;
                break;
            default:
                h = (rn - gn) / d + 4;
                break;
        }
        h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
}

function hslToHex(h, s, l) {
    const hue = ((h % 360) + 360) % 360;
    const sat = Math.max(0, Math.min(100, s)) / 100;
    const lig = Math.max(0, Math.min(100, l)) / 100;

    const c = (1 - Math.abs(2 * lig - 1)) * sat;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = lig - c / 2;

    let r = 0;
    let g = 0;
    let b = 0;
    if (hue < 60) [r, g, b] = [c, x, 0];
    else if (hue < 120) [r, g, b] = [x, c, 0];
    else if (hue < 180) [r, g, b] = [0, c, x];
    else if (hue < 240) [r, g, b] = [0, x, c];
    else if (hue < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];

    const toHex = (v) =>
        Math.round((v + m) * 255)
            .toString(16)
            .padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToNextuiHsl(hex) {
    const { r, g, b } = hexToRgb(hex);
    const { h, s, l } = rgbToHsl(r, g, b);
    return `${h.toFixed(1)} ${s.toFixed(1)}% ${l.toFixed(1)}%`;
}

/**
 * 基于种子色派生完整的 M3 Light / Dark 系统色彩角色
 */
export function generateM3Palette(seedHex, isDark) {
    const { r, g, b } = hexToRgb(seedHex);
    const { h, s } = rgbToHsl(r, g, b);

    // 保留高识别度的主色饱和度，同时控制辅助色与表面微调色度避免刺眼
    const pSat = Math.max(42, Math.min(86, s || 68));
    const sSat = Math.max(24, Math.min(48, pSat * 0.55));
    const tHue = (h + 60) % 360;
    const tSat = Math.max(36, Math.min(68, pSat * 0.72));
    const nSat = Math.min(14, pSat * 0.16);
    const nvSat = Math.min(18, pSat * 0.22);

    if (!isDark) {
        return {
            '--md-sys-color-primary': hslToHex(h, pSat, 42),
            '--md-sys-color-on-primary': '#ffffff',
            '--md-sys-color-primary-container': hslToHex(h, Math.min(92, pSat + 8), 90),
            '--md-sys-color-on-primary-container': hslToHex(h, Math.min(90, pSat), 15),

            '--md-sys-color-secondary': hslToHex(h, sSat, 40),
            '--md-sys-color-on-secondary': '#ffffff',
            '--md-sys-color-secondary-container': hslToHex(h, Math.min(72, sSat + 18), 89),
            '--md-sys-color-on-secondary-container': hslToHex(h, Math.min(75, sSat + 12), 15),

            '--md-sys-color-tertiary': hslToHex(tHue, tSat, 38),
            '--md-sys-color-on-tertiary': '#ffffff',
            '--md-sys-color-tertiary-container': hslToHex(tHue, Math.min(76, tSat + 12), 90),
            '--md-sys-color-on-tertiary-container': hslToHex(tHue, Math.min(80, tSat + 10), 14),

            '--md-sys-color-surface': hslToHex(h, nSat, 98),
            '--md-sys-color-surface-dim': hslToHex(h, nSat, 88),
            '--md-sys-color-surface-bright': hslToHex(h, nSat, 98),
            '--md-sys-color-surface-container-lowest': '#ffffff',
            '--md-sys-color-surface-container-low': hslToHex(h, nSat + 2, 96),
            '--md-sys-color-surface-container': hslToHex(h, nSat + 4, 94),
            '--md-sys-color-surface-container-high': hslToHex(h, nSat + 6, 92),
            '--md-sys-color-surface-container-highest': hslToHex(h, nSat + 8, 90),

            '--md-sys-color-on-surface': '#1f1f1f',
            '--md-sys-color-on-surface-variant': hslToHex(h, Math.min(12, nvSat * 0.6), 30),
            '--md-sys-color-outline': hslToHex(h, Math.min(12, nvSat * 0.6), 48),
            '--md-sys-color-outline-variant': hslToHex(h, Math.min(16, nvSat * 0.8), 79),
        };
    }

    return {
        '--md-sys-color-primary': hslToHex(h, Math.min(92, pSat + 6), 79),
        '--md-sys-color-on-primary': hslToHex(h, Math.min(88, pSat), 18),
        '--md-sys-color-primary-container': hslToHex(h, Math.min(82, pSat), 30),
        '--md-sys-color-on-primary-container': hslToHex(h, Math.min(92, pSat + 8), 90),

        '--md-sys-color-secondary': hslToHex(h, Math.min(68, sSat + 14), 78),
        '--md-sys-color-on-secondary': hslToHex(h, Math.min(72, sSat + 12), 18),
        '--md-sys-color-secondary-container': hslToHex(h, Math.min(64, sSat + 10), 28),
        '--md-sys-color-on-secondary-container': hslToHex(h, Math.min(76, sSat + 16), 90),

        '--md-sys-color-tertiary': hslToHex(tHue, Math.min(74, tSat + 8), 76),
        '--md-sys-color-on-tertiary': hslToHex(tHue, Math.min(75, tSat), 16),
        '--md-sys-color-tertiary-container': hslToHex(tHue, Math.min(66, tSat), 26),
        '--md-sys-color-on-tertiary-container': hslToHex(tHue, Math.min(78, tSat + 10), 90),

        '--md-sys-color-surface': hslToHex(h, Math.min(8, nSat * 0.6), 8),
        '--md-sys-color-surface-dim': hslToHex(h, Math.min(8, nSat * 0.6), 8),
        '--md-sys-color-surface-bright': hslToHex(h, Math.min(10, nSat * 0.8), 22),
        '--md-sys-color-surface-container-lowest': hslToHex(h, Math.min(8, nSat * 0.5), 6),
        '--md-sys-color-surface-container-low': hslToHex(h, Math.min(10, nSat * 0.7), 11),
        '--md-sys-color-surface-container': hslToHex(h, Math.min(12, nSat * 0.8), 13),
        '--md-sys-color-surface-container-high': hslToHex(h, Math.min(14, nSat * 0.9), 17),
        '--md-sys-color-surface-container-highest': hslToHex(h, Math.min(16, nSat), 21),

        '--md-sys-color-on-surface': '#e3e3e3',
        '--md-sys-color-on-surface-variant': hslToHex(h, Math.min(12, nvSat * 0.7), 78),
        '--md-sys-color-outline': hslToHex(h, Math.min(12, nvSat * 0.7), 56),
        '--md-sys-color-outline-variant': hslToHex(h, Math.min(14, nvSat * 0.8), 28),
    };
}

/**
 * 将 M3 主题色与 NextUI 主色通道一并应用到根文档
 */
export function applyM3ThemeColor(seedHex, isDark) {
    const root = document.documentElement;
    const normalized = String(seedHex || DEFAULT_M3_SEED).trim().toLowerCase();

    // 默认谷歌蓝且未自定义时，保留 CSS 中手工精调的基准值并同步 NextUI 变量
    if (normalized === DEFAULT_M3_SEED) {
        const keys = Object.keys(generateM3Palette(DEFAULT_M3_SEED, isDark));
        for (const k of keys) {
            root.style.removeProperty(k);
        }
        root.style.setProperty('--nextui-primary', hexToNextuiHsl(isDark ? '#a8c7fa' : '#0b57d0'));
        root.style.setProperty('--nextui-primary-foreground', hexToNextuiHsl(isDark ? '#062e6f' : '#ffffff'));
        return;
    }

    const palette = generateM3Palette(normalized, isDark);
    for (const [token, value] of Object.entries(palette)) {
        root.style.setProperty(token, value);
    }
    // 同步 NextUI 主色变量（Switch、Spinner、Dropdown 选中态等自动跟随）
    root.style.setProperty('--nextui-primary', hexToNextuiHsl(palette['--md-sys-color-primary']));
    root.style.setProperty('--nextui-primary-foreground', hexToNextuiHsl(palette['--md-sys-color-on-primary']));
}
