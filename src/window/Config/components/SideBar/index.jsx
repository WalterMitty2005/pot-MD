import { useNavigate, useLocation } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/tauri';
import { getVersion } from '@tauri-apps/api/app';
import { BsInfoSquareFill } from 'react-icons/bs';
import { PiTranslateFill, PiTextboxFill } from 'react-icons/pi';
import { AiFillAppstore, AiFillCloud } from 'react-icons/ai';
import { useTranslation } from 'react-i18next';
import { MdKeyboardAlt, MdExtension, MdOutlineAdsClick, MdSystemUpdateAlt } from 'react-icons/md';
import { FaHistory } from 'react-icons/fa';
import { TbMessageChatbot } from 'react-icons/tb';
import React, { useEffect, useState } from 'react';

// 中间滚动区：按使用场景分为 3 组，保留全部功能入口
const SCROLL_GROUPS = [
    {
        id: 'core',
        titleKey: 'config.sidebar_group_core',
        items: [
            { path: '/translate', labelKey: 'config.translate.label', icon: PiTranslateFill, badgeBg: '#5856d6' },
            { path: '/recognize', labelKey: 'config.recognize.label', icon: PiTextboxFill, badgeBg: '#30b0c7' },
            { path: '/ask', labelKey: 'config.ask.label', icon: TbMessageChatbot, badgeBg: '#af52de' },
        ],
    },
    {
        id: 'interaction',
        titleKey: 'config.sidebar_group_interaction',
        items: [
            { path: '/selection_popup', labelKey: 'config.selection_popup.label', icon: MdOutlineAdsClick, badgeBg: '#ff9500' },
            { path: '/hotkey', labelKey: 'config.hotkey.label', icon: MdKeyboardAlt, badgeBg: '#636366' },
        ],
    },
    {
        id: 'data',
        titleKey: 'config.sidebar_group_data',
        items: [
            { path: '/service', labelKey: 'config.service.label', icon: MdExtension, badgeBg: '#34c759' },
            { path: '/history', labelKey: 'config.history.label', icon: FaHistory, badgeBg: '#ff2d55' },
            { path: '/backup', labelKey: 'config.backup.label', icon: AiFillCloud, badgeBg: '#32ade6' },
        ],
    },
];

// 底部固定区：常规设置与关于应用常驻底部
const BOTTOM_ITEMS = [
    { path: '/general', labelKey: 'config.general.label', icon: AiFillAppstore, badgeBg: '#007aff' },
    { path: '/about', labelKey: 'config.about.label', icon: BsInfoSquareFill, badgeBg: '#8e8e93' },
];

export default function SideBar({ searchQuery = '' }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [version, setVersion] = useState('');
    const query = searchQuery.trim().toLowerCase();

    useEffect(() => {
        getVersion().then(setVersion).catch(() => {});
    }, []);

    const filterItems = (items) => {
        if (!query) return items;
        return items.filter((item) => t(item.labelKey).toLowerCase().includes(query));
    };

    const visibleGroups = SCROLL_GROUPS.map((g) => ({
        ...g,
        items: filterItems(g.items),
    })).filter((g) => g.items.length > 0);

    const visibleBottomItems = filterItems(BOTTOM_ITEMS);

    const renderItem = (item) => {
        const active = location.pathname.includes(item.path);
        const Icon = item.icon;
        return (
            <button
                key={item.path}
                type='button'
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.path)}
                className={`w-full min-h-[36px] py-[6px] px-[8px] rounded-[8px] flex items-center gap-[8px] text-[0.875rem] leading-[1.35] text-left transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--apple-accent)] ${
                    active
                        ? 'bg-[var(--apple-bg-cell)] text-[var(--apple-label)] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)] ring-1 ring-[var(--apple-control-border)]'
                        : 'bg-transparent text-[var(--apple-label-2)] font-normal hover:bg-[var(--apple-fill-2)] hover:text-[var(--apple-label)]'
                }`}
            >
                <span
                    className={`w-[22px] h-[22px] rounded-[6px] flex items-center justify-center shrink-0 text-white transition-opacity ${
                        active ? 'opacity-100 shadow-[0_1px_2px_rgba(0,0,0,0.16)]' : 'opacity-85'
                    }`}
                    style={{ backgroundColor: item.badgeBg }}
                >
                    <Icon className='text-[13px]' />
                </span>
                <span className='truncate flex-1'>{t(item.labelKey)}</span>
                {active && (
                    <span className='w-[4px] h-[14px] rounded-full bg-[var(--apple-accent)] shrink-0' />
                )}
            </button>
        );
    };

    return (
        <div className='flex-1 min-h-0 flex flex-col'>
            {/* 中间可滚动导航区：组间距 20px（明显大于行间距 4px），无多余组间分割线 */}
            <nav
                aria-label={t('config.general.label')}
                className='flex-1 min-h-0 overflow-y-auto px-[12px] py-[16px] flex flex-col gap-[20px]'
            >
                {visibleGroups.map((group) => (
                    <div
                        key={group.id}
                        className='flex flex-col gap-[4px]'
                    >
                        <div className='px-[8px] pb-[4px] text-[0.72rem] font-semibold tracking-[0.03em] text-[var(--apple-label-2)] opacity-80'>
                            {t(group.titleKey)}
                        </div>
                        {group.items.map(renderItem)}
                    </div>
                ))}
            </nav>

            {/* 底部固定区：仅用一条极淡分割线与上方大块区分，常驻设置 / 关于 / 显眼升级入口 */}
            <div className='shrink-0 px-[12px] pt-[12px] pb-[12px] border-t border-[color-mix(in_srgb,var(--apple-separator)_55%,transparent)] flex flex-col gap-[4px]'>
                {visibleBottomItems.map(renderItem)}

                <button
                    type='button'
                    onClick={() => void invoke('updater_window')}
                    className='mt-[8px] w-full h-[36px] px-[12px] rounded-[8px] flex items-center justify-between gap-[8px] text-[0.8125rem] font-semibold bg-[var(--apple-accent-tint)] text-[var(--apple-accent-text)] hover:opacity-90 active:scale-[0.98] transition-all duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--apple-accent)]'
                >
                    <span className='flex items-center gap-[8px] min-w-0'>
                        <MdSystemUpdateAlt className='text-[16px] shrink-0' />
                        <span className='truncate'>{t('config.about.check_update')}</span>
                    </span>
                    {version && (
                        <span className='px-[6px] py-[2px] rounded-[6px] text-[0.7rem] font-medium bg-[var(--apple-bg-cell)]/80 text-[var(--apple-accent-text)] tabular-nums shrink-0'>
                            v{version}
                        </span>
                    )}
                </button>
            </div>
        </div>
    );
}
