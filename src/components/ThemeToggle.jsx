import { XMarkIcon, MagnifyingGlassIcon, SunIcon, MoonIcon } from "@heroicons/react/20/solid";

export default function ThemeToggle({ theme, toggleTheme }) {
    return (
        <button
            onClick={toggleTheme}
            className="
                fixed bottom-6 right-6
                h-12 w-12 rounded-full
                bg-white dark:bg-gray-900
                text-gray-800 dark:text-gray-100
                shadow-lg dark:shadow-black/40
                flex items-center justify-center
                text-xl
                transition-all duration-300
                hover:scale-110
            "
            aria-label="Toggle Theme"
        >
            {theme === "dark" ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}

        </button>
    );
}
