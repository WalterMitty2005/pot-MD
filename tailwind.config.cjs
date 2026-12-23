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
                        background: '#131314',
                        foreground: '#e3e3e3',
                        content1: '#1e1f20',
                        content2: '#282a2c',
                        content3: '#333537',
                        content4: '#3c4043',
                        default: {
                            DEFAULT: '#444746',
                            50: '#1b1b1c',
                            100: '#282a2c',
                            200: '#333537',
                            300: '#444746',
                            400: '#8e918f',
                            500: '#c4c7c5',
                            600: '#d2d5d3',
                            700: '#dfe2e0',
                            800: '#e3e3e3',
                            900: '#f2f2f2',
                        },
                        primary: {
                            DEFAULT: '#a8c7fa',
                            foreground: '#062e6f',
                        },
                        secondary: {
                            DEFAULT: '#7fcfff',
                            foreground: '#003355',
                        },
                        danger: {
                            DEFAULT: '#f2b8b5',
                            foreground: '#601410',
                        },
                    },
                },
                light: {
                    colors: {
                        background: '#f8fafd',
                        foreground: '#1f1f1f',
                        content1: '#ffffff',
                        content2: '#edf2fa',
                        content3: '#e1e9f6',
                        content4: '#d3e3fd',
                        default: {
                            DEFAULT: '#c4c7c5',
                            50: '#f3f6fc',
                            100: '#edf2fa',
                            200: '#e1e9f6',
                            300: '#c4c7c5',
                            400: '#747775',
                            500: '#444746',
                            600: '#303030',
                            700: '#262626',
                            800: '#1f1f1f',
                            900: '#131314',
                        },
                        primary: {
                            foreground: '#ffffff',
                            DEFAULT: '#0b57d0',
                        },
                        secondary: {
                            foreground: '#ffffff',
                            DEFAULT: '#00639b',
                        },
                        danger: {
                            foreground: '#ffffff',
                            DEFAULT: '#b3261e',
                        },
                    },
                },
            },
        }),
    ],
};
