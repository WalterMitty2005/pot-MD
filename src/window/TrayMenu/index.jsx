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
    MdCheck,
} from 'react-icons/md';

import { useConfig } from '../../hooks';

function MenuRow({ icon: Icon, label, active, danger, accent, onClick }) {
    return (
        <button
            type='button'
            onClick={onClick}
            className={`w-full h-[32px] px-[10px] rounded-full flex items-center justify-between gap-[8px] text-[13.5px] font-medium transition-colors duration-150 ${
                danger
                    ? 'text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-error-container)] hover:text-[var(--md-sys-color-on-error-container)]'
                    : active
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-semibold'
                      : 'text-[var(--md-sys-color-on-surface)] hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_8%,transparent)] active:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_12%,transparent)]'
            }`}
        >
            <span className='flex items-center gap-[10px] min-w-0'>
                <Icon
                    className={`text-[17px] shrink-0 ${
                        accent && !active
                            ? 'text-[var(--md-sys-color-primary)]'
                            : active
                              ? ''
                              : 'text-[var(--md-sys-color-on-surface-variant)]'
                    }`}
                />
                <span className='truncate'>{label}</span>
            </span>
            {active !== undefined && (
                <span
                    className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        active
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                            : 'border border-[var(--md-sys-color-outline)] opacity-45'
                    }`}
                >
                    {active && <MdCheck className='text-[12px]' />}
                </span>
            )}
        </button>
    );
}

export default function TrayMenu() {
    const { t } = useTranslation();
    const { resolvedTheme } = useTheme();
    const [version, setVersion] = useState('');
    const [, setAppTheme] = useConfig('app_theme', 'system');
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

    return (
        <div className='w-screen h-screen rounded-[8px] bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex flex-col justify-between p-[10px] overflow-hidden select-none'>
            {/* 顶部品牌栏 */}
            <div className='flex items-center justify-between px-[8px] pt-[2px] pb-[6px]'>
                <div className='flex items-center gap-[8px]'>
                    <span className='w-[24px] h-[24px] rounded-[8px] bg-[var(--md-sys-color-primary-container)] flex items-center justify-center'>
                        <img
                            src='icon.svg'
                            alt='pot-MD'
                            className='w-[16px] h-[16px]'
                            draggable={false}
                        />
                    </span>
                    <span className='text-[14px] font-semibold tracking-[0.1px]'>pot-MD</span>
                </div>
                {version && (
                    <span className='px-[7px] py-[1px] rounded-full text-[11px] font-medium bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'>
                        v{version}
                    </span>
                )}
            </div>

            {/* 核心快捷入口 */}
            <div className='flex flex-col gap-[2px]'>
                <MenuRow
                    icon={HiTranslate}
                    label={t('config.hotkey.input_translate')}
                    accent
                    onClick={() => runAction('input_translate')}
                />
                <MenuRow
                    icon={HiSparkles}
                    label={t('config.hotkey.ask_ai')}
                    accent
                    onClick={() => runAction('ask_ai')}
                />
                <MenuRow
                    icon={MdDocumentScanner}
                    label={t('config.hotkey.ocr_recognize')}
                    onClick={() => runAction('ocr_recognize')}
                />
                <MenuRow
                    icon={MdScreenshotMonitor}
                    label={t('config.hotkey.ocr_translate')}
                    onClick={() => runAction('ocr_translate')}
                />
            </div>

            <div className='h-[1px] mx-[8px] my-[4px] bg-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_50%,transparent)]' />

            {/* 开关与自动复制 */}
            <div className='flex flex-col gap-[3px]'>
                <MenuRow
                    icon={MdDarkMode}
                    label={t('tray.dark_mode')}
                    active={isDark}
                    onClick={() => setAppTheme(isDark ? 'light' : 'dark', true)}
                />
                <MenuRow
                    icon={MdContentPaste}
                    label={t('tray.clipboard_monitor')}
                    active={!!clipboardMonitor}
                    onClick={() => runAction('toggle_clipboard_monitor', null, false)}
                />
                <MenuRow
                    icon={MdOutlineAdsClick}
                    label={t('config.selection_popup.label')}
                    active={!!popupEnabled}
                    onClick={() => runAction('toggle_popup', null, false)}
                />

                {/* 自动复制 M3 分段胶囊 */}
                <div className='px-[6px] pt-[3px] pb-[2px]'>
                    <div className='text-[11.5px] font-medium text-[var(--md-sys-color-on-surface-variant)] px-[4px] mb-[4px]'>
                        {t('config.translate.auto_copy')}
                    </div>
                    <div className='grid grid-cols-4 gap-[3px] p-[3px] rounded-full bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container)]'>
                        {autoCopyOptions.map((opt) => {
                            const selected = (autoCopy || 'disable') === opt.key;
                            return (
                                <button
                                    key={opt.key}
                                    type='button'
                                    onClick={() => runAction('set_auto_copy', opt.key, false)}
                                    className={`h-[24px] rounded-full text-[11.5px] font-medium truncate px-[4px] transition-colors ${
                                        selected
                                            ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-semibold'
                                            : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className='h-[1px] mx-[8px] my-[4px] bg-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_50%,transparent)]' />

            {/* 设置与工具 */}
            <div className='flex flex-col gap-[2px]'>
                <MenuRow
                    icon={MdSettings}
                    label={t('config.general.event.config')}
                    onClick={() => runAction('config')}
                />
                <MenuRow
                    icon={MdSystemUpdateAlt}
                    label={t('config.about.check_update')}
                    onClick={() => runAction('check_update')}
                />
                <MenuRow
                    icon={MdArticle}
                    label={t('config.about.view_log')}
                    onClick={() => runAction('view_log')}
                />
            </div>

            <div className='h-[1px] mx-[8px] my-[4px] bg-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_50%,transparent)]' />

            {/* 底部重启 / 退出 */}
            <div className='grid grid-cols-2 gap-[6px]'>
                <button
                    type='button'
                    onClick={() => runAction('restart')}
                    className='h-[32px] px-[10px] rounded-full flex items-center justify-center gap-[5px] text-[12.5px] font-medium bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_8%,var(--md-sys-color-surface-container-low))] transition-colors'
                >
                    <MdRestartAlt className='text-[16px]' />
                    <span className='truncate'>{t('tray.restart')}</span>
                </button>
                <button
                    type='button'
                    onClick={() => runAction('quit')}
                    className='h-[32px] px-[10px] rounded-full flex items-center justify-center gap-[5px] text-[12.5px] font-medium bg-[var(--md-sys-color-error-container)]/75 text-[var(--md-sys-color-on-error-container)] hover:bg-[var(--md-sys-color-error-container)] transition-colors'
                >
                    <MdPowerSettingsNew className='text-[15px]' />
                    <span className='truncate'>{t('tray.quit')}</span>
                </button>
            </div>
        </div>
    );
}
