import { appWindow } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/tauri';
import { writeText } from '@tauri-apps/api/clipboard';
import { emit, listen } from '@tauri-apps/api/event';
import { useTranslation } from 'react-i18next';
import { Button, Tooltip } from '@nextui-org/react';
import { PiTranslateFill } from 'react-icons/pi';
import { MdContentCopy } from 'react-icons/md';
import React, { useEffect, useRef, useState } from 'react';

export default function Popup() {
    const { t } = useTranslation();
    const [text, setText] = useState('');
    const [popupOpacity, setPopupOpacity] = useState(1);
    const [baseOpacity, setBaseOpacity] = useState(1);
    const timerRef = useRef(null);
    // Base (maximum) opacity from config, applied on every show
    const baseOpacityRef = useRef(1);

    // Keep the Rust hook thread's visibility cache in sync. While the popup is
    // hidden, the global mouse hook skips all window IPC on every mouse move,
    // which keeps dragging other windows as smooth as the no-popup build.
    async function showPopup() {
        await appWindow.show();
        emit('popup_visible', true);
    }

    async function hidePopup() {
        await appWindow.hide();
        emit('popup_visible', false);
    }

    function armAutoClose() {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(async () => {
            await hidePopup();
        }, 8000);
    }

    useEffect(() => {
        // The Rust side emits "popup_text" right after window creation, which
        // races with page load (listener not yet registered). So on mount we
        // fetch the stored text first, then rely on events for updates.
        (async () => {
            try {
                // User-configured base opacity, so a translucent popup does
                // not flash fully opaque on show.
                const base = await invoke('popup_get_preferences');
                baseOpacityRef.current = typeof base === 'number' ? base : 1;
                setBaseOpacity(baseOpacityRef.current);
                const stored = await invoke('popup_get_text');
                if (stored && stored.trim()) {
                    setText(stored);
                    // Reset opacity (to base) in case the popup was faded out
                    // by the mouse-move-away logic on the Rust side.
                    setPopupOpacity(baseOpacityRef.current);
                    await showPopup();
                    armAutoClose();
                }
            } catch (e) {
                // ignore
            }
        })();

        const unlisten = listen('popup_text', async (event) => {
            setText(event.payload);
            setPopupOpacity(baseOpacityRef.current);
            await showPopup();
            armAutoClose();
        });

        // The Rust side computes how far the mouse is from the popup and emits
        // a 0..1 opacity so the card fades out smoothly as you move away, then
        // hides it. We just apply it to the card via CSS (Tauri 1.8 has no
        // window-level setOpacity API).
        const unlistenOpacity = listen('popup_opacity', (event) => {
            setPopupOpacity(event.payload);
        });

        // Hide when the popup loses focus (user clicked elsewhere). The Rust
        // side also dismisses on mouse-move-away, but this covers clicks that
        // don't move the cursor.
        const unlistenBlur = listen('tauri://blur', async () => {
            await hidePopup();
        });

        return () => {
            unlisten.then((fn) => fn());
            unlistenBlur.then((fn) => fn());
            unlistenOpacity.then((fn) => fn());
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
        };
    }, []);

    async function handleTranslate() {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }
        // Trigger the same pipeline as the configured translate hotkey
        // (e.g. Ctrl+1). Rust refocuses the source app and re-reads the
        // selection, then the frontend closes this popup.
        await invoke('popup_translate');
        await hidePopup();
    }

    async function handleCopy() {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }
        await writeText(text);
        await hidePopup();
    }

    return (
        // When the base opacity is 100% the card background must be fully
        // opaque; at lower base values a translucent frosted-glass panel
        // shows through.
        <div
            className='w-screen h-screen flex items-center justify-center rounded-full border shadow-[var(--md-sys-elevation-level2)] overflow-hidden select-none transition-opacity duration-150'
            style={{
                opacity: popupOpacity,
                backgroundColor:
                    baseOpacity >= 0.99 ? 'var(--apple-bg-cell)' : 'var(--apple-glass-bg)',
                borderColor: 'var(--apple-control-border)',
                backdropFilter: 'blur(24px) saturate(180%)',
                WebkitBackdropFilter: 'blur(24px) saturate(180%)',
                boxShadow: 'inset 0 1px 0 var(--apple-glass-highlight), var(--md-sys-elevation-level2)',
            }}
        >
            <div className='flex items-center gap-[4px] px-[6px]'>
                <Tooltip content={t('popup.translate')} placement='bottom' delay={500}>
                    <Button
                        isIconOnly
                        size='sm'
                        variant='light'
                        className='m3-icon-btn'
                        onPress={handleTranslate}
                    >
                        <PiTranslateFill className='text-[17px]' />
                    </Button>
                </Tooltip>
                <Tooltip content={t('popup.copy')} placement='bottom' delay={500}>
                    <Button
                        isIconOnly
                        size='sm'
                        variant='light'
                        className='m3-icon-btn'
                        onPress={handleCopy}
                    >
                        <MdContentCopy className='text-[16px]' />
                    </Button>
                </Tooltip>
            </div>
        </div>
    );
}
