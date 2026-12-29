import { useLocation, useRoutes } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import { appWindow } from '@tauri-apps/api/window';
import { Button } from '@nextui-org/react';
import { useTranslation } from 'react-i18next';
import { MdClose, MdMinimize, MdCropSquare, MdFilterNone, MdSearch } from 'react-icons/md';

import SideBar from './components/SideBar';
import { useConfig } from '../../hooks';
import { DEFAULT_APP_ICON_STYLE, getAppIconSrc } from '../../utils/appIcon';
import { osType } from '../../utils/env';
import routes from './routes';
import './style.css';

export default function Config() {
    const { t } = useTranslation();
    const location = useLocation();
    const page = useRoutes(routes);
    const [maximized, setMaximized] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [appIconStyle] = useConfig('app_icon_style', DEFAULT_APP_ICON_STYLE);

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

    const iconSrc = getAppIconSrc(appIconStyle || DEFAULT_APP_ICON_STYLE);

    return (
        <div className='m3-window-shell !flex-row select-none cursor-default'>
            {/* 左侧 Apple HIG Liquid Glass Sidebar */}
            <div
                className='relative w-[244px] shrink-0 h-full overflow-hidden'
                style={{ backgroundColor: 'var(--apple-bg-grouped)' }}
            >
                <div
                    className='pointer-events-none absolute inset-0'
                    style={{ background: 'var(--apple-sidebar-ambient)' }}
                />
                <aside
                    className='apple-glass-sidebar relative z-10 w-full h-full flex flex-col border-r'
                    style={{
                        backgroundColor: 'var(--apple-glass-sidebar-bg)',
                        backdropFilter: 'blur(24px) saturate(180%)',
                        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
                        borderColor: 'var(--apple-separator)',
                        boxShadow: 'inset 0 1px 0 var(--apple-glass-highlight)',
                    }}
                >
                    {/* 顶部固定区：品牌标识 + 搜索框，下方用极淡分割线与中间滚动区分隔 */}
                    <div className='shrink-0 border-b border-[color-mix(in_srgb,var(--apple-separator)_55%,transparent)]'>
                        <div
                            className='px-[16px] pt-[16px] pb-[12px] flex items-center gap-[12px]'
                            data-tauri-drag-region='true'
                        >
                            <img
                                alt='pot-MD'
                                src={iconSrc}
                                className='h-[32px] w-[32px] shrink-0 pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.12)]'
                                draggable={false}
                            />
                            <span
                                className='text-[1.02rem] font-semibold leading-[1.3] tracking-[-0.01em] text-[var(--apple-label)] truncate pointer-events-none'
                                data-tauri-drag-region='true'
                            >
                                pot-MD
                            </span>
                        </div>

                        <div className='px-[12px] pb-[12px]'>
                            <div className='relative'>
                                <MdSearch className='pointer-events-none absolute left-[8px] top-1/2 -translate-y-1/2 text-[16px] text-[var(--apple-label-2)]' />
                                <input
                                    type='text'
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={t('config.search_placeholder')}
                                    aria-label={t('config.search_placeholder')}
                                    className='w-full h-[32px] pl-[28px] pr-[8px] rounded-[8px] text-[0.8125rem] bg-[var(--apple-fill-2)] text-[var(--apple-label)] placeholder:text-[var(--apple-label-2)] border border-[var(--apple-control-border)] outline-none focus:border-[var(--apple-accent)] focus:shadow-[0_0_0_2.5px_var(--apple-accent-ring)] transition-shadow'
                                />
                            </div>
                        </div>
                    </div>

                    {/* 中间滚动 + 底部固定导航（由 SideBar 统一托管） */}
                    <SideBar searchQuery={searchQuery} />
                </aside>
            </div>

            {/* 右侧主内容面板 */}
            <main className='flex-1 min-w-0 h-full flex flex-col bg-[var(--apple-bg-grouped)]'>
                {/* Apple Liquid Glass Top Toolbar */}
                <header
                    className='m3-top-bar !h-[52px] !px-[22px] !pr-[12px]'
                    data-tauri-drag-region='true'
                >
                    <h2
                        className='text-[1.08rem] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--apple-label)] pointer-events-none'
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
                                <MdMinimize className='text-[16px] -mt-[4px]' />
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
                                    <MdFilterNone className='text-[13px]' />
                                ) : (
                                    <MdCropSquare className='text-[15px]' />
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
                                <MdClose className='text-[17px]' />
                            </Button>
                        </div>
                    )}
                </header>

                {/* 内容滚动容器（4px 网格：左右 24px、顶部 20px、底部 24px） */}
                <div className='flex-1 min-h-0 overflow-y-auto px-[24px] pt-[20px] pb-[24px]'>
                    <div className='m3-config-content max-w-[780px] mx-auto'>{page}</div>
                </div>
            </main>
        </div>
    );
}
