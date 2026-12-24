import { Card, CardBody, CardFooter, Button, Spinner, Tooltip } from '@nextui-org/react';
import {
    Dropdown,
    DropdownTrigger,
    DropdownMenu,
    DropdownItem,
    Popover,
    PopoverTrigger,
    PopoverContent,
} from '@nextui-org/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { writeText } from '@tauri-apps/api/clipboard';
import { invoke } from '@tauri-apps/api/tauri';
import { MdContentCopy, MdExpandMore, MdHistory, MdAdd, MdClose } from 'react-icons/md';
import { HiSparkles } from 'react-icons/hi';
import { BsPinFill, BsArrowUp, BsStopFill } from 'react-icons/bs';
import { TbMarkdown, TbMarkdownOff } from 'react-icons/tb';
import { useTranslation } from 'react-i18next';
import { LuDelete } from 'react-icons/lu';
import toast, { Toaster } from 'react-hot-toast';
import { appWindow, currentMonitor } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';

import Markdown from '../Translate/components/TargetArea/Markdown';
import { useConfig, useToastStyle } from '../../hooks';
import { store } from '../../utils/store';
import { osType } from '../../utils/env';
import { getServiceName } from '../../utils/service_instance';
import { ASK_HISTORY_LIMIT, buildAskConfig, cleanAnswer, supportsAsk, trimHistory } from './utils';
import * as builtinServices from '../../services/translate';

// Chat sessions kept on disk. Older ones fall off the end; the window always
// opens on a fresh session, so this is a "recent conversations" list.
const ASK_SESSION_LIMIT = 30;

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const isValidMessage = (m) =>
    m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant');

const sessionMessages = (s) => (Array.isArray(s?.messages) ? s.messages.filter(isValidMessage) : []);

/**
 * AI Q&A window.
 *
 * Thin chat surface over the LLM services the user already configured for
 * translation: no translation prompt, just the question.
 *
 * Two layers of state:
 * - `messages` is the conversation currently on screen.
 * - `sessions` is the list of past conversations, persisted to the config
 *   store. Opening the window always starts a new session; earlier ones stay
 *   in the history popover and can be switched back to at any time.
 */
export default function Ask() {
    const [question, setQuestion] = useState('');
    const [messages, setMessages] = useState([]);
    const [sessions, setSessions] = useState([]);
    const [activeId, setActiveId] = useState('');
    const [historyOpen, setHistoryOpen] = useState(false);
    const [hydrated, setHydrated] = useState(false);
    const [loading, setLoading] = useState(false);
    const [pined, setPined] = useState(false);
    const [serviceInstanceKey, setServiceInstanceKey] = useState('');
    const [availableInstances, setAvailableInstances] = useState([]);
    const [markdownForce, setMarkdownForce] = useState(null);

    const [appFontSize] = useConfig('app_font_size', 16);
    const popupFontSize = (Number(appFontSize) || 16) + 2;
    const [markdownRender] = useConfig('ask_markdown_render', true);
    const [alwaysOnTop] = useConfig('translate_always_on_top', false);
    const [preferredInstance] = useConfig('ask_service_instance', '');

    const { t } = useTranslation();
    const toastStyle = useToastStyle();
    const textAreaRef = useRef(null);
    const scrollRef = useRef(null);
    // Bumped on every ask so a slow earlier request cannot overwrite the
    // answer of a newer one (same guard the translate cards use).
    const askIdRef = useRef(0);
    const abortControllerRef = useRef(null);

    // Restore history and open a fresh session. "Every open is a new page":
    // the previous conversation stays in the history list untouched.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            let loaded = [];
            try {
                const saved = (await store.get('ask_sessions')) ?? [];
                if (Array.isArray(saved)) {
                    loaded = saved
                        .map((s) => ({
                            id: typeof s?.id === 'string' && s.id ? s.id : newId(),
                            title: typeof s?.title === 'string' ? s.title : '',
                            updatedAt: Number(s?.updatedAt) || Date.now(),
                            messages: sessionMessages(s),
                        }))
                        .filter((s) => s.messages.length > 0);
                }
                // Migrate the single-conversation format used before 1.2.0.
                if (loaded.length === 0) {
                    const legacy = (await store.get('ask_history')) ?? [];
                    if (Array.isArray(legacy)) {
                        const migrated = legacy.filter(isValidMessage);
                        if (migrated.length > 0) {
                            loaded = [
                                { id: newId(), title: '', updatedAt: Date.now(), messages: migrated },
                            ];
                            // Drop the old key so the migration does not run
                            // again if the app closes before this session is
                            // persisted (an empty fresh session is not saved).
                            try {
                                await store.delete('ask_history');
                            } catch {
                                // Non-fatal: worst case the old text is read once more.
                            }
                        }
                    }
                }
            } catch {
                // A broken store must not prevent the window from opening.
            }
            if (cancelled) return;

            const fresh = { id: newId(), title: '', updatedAt: Date.now(), messages: [] };
            setSessions([fresh, ...loaded].sort((a, b) => b.updatedAt - a.updatedAt));
            setActiveId(fresh.id);
            setMessages([]);
            setHydrated(true);
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    // Mirror the on-screen conversation into its session slot.
    useEffect(() => {
        if (!hydrated || !activeId) return;
        setSessions((prev) =>
            prev.map((s) =>
                s.id === activeId
                    ? { ...s, messages, updatedAt: messages.length > 0 ? Date.now() : s.updatedAt }
                    : s
            )
        );
    }, [messages, hydrated, activeId]);

    // Persist the session list (debounced: streaming rewrites the last message
    // on every chunk, and each write hits the config file).
    const persistSessions = async (list) => {
        const keep = list
            .filter((s) => sessionMessages(s).length > 0)
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .slice(0, ASK_SESSION_LIMIT);
        await store.set('ask_sessions', keep);
        await store.save();
    };

    // Mirror the latest list into a ref so closeWindow() can flush it without
    // waiting for the debounce.
    const sessionsRef = useRef([]);
    useEffect(() => {
        sessionsRef.current = sessions;
    }, [sessions]);

    useEffect(() => {
        if (!hydrated) return;
        const timer = setTimeout(() => {
            persistSessions(sessions).catch(() => {});
        }, 500);
        return () => clearTimeout(timer);
    }, [sessions, hydrated]);

    // 记住窗口退出时的位置与大小（统一存逻辑像素，适配不同 DPI）
    const saveWindowBounds = async () => {
        try {
            const [position, size, monitor] = await Promise.all([
                appWindow.outerPosition(),
                appWindow.outerSize(),
                currentMonitor(),
            ]);
            if (!monitor) return;
            const factor = monitor.scaleFactor;
            const logicalPos = position.toLogical(factor);
            const logicalSize = size.toLogical(factor);
            await store.set('ask_window_position_x', Math.round(logicalPos.x));
            await store.set('ask_window_position_y', Math.round(logicalPos.y));
            // 仅在有效尺寸范围内写入，避免最小化或异常瞬间覆盖
            const w = Math.round(logicalSize.width);
            const h = Math.round(logicalSize.height);
            if (w >= 260 && h >= 220) {
                await store.set('ask_window_width', w);
                await store.set('ask_window_height', h);
            }
            await store.save();
            await invoke('reload_store');
        } catch {
            // 窗口几何信息属于便利性记忆，不向上抛出错误
        }
    };

    const closingRef = useRef(false);

    // 拖动与缩放时防抖落盘
    useEffect(() => {
        let timer = null;
        const scheduleSave = () => {
            if (timer) clearTimeout(timer);
            timer = setTimeout(saveWindowBounds, 120);
        };
        const unlistenMove = listen('tauri://move', scheduleSave);
        const unlistenResize = listen('tauri://resize', scheduleSave);
        // 拦截所有关闭途径（含 Alt+F4 / 系统关闭），确保退出前完成位置、大小与会话持久化
        const unlistenClose = appWindow.onCloseRequested(async (event) => {
            if (closingRef.current) return;
            event.preventDefault();
            closingRef.current = true;
            abortControllerRef.current?.abort();
            abortControllerRef.current = null;
            await Promise.all([saveWindowBounds(), persistSessions(sessionsRef.current).catch(() => {})]);
            await appWindow.close();
        });
        // 窗口内任意焦点位置按 Escape 均先保存位置与大小再关闭
        const onWindowKeyDown = (e) => {
            if (e.key === 'Escape') {
                void closeWindow();
            }
        };
        window.addEventListener('keydown', onWindowKeyDown);
        return () => {
            if (timer) clearTimeout(timer);
            unlistenMove.then((f) => f());
            unlistenResize.then((f) => f());
            unlistenClose.then((f) => f());
            window.removeEventListener('keydown', onWindowKeyDown);
        };
    }, []);

    // 关闭按钮与 Esc 统一走同一关闭流程，确保位置、大小与会话立即落盘
    const closeWindow = async () => {
        if (closingRef.current) return;
        closingRef.current = true;
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        await Promise.all([saveWindowBounds(), persistSessions(sessionsRef.current).catch(() => {})]);
        void appWindow.close();
    };

    // Pick the backend: the user's explicit choice when it is still a valid
    // LLM instance, else the first LLM instance in the translate service list.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            const list = (await store.get('translate_service_list')) ?? [];
            const keys = (Array.isArray(list) ? list : []).filter((k) =>
                supportsAsk(getServiceName(k))
            );
            const rows = [];
            for (const key of keys) {
                const cfg = (await store.get(key)) ?? {};
                const serviceName = getServiceName(key);
                rows.push({
                    key,
                    serviceName,
                    label:
                        cfg.instanceName ||
                        t(`services.translate.${serviceName}.title`, { defaultValue: serviceName }),
                    model: cfg.model || '',
                });
            }
            if (cancelled) return;
            setAvailableInstances(rows);

            let chosen = '';
            if (preferredInstance && supportsAsk(getServiceName(preferredInstance))) {
                chosen = preferredInstance;
            } else if (rows.length > 0) {
                chosen = rows[0].key;
            }
            setServiceInstanceKey(chosen);
        })();
        return () => {
            cancelled = true;
        };
    }, [preferredInstance, t]);

    useEffect(() => {
        if (alwaysOnTop !== null && alwaysOnTop) {
            appWindow.setAlwaysOnTop(true);
            setPined(true);
        }
    }, [alwaysOnTop]);

    // Hotkey pressed while the window is open: keep the conversation, just
    // bring it forward. A new session is created on open, not on every press.
    useEffect(() => {
        const unlistenReset = listen('ask_reset', () => {
            appWindow.setFocus();
            textAreaRef.current?.focus();
        });
        const unlistenPrefill = listen('ask_prefill', (event) => {
            const incoming = typeof event.payload === 'string' ? event.payload.trim() : '';
            if (incoming) {
                setQuestion(incoming);
            }
            appWindow.setFocus();
            setTimeout(() => {
                textAreaRef.current?.focus();
            }, 30);
        });
        // 首次打开窗口时拉取可能存在的预填文本（来自翻译弹窗的「问 AI」按钮）
        invoke('get_ask_prefill')
            .then((prefill) => {
                if (typeof prefill === 'string' && prefill.trim()) {
                    setQuestion(prefill.trim());
                    setTimeout(() => {
                        textAreaRef.current?.focus();
                    }, 30);
                }
            })
            .catch(() => {});
        return () => {
            unlistenReset.then((f) => f());
            unlistenPrefill.then((f) => f());
        };
    }, []);

    // Grow the textarea to fit content, like the translate source box.
    useEffect(() => {
        if (textAreaRef.current) {
            textAreaRef.current.style.height = '40px';
            textAreaRef.current.style.height = `${Math.min(textAreaRef.current.scrollHeight, 160)}px`;
        }
    }, [question]);

    // Follow the tail of the conversation, unless the user scrolled up.
    const stickToBottomRef = useRef(true);
    useEffect(() => {
        const el = scrollRef.current;
        if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight;
    }, [messages, loading]);

    const appendMessage = (msg) => setMessages((prev) => [...prev, msg]);

    const replaceLastAnswer = (id, text) => {
        if (askIdRef.current !== id) return;
        setMessages((prev) => {
            const next = [...prev];
            const last = next.length - 1;
            if (last >= 0 && next[last].role === 'assistant') {
                next[last] = { role: 'assistant', content: text };
            }
            return next;
        });
    };

    const failLastAnswer = (id, text) => {
        if (askIdRef.current !== id) return;
        setMessages((prev) => {
            const next = [...prev];
            const last = next.length - 1;
            if (last >= 0 && next[last].role === 'assistant') {
                next[last] = { role: 'assistant', content: text, error: true };
            }
            return next;
        });
    };

    const ask = async () => {
        const q = question.trim();
        if (!q || loading) return;

        const serviceName = getServiceName(serviceInstanceKey);
        if (!serviceInstanceKey || !supportsAsk(serviceName)) {
            appendMessage({ role: 'assistant', content: t('ask.no_service'), error: true });
            return;
        }

        const id = ++askIdRef.current;
        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;
        // Replay the retained turns, then the new question.
        const turns = [...trimHistory(messages, ASK_HISTORY_LIMIT), { role: 'user', content: q }];

        stickToBottomRef.current = true;
        setQuestion('');
        setLoading(true);
        appendMessage({ role: 'user', content: q });
        appendMessage({ role: 'assistant', content: '' });

        try {
            const instanceConfig = (await store.get(serviceInstanceKey)) ?? {};
            const service = builtinServices[serviceName];
            if (!service || typeof service.translate !== 'function') {
                throw new Error(`Service not available: ${serviceName}`);
            }

            // Languages are irrelevant for Q&A; pass 'auto' so provider-side
            // language mapping never gets in the way.
            await service.translate(q, 'auto', 'auto', {
                config: buildAskConfig(instanceConfig, serviceName, turns),
                detect: 'auto',
                signal: controller.signal,
                setResult: (v) => replaceLastAnswer(id, cleanAnswer(v)),
            }).then((v) => replaceLastAnswer(id, cleanAnswer(v)));
        } catch (e) {
            // 用户主动停止生成时静默结束，不写入错误气泡
            if (controller.signal.aborted || askIdRef.current !== id) {
                return;
            }
            failLastAnswer(id, e?.toString?.() ?? String(e));
        } finally {
            if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
            }
            if (askIdRef.current === id) {
                setLoading(false);
            }
        }
    };

    // 手动暂停/停止当前 AI 生成：中断底层流式请求并保留已输出内容
    const stopAsk = () => {
        askIdRef.current += 1;
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        setLoading(false);
        setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === 'assistant' && !last.error && last.content === '') {
                return prev.slice(0, -1);
            }
            return prev;
        });
    };

    const keyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            ask();
        }
        if (e.key === 'Escape') {
            void closeWindow();
        }
    };

    const startNewSession = () => {
        askIdRef.current += 1;
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        const fresh = { id: newId(), title: '', updatedAt: Date.now(), messages: [] };
        // Drop the current session if it never got a message.
        setSessions((prev) => [fresh, ...prev.filter((s) => sessionMessages(s).length > 0)]);
        setActiveId(fresh.id);
        setMessages([]);
        setQuestion('');
        setMarkdownForce(null);
        setLoading(false);
        setHistoryOpen(false);
        textAreaRef.current?.focus();
    };

    // "Clear" empties the current conversation; the session itself stays as
    // the blank page you are on, and nothing in the history is touched.
    const clearConversation = () => {
        askIdRef.current += 1;
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        setLoading(false);
        setMessages([]);
        setQuestion('');
        setMarkdownForce(null);
        textAreaRef.current?.focus();
    };

    const switchSession = (id) => {
        if (id === activeId) {
            setHistoryOpen(false);
            return;
        }
        const target = sessions.find((s) => s.id === id);
        if (!target) return;
        askIdRef.current += 1;
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        setLoading(false);
        setActiveId(id);
        setMessages(sessionMessages(target));
        setQuestion('');
        setMarkdownForce(null);
        setHistoryOpen(false);
        stickToBottomRef.current = true;
        textAreaRef.current?.focus();
    };

    const deleteSession = (id) => {
        const remaining = sessions.filter((s) => s.id !== id);
        if (id !== activeId) {
            setSessions(remaining);
            return;
        }
        const fallback = remaining
            .filter((s) => sessionMessages(s).length > 0)
            .sort((a, b) => b.updatedAt - a.updatedAt)[0];
        if (fallback) {
            setActiveId(fallback.id);
            setMessages(sessionMessages(fallback));
            setSessions(remaining);
            setQuestion('');
            setMarkdownForce(null);
            setLoading(false);
            return;
        }
        // Nothing left with content. Start clean without calling
        // startNewSession(), which keeps every non-empty session and would
        // resurrect the one just deleted.
        const fresh = { id: newId(), title: '', updatedAt: Date.now(), messages: [] };
        setSessions([fresh]);
        setActiveId(fresh.id);
        setMessages([]);
        setQuestion('');
        setMarkdownForce(null);
        setLoading(false);
    };

    // Header label: instance name + model, so it reads as "OpenAI · gpt-4o".
    const currentInstance = useMemo(
        () => availableInstances.find((i) => i.key === serviceInstanceKey),
        [availableInstances, serviceInstanceKey]
    );
    const currentLabel = currentInstance
        ? currentInstance.model
            ? `${currentInstance.label} · ${currentInstance.model}`
            : currentInstance.label
        : t('ask.no_service_short');

    // Markdown is the default rendering. `markdownForce` is only the manual
    // override (plain text when the user turns it off).
    const mdActive = markdownForce === null ? markdownRender : markdownForce;

    const renderAnswer = (text) =>
        mdActive ? (
            <Markdown
                text={text}
                fontSize={popupFontSize}
            />
        ) : (
            <p
                className='whitespace-pre-wrap leading-relaxed text-foreground'
                style={{ fontSize: `${popupFontSize}px` }}
            >
                {text}
            </p>
        );

    const titleOf = (s) => {
        const first = sessionMessages(s).find((m) => m.role === 'user' && m.content.trim());
        const raw = (s.title || first?.content || '').trim().replace(/\s+/g, ' ');
        if (!raw) return t('ask.untitled');
        return raw.length > 26 ? `${raw.slice(0, 26)}…` : raw;
    };

    const timeOf = (ts) => {
        const d = new Date(ts);
        const now = new Date();
        if (d.toDateString() === now.toDateString()) {
            return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        return d.toLocaleDateString();
    };

    const pastSessions = sessions
        .filter((s) => sessionMessages(s).length > 0)
        .sort((a, b) => b.updatedAt - a.updatedAt);

    return (
        <div className='m3-window-shell'>
            <Toaster />
            <div
                className={`m3-top-bar ${osType === 'Darwin' ? 'justify-end' : ''}`}
                data-tauri-drag-region='true'
            >
                {osType !== 'Darwin' && (
                    <div className='flex items-center gap-[8px] min-w-0'>
                        <span
                            className='w-[24px] h-[24px] rounded-[6px] flex items-center justify-center shrink-0 text-white shadow-[0_1px_2px_rgba(0,0,0,0.14)]'
                            style={{ backgroundColor: '#af52de' }}
                            data-tauri-drag-region='true'
                        >
                            <HiSparkles className='text-[14px]' />
                        </span>
                        <Dropdown
                            placement='bottom-start'
                            isDisabled={availableInstances.length === 0}
                        >
                            <DropdownTrigger>
                                <Button
                                    size='sm'
                                    variant='flat'
                                    className='m3-btn-surface min-h-[2rem] h-auto py-[4px] min-w-0 px-[12px] gap-[4px] text-[0.85rem] font-medium max-w-[200px]'
                                    endContent={<MdExpandMore className='text-[16px] opacity-75 shrink-0' />}
                                >
                                    <span className='truncate'>{currentLabel}</span>
                                </Button>
                            </DropdownTrigger>
                            <DropdownMenu
                                aria-label={t('ask.switch_model')}
                                className='max-h-[50vh] overflow-y-auto'
                                selectionMode='single'
                                selectedKeys={serviceInstanceKey ? [serviceInstanceKey] : []}
                                onAction={(key) => {
                                    setServiceInstanceKey(String(key));
                                }}
                            >
                                {availableInstances.map((item) => (
                                    <DropdownItem
                                        key={item.key}
                                        description={item.model || undefined}
                                    >
                                        {item.label}
                                    </DropdownItem>
                                ))}
                            </DropdownMenu>
                        </Dropdown>
                    </div>
                )}

                <div
                    className='flex-1 h-full'
                    data-tauri-drag-region='true'
                />

                <div className='flex items-center gap-[4px] shrink-0'>
                    <Popover
                        placement='bottom-end'
                        offset={8}
                        isOpen={historyOpen}
                        onOpenChange={setHistoryOpen}
                    >
                        <PopoverTrigger>
                            <Button
                                isIconOnly
                                size='sm'
                                variant='light'
                                disableAnimation
                                className={`m3-icon-btn ${historyOpen ? 'm3-icon-btn-active' : ''}`}
                                title={t('ask.history')}
                            >
                                <MdHistory className='text-[18px]' />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className='p-0 w-[308px] rounded-[16px] bg-[var(--md-sys-color-surface-container-high)] border border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_55%,transparent)] shadow-[var(--md-sys-elevation-level2)] overflow-hidden'>
                            <div className='w-full'>
                                <div className='px-[14px] py-[10px] text-[0.85rem] font-semibold text-[var(--md-sys-color-on-surface-variant)] border-b border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]'>
                                    {t('ask.history')}
                                </div>
                                <div className='max-h-[300px] overflow-y-auto p-[6px] flex flex-col gap-[2px]'>
                                    {pastSessions.length === 0 ? (
                                        <p className='px-[12px] py-[16px] text-[0.8125rem] text-[var(--md-sys-color-on-surface-variant)] text-center'>
                                            {t('ask.no_history')}
                                        </p>
                                    ) : (
                                        pastSessions.map((s) => (
                                            <div
                                                key={s.id}
                                                className={`group flex items-start gap-[8px] px-[12px] py-[8px] rounded-[12px] cursor-pointer transition-colors ${
                                                    s.id === activeId
                                                        ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                                                        : 'text-[var(--md-sys-color-on-surface)] hover:bg-[color-mix(in_srgb,var(--md-sys-color-on-surface)_8%,transparent)]'
                                                }`}
                                                onClick={() => switchSession(s.id)}
                                            >
                                                <div className='flex-1 min-w-0'>
                                                    <p className='text-[0.875rem] font-medium truncate'>{titleOf(s)}</p>
                                                    <p className='text-[0.75rem] opacity-70 mt-[2px]'>
                                                        {timeOf(s.updatedAt)}
                                                    </p>
                                                </div>
                                                <button
                                                    type='button'
                                                    className='opacity-0 group-hover:opacity-100 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] transition-opacity shrink-0 mt-[2px]'
                                                    title={t('ask.delete_chat')}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        deleteSession(s.id);
                                                    }}
                                                >
                                                    <MdClose className='text-[15px]' />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </PopoverContent>
                    </Popover>

                    <Tooltip content={t('ask.new_chat')}>
                        <Button
                            isIconOnly
                            size='sm'
                            variant='light'
                            disableAnimation
                            className='m3-icon-btn'
                            onPress={startNewSession}
                        >
                            <MdAdd className='text-[19px]' />
                        </Button>
                    </Tooltip>

                    <Tooltip content={mdActive ? t('ask.markdown_off') : t('ask.markdown_on')}>
                        <Button
                            isIconOnly
                            size='sm'
                            variant='light'
                            disableAnimation
                            className={`m3-icon-btn ${
                                mdActive && messages.some((m) => m.role === 'assistant' && !m.error)
                                    ? 'm3-icon-btn-active'
                                    : ''
                            }`}
                            isDisabled={!messages.some((m) => m.role === 'assistant' && !m.error)}
                            onPress={() => {
                                setMarkdownForce(!mdActive);
                            }}
                        >
                            {mdActive ? (
                                <TbMarkdown className='text-[18px]' />
                            ) : (
                                <TbMarkdownOff className='text-[18px]' />
                            )}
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
                                appWindow.setAlwaysOnTop(false);
                            } else {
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
                            void closeWindow();
                        }}
                    >
                        <MdClose className='text-[18px]' />
                    </Button>
                </div>
            </div>

            <div
                ref={scrollRef}
                className='flex-1 min-h-0 px-[12px] py-[8px] overflow-y-auto flex flex-col gap-[10px]'
                onScroll={(e) => {
                    const el = e.currentTarget;
                    stickToBottomRef.current =
                        el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                }}
            >
                {messages.length === 0 ? (
                    <div className='flex-1 flex flex-col items-center justify-center text-center px-[24px] select-none'>
                        <div className='w-[52px] h-[52px] rounded-[20px] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center mb-[14px]'>
                            <HiSparkles className='text-[24px]' />
                        </div>
                        <p className='text-[1.125rem] font-semibold text-[var(--md-sys-color-on-surface)]'>
                            {t('ask.empty_title')}
                        </p>
                        <p className='text-[0.85rem] text-[var(--md-sys-color-on-surface-variant)] mt-[6px] leading-relaxed'>
                            {t('ask.empty_hint')}
                        </p>
                    </div>
                ) : (
                    messages.map((m, index) =>
                        m.role === 'user' ? (
                            <div
                                key={index}
                                className='flex justify-end'
                            >
                                <div
                                    className='m3-user-bubble max-w-[86%] px-[14px] py-[10px] whitespace-pre-wrap select-text leading-relaxed'
                                    style={{ fontSize: `${popupFontSize}px` }}
                                >
                                    {m.content}
                                </div>
                            </div>
                        ) : (
                            <Card
                                key={index}
                                shadow='none'
                                className={`overflow-hidden ${m.error ? 'm3-error-card' : 'm3-card'}`}
                            >
                                <CardBody className='bg-transparent px-[14px] pt-[12px] pb-[10px] select-text'>
                                    {m.error ? (
                                        <p
                                            className='whitespace-pre-wrap select-text leading-relaxed text-[var(--md-sys-color-on-error-container)]'
                                            style={{ fontSize: `${popupFontSize}px` }}
                                        >
                                            {m.content}
                                        </p>
                                    ) : m.content === '' ? (
                                        <div className='flex justify-center py-[6px]'>
                                            <Spinner size='sm' />
                                        </div>
                                    ) : (
                                        renderAnswer(m.content)
                                    )}
                                </CardBody>
                                {!m.error && m.content !== '' ? (
                                    <CardFooter className='m3-card-footer justify-end'>
                                        <Tooltip content={t('ask.copy')}>
                                            <Button
                                                isIconOnly
                                                variant='light'
                                                size='sm'
                                                className='m3-toolbar-btn'
                                                onPress={() => {
                                                    writeText(m.content).then(() => {
                                                        toast.success(t('common.copy_success'), {
                                                            style: toastStyle,
                                                        });
                                                    });
                                                }}
                                            >
                                                <MdContentCopy className='text-[16px]' />
                                            </Button>
                                        </Tooltip>
                                    </CardFooter>
                                ) : null}
                            </Card>
                        )
                    )
                )}
            </div>

            <div className='px-[12px] pb-[12px] pt-[4px] shrink-0'>
                <Card
                    shadow='none'
                    className='m3-input-card'
                >
                    <CardBody className='bg-transparent px-[14px] pt-[12px] pb-[8px]'>
                        <textarea
                            autoFocus
                            ref={textAreaRef}
                            className='bg-transparent w-full resize-none outline-none leading-relaxed text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/70'
                            style={{ fontSize: `${popupFontSize}px` }}
                            placeholder={t('ask.placeholder')}
                            value={question}
                            onKeyDown={keyDown}
                            onChange={(e) => setQuestion(e.target.value)}
                        />
                    </CardBody>
                    <CardFooter className='m3-card-footer justify-between'>
                        <div className='flex items-center gap-[4px]'>
                            <Tooltip content={t('ask.clear')}>
                                <Button
                                    isIconOnly
                                    variant='light'
                                    size='sm'
                                    className='m3-toolbar-btn'
                                    isDisabled={question === '' && messages.length === 0}
                                    onPress={clearConversation}
                                >
                                    <LuDelete className='text-[16px]' />
                                </Button>
                            </Tooltip>
                        </div>
                        {loading ? (
                            <Tooltip content={t('ask.stop')}>
                                <Button
                                    isIconOnly
                                    size='sm'
                                    className='m3-btn-error w-[34px] h-[34px] min-w-0'
                                    onPress={stopAsk}
                                >
                                    <BsStopFill className='text-[17px]' />
                                </Button>
                            </Tooltip>
                        ) : (
                            <Tooltip content={t('ask.send')}>
                                <Button
                                    isIconOnly
                                    size='sm'
                                    className='m3-btn-filled w-[34px] h-[34px] min-w-0'
                                    isDisabled={question.trim() === ''}
                                    onPress={ask}
                                >
                                    <BsArrowUp className='text-[17px]' />
                                </Button>
                            </Tooltip>
                        )}
                    </CardFooter>
                </Card>
            </div>
        </div>
    );
}
