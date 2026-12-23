import { Card, Button, CardFooter, Dropdown, DropdownMenu, DropdownTrigger, DropdownItem } from '@nextui-org/react';
import { useTranslation } from 'react-i18next';
import { BiTransferAlt } from 'react-icons/bi';
import React, { useEffect } from 'react';
import { atom, useAtom, useAtomValue } from 'jotai';

import { languageList } from '../../../../utils/language';
import { detectLanguageAtom } from '../SourceArea';
import { useConfig } from '../../../../hooks';

export const sourceLanguageAtom = atom();
export const targetLanguageAtom = atom();

export default function LanguageArea() {
    const [rememberLanguage] = useConfig('translate_remember_language', false);
    const [translateSourceLanguage, setTranslateSourceLanguage] = useConfig('translate_source_language', 'auto');
    const [translateTargetLanguage, setTranslateTargetLanguage] = useConfig('translate_target_language', 'zh_cn');
    const [translateSecondLanguage] = useConfig('translate_second_language', 'en');

    const [sourceLanguage, setSourceLanguage] = useAtom(sourceLanguageAtom);
    const [targetLanguage, setTargetLanguage] = useAtom(targetLanguageAtom);
    const detectLanguage = useAtomValue(detectLanguageAtom);
    const { t } = useTranslation();

    useEffect(() => {
        if (translateSourceLanguage) {
            setSourceLanguage(translateSourceLanguage);
        }
        if (translateTargetLanguage) {
            setTargetLanguage(translateTargetLanguage);
        }
    }, [translateSourceLanguage, translateTargetLanguage]);

    useEffect(() => {
        if (rememberLanguage !== null && rememberLanguage) {
            setTranslateSourceLanguage(sourceLanguage);
            setTranslateTargetLanguage(targetLanguage);
        }
    }, [sourceLanguage, targetLanguage, rememberLanguage]);

    return (
        <div className='m3-surface-bar min-h-[2.75rem] py-[4px] px-[6px] flex items-center justify-between gap-[4px]'>
            <div className='flex-1 flex justify-center min-w-0'>
                <Dropdown>
                    <DropdownTrigger>
                        <Button
                            size='sm'
                            variant='light'
                            className='w-full min-h-[2.125rem] h-auto py-[4px] rounded-full text-[0.9rem] font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_8%,transparent)] truncate'
                        >
                            {t(`languages.${sourceLanguage}`)}
                        </Button>
                    </DropdownTrigger>
                    <DropdownMenu
                        aria-label='Source Language'
                        className='max-h-[50vh] overflow-y-auto'
                        onAction={(key) => {
                            setSourceLanguage(key);
                        }}
                    >
                        <DropdownItem key='auto'>{t('languages.auto')}</DropdownItem>
                        {languageList.map((x) => {
                            return <DropdownItem key={x}>{t(`languages.${x}`)}</DropdownItem>;
                        })}
                    </DropdownMenu>
                </Dropdown>
            </div>
            <div className='flex items-center shrink-0'>
                <Button
                    isIconOnly
                    size='sm'
                    variant='light'
                    className='m3-icon-btn text-[18px]'
                    onPress={async () => {
                        if (sourceLanguage !== 'auto') {
                            const oldSourceLanguage = sourceLanguage;
                            setSourceLanguage(targetLanguage);
                            setTargetLanguage(oldSourceLanguage);
                        } else {
                            if (detectLanguage !== '') {
                                if (targetLanguage === translateTargetLanguage) {
                                    setTargetLanguage(detectLanguage);
                                } else {
                                    setTargetLanguage(translateTargetLanguage);
                                }
                            } else {
                                if (targetLanguage === translateSecondLanguage) {
                                    setTargetLanguage(translateTargetLanguage);
                                } else {
                                    setTargetLanguage(translateSecondLanguage);
                                }
                            }
                        }
                    }}
                >
                    <BiTransferAlt />
                </Button>
            </div>
            <div className='flex-1 flex justify-center min-w-0'>
                <Dropdown>
                    <DropdownTrigger>
                        <Button
                            size='sm'
                            variant='light'
                            className='w-full min-h-[2.125rem] h-auto py-[4px] rounded-full text-[0.9rem] font-medium text-[var(--md-sys-color-on-surface)] hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_8%,transparent)] truncate'
                        >
                            {t(`languages.${targetLanguage}`)}
                        </Button>
                    </DropdownTrigger>
                    <DropdownMenu
                        aria-label='Target Language'
                        className='max-h-[50vh] overflow-y-auto'
                        onAction={(key) => {
                            setTargetLanguage(key);
                        }}
                    >
                        {languageList.map((x) => {
                            return <DropdownItem key={x}>{t(`languages.${x}`)}</DropdownItem>;
                        })}
                    </DropdownMenu>
                </Dropdown>
            </div>
        </div>
    );
}
