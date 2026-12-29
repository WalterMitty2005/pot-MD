import React, { useEffect, useState } from 'react';
import { appWindow } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/tauri';
import { getVersion } from '@tauri-apps/api/app';
import { listen } from '@tauri-apps/api/event';
import { useTranslation } from 'react-i18next';
import { useTheme } from 'next-themes';
import { HiTranslate, HiSparkles } from 'react-icons/hi';
import {
    MdDocumentScanner,
    MdScreenshotMonitor,
    MdContentPaste,
    MdOutlineAdsClick,
    MdDarkMode,
    MdSettings,
    MdSystemUpdateAlt,
    MdArticle,
    MdRestartAlt,
    MdPowerSettingsNew,
    MdChevronRight,
} from 'react-icons/md';

import { useConfig } from '../../hooks';
import { DEFAULT_APP_ICON_STYLE, getAppIconSrc } from '../../utils/appIcon';

/** 2×2 快捷操作磁贴（Apple 控制中心风格） */
function QuickTile({ icon: Icon, label, badgeBg, onClick }) {
    return (
        <button
            type='button'
            onClick={onClick}
            className='h-[44px] px-[10px] rounded-[12px] bg-[var(--apple-bg-cell)] border border-[var(--apple-control-border)] flex items-center gap-[8px] text-left hover:bg-[var(--apple-fill-2)] active:scale-[0.97] transition-all duration-150 cursor-pointer'
        >
            <span
                className='w-[24px] h-[24px] rounded-[7px] flex items-center justify-center shrink-0 text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)]'
                style={{ backgroundColor: badgeBg }}
            >
                <Icon className='text-[14px]' />
            </span>
            <span className='text-[12.5px] font-medium text-[var(--apple-label)] truncate'>{label}</span>
        </button>
    );
}

/** 开关行（用于实心分组卡片内部） */
function ToggleRow({ icon: Icon, label, active, onClick }) {
    return (
        <button
            type='button'
            role='switch'
            aria-checked={!!active}
            onClick={onClick}
            className='w-full h-[36px] px-[12px] flex items-center justify-between gap-[8px] text-[13px] hover:bg-[var(--apple-fill-2)] transition-colors duration-150 cursor-pointer'
        >
            <span className='flex items-center gap-[8px] min-w-0'>
                <Icon
                    className={`text-[16px] shrink-0 ${
                        active ? 'text-[var(--apple-accent-text)]' : 'text-[var(--apple-label-2)]'
                    }`}
                />
                <span className='truncate font-medium text-[var(--apple-label)]'>{label}</span>
            </span>
            <span
                className={`relative w-[34px] h-[20px] rounded-full shrink-0 transition-colors duration-200 ${
                    active ? 'bg-[var(--apple-green)]' : 'bg-[var(--apple-switch-off)]'
                }`}
            >
                <span
                    className={`absolute top-[2px] left-[2px] w-[16px] h-[16px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.24)] transition-transform duration-200 ${
                        active ? 'translate-x-[14px]' : 'translate-x-0'
                    }`}
                />
            </span>
        </button>
    );
}

/** 导航行（设置 / 检查更新 / 查看日志） */
function NavRow({ icon: Icon, label, onClick }) {
    return (
        <button
            type='button'
            onClick={onClick}
            className='w-full h-[34px] px-[12px] flex items-center justify-between gap-[8px] text-[13px] text-[var(--apple-label)] hover:bg-[var(--apple-fill-2)] transition-colors duration-150 cursor-pointer'
        >
            <span className='flex items-center gap-[8px] min-w-0'>
                <Icon className='text-[16px] text-[var(--apple-label-2)] shrink-0' />
                <span className='truncate font-normal'>{label}</span>
            </span>
            <MdChevronRight className='text-[16px] text-[var(--apple-label-3)] shrink-0' />
        </button>
    );
}

export default function TrayMenu() {
    const { t } = useTranslation();
    const { resolvedTheme } = useTheme();
    const [version, setVersion] = useState('');
    const [, setAppTheme] = useConfig('app_theme', 'system');
    const [appIconStyle] = useConfig('app_icon_style', DEFAULT_APP_ICON_STYLE);
    const [clipboardMonitor] = useConfig('clipboard_monitor', false);
    const [popupEnabled] = useConfig('popup_enabled', false);
    const [autoCopy] = useConfig('translate_auto_copy', 'disable');
    const isDark = resolvedTheme === 'dark';

    useEffect(() => {
        getVersion().then(setVersion).catch(() => {});

        const unlistenBlur = listen('tauri://blur', () => {
            void appWindow.hide();
        });
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                void appWindow.hide();
            }
        };
        window.addEventListener('keydown', onKeyDown);

        return () => {
            unlistenBlur.then((fn) => fn());
            window.removeEventListener('keydown', onKeyDown);
        };
    }, []);

    const runAction = async (action, value = null, closeAfter = true) => {
        if (closeAfter) {
            await appWindow.hide();
        }
        await invoke('tray_action', { action, value });
    };

    const autoCopyOptions = [
        { key: 'disable', label: t('config.translate.disable') },
        { key: 'source', label: t('config.translate.source') },
        { key: 'target', label: t('config.translate.target') },
        { key: 'source_target', label: t('tray.copy_both') },
    ];

    const iconSrc = getAppIconSrc(appIconStyle || DEFAULT_APP_ICON_STYLE);

    return (
        /* 纯实心 Apple 分组底色（不透明，彻底避免 Windows WebView2 背景透字） */
        <div
            className='w-screen h-screen rounded-[8px] text-[var(--apple-label)] flex flex-col justify-between p-[12px] overflow-hidden select-none'
            style={{
                backgroundColor: isDark ? '#141416' : '#f2f2f7',
            }}
        >
            {/* 顶部品牌栏 */}
            <div className='flex items-center justify-between px-[4px] pb-[4px]'>
                <div className='flex items-center gap-[8px]'>
                    <img
                        src={iconSrc}
                        alt='pot-MD'
                        className='w-[22px] h-[22px] shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.14)]'
                        draggable={false}
                    />
                    <span className='text-[14px] font-semibold tracking-[-0.01em] text-[var(--apple-label)]'>
                        pot-MD
                    </span>
                </div>
                {version && (
                    <span className='px-[8px] py-[2px] rounded-[6px] text-[11px] font-semibold bg-[var(--apple-bg-cell)] border border-[var(--apple-control-border)] text-[var(--apple-label-2)] tabular-nums'>
                        v{version}
                    </span>
                )}
            </div>

            {/* 区块 1：2×2 快捷入口磁贴 */}
            <div className='grid grid-cols-2 gap-[8px]'>
                <QuickTile
                    icon={HiTranslate}
                    label={t('config.hotkey.input_translate')}
                    badgeBg='#5856d6'
                    onClick={() => runAction('input_translate')}
                />
                <QuickTile
                    icon={HiSparkles}
                    label={t('config.hotkey.ask_ai')}
                    badgeBg='#af52de'
                    onClick={() => runAction('ask_ai')}
                />
                <QuickTile
                    icon={MdDocumentScanner}
                    label={t('config.hotkey.ocr_recognize')}
                    badgeBg='#30b0c7'
                    onClick={() => runAction('ocr_recognize')}
                />
                <QuickTile
                    icon={MdScreenshotMonitor}
                    label={t('config.hotkey.ocr_translate')}
                    badgeBg='#007aff'
                    onClick={() => runAction('ocr_translate')}
                />
            </div>

            {/* 区块 2：常用开关与自动复制（实心分组卡片） */}
            <div className='rounded-[12px] bg-[var(--apple-bg-cell)] border border-[var(--apple-control-border)] overflow-hidden'>
                <ToggleRow
                    icon={MdDarkMode}
                    label={t('tray.dark_mode')}
                    active={isDark}
                    onClick={() => setAppTheme(isDark ? 'light' : 'dark', true)}
                />
                <div className='h-[0.5px] ml-[36px] bg-[color-mix(in_srgb,var(--apple-separator)_60%,transparent)]' />
                <ToggleRow
                    icon={MdContentPaste}
                    label={t('tray.clipboard_monitor')}
                    active={!!clipboardMonitor}
                    onClick={() => runAction('toggle_clipboard_monitor', null, false)}
                />
                <div className='h-[0.5px] ml-[36px] bg-[color-mix(in_srgb,var(--apple-separator)_60%,transparent)]' />
                <ToggleRow
                    icon={MdOutlineAdsClick}
                    label={t('config.selection_popup.label')}
                    active={!!popupEnabled}
                    onClick={() => runAction('toggle_popup', null, false)}
                />
                <div className='h-[0.5px] bg-[color-mix(in_srgb,var(--apple-separator)_60%,transparent)]' />

                {/* 自动复制 Apple Segmented Control */}
                <div className='px-[12px] py-[8px]'>
                    <div className='text-[11px] font-medium text-[var(--apple-label-2)] mb-[6px]'>
                        {t('config.translate.auto_copy')}
                    </div>
                    <div className='grid grid-cols-4 gap-[2px] p-[2px] rounded-[8px] bg-[var(--apple-segment-track)]'>
                        {autoCopyOptions.map((opt) => {
                            const selected = (autoCopy || 'disable') === opt.key;
                            return (
                                <button
                                    key={opt.key}
                                    type='button'
                                    onClick={() => runAction('set_auto_copy', opt.key, false)}
                                    className={`h-[24px] rounded-[6px] text-[11.5px] truncate px-[4px] transition-all cursor-pointer ${
                                        selected
                                            ? 'bg-[var(--apple-segment-selected)] text-[var(--apple-label)] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.14)]'
                                            : 'text-[var(--apple-label-2)] hover:text-[var(--apple-label)] font-medium'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* 区块 3：设置与维护（实心分组卡片） */}
            <div className='rounded-[12px] bg-[var(--apple-bg-cell)] border border-[var(--apple-control-border)] overflow-hidden'>
                <NavRow
                    icon={MdSettings}
                    label={t('config.general.event.config')}
                    onClick={() => runAction('config')}
                />
                <div className='h-[0.5px] ml-[36px] bg-[color-mix(in_srgb,var(--apple-separator)_60%,transparent)]' />
                <NavRow
                    icon={MdSystemUpdateAlt}
                    label={t('config.about.check_update')}
                    onClick={() => runAction('check_update')}
                />
                <div className='h-[0.5px] ml-[36px] bg-[color-mix(in_srgb,var(--apple-separator)_60%,transparent)]' />
                <NavRow
                    icon={MdArticle}
                    label={t('config.about.view_log')}
                    onClick={() => runAction('view_log')}
                />
            </div>

            {/* 区块 4：底部固定操作（重启 / 退出） */}
            <div className='grid grid-cols-2 gap-[8px]'>
                <button
                    type='button'
                    onClick={() => runAction('restart')}
                    className='h-[34px] px-[12px] rounded-[10px] flex items-center justify-center gap-[6px] text-[12.5px] font-medium bg-[var(--apple-bg-cell)] border border-[var(--apple-control-border)] text-[var(--apple-label)] hover:bg-[var(--apple-fill-2)] active:scale-[0.98] transition-all cursor-pointer'
                >
                    <MdRestartAlt className='text-[15px] text-[var(--apple-label-2)]' />
                    <span className='truncate'>{t('tray.restart')}</span>
                </button>
                <button
                    type='button'
                    onClick={() => runAction('quit')}
                    className='h-[34px] px-[12px] rounded-[10px] flex items-center justify-center gap-[6px] text-[12.5px] font-medium bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] hover:bg-[var(--apple-red-fill)] hover:text-white active:scale-[0.98] transition-all cursor-pointer'
                >
                    <MdPowerSettingsNew className='text-[14px]' />
                    <span className='truncate'>{t('tray.quit')}</span>
                </button>
            </div>
        </div>
    );
}
