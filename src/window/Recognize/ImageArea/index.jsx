import { Card, CardBody, CardFooter, Button, Tooltip } from '@nextui-org/react';
import { appWindow } from '@tauri-apps/api/window';
import React, { useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';
import { MdContentCopy } from 'react-icons/md';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api';
import { atom, useAtom } from 'jotai';
import toast, { Toaster } from 'react-hot-toast';

import { useConfig, useToastStyle } from '../../../hooks';

export const base64Atom = atom('');
let unlisten = null;

export default function ImageArea() {
    const [hideWindow] = useConfig('recognize_hide_window', false);
    const [base64, setBase64] = useAtom(base64Atom);
    const imgRef = useRef();
    const { t } = useTranslation();
    const toastStyle = useToastStyle();
    const load_img = () => {
        invoke('get_base64').then((v) => {
            setBase64(v);
            if (hideWindow) {
                appWindow.hide();
            } else {
                appWindow.show();
                appWindow.setFocus(true);
            }
        });
    };

    useEffect(() => {
        if (hideWindow !== null) {
            load_img();
            if (unlisten) {
                unlisten.then((f) => {
                    f();
                });
            }
            unlisten = listen('new_image', (_) => {
                load_img();
            });
        }
    }, [hideWindow]);

    return (
        <Card
            shadow='none'
            className='m3-card overflow-hidden h-full flex flex-col'
        >
            <Toaster />
            <CardBody className='bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] flex-1 min-h-0 p-[12px] flex items-center justify-center overflow-hidden'>
                {base64 !== '' && (
                    <img
                        ref={imgRef}
                        draggable={false}
                        className='object-contain max-h-full max-w-full rounded-[12px]'
                        src={'data:image/png;base64,' + base64}
                    />
                )}
            </CardBody>
            <CardFooter className='m3-card-footer justify-start'>
                <Tooltip content={t('recognize.copy_img')}>
                    <Button
                        isIconOnly
                        size='sm'
                        variant='light'
                        className='m3-toolbar-btn'
                        isDisabled={base64 === ''}
                        onPress={async () => {
                            if (!imgRef.current) return;
                            await invoke('copy_img', {
                                width: imgRef.current.naturalWidth,
                                height: imgRef.current.naturalHeight,
                            });
                            toast.success(t('common.copy_success'), { style: toastStyle });
                        }}
                    >
                        <MdContentCopy className='text-[16px]' />
                    </Button>
                </Tooltip>
            </CardFooter>
        </Card>
    );
}
