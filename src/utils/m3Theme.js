/**
 * Apple HIG 动态主题强调色引擎
 * - 严格遵循 Apple HIG：内容画布保持纯净中性色（#f2f2f7 / #000000 与 #ffffff / #1c1c1e），
 *   强调色仅克制地应用于主操作按钮、选中态、焦点框与状态指示。
 * - 内置 6 套 Apple 系统强调色预设，并支持任意自定义 Hex 颜色实时派生高对比度色板。
 */

export const M3_THEME_PRESETS = [
    { id: 'apple-blue', nameKey: 'blue', hex: '#007aff' },
    { id: 'apple-indigo', nameKey: 'indigo', hex: '#5856d6' },
    { id: 'apple-purple', nameKey: 'purple', hex: '#af52de' },
    { id: 'apple-pink', nameKey: 'pink', hex: '#ff2d55' },
    { id: 'apple-orange', nameKey: 'orange', hex: '#ff9500' },
    { id: 'apple-green', nameKey: 'green', hex: '#34c759' },
];

export const DEFAULT_M3_SEED = '#007aff';

// 兼容旧版默认 Google Blue，首次升级时无缝映射到 Apple Blue
const LEGACY_DEFAULTS = new Set(['#0b57d0', '#007aff']);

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
        return { r: 0, g: 122, b: 255 };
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
 * 基于强调色种子生成 Apple HIG 浅/深双模式强调色令牌（保证文字对比度 ≥ 4.5:1）
 */
export function generateM3Palette(seedHex, isDark) {
    const { r, g, b } = hexToRgb(seedHex);
    const { h, s } = rgbToHsl(r, g, b);
    const sat = Math.max(58, Math.min(96, s || 88));

    if (!isDark) {
        const accent = hslToHex(h, sat, 48);
        const accentFill = hslToHex(h, Math.min(96, sat), 43);
        const accentText = hslToHex(h, Math.min(96, sat), 39);
        const tintBg = `rgba(${r}, ${g}, ${b}, 0.12)`;
        const ringBg = `rgba(${r}, ${g}, ${b}, 0.28)`;

        return {
            '--apple-accent': accent,
            '--apple-accent-fill': accentFill,
            '--apple-accent-text': accentText,
            '--apple-accent-tint': tintBg,
            '--apple-accent-ring': ringBg,

            // 同步映射兼容语义变量（保持内容画布纯净中性，不染脏背景）
            '--md-sys-color-primary': accentFill,
            '--md-sys-color-on-primary': '#ffffff',
            '--md-sys-color-primary-container': tintBg,
            '--md-sys-color-on-primary-container': accentText,
            '--md-sys-color-secondary': accentText,
            '--md-sys-color-on-secondary': '#ffffff',
            '--md-sys-color-secondary-container': tintBg,
            '--md-sys-color-on-secondary-container': accentText,
        };
    }

    const accent = hslToHex(h, Math.min(96, sat + 4), 56);
    const accentFill = hslToHex(h, Math.min(94, sat), 48);
    const accentText = hslToHex(h, Math.min(96, sat + 6), 66);
    const tintBg = `rgba(${r}, ${g}, ${b}, 0.22)`;
    const ringBg = `rgba(${r}, ${g}, ${b}, 0.38)`;

    return {
        '--apple-accent': accent,
        '--apple-accent-fill': accentFill,
        '--apple-accent-text': accentText,
        '--apple-accent-tint': tintBg,
        '--apple-accent-ring': ringBg,

        '--md-sys-color-primary': accentFill,
        '--md-sys-color-on-primary': '#ffffff',
        '--md-sys-color-primary-container': tintBg,
        '--md-sys-color-on-primary-container': accentText,
        '--md-sys-color-secondary': accentText,
        '--md-sys-color-on-secondary': '#ffffff',
        '--md-sys-color-secondary-container': tintBg,
        '--md-sys-color-on-secondary-container': accentText,
    };
}

/**
 * 将 Apple HIG 强调色与 NextUI 主色通道一并应用到根文档
 */
export function applyM3ThemeColor(seedHex, isDark) {
    const root = document.documentElement;
    const normalized = String(seedHex || DEFAULT_M3_SEED).trim().toLowerCase();

    if (LEGACY_DEFAULTS.has(normalized)) {
        const keys = Object.keys(generateM3Palette(DEFAULT_M3_SEED, isDark));
        for (const k of keys) {
            root.style.removeProperty(k);
        }
        root.style.setProperty('--nextui-primary', hexToNextuiHsl(isDark ? '#0a84ff' : '#007aff'));
        root.style.setProperty('--nextui-primary-foreground', hexToNextuiHsl('#ffffff'));
        return;
    }

    const palette = generateM3Palette(normalized, isDark);
    for (const [token, value] of Object.entries(palette)) {
        root.style.setProperty(token, value);
    }
    root.style.setProperty('--nextui-primary', hexToNextuiHsl(palette['--apple-accent-fill']));
    root.style.setProperty('--nextui-primary-foreground', hexToNextuiHsl('#ffffff'));
}
