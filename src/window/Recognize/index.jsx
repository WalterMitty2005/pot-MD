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
            <div className='pot-popup-shell'>
                <div
                    className={`pot-popup-header ${osType === 'Darwin' ? 'justify-end' : ''}`}
                    data-tauri-drag-region='true'
                >
                    {osType !== 'Darwin' && (
                        <div
                            className='flex items-center gap-[7px] pl-[2px] pointer-events-none'
                            data-tauri-drag-region='true'
                        >
                            <span className='flex items-center justify-center w-[24px] h-[24px] rounded-[7px] bg-primary/12 text-primary'>
                                <MdDocumentScanner className='text-[15px]' />
                            </span>
                            <span className='text-[15px] font-semibold tracking-tight text-foreground'>
                                {t('config.recognize.title')}
                            </span>
                        </div>
                    )}

                    <div
                        className='flex-1 h-full'
                        data-tauri-drag-region='true'
                    />

                    <div className='flex items-center gap-[4px]'>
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
                                className='h-[28px] min-w-0 px-[10px] gap-[4px] rounded-[8px] text-[13.5px] font-medium bg-primary/12 text-primary hover:bg-primary/20 transition-colors'
                            >
                                {t('translate.ask_ai')}
                            </Button>
                        </Tooltip>

                        <div className='w-[1px] h-[14px] bg-default-200/80 dark:bg-white/10 mx-[2px]' />

                        <Button
                            isIconOnly
                            size='sm'
                            variant='light'
                            disableAnimation
                            className={`pot-popup-icon-btn ${pined ? '!text-primary !bg-primary/12' : ''}`}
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
                            className={`pot-popup-icon-btn hover:!text-danger hover:!bg-danger/10 ${
                                osType === 'Darwin' ? 'hidden' : ''
                            }`}
                            onPress={() => {
                                void appWindow.close();
                            }}
                        >
                            <MdClose className='text-[17px]' />
                        </Button>
                    </div>
                </div>

                <div className='flex-1 min-h-0 grid grid-cols-2 gap-[10px] px-[10px] pt-[10px]'>
                    <ImageArea />
                    <TextArea serviceInstanceConfigMap={serviceInstanceConfigMap} />
                </div>

                <div className='shrink-0 px-[10px] py-[10px]'>
                    <ControlArea
                        serviceInstanceList={serviceInstanceList}
                        serviceInstanceConfigMap={serviceInstanceConfigMap}
                    />
                </div>
            </div>
        )
    );
}
