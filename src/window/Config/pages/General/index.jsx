import { enable, isEnabled, disable } from 'tauri-plugin-autostart-api';
import { DropdownTrigger } from '@nextui-org/react';
import React, { useState, useEffect } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { DropdownMenu } from '@nextui-org/react';
import { DropdownItem } from '@nextui-org/react';
import { useTranslation } from 'react-i18next';
import { CardBody } from '@nextui-org/react';
import { Dropdown } from '@nextui-org/react';
import { info } from 'tauri-plugin-log-api';
import { Button } from '@nextui-org/react';
import { Switch, Slider } from '@nextui-org/react';
import 'flag-icons/css/flag-icons.min.css';
import { Input } from '@nextui-org/react';
import { Card } from '@nextui-org/react';
import { invoke } from '@tauri-apps/api';
import { useTheme } from 'next-themes';
import { Tooltip } from '@nextui-org/react';
import { MdCheck, MdPalette } from 'react-icons/md';

import { useConfig } from '../../../../hooks/useConfig';
import { LanguageFlag } from '../../../../utils/language';
import { applyM3ThemeColor, DEFAULT_M3_SEED, M3_THEME_PRESETS } from '../../../../utils/m3Theme';
import { APP_ICON_VARIANTS, applyNativeAppIcon, DEFAULT_APP_ICON_STYLE } from '../../../../utils/appIcon';
import { useToastStyle } from '../../../../hooks';
import { osType } from '../../../../utils/env';

let timer = null;

export default function General() {
    const [autoStart, setAutoStart] = useState(false);
    const [fontList, setFontList] = useState(null);
    const [checkUpdate, setCheckUpdate] = useConfig('check_update', true);
    const [serverPort, setServerPort] = useConfig('server_port', 60828);
    const [appLanguage, setAppLanguage] = useConfig('app_language', 'en');
    const [appTheme, setAppTheme] = useConfig('app_theme', 'system');
    const [appThemeColor, setAppThemeColor] = useConfig('app_theme_color', DEFAULT_M3_SEED);
    const [appIconStyle, setAppIconStyle] = useConfig('app_icon_style', DEFAULT_APP_ICON_STYLE);
    const [appFont, setAppFont] = useConfig('app_font', 'default');
    const [appFallbackFont, setAppFallbackFont] = useConfig('app_fallback_font', 'default');
    const [appFontSize, setAppFontSize] = useConfig('app_font_size', 16);
    const [fontSizeDraft, setFontSizeDraft] = useState(16);

    useEffect(() => {
        if (appFontSize !== null && appFontSize !== undefined) {
            setFontSizeDraft(Number(appFontSize) || 16);
        }
    }, [appFontSize]);
    const [transparent, setTransparent] = useConfig('transparent', true);
    const [devMode, setDevMode] = useConfig('dev_mode', false);
    const [trayClickEvent, setTrayClickEvent] = useConfig('tray_click_event', 'config');
    const [proxyEnable, setProxyEnable] = useConfig('proxy_enable', false);
    const [proxyHost, setProxyHost] = useConfig('proxy_host', '');
    const [proxyPort, setProxyPort] = useConfig('proxy_port', '');
    const [proxyUsername, setProxyUsername] = useConfig('proxy_username', '');
    const [proxyPassword, setProxyPassword] = useConfig('proxy_password', '');
    const [noProxy, setNoProxy] = useConfig('no_proxy', 'localhost,127.0.0.1');
    const { t, i18n } = useTranslation();
    const { setTheme, resolvedTheme } = useTheme();
    const toastStyle = useToastStyle();

    const activeThemeColor = (appThemeColor || DEFAULT_M3_SEED).toLowerCase();
    const isCustomColor = !M3_THEME_PRESETS.some((p) => p.hex.toLowerCase() === activeThemeColor);
    const activeIconStyle = appIconStyle || DEFAULT_APP_ICON_STYLE;

    const handleSelectThemeColor = (hex) => {
        const nextHex = String(hex || DEFAULT_M3_SEED).toLowerCase();
        setAppThemeColor(nextHex);
        applyM3ThemeColor(nextHex, resolvedTheme === 'dark');
    };

    const handleSelectIconStyle = (styleId) => {
        setAppIconStyle(styleId);
        void applyNativeAppIcon(styleId);
    };

    const handleSelectTheme = (key) => {
        setAppTheme(key);
        if (key !== 'system') {
            setTheme(key);
        } else {
            if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
                setTheme('dark');
            } else {
                setTheme('light');
            }
        }
    };

    const languageName = {
        zh_cn: '简体中文',
        zh_tw: '繁體中文',
        en: 'English',
        ja: '日本語',
        ko: '한국어',
        fr: 'Français',
        es: 'Español',
        ru: 'Русский',
        de: 'Deutsch',
        it: 'Italiano',
        tr: 'Türkçe',
        pt_pt: 'Português',
        pt_br: 'Português (Brasil)',
        nb_no: 'Norsk Bokmål',
        nn_no: 'Norsk Nynorsk',
        fa: 'فارسی',
        uk: 'Українська',
        ar: 'العربية',
        he: 'עִבְרִית',
    };

    useEffect(() => {
        isEnabled().then((v) => {
            setAutoStart(v);
        });
        invoke('font_list').then((v) => {
            setFontList(v);
        });
    }, []);

    return (
        <>
            <Toaster />
            <section className='config-section'>
                <div className='config-section-title'>{t('config.general.group_startup')}</div>
                <Card className='config-card'>
                    <CardBody>
                    <div className='config-item'>
                        <h3>{t('config.general.auto_start')}</h3>
                        <Switch
                            isSelected={autoStart}
                            onValueChange={(v) => {
                                setAutoStart(v);
                                if (v) {
                                    enable().then(() => {
                                        info('Auto start enabled');
                                    });
                                } else {
                                    disable().then(() => {
                                        info('Auto start disabled');
                                    });
                                }
                            }}
                        />
                    </div>
                    <div className='config-item'>
                        <h3>{t('config.general.check_update')}</h3>
                        {checkUpdate !== null && (
                            <Switch
                                isSelected={checkUpdate}
                                onValueChange={(v) => {
                                    setCheckUpdate(v);
                                }}
                            />
                        )}
                    </div>
                    <div className='config-item'>
                        <h3 className='my-auto'>{t('config.general.server_port')}</h3>
                        {serverPort !== null && (
                            <Input
                                type='number'
                                variant='bordered'
                                value={serverPort}
                                labelPlacement='outside-left'
                                onValueChange={(v) => {
                                    if (parseInt(v) !== serverPort) {
                                        if (timer) {
                                            clearTimeout(timer);
                                        }
                                        timer = setTimeout(() => {
                                            toast.success(t('config.general.server_port_change'), {
                                                duration: 3000,
                                                style: toastStyle,
                                            });
                                        }, 1000);
                                    }
                                    if (v === '') {
                                        setServerPort(0);
                                    } else if (parseInt(v) > 65535) {
                                        setServerPort(65535);
                                    } else if (parseInt(v) < 0) {
                                        setServerPort(0);
                                    } else {
                                        setServerPort(parseInt(v));
                                    }
                                }}
                                className='max-w-[100px]'
                            />
                        )}
                    </div>
                    </CardBody>
                </Card>
            </section>
            <section className='config-section'>
                <div className='config-section-title'>{t('config.general.group_appearance')}</div>
                <Card className='config-card'>
                    <CardBody>
                        <div className='config-item'>
                            <h3 className='my-auto'>{t('config.general.app_language')}</h3>
                        {appLanguage !== null && (
                            <Dropdown>
                                <DropdownTrigger>
                                    <Button
                                        variant='bordered'
                                        startContent={<span className={`fi fi-${LanguageFlag[appLanguage]}`} />}
                                    >
                                        {languageName[appLanguage]}
                                    </Button>
                                </DropdownTrigger>
                                <DropdownMenu
                                    aria-label='app language'
                                    className='max-h-[40vh] overflow-y-auto'
                                    onAction={(key) => {
                                        setAppLanguage(key);
                                        i18n.changeLanguage(key);
                                        invoke('update_tray', { language: key, copyMode: '' });
                                    }}
                                >
                                    <DropdownItem
                                        key='zh_cn'
                                        startContent={<span className={`fi fi-${LanguageFlag.zh_cn}`} />}
                                    >
                                        简体中文
                                    </DropdownItem>
                                    <DropdownItem
                                        key='zh_tw'
                                        startContent={<span className={`fi fi-${LanguageFlag.zh_cn}`} />}
                                    >
                                        繁體中文
                                    </DropdownItem>
                                    <DropdownItem
                                        key='en'
                                        startContent={<span className={`fi fi-${LanguageFlag.en}`} />}
                                    >
                                        English
                                    </DropdownItem>
                                    <DropdownItem
                                        key='ja'
                                        startContent={<span className={`fi fi-${LanguageFlag.ja}`} />}
                                    >
                                        日本語
                                    </DropdownItem>
                                    <DropdownItem
                                        key='ko'
                                        startContent={<span className={`fi fi-${LanguageFlag.ko}`} />}
                                    >
                                        한국어
                                    </DropdownItem>
                                    <DropdownItem
                                        key='fr'
                                        startContent={<span className={`fi fi-${LanguageFlag.fr}`} />}
                                    >
                                        Français
                                    </DropdownItem>
                                    <DropdownItem
                                        key='de'
                                        startContent={<span className={`fi fi-${LanguageFlag.de}`} />}
                                    >
                                        Deutsch
                                    </DropdownItem>
                                    <DropdownItem
                                        key='es'
                                        startContent={<span className={`fi fi-${LanguageFlag.es}`} />}
                                    >
                                        Español
                                    </DropdownItem>
                                    <DropdownItem
                                        key='ru'
                                        startContent={<span className={`fi fi-${LanguageFlag.ru}`} />}
                                    >
                                        Русский
                                    </DropdownItem>
                                    <DropdownItem
                                        key='it'
                                        startContent={<span className={`fi fi-${LanguageFlag.it}`} />}
                                    >
                                        Italiano
                                    </DropdownItem>
                                    <DropdownItem
                                        key='tr'
                                        startContent={<span className={`fi fi-${LanguageFlag.tr}`} />}
                                    >
                                        Türkçe
                                    </DropdownItem>
                                    <DropdownItem
                                        key='pt_pt'
                                        startContent={<span className={`fi fi-${LanguageFlag.pt_pt}`} />}
                                    >
                                        Português
                                    </DropdownItem>
                                    <DropdownItem
                                        key='pt_br'
                                        startContent={<span className={`fi fi-${LanguageFlag.pt_br}`} />}
                                    >
                                        Português (Brasil)
                                    </DropdownItem>
                                    <DropdownItem
                                        key='nb_no'
                                        startContent={<span className={`fi fi-${LanguageFlag.nb_no}`} />}
                                    >
                                        Norsk Bokmål
                                    </DropdownItem>
                                    <DropdownItem
                                        key='nn_no'
                                        startContent={<span className={`fi fi-${LanguageFlag.nn_no}`} />}
                                    >
                                        Norsk Nynorsk
                                    </DropdownItem>
                                    <DropdownItem
                                        key='fa'
                                        startContent={<span className={`fi fi-${LanguageFlag.fa}`} />}
                                    >
                                        فارسی
                                    </DropdownItem>
                                    <DropdownItem
                                        key='uk'
                                        startContent={<span className={`fi fi-${LanguageFlag.uk}`} />}
                                    >
                                        Українська
                                    </DropdownItem>
                                    <DropdownItem
                                        key='ar'
                                        startContent={<span className={`fi fi-${LanguageFlag.ar}`} />}
                                    >
                                        العربية
                                    </DropdownItem>
                                    <DropdownItem
                                        key='he'
                                        startContent={<span className={`fi fi-${LanguageFlag.he}`} />}
                                    >
                                        עִבְרִית
                                    </DropdownItem>
                                </DropdownMenu>
                            </Dropdown>
                        )}
                    </div>
                    <div className='config-item'>
                        <h3 className='my-auto'>{t('config.general.app_theme')}</h3>
                        {appTheme !== null && (
                            <div
                                className='apple-segmented'
                                role='radiogroup'
                                aria-label={t('config.general.app_theme')}
                            >
                                {['system', 'light', 'dark'].map((mode) => (
                                    <button
                                        key={mode}
                                        type='button'
                                        onClick={() => handleSelectTheme(mode)}
                                        className={`apple-segment-btn ${
                                            appTheme === mode ? 'apple-segment-btn-active' : ''
                                        }`}
                                    >
                                        {t(`config.general.theme.${mode}`)}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className='config-item !items-start flex-col gap-[10px] py-[12px]'>
                        <h3 className='my-auto'>{t('config.general.app_icon_style')}</h3>
                        {appIconStyle !== null && (
                            <div
                                className='grid grid-cols-4 gap-[10px] w-full'
                                role='radiogroup'
                                aria-label={t('config.general.app_icon_style')}
                            >
                                {APP_ICON_VARIANTS.map((variant) => {
                                    const selected = activeIconStyle === variant.id;
                                    return (
                                        <button
                                            key={variant.id}
                                            type='button'
                                            onClick={() => handleSelectIconStyle(variant.id)}
                                            className={`flex flex-col items-center gap-[6px] p-[10px] rounded-[12px] border transition-all duration-150 cursor-pointer ${
                                                selected
                                                    ? 'border-[var(--apple-accent)] bg-[var(--apple-accent-tint)] shadow-[0_0_0_1px_var(--apple-accent)]'
                                                    : 'border-[var(--apple-control-border)] bg-[var(--apple-fill-2)]/50 hover:bg-[var(--apple-fill-2)]'
                                            }`}
                                        >
                                            <img
                                                src={variant.src}
                                                alt={t(`config.general.icon_style.${variant.nameKey}`)}
                                                className='w-[38px] h-[38px] drop-shadow-[0_2px_6px_rgba(0,0,0,0.16)]'
                                                draggable={false}
                                            />
                                            <span
                                                className={`text-[0.76rem] truncate max-w-full ${
                                                    selected
                                                        ? 'font-semibold text-[var(--apple-accent-text)]'
                                                        : 'font-medium text-[var(--apple-label-2)]'
                                                }`}
                                            >
                                                {t(`config.general.icon_style.${variant.nameKey}`)}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                    <div className='config-item'>
                        <h3 className='my-auto'>{t('config.general.app_theme_color')}</h3>
                        {appThemeColor !== null && (
                            <div className='flex items-center gap-[8px] flex-wrap justify-end'>
                                {M3_THEME_PRESETS.map((preset) => {
                                    const selected = activeThemeColor === preset.hex.toLowerCase();
                                    return (
                                        <Tooltip
                                            key={preset.id}
                                            content={t(`config.general.theme_color.${preset.nameKey}`)}
                                            delay={300}
                                        >
                                            <button
                                                type='button'
                                                aria-label={t(`config.general.theme_color.${preset.nameKey}`)}
                                                onClick={() => handleSelectThemeColor(preset.hex)}
                                                className={`w-[28px] h-[28px] rounded-full flex items-center justify-center transition-transform duration-150 hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-sys-color-primary)] ${
                                                    selected
                                                        ? 'ring-2 ring-offset-2 ring-[var(--md-sys-color-primary)] ring-offset-[var(--md-sys-color-surface-container-lowest)] dark:ring-offset-[var(--md-sys-color-surface-container)] scale-105'
                                                        : 'ring-1 ring-black/10 dark:ring-white/15'
                                                }`}
                                                style={{ backgroundColor: preset.hex }}
                                            >
                                                {selected && <MdCheck className='text-white text-[16px]' />}
                                            </button>
                                        </Tooltip>
                                    );
                                })}
                                <Tooltip
                                    content={t('config.general.theme_color.custom')}
                                    delay={300}
                                >
                                    <label
                                        className={`relative w-[28px] h-[28px] rounded-full flex items-center justify-center cursor-pointer transition-transform duration-150 hover:scale-110 overflow-hidden ${
                                            isCustomColor
                                                ? 'ring-2 ring-offset-2 ring-[var(--md-sys-color-primary)] ring-offset-[var(--md-sys-color-surface-container-lowest)] dark:ring-offset-[var(--md-sys-color-surface-container)] scale-105'
                                                : 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] ring-1 ring-[var(--md-sys-color-outline-variant)]'
                                        }`}
                                        style={isCustomColor ? { backgroundColor: activeThemeColor } : undefined}
                                    >
                                        <MdPalette
                                            className={`text-[15px] ${isCustomColor ? 'text-white' : ''}`}
                                        />
                                        <input
                                            type='color'
                                            aria-label={t('config.general.theme_color.custom')}
                                            value={activeThemeColor}
                                            onChange={(e) => handleSelectThemeColor(e.target.value)}
                                            className='absolute inset-0 opacity-0 cursor-pointer w-full h-full'
                                        />
                                    </label>
                                </Tooltip>
                            </div>
                        )}
                    </div>
                    <div className='config-item'>
                        <h3 className='my-auto'>{t('config.general.app_font')}</h3>
                        {appFont !== null && fontList !== null && (
                            <Dropdown>
                                <DropdownTrigger>
                                    <Button
                                        variant='bordered'
                                        style={{
                                            fontFamily: appFont === 'default' ? 'sans-serif' : appFont,
                                        }}
                                    >
                                        {appFont === 'default' ? t('config.general.default_font') : appFont}
                                    </Button>
                                </DropdownTrigger>
                                <DropdownMenu
                                    aria-label='app font'
                                    className='max-h-[50vh] overflow-y-auto'
                                    onAction={(key) => {
                                        document.documentElement.style.fontFamily = `"${
                                            key === 'default' ? 'sans-serif' : key
                                        }","${appFallbackFont === 'default' ? 'sans-serif' : appFallbackFont}"`;
                                        setAppFont(key);
                                    }}
                                >
                                    <DropdownItem
                                        style={{ fontFamily: 'sans-serif' }}
                                        key='default'
                                    >
                                        {t('config.general.default_font')}
                                    </DropdownItem>
                                    {fontList.map((x) => {
                                        return (
                                            <DropdownItem
                                                style={{ fontFamily: x }}
                                                key={x}
                                            >
                                                {x}
                                            </DropdownItem>
                                        );
                                    })}
                                </DropdownMenu>
                            </Dropdown>
                        )}
                    </div>
                    <div className='config-item'>
                        <h3 className='my-auto'>{t('config.general.app_fallback_font')}</h3>
                        {appFallbackFont !== null && fontList !== null && (
                            <Dropdown>
                                <DropdownTrigger>
                                    <Button
                                        variant='bordered'
                                        style={{
                                            fontFamily: appFallbackFont === 'default' ? 'sans-serif' : appFallbackFont,
                                        }}
                                    >
                                        {appFallbackFont === 'default'
                                            ? t('config.general.default_font')
                                            : appFallbackFont}
                                    </Button>
                                </DropdownTrigger>
                                <DropdownMenu
                                    aria-label='app font'
                                    className='max-h-[50vh] overflow-y-auto'
                                    onAction={(key) => {
                                        document.documentElement.style.fontFamily = `"${
                                            appFont === 'default' ? 'sans-serif' : appFont
                                        }","${key === 'default' ? 'sans-serif' : key}"`;
                                        setAppFallbackFont(key);
                                    }}
                                >
                                    <DropdownItem
                                        style={{ fontFamily: 'sans-serif' }}
                                        key='default'
                                    >
                                        {t('config.general.default_font')}
                                    </DropdownItem>
                                    {fontList.map((x) => {
                                        return (
                                            <DropdownItem
                                                style={{ fontFamily: x }}
                                                key={x}
                                            >
                                                {x}
                                            </DropdownItem>
                                        );
                                    })}
                                </DropdownMenu>
                            </Dropdown>
                        )}
                    </div>
                    <div className='config-item'>
                        <h3 className='my-auto mx-0 shrink-0'>{t('config.general.font_size.title')}</h3>
                        {appFontSize !== null && (
                            <div className='flex items-center gap-[12px] w-[260px] max-w-[60%]'>
                                <Slider
                                    aria-label={t('config.general.font_size.title')}
                                    size='sm'
                                    color='primary'
                                    minValue={10}
                                    maxValue={28}
                                    step={1}
                                    value={fontSizeDraft}
                                    onChange={(val) => {
                                        const n = Array.isArray(val) ? val[0] : val;
                                        setFontSizeDraft(n);
                                        document.documentElement.style.fontSize = `${n}px`;
                                    }}
                                    onChangeEnd={(val) => {
                                        const n = Array.isArray(val) ? val[0] : val;
                                        setAppFontSize(n);
                                    }}
                                    className='flex-1'
                                />
                                <span className='min-w-[44px] text-right text-[0.875rem] font-medium tabular-nums text-[var(--md-sys-color-on-surface-variant)]'>
                                    {fontSizeDraft}px
                                </span>
                            </div>
                        )}
                    </div>
                    <div className={`config-item ${osType !== 'Windows_NT' && 'hidden'}`}>
                        <h3 className='my-auto'>{t('config.general.tray_click_event')}</h3>
                        {trayClickEvent !== null && (
                            <Dropdown>
                                <DropdownTrigger>
                                    <Button variant='bordered'>{t(`config.general.event.${trayClickEvent}`)}</Button>
                                </DropdownTrigger>
                                <DropdownMenu
                                    aria-label='tray click event'
                                    onAction={(key) => {
                                        setTrayClickEvent(key);
                                    }}
                                >
                                    <DropdownItem key='config'>{t('config.general.event.config')}</DropdownItem>
                                    <DropdownItem key='translate'>{t('config.general.event.translate')}</DropdownItem>
                                    <DropdownItem key='ocr_recognize'>
                                        {t('config.general.event.ocr_recognize')}
                                    </DropdownItem>
                                    <DropdownItem key='ocr_translate'>
                                        {t('config.general.event.ocr_translate')}
                                    </DropdownItem>
                                    <DropdownItem key='disable'>{t('config.general.event.disable')}</DropdownItem>
                                </DropdownMenu>
                            </Dropdown>
                        )}
                    </div>
                    <div className={`config-item ${osType === 'Darwin' && 'hidden'}`}>
                        <h3>{t('config.general.transparent')}</h3>
                        {transparent !== null && (
                            <Switch
                                isSelected={transparent}
                                onValueChange={(v) => {
                                    setTransparent(v);
                                }}
                            />
                        )}
                    </div>
                        <div className='config-item'>
                            <h3>{t('config.general.dev_mode')}</h3>
                            {devMode !== null && (
                                <Switch
                                    isSelected={devMode}
                                    onValueChange={(v) => {
                                        setDevMode(v);
                                    }}
                                />
                            )}
                        </div>
                    </CardBody>
                </Card>
            </section>
            <section className='config-section'>
                <div className='config-section-title'>{t('config.general.group_network')}</div>
                <Card className='config-card'>
                    <CardBody>
                        <div className='config-item'>
                            <h3>{t('config.general.proxy.title')}</h3>
                        {proxyEnable !== null && (
                            <Switch
                                isSelected={proxyEnable}
                                onValueChange={async (v) => {
                                    if (v) {
                                        if (proxyHost === '' || proxyPort === '') {
                                            setProxyEnable(false);
                                            toast.error(t('config.general.proxy_error'), {
                                                duration: 3000,
                                                style: toastStyle,
                                            });
                                            return;
                                        } else {
                                            setProxyEnable(v);
                                        }
                                    } else {
                                        setProxyEnable(v);
                                    }
                                    toast.success(t('config.general.proxy_change'), {
                                        duration: 1000,
                                        style: toastStyle,
                                    });
                                }}
                            />
                        )}
                    </div>
                    <div className='config-item'>
                        {proxyHost !== null && (
                            <Input
                                type='url'
                                variant='bordered'
                                isRequired
                                label={t('config.general.proxy.host')}
                                startContent={<span>http://</span>}
                                value={proxyHost}
                                onValueChange={(v) => {
                                    setProxyHost(v);
                                }}
                                className='mr-2'
                            />
                        )}
                        {proxyPort !== null && (
                            <Input
                                type='number'
                                variant='bordered'
                                isRequired
                                label={t('config.general.proxy.port')}
                                value={proxyPort}
                                onValueChange={(v) => {
                                    if (parseInt(v) > 65535) {
                                        setProxyPort(65535);
                                    } else if (parseInt(v) < 0) {
                                        setProxyPort('');
                                    } else {
                                        setProxyPort(parseInt(v));
                                    }
                                }}
                                className='ml-2'
                            />
                        )}
                    </div>
                    <div className='config-item'>
                        {proxyUsername !== null && (
                            <Input
                                type='text'
                                variant='bordered'
                                isDisabled
                                label={t('config.general.proxy.username')}
                                value={proxyUsername}
                                onValueChange={(v) => {
                                    setProxyUsername(v);
                                }}
                                className='mr-2'
                            />
                        )}
                        {proxyPassword !== null && (
                            <Input
                                type='password'
                                variant='bordered'
                                isDisabled
                                label={t('config.general.proxy.password')}
                                value={proxyPassword}
                                onValueChange={(v) => {
                                    setProxyPassword(v);
                                }}
                                className='ml-2'
                            />
                        )}
                    </div>
                    <div className='config-item'>
                        {noProxy !== null && (
                            <Input
                                variant='bordered'
                                label={t('config.general.proxy.no_proxy')}
                                value={noProxy}
                                onValueChange={(v) => {
                                    setNoProxy(v);
                                }}
                            />
                        )}
                        </div>
                    </CardBody>
                </Card>
            </section>
        </>
    );
}
