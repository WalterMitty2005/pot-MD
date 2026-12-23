import { Card, CardBody, CardFooter, Button, Skeleton, Tooltip } from '@nextui-org/react';
import { sendNotification } from '@tauri-apps/api/notification';
import { writeText } from '@tauri-apps/api/clipboard';
import { atom, useAtom, useAtomValue } from 'jotai';
import React, { useEffect, useState } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { CgSpaceBetween } from 'react-icons/cg';
import { MdContentCopy } from 'react-icons/md';
import { MdSmartButton } from 'react-icons/md';
import { TbMarkdown, TbMarkdownOff } from 'react-icons/tb';
import { useTranslation } from 'react-i18next';
import { nanoid } from 'nanoid';

import Markdown, { looksLikeMarkdown } from '../../Translate/components/TargetArea/Markdown';
import { getServiceName, getServiceSouceType, ServiceSourceType } from '../../../utils/service_instance';
import { currentServiceInstanceKeyAtom, languageAtom, recognizeFlagAtom } from '../ControlArea';
import { invoke_plugin } from '../../../utils/invoke_plugin';
import { addHistoryRecord } from '../../../utils/history';
import * as builtinServices from '../../../services/recognize';
import { useConfig, useToastStyle } from '../../../hooks';
import { base64Atom } from '../ImageArea';
import { pluginListAtom } from '..';

export const textAtom = atom();
let recognizeId = 0;

export default function TextArea(props) {
    const { serviceInstanceConfigMap } = props;
    const [autoCopy] = useConfig('recognize_auto_copy', false);
    const [deleteNewline] = useConfig('recognize_delete_newline', false);
    const [hideWindow] = useConfig('recognize_hide_window', false);
    const [markdownRender] = useConfig('recognize_markdown_render', true);
    const [historyDisable] = useConfig('history_disable', false);
    const [appFontSize] = useConfig('app_font_size', 16);
    const popupFontSize = (Number(appFontSize) || 16) + 2;
    const recognizeFlag = useAtomValue(recognizeFlagAtom);
    const currentServiceInstanceKey = useAtomValue(currentServiceInstanceKeyAtom);
    const language = useAtomValue(languageAtom);
    const base64 = useAtomValue(base64Atom);
    const [loading, setLoading] = useState(false);
    const [text, setText] = useAtom(textAtom);
    const [error, setError] = useState('');
    const [markdownForce, setMarkdownForce] = useState(null);
    const pluginList = useAtomValue(pluginListAtom);
    const toastStyle = useToastStyle();
    const { t } = useTranslation();

    // whether to render the recognized text with the Markdown renderer.
    // null in markdownForce means "auto detect", otherwise the user toggled it manually.
    const useMarkdown =
        markdownRender !== false &&
        typeof text === 'string' &&
        text !== '' &&
        (markdownForce === null ? looksLikeMarkdown(text) : markdownForce);

    useEffect(() => {
        setText('');
        setError('');
        if (
            base64 !== '' &&
            currentServiceInstanceKey &&
            autoCopy !== null &&
            deleteNewline !== null &&
            hideWindow !== null
        ) {
            setLoading(true);
            if (getServiceSouceType(currentServiceInstanceKey) === ServiceSourceType.PLUGIN) {
                if (language in pluginList[getServiceName(currentServiceInstanceKey)].language) {
                    let id = nanoid();
                    recognizeId = id;
                    const pluginConfig = serviceInstanceConfigMap[currentServiceInstanceKey] ?? {};

                    invoke_plugin('recognize', getServiceName(currentServiceInstanceKey)).then(([func, utils]) => {
                        func(base64, pluginList[getServiceName(currentServiceInstanceKey)].language[language], {
                            config: pluginConfig,
                            utils,
                        }).then(
                            (v) => {
                                if (recognizeId !== id) return;
                                v = v.trim();
                                if (deleteNewline) {
                                    v = v.replace(/\-\s+/g, '').replace(/\s+/g, ' ');
                                }
                                setText(v);
                                setLoading(false);
                                if (!historyDisable && v) {
                                    addHistoryRecord({
                                        text: v,
                                        source: language || 'auto',
                                        target: 'recognize',
                                        service: currentServiceInstanceKey,
                                        result: v,
                                        recordType: 'recognize',
                                    }).catch(() => {});
                                }
                                if (autoCopy) {
                                    writeText(v).then(() => {
                                        if (hideWindow) {
                                            sendNotification({
                                                title: t('common.write_clipboard'),
                                                body: v,
                                            });
                                        }
                                    });
                                }
                            },
                            (e) => {
                                if (recognizeId !== id) return;
                                setError(e.toString());
                                setLoading(false);
                            }
                        );
                    });
                }
            } else {
                const instanceConfig = serviceInstanceConfigMap[currentServiceInstanceKey] ?? {};
                if (language in builtinServices[getServiceName(currentServiceInstanceKey)].Language) {
                    let id = nanoid();
                    recognizeId = id;
                    builtinServices[getServiceName(currentServiceInstanceKey)]
                        .recognize(
                            base64,
                            builtinServices[getServiceName(currentServiceInstanceKey)].Language[language],
                            {
                                config: instanceConfig,
                            }
                        )
                        .then(
                            (v) => {
                                if (recognizeId !== id) return;
                                v = v.trim();
                                if (deleteNewline) {
                                    v = v.replace(/\-\s+/g, '').replace(/\s+/g, ' ');
                                }
                                setText(v);
                                setLoading(false);
                                if (!historyDisable && v) {
                                    addHistoryRecord({
                                        text: v,
                                        source: language || 'auto',
                                        target: 'recognize',
                                        service: currentServiceInstanceKey,
                                        result: v,
                                        recordType: 'recognize',
                                    }).catch(() => {});
                                }
                                if (autoCopy) {
                                    writeText(v).then(() => {
                                        if (hideWindow) {
                                            sendNotification({
                                                title: t('common.write_clipboard'),
                                                body: v,
                                            });
                                        }
                                    });
                                }
                            },
                            (e) => {
                                if (recognizeId !== id) return;
                                setError(e.toString());
                                setLoading(false);
                            }
                        );
                } else {
                    setError('Language not supported');
                    setLoading(false);
                }
            }
        }
    }, [base64, currentServiceInstanceKey, language, recognizeFlag, autoCopy, deleteNewline, hideWindow]);

    return (
        <Card
            shadow='none'
            className='m3-input-card overflow-hidden h-full flex flex-col'
        >
            <Toaster />
            <CardBody className='bg-transparent flex-1 min-h-0 px-[14px] pt-[12px] pb-[10px] overflow-y-auto'>
                {loading ? (
                    <div className='space-y-3 py-[4px]'>
                        <Skeleton className='w-3/5 rounded-lg'>
                            <div className='h-3 w-3/5 rounded-lg bg-default-200'></div>
                        </Skeleton>
                        <Skeleton className='w-4/5 rounded-lg'>
                            <div className='h-3 w-4/5 rounded-lg bg-default-200'></div>
                        </Skeleton>
                        <Skeleton className='w-2/5 rounded-lg'>
                            <div className='h-3 w-2/5 rounded-lg bg-default-300'></div>
                        </Skeleton>
                    </div>
                ) : (
                    <>
                        {text &&
                            (useMarkdown ? (
                                <div className='h-full overflow-y-auto'>
                                    <Markdown
                                        text={text}
                                        fontSize={popupFontSize}
                                    />
                                </div>
                            ) : (
                                <textarea
                                    value={text}
                                    className='bg-transparent h-full w-full resize-none focus:outline-none leading-relaxed text-[var(--md-sys-color-on-surface)]'
                                    style={{ fontSize: `${popupFontSize}px` }}
                                    onChange={(e) => {
                                        setText(e.target.value);
                                    }}
                                />
                            ))}
                        {error && (
                            <textarea
                                value={error}
                                readOnly
                                className='bg-transparent h-full w-full resize-none focus:outline-none leading-relaxed text-[var(--md-sys-color-error)]'
                                style={{ fontSize: `${popupFontSize}px` }}
                                onChange={(e) => {
                                    setText(e.target.value);
                                }}
                            />
                        )}
                    </>
                )}
            </CardBody>
            <CardFooter className='m3-card-footer justify-start'>
                <div className='flex items-center gap-[4px]'>
                    <Tooltip content={t('recognize.copy_text')}>
                        <Button
                            isIconOnly
                            size='sm'
                            variant='light'
                            className='m3-toolbar-btn'
                            isDisabled={!text}
                            onPress={() => {
                                writeText(text).then(() => {
                                    toast.success(t('common.copy_success'), { style: toastStyle });
                                });
                            }}
                        >
                            <MdContentCopy className='text-[16px]' />
                        </Button>
                    </Tooltip>
                    <Tooltip
                        content={
                            useMarkdown ? t('recognize.markdown_view_off') : t('recognize.markdown_view_on')
                        }
                    >
                        <Button
                            isIconOnly
                            size='sm'
                            variant='light'
                            className='m3-toolbar-btn'
                            isDisabled={!text || markdownRender === false}
                            onPress={() => {
                                setMarkdownForce(!useMarkdown);
                            }}
                        >
                            {useMarkdown ? (
                                <TbMarkdownOff className='text-[17px]' />
                            ) : (
                                <TbMarkdown className='text-[17px]' />
                            )}
                        </Button>
                    </Tooltip>
                    <Tooltip content={t('recognize.delete_newline')}>
                        <Button
                            isIconOnly
                            variant='light'
                            size='sm'
                            className='m3-toolbar-btn'
                            isDisabled={!text}
                            onPress={() => {
                                setText(text.replace(/\-\s+/g, '').replace(/\s+/g, ' '));
                            }}
                        >
                            <MdSmartButton className='text-[17px]' />
                        </Button>
                    </Tooltip>
                    <Tooltip content={t('recognize.delete_space')}>
                        <Button
                            isIconOnly
                            variant='light'
                            size='sm'
                            className='m3-toolbar-btn'
                            isDisabled={!text}
                            onPress={() => {
                                setText(text.replaceAll(' ', ''));
                            }}
                        >
                            <CgSpaceBetween className='text-[17px]' />
                        </Button>
                    </Tooltip>
                </div>
            </CardFooter>
        </Card>
    );
}
