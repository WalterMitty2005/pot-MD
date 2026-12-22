// tailwind.config.js
const { nextui } = require('@nextui-org/react');

/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        // ...
        './index.html',
        './src/**/*.{js,ts,jsx,tsx}',
        './node_modules/@nextui-org/theme/dist/**/*.{js,ts,jsx,tsx}',
    ],
    theme: {
        extend: {},
    },
    darkMode: 'class',
    plugins: [
        nextui({
            themes: {
                dark: {
                    colors: {
                        background: '#16161a',
                        foreground: '#ececf1',
                        content1: '#202026',
                        content2: '#282830',
                        content3: '#32323c',
                        content4: '#3d3d48',
                        default: {
                            DEFAULT: '#3f3f4a',
                            50: '#222228',
                            100: '#2c2c34',
                            200: '#3a3a44',
                            300: '#52525e',
                            400: '#71717f',
                            500: '#9898a6',
                            600: '#b4b4c0',
                            700: '#cacad6',
                            800: '#dcdce4',
                            900: '#ececf1',
                        },
                        primary: {
                            DEFAULT: '#38bdf8',
                            foreground: '#0c1222',
                        },
                    },
                },
                light: {
                    colors: {
                        background: '#f6f7f9',
                        foreground: '#18181b',
                        content1: '#ffffff',
                        content2: '#eef0f4',
                        content3: '#e2e5ec',
                        content4: '#d4d8e2',
                        default: {
                            DEFAULT: '#d4d4d8',
                            50: '#f4f4f5',
                            100: '#e4e4e7',
                            200: '#d4d4d8',
                            300: '#a1a1aa',
                            400: '#71717a',
                            500: '#52525b',
                            600: '#3f3f46',
                            700: '#27272a',
                            800: '#18181b',
                            900: '#09090b',
                        },
                        primary: {
                            foreground: '#ffffff',
                            DEFAULT: '#2563eb',
                        },
                    },
                },
            },
        }),
    ],
};
