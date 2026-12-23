import { useNavigate, useLocation } from 'react-router-dom';
import { BsInfoSquareFill } from 'react-icons/bs';
import { PiTranslateFill, PiTextboxFill } from 'react-icons/pi';
import { AiFillAppstore, AiFillCloud } from 'react-icons/ai';
import { useTranslation } from 'react-i18next';
import { MdKeyboardAlt, MdExtension, MdOutlineAdsClick } from 'react-icons/md';
import { FaHistory } from 'react-icons/fa';
import { TbMessageChatbot } from 'react-icons/tb';
import React from 'react';

const NAV_ITEMS = [
    { path: '/general', labelKey: 'config.general.label', icon: AiFillAppstore },
    { path: '/translate', labelKey: 'config.translate.label', icon: PiTranslateFill },
    { path: '/recognize', labelKey: 'config.recognize.label', icon: PiTextboxFill },
    { path: '/hotkey', labelKey: 'config.hotkey.label', icon: MdKeyboardAlt },
    { path: '/selection_popup', labelKey: 'config.selection_popup.label', icon: MdOutlineAdsClick },
    { path: '/ask', labelKey: 'config.ask.label', icon: TbMessageChatbot },
    { path: '/service', labelKey: 'config.service.label', icon: MdExtension },
    { path: '/history', labelKey: 'config.history.label', icon: FaHistory },
    { path: '/backup', labelKey: 'config.backup.label', icon: AiFillCloud },
    { path: '/about', labelKey: 'config.about.label', icon: BsInfoSquareFill },
];

export default function SideBar() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();

    return (
        <nav className='px-[12px] flex flex-col gap-[3px]'>
            {NAV_ITEMS.map((item) => {
                const active = location.pathname.includes(item.path);
                const Icon = item.icon;
                return (
                    <button
                        key={item.path}
                        type='button'
                        onClick={() => navigate(item.path)}
                        className={`w-full min-h-[2.75rem] py-[0.5rem] px-[1rem] rounded-full flex items-center gap-[0.75rem] text-[0.9375rem] leading-[1.4] tracking-[0.1px] text-left transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--md-sys-color-primary)] ${
                            active
                                ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-semibold'
                                : 'bg-transparent text-[var(--md-sys-color-on-surface-variant)] font-medium hover:text-[var(--md-sys-color-on-surface)] hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_8%,transparent)] active:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_12%,transparent)]'
                        }`}
                    >
                        <Icon className='text-[1.25rem] shrink-0' />
                        <span className='truncate'>{t(item.labelKey)}</span>
                    </button>
                );
            })}
        </nav>
    );
}
