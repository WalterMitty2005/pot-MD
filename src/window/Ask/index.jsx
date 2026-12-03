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
import { MdContentCopy, MdExpandMore, MdHistory, MdAdd, MdClose } from 'react-icons/md';
import { AiFillCloseCircle } from 'react-icons/ai';
import { BsPinFill, BsArrowUp } from 'react-icons/bs';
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

    // Remember where the window was left. Same approach as the translate
    // window: store logical coordinates, so a DPI change does not shift it.
    const saveWindowPosition = async () => {
        try {
            const position = await appWindow.outerPosition();
            const monitor = await currentMonitor();
            if (!monitor) return;
            const logical = position.toLogical(monitor.scaleFactor);
            await store.set('ask_window_position_x', parseInt(logical.x));
            await store.set('ask_window_position_y', parseInt(logical.y));
            await store.save();
        } catch {
            // Position is a convenience; never surface errors for it.
        }
    };

    useEffect(() => {
        let timer = null;
        const unlisten = listen('tauri://move', () => {
            if (timer) clearTimeout(timer);
            timer = setTimeout(saveWindowPosition, 120);
        });
        return () => {
            if (timer) clearTimeout(timer);
            unlisten.then((f) => f());
        };
    }, []);

    // Flush the position before the window goes away: dragging and immediately
    // closing would otherwise land inside the debounce window and be lost.
    // The session list is flushed for the same reason.
    const closeWindow = async () => {
        await Promise.all([saveWindowPosition(), persistSessions(sessionsRef.current).catch(() => {})]);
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
        const unlisten = listen('ask_reset', () => {
            appWindow.setFocus();
            textAreaRef.current?.focus();
        });
        return () => {
            unlisten.then((f) => f());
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
                setResult: (v) => replaceLastAnswer(id, cleanAnswer(v)),
            }).then((v) => replaceLastAnswer(id, cleanAnswer(v)));
        } catch (e) {
            failLastAnswer(id, e?.toString?.() ?? String(e));
        } finally {
            if (askIdRef.current === id) {
                setLoading(false);
            }
        }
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
                fontSize={appFontSize}
            />
        ) : (
            <p className='whitespace-pre-wrap text-[13px]'>{text}</p>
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
        <div className='bg-background h-screen w-screen flex flex-col'>
            <Toaster />
            <div
                className='fixed top-[5px] left-[5px] right-[5px] h-[30px]'
                data-tauri-drag-region='true'
            />
            <div className={`h-[32px] w-full flex ${osType === 'Darwin' ? 'justify-end' : 'justify-between'}`}>
                <Dropdown
                    placement='bottom-start'
                    isDisabled={availableInstances.length === 0}
                >
                    <DropdownTrigger>
                        <Button
                            size='sm'
                            variant='flat'
                            className='my-auto ml-[8px] h-[24px] min-w-0 px-[8px] text-[12px] max-w-[150px]'
                            endContent={<MdExpandMore className='text-[14px] shrink-0' />}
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

                <div className='flex'>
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
                                variant='flat'
                                disableAnimation
                                className='my-auto bg-transparent'
                                title={t('ask.history')}
                            >
                                <MdHistory className='text-[18px] text-default-400' />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className='p-0 w-[300px]'>
                            <div className='w-full'>
                                <div className='px-[12px] py-[8px] text-[12px] text-default-500 border-b border-default-100'>
                                    {t('ask.history')}
                                </div>
                                <div className='max-h-[320px] overflow-y-auto py-[4px]'>
                                    {pastSessions.length === 0 ? (
                                        <p className='px-[12px] py-[10px] text-[12px] text-default-400'>
                                            {t('ask.no_history')}
                                        </p>
                                    ) : (
                                        pastSessions.map((s) => (
                                            <div
                                                key={s.id}
                                                className={`group flex items-start gap-[6px] px-[12px] py-[7px] cursor-pointer hover:bg-default-100 ${
                                                    s.id === activeId ? 'bg-primary-50' : ''
                                                }`}
                                                onClick={() => switchSession(s.id)}
                                            >
                                                <div className='flex-1 min-w-0'>
                                                    <p className='text-[13px] truncate'>{titleOf(s)}</p>
                                                    <p className='text-[11px] text-default-400'>
                                                        {timeOf(s.updatedAt)}
                                                    </p>
                                                </div>
                                                <button
                                                    type='button'
                                                    className='opacity-0 group-hover:opacity-100 text-default-400 hover:text-danger transition-opacity shrink-0 mt-[2px]'
                                                    title={t('ask.delete_chat')}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        deleteSession(s.id);
                                                    }}
                                                >
                                                    <MdClose className='text-[14px]' />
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
                            variant='flat'
                            disableAnimation
                            className='my-auto bg-transparent'
                            onPress={startNewSession}
                        >
                            <MdAdd className='text-[18px] text-default-400' />
                        </Button>
                    </Tooltip>

                    <Tooltip content={mdActive ? t('ask.markdown_off') : t('ask.markdown_on')}>
                        <Button
                            isIconOnly
                            size='sm'
                            variant='flat'
                            disableAnimation
                            className='my-auto bg-transparent'
                            isDisabled={!messages.some((m) => m.role === 'assistant' && !m.error)}
                            onPress={() => {
                                setMarkdownForce(!mdActive);
                            }}
                        >
                            {mdActive ? (
                                <TbMarkdown className='text-[18px] text-default-400' />
                            ) : (
                                <TbMarkdownOff className='text-[18px] text-default-400' />
                            )}
                        </Button>
                    </Tooltip>

                    <Button
                        isIconOnly
                        size='sm'
                        variant='flat'
                        disableAnimation
                        className='my-auto bg-transparent'
                        onPress={() => {
                            if (pined) {
                                appWindow.setAlwaysOnTop(false);
                            } else {
                                appWindow.setAlwaysOnTop(true);
                            }
                            setPined(!pined);
                        }}
                    >
                        <BsPinFill className={`text-[18px] ${pined ? 'text-primary' : 'text-default-400'}`} />
                    </Button>
                    <Button
                        isIconOnly
                        size='sm'
                        variant='flat'
                        disableAnimation
                        className={`my-auto ${osType === 'Darwin' && 'hidden'} bg-transparent`}
                        onPress={() => {
                            void closeWindow();
                        }}
                    >
                        <AiFillCloseCircle className='text-[18px] text-default-400' />
                    </Button>
                </div>
            </div>

            <div
                ref={scrollRef}
                className='flex-1 px-[8px] pb-[8px] overflow-y-auto'
                onScroll={(e) => {
                    const el = e.currentTarget;
                    stickToBottomRef.current =
                        el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                }}
            >
                {messages.map((m, index) =>
                    m.role === 'user' ? (
                        <div
                            key={index}
                            className='flex justify-end mb-[8px]'
                        >
                            <div className='max-w-[86%] bg-primary-50 text-[13px] px-[10px] py-[6px] rounded-[10px] whitespace-pre-wrap select-text'>
                                {m.content}
                            </div>
                        </div>
                    ) : (
                        <Card
                            key={index}
                            shadow='none'
                            className={`rounded-[10px] mt-[6px] ${m.error ? 'bg-danger-50' : 'bg-content1'}`}
                        >
                            <CardBody className={`${m.error ? '' : 'bg-content1'} p-[12px] select-text`}>
                                {m.error ? (
                                    <p className='text-[13px] whitespace-pre-wrap select-text'>{m.content}</p>
                                ) : m.content === '' ? (
                                    <div className='flex justify-center py-[4px]'>
                                        <Spinner size='sm' />
                                    </div>
                                ) : (
                                    renderAnswer(m.content)
                                )}
                            </CardBody>
                            {!m.error && m.content !== '' ? (
                                <CardFooter className='bg-content1 rounded-none rounded-b-[10px] flex justify-end px-[12px] p-[5px]'>
                                    <Tooltip content={t('ask.copy')}>
                                        <Button
                                            isIconOnly
                                            variant='light'
                                            size='sm'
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
                )}
            </div>

            <div className='px-[8px] pb-[8px]'>
                <Card
                    shadow='none'
                    className='bg-content1 rounded-[10px]'
                >
                    <CardBody className='bg-content1 p-[12px] pb-0'>
                        <textarea
                            autoFocus
                            ref={textAreaRef}
                            className={`text-[${appFontSize}px] bg-content1 resize-none outline-none`}
                            style={{ fontSize: `${appFontSize}px` }}
                            placeholder={t('ask.placeholder')}
                            value={question}
                            onKeyDown={keyDown}
                            onChange={(e) => setQuestion(e.target.value)}
                        />
                    </CardBody>
                    <CardFooter className='bg-content1 rounded-none rounded-b-[10px] flex justify-between px-[12px] p-[5px]'>
                        <div className='flex justify-start'>
                            <Tooltip content={t('ask.clear')}>
                                <Button
                                    isIconOnly
                                    variant='light'
                                    size='sm'
                                    isDisabled={question === '' && messages.length === 0}
                                    onPress={clearConversation}
                                >
                                    <LuDelete className='text-[16px]' />
                                </Button>
                            </Tooltip>
                        </div>
                        <Tooltip content={t('ask.send')}>
                            <Button
                                isIconOnly
                                size='sm'
                                color='primary'
                                variant='flat'
                                isLoading={loading}
                                isDisabled={question.trim() === ''}
                                onPress={ask}
                            >
                                <BsArrowUp className='text-[16px]' />
                            </Button>
                        </Tooltip>
                    </CardFooter>
                </Card>
            </div>
        </div>
    );
}
