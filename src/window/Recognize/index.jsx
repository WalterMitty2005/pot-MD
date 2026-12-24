import { readDir, BaseDirectory, readTextFile, exists } from '@tauri-apps/api/fs';
import { appConfigDir, join } from '@tauri-apps/api/path';
import { convertFileSrc, invoke } from '@tauri-apps/api/tauri';
import { appWindow } from '@tauri-apps/api/window';
import React, { useState, useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';
import { Button, Tooltip } from '@nextui-org/react';
import { BsPinFill } from 'react-icons/bs';
import { MdClose, MdDocumentScanner } from 'react-icons/md';
import { HiSparkles } from 'react-icons/hi';
import { useTranslation } from 'react-i18next';
import { atom, useAtom, useAtomValue } from 'jotai';

import { store } from '../../utils/store';
import { osType } from '../../utils/env';
import { getWindowSelectedText } from '../../utils/selection';
import { useConfig } from '../../hooks';
import ControlArea from './ControlArea';
import ImageArea from './ImageArea';
import TextArea, { textAtom } from './TextArea';

export const pluginListAtom = atom();

let blurTimeout = null;

const listenBlur = () => {
    return listen('tauri://blur', () => {
        if (appWindow.label === 'recognize') {
            if (blurTimeout) {
                clearTimeout(blurTimeout);
            }
            // 50ms后关闭窗口，因为在 windows 下拖动窗口时会先切换成 blur 再立即切换成 focus
            // 如果直接关闭将导致窗口无法拖动
            blurTimeout = setTimeout(async () => {
                await appWindow.close();
            }, 50);
        }
    });
};

let unlisten = listenBlur();
// 取消 blur 监听
const unlistenBlur = () => {
    unlisten.then((f) => {
        f();
    });
};

// 监听 focus 事件取消 blurTimeout 时间之内的关闭窗口
void listen('tauri://focus', () => {
    if (blurTimeout) {
        clearTimeout(blurTimeout);
    }
});

export default function Recognize() {
    const [pluginList, setPluginList] = useAtom(pluginListAtom);
    const [closeOnBlur] = useConfig('recognize_close_on_blur', false);
    const [pined, setPined] = useState(false);
    const [serviceInstanceList] = useConfig('recognize_service_list', ['system', 'tesseract']);
    const [serviceInstanceConfigMap, setServiceInstanceConfigMap] = useState(null);
    const recognizedText = useAtomValue(textAtom);
    const { t } = useTranslation();
    const selectedTextRef = useRef('');

    const captureSelection = (e) => {
        selectedTextRef.current = getWindowSelectedText();
        e.preventDefault();
    };

    const handleOpenAsk = () => {
        const selected = selectedTextRef.current || getWindowSelectedText();
        selectedTextRef.current = '';
        const fallback = typeof recognizedText === 'string' && recognizedText.trim() ? recognizedText.trim() : null;
        const prefill = selected || fallback;
        void invoke('open_ask_window', { prefill });
    };

    const loadPluginList = async () => {
        let temp = {};
        if (await exists(`plugins/recognize`, { dir: BaseDirectory.AppConfig })) {
            const plugins = await readDir(`plugins/recognize`, { dir: BaseDirectory.AppConfig });
            for (const plugin of plugins) {
                const infoStr = await readTextFile(`plugins/recognize/${plugin.name}/info.json`, {
                    dir: BaseDirectory.AppConfig,
                });
                let pluginInfo = JSON.parse(infoStr);
                if ('icon' in pluginInfo) {
                    const appConfigDirPath = await appConfigDir();
                    const iconPath = await join(
                        appConfigDirPath,
                        `/plugins/recognize/${plugin.name}/${pluginInfo.icon}`
                    );
                    pluginInfo.icon = convertFileSrc(iconPath);
                }
                temp[plugin.name] = pluginInfo;
            }
        }
        setPluginList({ ...temp });
    };
    const loadServiceInstanceConfigMap = async () => {
        const config = {};
        for (const serviceInstanceKey of serviceInstanceList) {
            config[serviceInstanceKey] = (await store.get(serviceInstanceKey)) ?? {};
        }
        setServiceInstanceConfigMap({ ...config });
    };
    useEffect(() => {
        if (serviceInstanceList !== null) {
            loadServiceInstanceConfigMap();
        }
    }, [serviceInstanceList]);

    useEffect(() => {
        loadPluginList();
    }, []);
    // 是否自动关闭窗口
    useEffect(() => {
        if (closeOnBlur !== null && !closeOnBlur) {
            unlistenBlur();
        }
    }, [closeOnBlur]);

    return (
        pluginList &&
        serviceInstanceConfigMap !== null && (
            <div className='m3-window-shell'>
                <div
                    className={`m3-top-bar ${osType === 'Darwin' ? 'justify-end' : ''}`}
                    data-tauri-drag-region='true'
                >
                    {osType !== 'Darwin' && (
                        <div
                            className='flex items-center gap-[8px] pointer-events-none'
                            data-tauri-drag-region='true'
                        >
                            <span
                                className='w-[24px] h-[24px] rounded-[6px] flex items-center justify-center shrink-0 text-white shadow-[0_1px_2px_rgba(0,0,0,0.14)]'
                                style={{ backgroundColor: '#30b0c7' }}
                            >
                                <MdDocumentScanner className='text-[14px]' />
                            </span>
                            <span className='m3-top-title'>{t('config.recognize.title')}</span>
                        </div>
                    )}

                    <div
                        className='flex-1 h-full'
                        data-tauri-drag-region='true'
                    />

                    <div className='flex items-center gap-[6px]'>
                        <Tooltip
                            content={t('translate.ask_ai_tip')}
                            placement='bottom'
                            delay={400}
                        >
                            <Button
                                size='sm'
                                variant='flat'
                                onMouseDown={captureSelection}
                                onPress={handleOpenAsk}
                                startContent={<HiSparkles className='text-[15px] shrink-0' />}
                                className='m3-btn-tonal min-h-[2rem] h-auto py-[4px] min-w-0 px-[12px] gap-[6px] text-[0.85rem] font-medium tracking-[0.1px]'
                            >
                                {t('translate.ask_ai')}
                            </Button>
                        </Tooltip>

                        <Button
                            isIconOnly
                            size='sm'
                            variant='light'
                            disableAnimation
                            className={`m3-icon-btn ${pined ? 'm3-icon-btn-active' : ''}`}
                            onPress={() => {
                                if (pined) {
                                    if (closeOnBlur) {
                                        unlisten = listenBlur();
                                    }
                                    appWindow.setAlwaysOnTop(false);
                                } else {
                                    unlistenBlur();
                                    appWindow.setAlwaysOnTop(true);
                                }
                                setPined(!pined);
                            }}
                        >
                            <BsPinFill className='text-[15px]' />
                        </Button>
                        <Button
                            isIconOnly
                            size='sm'
                            variant='light'
                            disableAnimation
                            className={`m3-icon-btn m3-close-btn ${osType === 'Darwin' ? 'hidden' : ''}`}
                            onPress={() => {
                                void appWindow.close();
                            }}
                        >
                            <MdClose className='text-[18px]' />
                        </Button>
                    </div>
                </div>

                <div className='flex-1 min-h-0 grid grid-cols-2 gap-[12px] px-[12px] pt-[10px]'>
                    <ImageArea />
                    <TextArea serviceInstanceConfigMap={serviceInstanceConfigMap} />
                </div>

                <div className='shrink-0 px-[12px] py-[12px]'>
                    <ControlArea
                        serviceInstanceList={serviceInstanceList}
                        serviceInstanceConfigMap={serviceInstanceConfigMap}
                    />
                </div>
            </div>
        )
    );
}
