import { useLocation, useRoutes } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import { appWindow } from '@tauri-apps/api/window';
import { Button } from '@nextui-org/react';
import { useTranslation } from 'react-i18next';
import { MdClose, MdMinimize, MdCropSquare, MdFilterNone } from 'react-icons/md';

import SideBar from './components/SideBar';
import { osType } from '../../utils/env';
import routes from './routes';
import './style.css';

export default function Config() {
    const { t } = useTranslation();
    const location = useLocation();
    const page = useRoutes(routes);
    const [maximized, setMaximized] = useState(false);

    useEffect(() => {
        if (appWindow.label === 'config') {
            appWindow.show();
            appWindow.isMaximized().then(setMaximized).catch(() => {});
        }
    }, []);

    const toggleMaximize = async () => {
        await appWindow.toggleMaximize();
        const isMax = await appWindow.isMaximized();
        setMaximized(isMax);
    };

    return (
        <div className='m3-window-shell !flex-row select-none cursor-default'>
            {/* 左侧 M3 Standard Navigation Drawer */}
            <aside className='w-[244px] shrink-0 h-full flex flex-col bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container)] border-r border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_50%,transparent)]'>
                {/* 品牌标识与可拖拽区 */}
                <div
                    className='px-[20px] pt-[18px] pb-[14px] flex items-center gap-[12px] shrink-0'
                    data-tauri-drag-region='true'
                >
                    <div
                        className='w-[38px] h-[38px] rounded-[12px] bg-[var(--md-sys-color-primary-container)] flex items-center justify-center shrink-0 pointer-events-none'
                        data-tauri-drag-region='true'
                    >
                        <img
                            alt='pot-MD logo'
                            src='icon.svg'
                            className='h-[24px] w-[24px]'
                            draggable={false}
                        />
                    </div>
                    <div
                        className='min-w-0 pointer-events-none'
                        data-tauri-drag-region='true'
                    >
                        <div className='text-[1.05rem] font-semibold leading-[1.35] text-[var(--md-sys-color-on-surface)] truncate'>
                            pot-MD
                        </div>
                        <div className='text-[0.75rem] text-[var(--md-sys-color-on-surface-variant)] leading-[1.3]'>
                            Material 3
                        </div>
                    </div>
                </div>

                {/* 导航菜单 */}
                <div className='flex-1 min-h-0 overflow-y-auto pb-[12px]'>
                    <SideBar />
                </div>
            </aside>

            {/* 右侧主内容面板 */}
            <main className='flex-1 min-w-0 h-full flex flex-col bg-[var(--md-sys-color-surface)]'>
                {/* M3 Top App Bar */}
                <header
                    className='h-[56px] shrink-0 px-[24px] pr-[12px] flex items-center justify-between'
                    data-tauri-drag-region='true'
                >
                    <h2
                        className='text-[1.25rem] font-semibold leading-[1.4] tracking-[0px] text-[var(--md-sys-color-on-surface)] pointer-events-none'
                        data-tauri-drag-region='true'
                    >
                        {t(`config.${location.pathname.slice(1)}.title`)}
                    </h2>

                    <div
                        className='flex-1 h-full'
                        data-tauri-drag-region='true'
                    />

                    {osType !== 'Darwin' && (
                        <div className='flex items-center gap-[4px]'>
                            <Button
                                isIconOnly
                                size='sm'
                                variant='light'
                                disableAnimation
                                className='m3-icon-btn'
                                onPress={() => void appWindow.minimize()}
                            >
                                <MdMinimize className='text-[17px] -mt-[4px]' />
                            </Button>
                            <Button
                                isIconOnly
                                size='sm'
                                variant='light'
                                disableAnimation
                                className='m3-icon-btn'
                                onPress={() => void toggleMaximize()}
                            >
                                {maximized ? (
                                    <MdFilterNone className='text-[14px]' />
                                ) : (
                                    <MdCropSquare className='text-[16px]' />
                                )}
                            </Button>
                            <Button
                                isIconOnly
                                size='sm'
                                variant='light'
                                disableAnimation
                                className='m3-icon-btn m3-close-btn'
                                onPress={() => void appWindow.close()}
                            >
                                <MdClose className='text-[18px]' />
                            </Button>
                        </div>
                    )}
                </header>

                {/* 内容滚动容器 */}
                <div className='flex-1 min-h-0 overflow-y-auto px-[24px] pb-[24px] pt-[4px]'>
                    <div className='m3-config-content max-w-[820px] mx-auto'>{page}</div>
                </div>
            </main>
        </div>
    );
}
