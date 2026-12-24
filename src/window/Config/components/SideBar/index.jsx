import { useNavigate, useLocation } from 'react-router-dom';
import { BsInfoSquareFill } from 'react-icons/bs';
import { PiTranslateFill, PiTextboxFill } from 'react-icons/pi';
import { AiFillAppstore, AiFillCloud } from 'react-icons/ai';
import { useTranslation } from 'react-i18next';
import { MdKeyboardAlt, MdExtension, MdOutlineAdsClick } from 'react-icons/md';
import { FaHistory } from 'react-icons/fa';
import { TbMessageChatbot } from 'react-icons/tb';
import React from 'react';

const PRIMARY_ITEMS = [
    { path: '/general', labelKey: 'config.general.label', icon: AiFillAppstore, badgeBg: '#007aff' },
    { path: '/translate', labelKey: 'config.translate.label', icon: PiTranslateFill, badgeBg: '#5856d6' },
    { path: '/recognize', labelKey: 'config.recognize.label', icon: PiTextboxFill, badgeBg: '#30b0c7' },
    { path: '/hotkey', labelKey: 'config.hotkey.label', icon: MdKeyboardAlt, badgeBg: '#636366' },
    { path: '/selection_popup', labelKey: 'config.selection_popup.label', icon: MdOutlineAdsClick, badgeBg: '#ff9500' },
    { path: '/ask', labelKey: 'config.ask.label', icon: TbMessageChatbot, badgeBg: '#af52de' },
];

const SECONDARY_ITEMS = [
    { path: '/service', labelKey: 'config.service.label', icon: MdExtension, badgeBg: '#34c759' },
    { path: '/history', labelKey: 'config.history.label', icon: FaHistory, badgeBg: '#ff2d55' },
    { path: '/backup', labelKey: 'config.backup.label', icon: AiFillCloud, badgeBg: '#32ade6' },
    { path: '/about', labelKey: 'config.about.label', icon: BsInfoSquareFill, badgeBg: '#8e8e93' },
];

export default function SideBar({ searchQuery = '' }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const query = searchQuery.trim().toLowerCase();

    const filterItems = (items) => {
        if (!query) return items;
        return items.filter((item) => t(item.labelKey).toLowerCase().includes(query));
    };

    const primaryList = filterItems(PRIMARY_ITEMS);
    const secondaryList = filterItems(SECONDARY_ITEMS);

    const renderItem = (item) => {
        const active = location.pathname.includes(item.path);
        const Icon = item.icon;
        return (
            <button
                key={item.path}
                type='button'
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.path)}
                className={`w-full min-h-[2.25rem] py-[0.375rem] px-[0.625rem] rounded-[9px] flex items-center gap-[0.625rem] text-[0.875rem] leading-[1.35] text-left transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--apple-accent)] ${
                    active
                        ? 'bg-[var(--apple-accent-tint)] text-[var(--apple-accent-text)] font-semibold'
                        : 'bg-transparent text-[var(--apple-label)] font-normal hover:bg-[var(--apple-fill-2)]'
                }`}
            >
                <span
                    className='w-[1.45rem] h-[1.45rem] rounded-[6px] flex items-center justify-center shrink-0 text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)]'
                    style={{ backgroundColor: item.badgeBg }}
                >
                    <Icon className='text-[0.85rem]' />
                </span>
                <span className='truncate'>{t(item.labelKey)}</span>
            </button>
        );
    };

    return (
        <nav className='px-[10px] flex flex-col gap-[2px]'>
            {primaryList.map(renderItem)}

            {secondaryList.length > 0 && (
                <>
                    <div className='px-[10px] pt-[12px] pb-[4px] text-[0.72rem] font-semibold tracking-[0.02em] text-[var(--apple-label-2)]'>
                        {t('config.sidebar_group_data')}
                    </div>
                    {secondaryList.map(renderItem)}
                </>
            )}
        </nav>
    );
}
